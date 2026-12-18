import {
  AlignLeft,
  AlignRight,
  Camera,
  Copy,
  DoorClosed,
  EyeOff,
  Flame,
  Lock,
  Magnet,
  Minus,
  Paintbrush,
  Pencil,
  Plus,
  RotateCw,
  SlidersHorizontal,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  BACKSPLASH_STYLE_LABELS,
  CABINET_COLORS,
  COUNTERTOP_COLORS,
  FLOOR_COLOR_PRESETS,
  FLOOR_STYLE_LABELS,
  HANDLE_COLORS,
  HANDLE_ORIENTATION_LABELS,
  HANDLE_POSITION_LABELS,
  HANDLE_STYLE_LABELS,
  MODULE_TEMPLATES,
  ROOM_DOOR_COLORS,
  WALL_COLOR_PRESETS,
  WALL_STYLE_LABELS,
} from '../data/presets';
import {
  getActiveWalls,
  getModuleWall,
  getWallLengthCm,
} from '../engine/cabinet3d';
import type {
  BacksplashStyle,
  CabinetColor,
  CabinetModule,
  CountertopColor,
  DoorStyle,
  DoorSwing,
  FloorStyle,
  HandleColorId,
  HandleOrientation,
  HandlePosition,
  HandleStyle,
  ModuleTemplate,
  PerimeterWallId,
  Project,
  ProjectSettings,
  RoomDoor,
  RoomDoorColor,
  RoomShape,
  RoomWindow,
  WallId,
  WallStyle,
} from '../types/furniture';
import {
  DoorBlueprintSvg,
  ModuleBlueprintSvg,
  RoomShapeSvg,
} from './CadIcons';
import {
  Scene3DView,
  type CameraPreset,
  type LightingMode,
} from './Scene3DView';

export type DesignDrawerId =
  | 'add'
  | 'inspector'
  | 'colors'
  | 'room'
  | 'settings'
  | null;

interface DesignScreenProps {
  project: Project;
  activeDrawer: DesignDrawerId;
  onChangeDrawer: (drawer: DesignDrawerId) => void;
  presentationMode: boolean;
  onExitPresentation: () => void;
  surfaceMode: '3d' | '2d';
  onChangeSurfaceMode: (mode: '3d' | '2d') => void;
  lightingMode: LightingMode;
  onChangeLightingMode: (mode: LightingMode) => void;
  cameraPreset: CameraPreset;
  presetSeq: number;
  openRatio: number;
  onChangeOpenRatio: (ratio: number) => void;
  explodeRatio: number;
  onChangeExplodeRatio: (ratio: number) => void;
  onRegisterCapture: (fn: (() => string | null) | null) => void;
  onCaptureScreenshot: () => void;
  onUpdateRoomLayout: (patch: {
    roomShape?: RoomShape;
    wallWidthCm?: number;
    sideWallWidthCm?: number;
    wallHeightCm?: number;
  }) => void;
  onUpdateSettings: (patch: Partial<ProjectSettings>) => void;
  onApplyBulkColor: (
    target: 'all_doors' | 'floor_doors' | 'wall_doors' | 'carcass' | 'plinth',
    color: CabinetColor
  ) => void;
  onAddModule: (
    template: ModuleTemplate,
    targetWall?: WallId
  ) => CabinetModule | null;
  onUpdateModule: (
    id: string,
    patch: Partial<CabinetModule>,
    autoSnap?: boolean
  ) => void;
  onMoveModule: (
    id: string,
    rawXCm: number,
    opts?: { wall?: WallId; zCm?: number; magnetic?: boolean }
  ) => number | null;
  onSnapAll: () => void;
  onSnapModule: (id: string, direction: 'left' | 'right') => void;
  onDuplicateModule: (id: string) => CabinetModule | null;
  onDeleteModule: (id: string) => void;
  onAddDoor: (preferredWall?: PerimeterWallId) => RoomDoor | null;
  onUpdateDoor: (doorId: string, patch: Partial<RoomDoor>) => boolean;
  onMoveDoor: (
    doorId: string,
    rawXCm: number,
    wall?: PerimeterWallId
  ) => number | null;
  onDeleteDoor: (doorId: string) => void;
  onAddWindow: (preferredWall?: PerimeterWallId) => RoomWindow | null;
  onUpdateWindow: (winId: string, patch: Partial<RoomWindow>) => boolean;
  onMoveWindow: (
    winId: string,
    rawXCm: number,
    wall?: PerimeterWallId
  ) => number | null;
  onDeleteWindow: (winId: string) => void;
  onNotify?: (msg: string) => void;
}

const COLOR_KEYS: CabinetColor[] = [
  'oak',
  'sage',
  'cream',
  'cashmere',
  'anthracite',
  'walnut',
  'white',
  'black_matte',
];

const DOOR_STYLES: Array<{ id: DoorStyle; label: string }> = [
  { id: 'standard', label: 'Çift/Std' },
  { id: 'left', label: 'Sol' },
  { id: 'right', label: 'Sağ' },
  { id: 'lift_up', label: 'Kalkar' },
  { id: 'open', label: 'Açık' },
];

const DOOR_SWINGS: Array<{ id: DoorSwing; label: string }> = [
  { id: 'in_left', label: 'İçe Sol' },
  { id: 'in_right', label: 'İçe Sağ' },
  { id: 'out_left', label: 'Dışa Sol' },
  { id: 'out_right', label: 'Dışa Sağ' },
];

type AddFilter =
  | 'all'
  | 'floor'
  | 'wall'
  | 'tall'
  | 'corner'
  | 'appliance';

export function DesignScreen({
  project,
  activeDrawer,
  onChangeDrawer,
  presentationMode,
  onExitPresentation,
  surfaceMode,
  onChangeSurfaceMode,
  lightingMode,
  onChangeLightingMode,
  cameraPreset,
  presetSeq,
  openRatio,
  onChangeOpenRatio,
  explodeRatio,
  onChangeExplodeRatio,
  onRegisterCapture,
  onCaptureScreenshot,
  onUpdateRoomLayout,
  onUpdateSettings,
  onApplyBulkColor,
  onAddModule,
  onUpdateModule,
  onMoveModule,
  onSnapAll,
  onSnapModule,
  onDuplicateModule,
  onDeleteModule,
  onAddDoor,
  onUpdateDoor,
  onMoveDoor,
  onDeleteDoor,
  onAddWindow,
  onUpdateWindow,
  onMoveWindow,
  onDeleteWindow,
  onNotify,
}: DesignScreenProps) {
  const [selectedId, setSelectedId] = useState<string | null>(
    () => project.modules[0]?.id ?? null
  );
  const [selectedDoorId, setSelectedDoorId] = useState<string | null>(null);
  const [selectedWindowId, setSelectedWindowId] = useState<string | null>(null);
  const [autoSnap, setAutoSnap] = useState(true);
  const [targetWall, setTargetWall] = useState<WallId>('A');
  const [addFilter, setAddFilter] = useState<AddFilter>('all');
  const [colorScope, setColorScope] = useState<
    'all_doors' | 'floor_doors' | 'wall_doors' | 'carcass' | 'plinth'
  >('all_doors');

  useEffect(() => {
    if (
      selectedDoorId &&
      !(project.doors ?? []).some((d) => d.id === selectedDoorId)
    ) {
      setSelectedDoorId(null);
    }
    if (
      selectedWindowId &&
      !(project.windows ?? []).some((w) => w.id === selectedWindowId)
    ) {
      setSelectedWindowId(null);
    }
    if (
      !selectedDoorId &&
      !selectedWindowId &&
      !project.modules.some((m) => m.id === selectedId)
    ) {
      setSelectedId(project.modules[0]?.id ?? null);
    }
  }, [
    project.id,
    project.modules,
    project.doors,
    project.windows,
    selectedId,
    selectedDoorId,
    selectedWindowId,
  ]);

  const shape: RoomShape = project.roomShape ?? 'I';
  const activeWalls = getActiveWalls(shape);
  const activePerimeterWalls = activeWalls.filter(
    (w): w is PerimeterWallId => w !== 'island'
  );

  useEffect(() => {
    if (!activeWalls.includes(targetWall)) setTargetWall('A');
  }, [activeWalls, targetWall]);

  const selectedDoor =
    (project.doors ?? []).find((d) => d.id === selectedDoorId) ?? null;
  const selectedWindow =
    (project.windows ?? []).find((w) => w.id === selectedWindowId) ?? null;
  const selectedMod =
    selectedDoor || selectedWindow
      ? null
      : (project.modules.find((m) => m.id === selectedId) ?? null);

  const templates = MODULE_TEMPLATES.filter((t) => {
    if (t.category !== project.category) return false;
    if (addFilter === 'all') return true;
    if (addFilter === 'floor') return t.zone === 'floor' && !t.standaloneAppliance;
    if (addFilter === 'wall') return t.zone === 'wall' && !t.standaloneAppliance;
    if (addFilter === 'tall') return t.zone === 'tall' && !t.standaloneAppliance;
    if (addFilter === 'corner') return Boolean(t.isCorner || t.isCurvedEnd);
    if (addFilter === 'appliance')
      return Boolean(t.standaloneAppliance || t.isAppliance);
    return false;
  });

  const hasMultiWalls = activeWalls.length > 1;
  const activeWallForNew: WallId = activeWalls.includes(targetWall)
    ? targetWall
    : 'A';
  const selectedWall: WallId = selectedMod ? getModuleWall(selectedMod) : 'A';
  const selectedWallLimit = getWallLengthCm(
    selectedWall,
    project.wallWidthCm,
    project.sideWallWidthCm ?? 220
  );
  const selectedDoorWallLimit = selectedDoor
    ? getWallLengthCm(
        selectedDoor.wall,
        project.wallWidthCm,
        project.sideWallWidthCm ?? 220
      )
    : project.wallWidthCm;
  const selectedWindowWallLimit = selectedWindow
    ? getWallLengthCm(
        selectedWindow.wall,
        project.wallWidthCm,
        project.sideWallWidthCm ?? 220
      )
    : project.wallWidthCm;

  const handleSelectModule = (id: string) => {
    setSelectedDoorId(null);
    setSelectedWindowId(null);
    setSelectedId(id);
  };

  const handleSelectDoor = (id: string) => {
    setSelectedWindowId(null);
    setSelectedDoorId(id);
  };

  const handleSelectWindow = (id: string) => {
    setSelectedDoorId(null);
    setSelectedWindowId(id);
  };

  const handleAdd = (tpl: ModuleTemplate) => {
    const added = onAddModule(tpl, activeWallForNew);
    if (added) {
      setSelectedDoorId(null);
      setSelectedWindowId(null);
      setSelectedId(added.id);
      onChangeDrawer(null);
      onNotify?.(`${tpl.shortLabel} eklendi.`);
    } else {
      onNotify?.('Seçili duvarda çakışmasız boş yer kalmadı.');
    }
  };

  const handleAddDoor = () => {
    const preferred: PerimeterWallId =
      activeWallForNew === 'island' ? 'C' : activeWallForNew;
    const added = onAddDoor(
      activePerimeterWalls.includes(preferred)
        ? preferred
        : activePerimeterWalls[0]
    );
    if (added) {
      setSelectedWindowId(null);
      setSelectedDoorId(added.id);
      onChangeDrawer(null);
      onNotify?.('Oda kapısı eklendi.');
    } else {
      onNotify?.(
        'Aktif duvarlarda oda kapısı için 90 cm çakışmasız yer kalmadı.'
      );
    }
  };

  const handleAddWindow = () => {
    const preferred: PerimeterWallId =
      activeWallForNew === 'island' ? 'A' : activeWallForNew;
    const added = onAddWindow(
      activePerimeterWalls.includes(preferred)
        ? preferred
        : activePerimeterWalls[0]
    );
    if (added) {
      setSelectedDoorId(null);
      setSelectedWindowId(added.id);
      onChangeDrawer(null);
      onNotify?.('Pencere eklendi.');
    } else {
      onNotify?.(
        'Aktif duvarlarda pencere için çakışmasız boş yer kalmadı.'
      );
    }
  };

  const wallLabelShort = (w: WallId) => (w === 'island' ? 'Ada' : w);
  const hasSelection = Boolean(selectedDoor || selectedWindow || selectedMod);

  const selectedBadgeText = selectedDoor
    ? `${selectedDoor.label} • ${selectedDoor.wall}:${selectedDoor.widthCm}cm`
    : selectedWindow
      ? `${selectedWindow.label} • ${selectedWindow.wall}:${selectedWindow.widthCm}×${selectedWindow.heightCm}`
      : selectedMod
        ? `${selectedMod.label} • ${selectedMod.widthCm}×${selectedMod.heightCm}`
        : '';

  const drawerTitle =
    activeDrawer === 'add'
      ? 'Öğe Ekle'
      : activeDrawer === 'inspector'
        ? selectedDoor
          ? 'Kapı Ayarları'
          : selectedWindow
            ? 'Pencere Ayarları'
            : 'Modül Düzenle'
        : activeDrawer === 'colors'
          ? 'Renk & Ev Kaplamaları'
          : activeDrawer === 'room'
            ? 'Oda Ölçüleri & Tipi'
            : activeDrawer === 'settings'
              ? 'Marangozluk & Sahne'
              : '';

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0B0B0A]">
      {/* 100% Fullscreen 3D / 2D Stage */}
      <Scene3DView
        project={project}
        selectedModuleId={selectedDoor || selectedWindow ? null : selectedId}
        onSelectModule={handleSelectModule}
        onMoveModule={(id, x, opts) =>
          onMoveModule(id, x, { ...opts, magnetic: autoSnap })
        }
        selectedDoorId={selectedDoorId}
        onSelectDoor={handleSelectDoor}
        onMoveDoor={onMoveDoor}
        selectedWindowId={selectedWindowId}
        onSelectWindow={handleSelectWindow}
        onMoveWindow={onMoveWindow}
        openRatio={openRatio}
        onChangeOpenRatio={onChangeOpenRatio}
        explodeRatio={explodeRatio}
        onChangeExplodeRatio={onChangeExplodeRatio}
        onSnapAll={onSnapAll}
        onUpdateSettings={onUpdateSettings}
        fullHeight
        hideToolbar
        presentationMode={presentationMode}
        surfaceMode={surfaceMode}
        onChangeSurfaceMode={onChangeSurfaceMode}
        lightingMode={lightingMode}
        onChangeLightingMode={onChangeLightingMode}
        cameraPreset={cameraPreset}
        presetSeq={presetSeq}
        onRegisterCapture={onRegisterCapture}
      />

      {/* Presentation Mode Overlay: Clean Canvas + Camera & Exit */}
      {presentationMode && (
        <>
          <button
            type="button"
            onClick={onCaptureScreenshot}
            title="Ekran Görüntüsü Kaydet"
            className="absolute left-3 top-3 z-30 inline-flex items-center gap-1.5 rounded-full border border-[#D4A359]/60 bg-[#141312]/85 px-3.5 py-2 text-xs font-semibold text-[#F3F1EC] shadow-xl backdrop-blur-md active:scale-95"
          >
            <Camera className="h-4 w-4 text-[#D4A359]" />
            Fotoğraf Çek
          </button>
          <button
            type="button"
            onClick={onExitPresentation}
            title="Gezintiden Çık"
            className="absolute bottom-4 right-4 z-30 inline-flex items-center gap-1.5 rounded-full border border-[#2E2B27] bg-[#141312]/90 px-4 py-2 text-xs font-semibold text-[#F3F1EC] shadow-xl backdrop-blur-md active:scale-95"
          >
            <EyeOff className="h-4 w-4 text-[#D4A359]" />
            Düzenlemeye Dön
          </button>
        </>
      )}

      {/* Interactive Studio Overlays (hidden during Presentation Mode & 2D mode) */}
      {!presentationMode && surfaceMode === '3d' && (
        <>
          {/* Top-Left Floating Selection Action Bubbles (Delete / Copy / Lock / Edit) */}
          {hasSelection && (
            <div className="pointer-events-auto absolute left-3 top-3 z-20 flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                title="Sil"
                onClick={() => {
                  if (selectedDoor) {
                    onDeleteDoor(selectedDoor.id);
                    setSelectedDoorId(null);
                  } else if (selectedWindow) {
                    onDeleteWindow(selectedWindow.id);
                    setSelectedWindowId(null);
                  } else if (selectedMod) {
                    onDeleteModule(selectedMod.id);
                  }
                  if (activeDrawer === 'inspector') onChangeDrawer(null);
                }}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-red-500/40 bg-[#141312]/90 text-red-400 shadow-lg backdrop-blur-md hover:bg-red-500/20 active:scale-95"
              >
                <Trash2 className="h-4 w-4" />
              </button>

              {selectedMod && (
                <>
                  <button
                    type="button"
                    title="Kopyala"
                    onClick={() => {
                      const dup = onDuplicateModule(selectedMod.id);
                      if (dup) handleSelectModule(dup.id);
                      else
                        onNotify?.('Kopya için çakışmasız boş yer bulunamadı.');
                    }}
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-[#2E2B27] bg-[#141312]/90 text-[#F3F1EC] shadow-lg backdrop-blur-md hover:border-[#D4A359] active:scale-95"
                  >
                    <Copy className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    title={selectedMod.locked ? 'Kilidi Aç' : 'Konumu Kilitle'}
                    onClick={() =>
                      onUpdateModule(
                        selectedMod.id,
                        { locked: !selectedMod.locked },
                        false
                      )
                    }
                    className={`flex h-10 w-10 items-center justify-center rounded-full border shadow-lg backdrop-blur-md active:scale-95 ${
                      selectedMod.locked
                        ? 'border-[#8EC882] bg-[#8EC882]/20 text-[#8EC882]'
                        : 'border-[#2E2B27] bg-[#141312]/90 text-[#9C968C] hover:text-[#F3F1EC]'
                    }`}
                  >
                    {selectedMod.locked ? (
                      <Lock className="h-4 w-4" />
                    ) : (
                      <Unlock className="h-4 w-4" />
                    )}
                  </button>
                </>
              )}

              <button
                type="button"
                title="Özellikleri Düzenle"
                onClick={() =>
                  onChangeDrawer(
                    activeDrawer === 'inspector' ? null : 'inspector'
                  )
                }
                className={`flex h-10 w-10 items-center justify-center rounded-full border shadow-lg backdrop-blur-md active:scale-95 ${
                  activeDrawer === 'inspector'
                    ? 'border-[#D4A359] bg-[#D4A359] text-[#0C0C0B]'
                    : 'border-[#D4A359]/60 bg-[#141312]/90 text-[#D4A359]'
                }`}
              >
                <Pencil className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => onChangeDrawer('inspector')}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-[#2E2B27] bg-[#141312]/85 px-3 py-1.5 font-mono text-[10px] font-semibold text-[#F3F1EC] backdrop-blur-md"
              >
                <span className="max-w-[190px] truncate">
                  {selectedBadgeText}
                </span>
              </button>
            </div>
          )}

          {/* Bottom-Left Floating '+' Add FAB */}
          <button
            type="button"
            aria-label="Öğe ekle"
            onClick={() =>
              onChangeDrawer(activeDrawer === 'add' ? null : 'add')
            }
            className={`absolute bottom-4 left-4 z-20 flex h-13 w-13 items-center justify-center rounded-full border shadow-2xl transition active:scale-95 ${
              activeDrawer === 'add'
                ? 'border-[#F3F1EC] bg-[#F3F1EC] text-[#0C0C0B] rotate-45'
                : 'border-[#F3D092]/50 bg-[#D4A359] text-[#0C0C0B]'
            }`}
          >
            <Plus className="h-6 w-6 stroke-[2.5]" />
          </button>

          {/* Bottom-Right Subtle Touch Hint + Quick Photo */}
          {!activeDrawer && (
            <div className="pointer-events-auto absolute bottom-4 right-4 z-20 flex items-center gap-2">
              <span className="hidden lg:inline rounded-full border border-[#252320] bg-[#141312]/80 px-3 py-1 text-[10px] text-[#9C968C] backdrop-blur-sm">
                Tek parmak: Dolap taşı • Çift parmak: Yakınlaştır/Kaydır
              </span>
              <button
                type="button"
                onClick={onCaptureScreenshot}
                title="Ekran Görüntüsü Kaydet"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-[#2E2B27] bg-[#141312]/90 text-[#D4A359] shadow-lg backdrop-blur-md hover:border-[#D4A359] active:scale-95"
              >
                <Camera className="h-4 w-4" />
              </button>
            </div>
          )}
        </>
      )}

      {/* Right Slide-Over Compact Drawer (keeps 3D scene visible beside it) */}
      {!presentationMode && activeDrawer && (
        <aside className="absolute right-0 top-0 bottom-0 z-30 flex w-72 sm:w-80 max-w-[88vw] flex-col border-l border-[#2A2723] bg-[#141312]/95 shadow-2xl backdrop-blur-md">
          <div className="flex items-center justify-between border-b border-[#252320] px-3 py-2.5 shrink-0">
            <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#D4A359]">
              {drawerTitle}
            </span>
            <button
              type="button"
              onClick={() => onChangeDrawer(null)}
              className="rounded p-1 text-[#9C968C] hover:bg-[#252320] hover:text-[#F3F1EC]"
              aria-label="Paneli kapat"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {/* 1. ADD DRAWER */}
            {activeDrawer === 'add' && (
              <>
                {hasMultiWalls && (
                  <div className="space-y-1">
                    <span className="block text-[9px] font-semibold uppercase tracking-wider text-[#8C867C]">
                      Hedef Duvar / Ada
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {activeWalls.map((w) => (
                        <button
                          key={w}
                          type="button"
                          onClick={() => setTargetWall(w)}
                          className={`flex-1 min-w-[42px] rounded border py-1 font-mono text-[10px] font-bold ${
                            activeWallForNew === w
                              ? 'border-[#D4A359] bg-[#D4A359] text-[#0C0C0B]'
                              : 'border-[#252320] bg-[#0C0C0B] text-[#8C867C]'
                          }`}
                        >
                          +{wallLabelShort(w)}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      ['all', 'Tümü'],
                      ['floor', 'Alt Dolap'],
                      ['wall', 'Duvar / Üst'],
                      ['tall', 'Yüksek / Boy'],
                      ['corner', 'Köşe / Kavis'],
                      ['appliance', 'Cihazlar'],
                    ] as const
                  ).map(([k, lbl]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setAddFilter(k)}
                      className={`rounded border py-1 text-[10px] font-semibold transition ${
                        addFilter === k
                          ? 'border-[#D4A359] bg-[#D4A359]/15 text-[#D4A359]'
                          : 'border-[#252320] bg-[#0C0C0B] text-[#8C867C]'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>

                {/* Windows & Doors Quick Add */}
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={handleAddWindow}
                    className="flex items-center justify-center gap-1 rounded border border-[#5FA8E8]/40 bg-[#5FA8E8]/10 py-2 text-[10px] font-semibold text-[#9BD0FA] hover:bg-[#5FA8E8]/20"
                  >
                    + Pencere
                  </button>
                  <button
                    type="button"
                    onClick={handleAddDoor}
                    className="flex items-center justify-center gap-1 rounded border border-[#D4A359]/45 bg-[#D4A359]/10 py-2 text-[10px] font-semibold text-[#D4A359] hover:bg-[#D4A359]/20"
                  >
                    <DoorClosed className="h-3.5 w-3.5" />
                    + Oda Kapısı
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onChangeDrawer('colors')}
                  className="w-full flex items-center justify-between rounded border border-[#252320] bg-[#0C0C0B] px-2.5 py-2 text-[11px] font-semibold text-[#F3F1EC] hover:border-[#D4A359]/60"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Paintbrush className="h-3.5 w-3.5 text-[#D4A359]" />
                    Duvar, Zemin &amp; Renk Kaplama
                  </span>
                  <span className="font-mono text-[9px] text-[#D4A359]">Aç →</span>
                </button>

                <div className="space-y-1.5">
                  {templates.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => handleAdd(tpl)}
                      className="group w-full flex items-center gap-2 rounded border border-[#252320] bg-[#0C0C0B] p-2 text-left transition hover:border-[#D4A359]/70 hover:bg-[#191715]"
                    >
                      <div className="shrink-0 rounded border border-[#252320] bg-[#141312] p-1 text-[#D4A359]">
                        <ModuleBlueprintSvg item={tpl} className="h-7 w-7" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[11px] font-semibold text-[#F3F1EC]">
                          {tpl.label}
                        </div>
                        <div className="font-mono text-[9px] text-[#8C867C] tabular-nums">
                          {tpl.widthCm}×{tpl.heightCm}×{tpl.depthCm} cm
                          {tpl.standaloneAppliance ? ' • CİHAZ' : ''}
                        </div>
                      </div>
                      <Plus className="h-4 w-4 shrink-0 text-[#6E6961] group-hover:text-[#D4A359]" />
                    </button>
                  ))}
                </div>
              </>
            )}

            {/* 2. INSPECTOR DRAWER */}
            {activeDrawer === 'inspector' && (
              <>
                {(project.modules.length > 0 ||
                  (project.doors ?? []).length > 0 ||
                  (project.windows ?? []).length > 0) && (
                  <div className="flex gap-1 overflow-x-auto no-scrollbar pb-0.5">
                    {(project.windows ?? []).map((w, idx) => (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => handleSelectWindow(w.id)}
                        className={`shrink-0 rounded border px-2 py-1 font-mono text-[10px] font-semibold tabular-nums ${
                          w.id === selectedWindowId
                            ? 'border-[#5FA8E8] bg-[#5FA8E8]/20 text-[#9BD0FA]'
                            : 'border-[#252320] bg-[#0C0C0B] text-[#7FB9E8]'
                        }`}
                      >
                        Pencere {idx + 1} {w.wall}:{w.widthCm}
                      </button>
                    ))}
                    {(project.doors ?? []).map((d, idx) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => handleSelectDoor(d.id)}
                        className={`shrink-0 rounded border px-2 py-1 font-mono text-[10px] font-semibold tabular-nums ${
                          d.id === selectedDoorId
                            ? 'border-[#D4A359] bg-[#D4A359]/20 text-[#D4A359]'
                            : 'border-[#252320] bg-[#0C0C0B] text-[#B89D6A]'
                        }`}
                      >
                        Kapı {idx + 1} {d.wall}:{d.widthCm}
                      </button>
                    ))}
                    {project.modules.map((m, idx) => {
                      const active =
                        !selectedDoor && !selectedWindow && m.id === selectedId;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => handleSelectModule(m.id)}
                          className={`shrink-0 rounded border px-2 py-1 font-mono text-[10px] font-semibold tabular-nums ${
                            active
                              ? 'border-[#D4A359] bg-[#D4A359]/15 text-[#D4A359]'
                              : 'border-[#252320] bg-[#0C0C0B] text-[#8C867C]'
                          }`}
                        >
                          #{idx + 1} {m.widthCm}
                        </button>
                      );
                    })}
                  </div>
                )}

                {selectedWindow ? (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between border-b border-[#252320] pb-2">
                      <div>
                        <h3 className="text-xs font-bold text-[#F3F1EC]">
                          {selectedWindow.label}
                        </h3>
                        <p className="font-mono text-[10px] text-[#8C867C]">
                          Mimari Pencere (Kesime girmez)
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteWindow(selectedWindow.id);
                          setSelectedWindowId(null);
                          onChangeDrawer(null);
                        }}
                        className="rounded border border-[#252320] bg-[#0C0C0B] p-1.5 text-red-400 hover:bg-red-500/15"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {activePerimeterWalls.length > 1 && (
                      <div className="flex flex-wrap gap-1">
                        {activePerimeterWalls.map((wId) => (
                          <button
                            key={wId}
                            type="button"
                            onClick={() => {
                              const ok = onUpdateWindow(selectedWindow.id, {
                                wall: wId,
                              });
                              if (!ok) {
                                onNotify?.(
                                  `Duvar ${wId} üzerinde pencere için boş yer yok.`
                                );
                              }
                            }}
                            className={`flex-1 rounded border py-1 font-mono text-[10px] font-bold ${
                              selectedWindow.wall === wId
                                ? 'border-[#D4A359] bg-[#D4A359]/15 text-[#D4A359]'
                                : 'border-[#252320] bg-[#0C0C0B] text-[#8C867C]'
                            }`}
                          >
                            Duvar {wId}
                          </button>
                        ))}
                      </div>
                    )}

                    <SliderStepperField
                      label="Pencere Genişliği (cm)"
                      value={selectedWindow.widthCm}
                      step={5}
                      min={50}
                      max={240}
                      onChange={(v) => {
                        const ok = onUpdateWindow(selectedWindow.id, {
                          widthCm: v,
                        });
                        if (!ok)
                          onNotify?.('Genişlik yan dolap veya kapıyla çakışıyor.');
                      }}
                    />
                    <SliderStepperField
                      label="Pencere Yüksekliği (cm)"
                      value={selectedWindow.heightCm}
                      step={5}
                      min={50}
                      max={Math.max(60, project.wallHeightCm - 60)}
                      onChange={(v) =>
                        onUpdateWindow(selectedWindow.id, { heightCm: v })
                      }
                    />
                    <SliderStepperField
                      label="Denizlik Kotu — Yerden (cm)"
                      value={selectedWindow.sillHeightCm}
                      step={5}
                      min={50}
                      max={Math.max(60, project.wallHeightCm - 70)}
                      onChange={(v) => {
                        const ok = onUpdateWindow(selectedWindow.id, {
                          sillHeightCm: v,
                        });
                        if (!ok)
                          onNotify?.('Denizlik kotu alttaki dolapla çakışıyor.');
                      }}
                    />
                    <SliderStepperField
                      label="Duvar Konumu X (cm)"
                      value={selectedWindow.xCm}
                      step={5}
                      min={0}
                      max={Math.max(
                        0,
                        selectedWindowWallLimit - selectedWindow.widthCm
                      )}
                      onChange={(v) =>
                        onMoveWindow(selectedWindow.id, v, selectedWindow.wall)
                      }
                    />

                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[9px] font-semibold uppercase tracking-wider text-[#8C867C]">
                        Doğrama Rengi
                      </span>
                      <div className="flex items-center gap-1.5">
                        {(
                          Object.keys(ROOM_DOOR_COLORS) as RoomDoorColor[]
                        ).map((dc) => (
                          <button
                            key={dc}
                            type="button"
                            title={ROOM_DOOR_COLORS[dc].label}
                            onClick={() =>
                              onUpdateWindow(selectedWindow.id, { color: dc })
                            }
                            className={`h-5 w-5 rounded-full border-2 transition ${
                              selectedWindow.color === dc
                                ? 'border-[#D4A359] scale-110'
                                : 'border-[#2E2B27]'
                            }`}
                            style={{
                              backgroundColor: ROOM_DOOR_COLORS[dc].leafHex,
                            }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                ) : selectedDoor ? (
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2 border-b border-[#252320] pb-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="shrink-0 rounded border border-[#252320] bg-[#0C0C0B] p-1 text-[#D4A359]">
                          <DoorBlueprintSvg
                            swing={selectedDoor.swing}
                            className="h-8 w-8"
                          />
                        </div>
                        <div className="min-w-0">
                          <h3 className="truncate text-xs font-bold text-[#F3F1EC]">
                            {selectedDoor.label}
                          </h3>
                          <p className="font-mono text-[10px] text-[#8C867C]">
                            Mimari Oda Kapısı (Kesime girmez)
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteDoor(selectedDoor.id);
                          setSelectedDoorId(null);
                          onChangeDrawer(null);
                        }}
                        className="rounded border border-[#252320] bg-[#0C0C0B] p-1.5 text-red-400 hover:bg-red-500/15"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {activePerimeterWalls.length > 1 && (
                      <div className="flex flex-wrap gap-1">
                        {activePerimeterWalls.map((wId) => (
                          <button
                            key={wId}
                            type="button"
                            onClick={() => {
                              const ok = onUpdateDoor(selectedDoor.id, {
                                wall: wId,
                              });
                              if (!ok) {
                                onNotify?.(
                                  `Duvar ${wId} üzerinde kapı için boş yer yok.`
                                );
                              }
                            }}
                            className={`flex-1 rounded border py-1 font-mono text-[10px] font-bold ${
                              selectedDoor.wall === wId
                                ? 'border-[#D4A359] bg-[#D4A359]/15 text-[#D4A359]'
                                : 'border-[#252320] bg-[#0C0C0B] text-[#8C867C]'
                            }`}
                          >
                            Duvar {wId}
                          </button>
                        ))}
                      </div>
                    )}

                    <SliderStepperField
                      label="Kapı Genişliği (cm)"
                      value={selectedDoor.widthCm}
                      step={5}
                      min={70}
                      max={160}
                      onChange={(v) => {
                        const ok = onUpdateDoor(selectedDoor.id, {
                          widthCm: v,
                        });
                        if (!ok)
                          onNotify?.('Kapı genişliği yan dolaplarla çakışıyor.');
                      }}
                    />
                    <SliderStepperField
                      label="Kapı Yüksekliği (cm)"
                      value={selectedDoor.heightCm}
                      step={5}
                      min={190}
                      max={Math.max(190, Math.min(250, project.wallHeightCm))}
                      onChange={(v) =>
                        onUpdateDoor(selectedDoor.id, { heightCm: v })
                      }
                    />
                    <SliderStepperField
                      label="Duvar Konumu X (cm)"
                      value={selectedDoor.xCm}
                      step={5}
                      min={0}
                      max={Math.max(
                        0,
                        selectedDoorWallLimit - selectedDoor.widthCm
                      )}
                      onChange={(v) =>
                        onMoveDoor(selectedDoor.id, v, selectedDoor.wall)
                      }
                    />

                    <div>
                      <span className="mb-1 block text-[9px] font-semibold uppercase tracking-wider text-[#8C867C]">
                        Kapı Açılış Yönü
                      </span>
                      <div className="grid grid-cols-2 gap-1">
                        {DOOR_SWINGS.map((sw) => (
                          <button
                            key={sw.id}
                            type="button"
                            onClick={() => {
                              const ok = onUpdateDoor(selectedDoor.id, {
                                swing: sw.id,
                              });
                              if (!ok)
                                onNotify?.(
                                  'Bu yönde açılış yan dolapla çakışıyor.'
                                );
                            }}
                            className={`rounded border py-1 text-[10px] font-semibold transition ${
                              selectedDoor.swing === sw.id
                                ? 'border-[#D4A359] bg-[#D4A359] text-[#0C0C0B]'
                                : 'border-[#252320] bg-[#0C0C0B] text-[#9C968C]'
                            }`}
                          >
                            {sw.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[9px] font-semibold uppercase tracking-wider text-[#8C867C]">
                        Kapı Rengi
                      </span>
                      <div className="flex items-center gap-1.5">
                        {(
                          Object.keys(ROOM_DOOR_COLORS) as RoomDoorColor[]
                        ).map((dc) => (
                          <button
                            key={dc}
                            type="button"
                            title={ROOM_DOOR_COLORS[dc].label}
                            onClick={() =>
                              onUpdateDoor(selectedDoor.id, { color: dc })
                            }
                            className={`h-5 w-5 rounded-full border-2 transition ${
                              selectedDoor.color === dc
                                ? 'border-[#D4A359] scale-110'
                                : 'border-[#2E2B27]'
                            }`}
                            style={{
                              backgroundColor: ROOM_DOOR_COLORS[dc].leafHex,
                            }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                ) : selectedMod ? (
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2 border-b border-[#252320] pb-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="shrink-0 rounded border border-[#252320] bg-[#0C0C0B] p-1 text-[#D4A359]">
                          <ModuleBlueprintSvg
                            item={selectedMod}
                            className="h-8 w-8"
                          />
                        </div>
                        <div className="min-w-0">
                          <h3 className="truncate text-xs font-bold text-[#F3F1EC]">
                            {selectedMod.label}
                          </h3>
                          <p className="font-mono text-[10px] text-[#8C867C]">
                            {selectedMod.standaloneAppliance
                              ? '3D Beyaz Eşya (Kesime girmez)'
                              : selectedMod.isCurvedEnd
                                ? 'CNC Kavisli Modül'
                                : selectedMod.zone === 'wall'
                                  ? 'Üst Modül'
                                  : selectedMod.zone === 'tall'
                                    ? 'Boy Modül'
                                    : 'Alt Modül'}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Lock & Snap Quick Toggles */}
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateModule(
                            selectedMod.id,
                            { locked: !selectedMod.locked },
                            false
                          )
                        }
                        className={`inline-flex items-center justify-center gap-1 rounded border py-1.5 text-[10px] font-semibold ${
                          selectedMod.locked
                            ? 'border-[#8EC882] bg-[#8EC882]/15 text-[#8EC882]'
                            : 'border-[#252320] bg-[#0C0C0B] text-[#9C968C]'
                        }`}
                      >
                        {selectedMod.locked ? (
                          <Lock className="h-3 w-3" />
                        ) : (
                          <Unlock className="h-3 w-3" />
                        )}
                        {selectedMod.locked ? 'Konum Kilitli' : 'Konumu Kilitle'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setAutoSnap((v) => !v)}
                        className={`inline-flex items-center justify-center gap-1 rounded border py-1.5 text-[10px] font-semibold ${
                          autoSnap
                            ? 'border-[#D4A359] bg-[#D4A359]/15 text-[#D4A359]'
                            : 'border-[#252320] bg-[#0C0C0B] text-[#9C968C]'
                        }`}
                      >
                        <Magnet className="h-3 w-3" />
                        Yapışma: {autoSnap ? 'Açık' : 'Kapalı'}
                      </button>
                    </div>

                    {hasMultiWalls && (
                      <div className="flex flex-wrap gap-1">
                        {activeWalls.map((wId) => (
                          <button
                            key={wId}
                            type="button"
                            onClick={() =>
                              onUpdateModule(
                                selectedMod.id,
                                { wall: wId },
                                false
                              )
                            }
                            className={`flex-1 min-w-[44px] rounded border py-1 font-mono text-[10px] font-bold ${
                              selectedWall === wId
                                ? 'border-[#D4A359] bg-[#D4A359]/15 text-[#D4A359]'
                                : 'border-[#252320] bg-[#0C0C0B] text-[#8C867C]'
                            }`}
                          >
                            {wId === 'island' ? 'Ada' : `Duv. ${wId}`}
                          </button>
                        ))}
                      </div>
                    )}

                    {selectedWall === 'island' && (
                      <div className="grid grid-cols-2 gap-1.5">
                        <SliderStepperField
                          label="Ada Konum Z (cm)"
                          value={
                            selectedMod.zCm ??
                            Math.round(
                              ((project.sideWallWidthCm ?? 220) -
                                selectedMod.depthCm) /
                                2
                            )
                          }
                          step={5}
                          min={0}
                          max={Math.max(
                            0,
                            (project.sideWallWidthCm ?? 220) -
                              selectedMod.depthCm
                          )}
                          onChange={(v) =>
                            onUpdateModule(selectedMod.id, { zCm: v }, false)
                          }
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const nextDeg = (((selectedMod.islandRotationDeg ??
                              0) +
                              90) %
                              360) as 0 | 90 | 180 | 270;
                            onUpdateModule(
                              selectedMod.id,
                              { islandRotationDeg: nextDeg },
                              false
                            );
                          }}
                          className="flex flex-col items-center justify-center gap-0.5 rounded border border-[#252320] bg-[#0C0C0B] px-2 py-1 text-[10px] font-semibold text-[#D4A359] hover:border-[#D4A359]/60"
                        >
                          <span className="inline-flex items-center gap-1">
                            <RotateCw className="h-3 w-3" />
                            90° Döndür
                          </span>
                          <span className="font-mono text-[9px] text-[#8C867C]">
                            Açı: {selectedMod.islandRotationDeg ?? 0}°
                          </span>
                        </button>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-1.5">
                      <SliderStepperField
                        label="Genişlik (cm)"
                        value={selectedMod.widthCm}
                        step={5}
                        min={20}
                        max={240}
                        onChange={(v) =>
                          onUpdateModule(selectedMod.id, { widthCm: v }, autoSnap)
                        }
                      />
                      <SliderStepperField
                        label="Yükseklik (cm)"
                        value={selectedMod.heightCm}
                        step={2}
                        min={25}
                        max={260}
                        onChange={(v) =>
                          onUpdateModule(selectedMod.id, { heightCm: v }, false)
                        }
                      />
                      <SliderStepperField
                        label="Derinlik (cm)"
                        value={selectedMod.depthCm}
                        step={2}
                        min={15}
                        max={80}
                        onChange={(v) =>
                          onUpdateModule(selectedMod.id, { depthCm: v }, false)
                        }
                      />
                      <SliderStepperField
                        label="Konum X (cm)"
                        value={selectedMod.xCm}
                        step={5}
                        min={0}
                        max={Math.max(0, selectedWallLimit - selectedMod.widthCm)}
                        onChange={(v) =>
                          onUpdateModule(selectedMod.id, { xCm: v }, false)
                        }
                      />
                      <div className="col-span-2">
                        <SliderStepperField
                          label="Yerden Kot (cm)"
                          value={selectedMod.elevationCm}
                          step={2}
                          min={0}
                          max={Math.min(
                            190,
                            Math.max(0, project.wallHeightCm - selectedMod.heightCm)
                          )}
                          onChange={(v) =>
                            onUpdateModule(
                              selectedMod.id,
                              { elevationCm: v },
                              false
                            )
                          }
                        />
                      </div>
                    </div>

                    {!selectedMod.standaloneAppliance && (
                      <>
                        <div>
                          <span className="mb-1 block text-[9px] font-semibold uppercase tracking-wider text-[#8C867C]">
                            Kapak Tipi &amp; Açılış
                          </span>
                          <div className="grid grid-cols-5 gap-1">
                            {DOOR_STYLES.map((ds) => {
                              const active =
                                (selectedMod.doorStyle ?? 'standard') === ds.id;
                              return (
                                <button
                                  key={ds.id}
                                  type="button"
                                  onClick={() =>
                                    onUpdateModule(
                                      selectedMod.id,
                                      {
                                        doorStyle: ds.id,
                                        doorCount:
                                          ds.id === 'open'
                                            ? 0
                                            : ds.id === 'left' ||
                                                ds.id === 'right'
                                              ? Math.max(
                                                  1,
                                                  Math.min(
                                                    1,
                                                    selectedMod.doorCount || 1
                                                  )
                                                )
                                              : Math.max(
                                                  1,
                                                  selectedMod.doorCount
                                                ),
                                      },
                                      false
                                    )
                                  }
                                  className={`rounded border py-1 text-[9px] font-semibold transition ${
                                    active
                                      ? 'border-[#D4A359] bg-[#D4A359] text-[#0C0C0B]'
                                      : 'border-[#252320] bg-[#0C0C0B] text-[#9C968C]'
                                  }`}
                                >
                                  {ds.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-1.5">
                          <MiniCounter
                            label="Kapak"
                            value={selectedMod.doorCount}
                            max={4}
                            onChange={(v) =>
                              onUpdateModule(
                                selectedMod.id,
                                {
                                  doorCount: v,
                                  doorStyle:
                                    v === 0
                                      ? 'open'
                                      : (selectedMod.doorStyle ?? 'standard') ===
                                          'open'
                                        ? 'standard'
                                        : selectedMod.doorStyle,
                                },
                                false
                              )
                            }
                          />
                          <MiniCounter
                            label="Çekmece"
                            value={selectedMod.drawerCount}
                            max={6}
                            onChange={(v) =>
                              onUpdateModule(
                                selectedMod.id,
                                { drawerCount: v },
                                false
                              )
                            }
                          />
                          <MiniCounter
                            label="İç Raf"
                            value={selectedMod.shelfCount}
                            max={8}
                            onChange={(v) =>
                              onUpdateModule(
                                selectedMod.id,
                                { shelfCount: v },
                                false
                              )
                            }
                          />
                          <MiniCounter
                            label="Dikey Bölme"
                            value={selectedMod.verticalDividers ?? 0}
                            max={2}
                            onChange={(v) =>
                              onUpdateModule(
                                selectedMod.id,
                                { verticalDividers: v },
                                false
                              )
                            }
                          />
                        </div>

                        {/* Handle Type / Orientation / Position / Color */}
                        <div className="rounded border border-[#252320] bg-[#0C0C0B] p-2 space-y-2">
                          <span className="block text-[9px] font-semibold uppercase tracking-wider text-[#D4A359]">
                            Kulp &amp; Yerleşim
                          </span>
                          <div className="grid grid-cols-2 gap-1">
                            {(
                              Object.keys(HANDLE_STYLE_LABELS) as HandleStyle[]
                            ).map((hs) => (
                              <button
                                key={hs}
                                type="button"
                                onClick={() =>
                                  onUpdateModule(
                                    selectedMod.id,
                                    { handleStyle: hs },
                                    false
                                  )
                                }
                                className={`rounded border py-1 text-[9px] font-semibold ${
                                  (selectedMod.handleStyle ?? 'bar_modern') ===
                                  hs
                                    ? 'border-[#D4A359] bg-[#D4A359]/15 text-[#D4A359]'
                                    : 'border-[#252320] bg-[#141312] text-[#8C867C]'
                                }`}
                              >
                                {HANDLE_STYLE_LABELS[hs]}
                              </button>
                            ))}
                          </div>

                          {(selectedMod.handleStyle ?? 'bar_modern') !==
                            'handleless' && (
                            <>
                              <div className="grid grid-cols-3 gap-1">
                                {(
                                  Object.keys(
                                    HANDLE_ORIENTATION_LABELS
                                  ) as HandleOrientation[]
                                ).map((ho) => (
                                  <button
                                    key={ho}
                                    type="button"
                                    onClick={() =>
                                      onUpdateModule(
                                        selectedMod.id,
                                        { handleOrientation: ho },
                                        false
                                      )
                                    }
                                    className={`rounded border py-1 text-[9px] font-semibold ${
                                      (selectedMod.handleOrientation ??
                                        'auto') === ho
                                        ? 'border-[#D4A359] bg-[#D4A359] text-[#0C0C0B]'
                                        : 'border-[#252320] bg-[#141312] text-[#8C867C]'
                                    }`}
                                  >
                                    {HANDLE_ORIENTATION_LABELS[ho]}
                                  </button>
                                ))}
                              </div>

                              <div className="grid grid-cols-4 gap-1">
                                {(
                                  Object.keys(
                                    HANDLE_POSITION_LABELS
                                  ) as HandlePosition[]
                                ).map((hp) => (
                                  <button
                                    key={hp}
                                    type="button"
                                    onClick={() =>
                                      onUpdateModule(
                                        selectedMod.id,
                                        { handlePosition: hp },
                                        false
                                      )
                                    }
                                    className={`rounded border py-1 text-[9px] font-semibold ${
                                      (selectedMod.handlePosition ?? 'auto') ===
                                      hp
                                        ? 'border-[#D4A359] bg-[#D4A359] text-[#0C0C0B]'
                                        : 'border-[#252320] bg-[#141312] text-[#8C867C]'
                                    }`}
                                  >
                                    {HANDLE_POSITION_LABELS[hp]}
                                  </button>
                                ))}
                              </div>

                              <div className="flex items-center justify-between pt-0.5">
                                <span className="text-[9px] text-[#8C867C]">
                                  Kulp Rengi
                                </span>
                                <div className="flex items-center gap-1">
                                  {(
                                    Object.keys(
                                      HANDLE_COLORS
                                    ) as HandleColorId[]
                                  ).map((hc) => (
                                    <button
                                      key={hc}
                                      type="button"
                                      onClick={() =>
                                        onUpdateModule(
                                          selectedMod.id,
                                          { handleColor: hc },
                                          false
                                        )
                                      }
                                      className={`rounded border px-1.5 py-0.5 text-[9px] font-semibold ${
                                        (selectedMod.handleColor ?? 'auto') ===
                                        hc
                                          ? 'border-[#D4A359] bg-[#D4A359]/15 text-[#D4A359]'
                                          : 'border-[#252320] bg-[#141312] text-[#8C867C]'
                                      }`}
                                    >
                                      {hc === 'auto'
                                        ? 'Oto'
                                        : HANDLE_COLORS[hc].label.split(' ')[0]}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            </>
                          )}
                        </div>

                        {project.category === 'mutfak' &&
                          selectedMod.zone === 'floor' &&
                          !selectedMod.isSink &&
                          !selectedMod.isCurvedEnd && (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateModule(
                                  selectedMod.id,
                                  { hasCooktop: !selectedMod.hasCooktop },
                                  false
                                )
                              }
                              className={`w-full inline-flex items-center justify-center gap-1.5 rounded border py-1.5 text-[11px] font-semibold transition ${
                                selectedMod.hasCooktop
                                  ? 'border-[#D4A359] bg-[#D4A359]/15 text-[#D4A359]'
                                  : 'border-[#252320] bg-[#0C0C0B] text-[#8C867C]'
                              }`}
                            >
                              <Flame className="h-3.5 w-3.5" />
                              Tezgah Üstü Cam Ocak:{' '}
                              {selectedMod.hasCooktop ? 'Var' : 'Yok'}
                            </button>
                          )}

                        {/* Module Door Color & Carcass Color */}
                        <div className="rounded border border-[#252320] bg-[#0C0C0B] p-2 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[9px] font-semibold uppercase tracking-wider text-[#8C867C]">
                              Kapak Rengi
                            </span>
                            <span className="font-mono text-[10px] text-[#D4A359]">
                              {CABINET_COLORS[selectedMod.color].label}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {COLOR_KEYS.map((c) => (
                              <button
                                key={c}
                                type="button"
                                title={CABINET_COLORS[c].label}
                                onClick={() =>
                                  onUpdateModule(
                                    selectedMod.id,
                                    { color: c },
                                    false
                                  )
                                }
                                className={`h-6 w-6 rounded-full border-2 transition ${
                                  selectedMod.color === c
                                    ? 'border-[#D4A359] scale-110'
                                    : 'border-[#2E2B27]'
                                }`}
                                style={{
                                  backgroundColor: CABINET_COLORS[c].fill,
                                }}
                              />
                            ))}
                          </div>

                          <div className="flex items-center justify-between pt-1 border-t border-[#1E1C19]">
                            <span className="text-[9px] font-semibold uppercase tracking-wider text-[#8C867C]">
                              Gövde Rengi
                            </span>
                            <span className="font-mono text-[10px] text-[#9C968C]">
                              {
                                CABINET_COLORS[
                                  selectedMod.carcassColor ??
                                    project.settings.carcassColor ??
                                    'white'
                                ].label
                              }
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {COLOR_KEYS.map((c) => {
                              const effCarcass =
                                selectedMod.carcassColor ??
                                project.settings.carcassColor ??
                                'white';
                              return (
                                <button
                                  key={c}
                                  type="button"
                                  title={`Gövde: ${CABINET_COLORS[c].label}`}
                                  onClick={() =>
                                    onUpdateModule(
                                      selectedMod.id,
                                      { carcassColor: c },
                                      false
                                    )
                                  }
                                  className={`h-5 w-5 rounded-full border-2 transition ${
                                    effCarcass === c
                                      ? 'border-[#D4A359] scale-110'
                                      : 'border-[#2E2B27]'
                                  }`}
                                  style={{
                                    backgroundColor: CABINET_COLORS[c].fill,
                                  }}
                                />
                              );
                            })}
                          </div>
                        </div>
                      </>
                    )}

                    <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-[#252320]">
                      <button
                        type="button"
                        onClick={() => onSnapModule(selectedMod.id, 'left')}
                        className="inline-flex items-center justify-center gap-1 rounded border border-[#252320] bg-[#0C0C0B] py-1.5 text-[10px] font-semibold text-[#D4A359] hover:border-[#D4A359]/60"
                      >
                        <AlignLeft className="h-3 w-3" />
                        Sola Yapıştır
                      </button>
                      <button
                        type="button"
                        onClick={() => onSnapModule(selectedMod.id, 'right')}
                        className="inline-flex items-center justify-center gap-1 rounded border border-[#252320] bg-[#0C0C0B] py-1.5 text-[10px] font-semibold text-[#D4A359] hover:border-[#D4A359]/60"
                      >
                        Sağa Yapıştır
                        <AlignRight className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="rounded border border-dashed border-[#2A2723] bg-[#0C0C0B] p-5 text-center text-xs text-[#8C867C]">
                    Düzenlemek için 3D sahnede bir dolap, kapı veya pencereye
                    dokunun.
                  </div>
                )}
              </>
            )}

            {/* 3. COLORS & ARCHITECTURAL SURFACES DRAWER */}
            {activeDrawer === 'colors' && (
              <div className="space-y-3">
                {/* Wall Cladding & Paint */}
                <div className="rounded border border-[#252320] bg-[#0C0C0B] p-2.5 space-y-2">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-[#D4A359]">
                    Ev Duvar Kaplaması &amp; Boya
                  </span>
                  <div className="grid grid-cols-2 gap-1">
                    {(Object.keys(WALL_STYLE_LABELS) as WallStyle[]).map(
                      (ws) => (
                        <button
                          key={ws}
                          type="button"
                          onClick={() => onUpdateSettings({ wallStyle: ws })}
                          className={`rounded-xs border px-2 py-1 text-left text-[10px] font-semibold transition ${
                            (project.settings.wallStyle ?? 'matte_paint') === ws
                              ? 'border-[#D4A359] bg-[#D4A359]/15 text-[#D4A359]'
                              : 'border-[#252320] bg-[#141312] text-[#9C968C]'
                          }`}
                        >
                          {WALL_STYLE_LABELS[ws]}
                        </button>
                      )
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {WALL_COLOR_PRESETS.map((wp) => (
                      <button
                        key={wp.hex}
                        type="button"
                        title={wp.label}
                        onClick={() => onUpdateSettings({ wallColor: wp.hex })}
                        className={`h-5 w-5 rounded-full border-2 transition ${
                          project.settings.wallColor?.toLowerCase() ===
                          wp.hex.toLowerCase()
                            ? 'border-[#D4A359] scale-110'
                            : 'border-[#3A3731]'
                        }`}
                        style={{ backgroundColor: wp.hex }}
                      />
                    ))}
                    <input
                      type="color"
                      aria-label="Özel duvar boyası"
                      value={project.settings.wallColor || '#EDEAE3'}
                      onChange={(e) =>
                        onUpdateSettings({ wallColor: e.target.value })
                      }
                      className="h-5 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                    />
                  </div>
                </div>

                {/* Floor Cladding (Wood / Marble / Ceramic / Concrete) & Paint Tint */}
                <div className="rounded border border-[#252320] bg-[#0C0C0B] p-2.5 space-y-2">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-[#D4A359]">
                    Zemin Kaplaması (Tahta / Mermer / Seramik)
                  </span>
                  <div className="grid grid-cols-2 gap-1">
                    {(Object.keys(FLOOR_STYLE_LABELS) as FloorStyle[]).map(
                      (fs) => (
                        <button
                          key={fs}
                          type="button"
                          onClick={() => onUpdateSettings({ floorStyle: fs })}
                          className={`rounded-xs border px-2 py-1 text-left text-[10px] font-semibold transition ${
                            project.settings.floorStyle === fs
                              ? 'border-[#D4A359] bg-[#D4A359]/15 text-[#D4A359]'
                              : 'border-[#252320] bg-[#141312] text-[#9C968C]'
                          }`}
                        >
                          {FLOOR_STYLE_LABELS[fs]}
                        </button>
                      )
                    )}
                  </div>
                  <div className="space-y-1 pt-1 border-t border-[#1E1C19]">
                    <span className="block text-[9px] text-[#8C867C]">
                      Zemin Ton / Boya Rengi
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {FLOOR_COLOR_PRESETS.map((fp) => {
                        const active =
                          (project.settings.floorColor ?? '').toLowerCase() ===
                          fp.hex.toLowerCase();
                        return fp.hex === '' ? (
                          <button
                            key="natural"
                            type="button"
                            onClick={() => onUpdateSettings({ floorColor: '' })}
                            className={`rounded border px-1.5 py-0.5 text-[9px] font-semibold ${
                              active
                                ? 'border-[#D4A359] bg-[#D4A359] text-[#0C0C0B]'
                                : 'border-[#252320] bg-[#141312] text-[#9C968C]'
                            }`}
                          >
                            Doğal
                          </button>
                        ) : (
                          <button
                            key={fp.hex}
                            type="button"
                            title={fp.label}
                            onClick={() =>
                              onUpdateSettings({ floorColor: fp.hex })
                            }
                            className={`h-5 w-5 rounded-full border-2 transition ${
                              active
                                ? 'border-[#D4A359] scale-110'
                                : 'border-[#3A3731]'
                            }`}
                            style={{ backgroundColor: fp.hex }}
                          />
                        );
                      })}
                      <input
                        type="color"
                        aria-label="Özel zemin rengi"
                        value={project.settings.floorColor || '#9C7852'}
                        onChange={(e) =>
                          onUpdateSettings({ floorColor: e.target.value })
                        }
                        className="h-5 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                      />
                    </div>
                  </div>
                </div>

                {/* Bulk Cabinet Colors */}
                <div className="rounded border border-[#252320] bg-[#0C0C0B] p-2.5 space-y-2">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-[#D4A359]">
                    Toplu Dolap Renkleri
                  </span>
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        ['all_doors', 'Tüm Kapak'],
                        ['floor_doors', 'Alt / Boy'],
                        ['wall_doors', 'Üst Dolap'],
                        ['carcass', 'Gövde'],
                        ['plinth', 'Baza'],
                      ] as const
                    ).map(([id, lbl]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setColorScope(id)}
                        className={`rounded border py-1 text-[9px] font-semibold ${
                          colorScope === id
                            ? 'border-[#D4A359] bg-[#D4A359]/15 text-[#D4A359]'
                            : 'border-[#252320] bg-[#141312] text-[#8C867C]'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {COLOR_KEYS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => {
                          onApplyBulkColor(colorScope, c);
                          onNotify?.(
                            `${CABINET_COLORS[c].label} rengi uygulandı.`
                          );
                        }}
                        className="flex items-center gap-1.5 rounded border border-[#252320] bg-[#141312] px-2 py-1 text-[10px] text-[#F3F1EC] hover:border-[#D4A359]"
                      >
                        <span
                          className="h-3.5 w-3.5 rounded-full border border-[#3A3731]"
                          style={{ backgroundColor: CABINET_COLORS[c].fill }}
                        />
                        {CABINET_COLORS[c].label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Countertop & Backsplash */}
                <div className="rounded border border-[#252320] bg-[#0C0C0B] p-2.5 space-y-2">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-[#D4A359]">
                    Tezgah &amp; Tezgah Arası
                  </span>
                  <div className="grid grid-cols-4 gap-1">
                    {(Object.keys(COUNTERTOP_COLORS) as CountertopColor[]).map(
                      (ct) => (
                        <button
                          key={ct}
                          type="button"
                          onClick={() =>
                            onUpdateSettings({ countertopColor: ct })
                          }
                          className={`rounded-xs border py-1 text-[9px] font-semibold transition ${
                            (project.settings.countertopColor ??
                              'anthracite') === ct
                              ? 'border-[#D4A359] bg-[#D4A359]/15 text-[#D4A359]'
                              : 'border-[#252320] bg-[#141312] text-[#8C867C]'
                          }`}
                        >
                          {COUNTERTOP_COLORS[ct].label}
                        </button>
                      )
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-1 pt-1">
                    {(
                      Object.keys(BACKSPLASH_STYLE_LABELS) as BacksplashStyle[]
                    ).map((bs) => (
                      <button
                        key={bs}
                        type="button"
                        onClick={() =>
                          onUpdateSettings({ backsplashStyle: bs })
                        }
                        className={`rounded-xs border px-2 py-1 text-left text-[9px] font-semibold transition ${
                          (project.settings.backsplashStyle ??
                            'match_countertop') === bs
                            ? 'border-[#D4A359] bg-[#D4A359]/15 text-[#D4A359]'
                            : 'border-[#252320] bg-[#141312] text-[#8C867C]'
                        }`}
                      >
                        {BACKSPLASH_STYLE_LABELS[bs]}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* 4. ROOM DIMENSIONS & SHAPE DRAWER */}
            {activeDrawer === 'room' && (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      ['I', 'Düz (I)'],
                      ['L', 'Köşe (L)'],
                      ['O', 'Oda (4D)'],
                    ] as const
                  ).map(([sh, lbl]) => (
                    <button
                      key={sh}
                      type="button"
                      onClick={() => onUpdateRoomLayout({ roomShape: sh })}
                      className={`flex items-center justify-center gap-1 rounded border py-1.5 text-[10px] font-semibold ${
                        shape === sh
                          ? 'border-[#D4A359] bg-[#D4A359]/15 text-[#D4A359]'
                          : 'border-[#252320] bg-[#0C0C0B] text-[#8C867C]'
                      }`}
                    >
                      <RoomShapeSvg shape={sh} className="h-3.5 w-3.5" />
                      {lbl}
                    </button>
                  ))}
                </div>

                <div className="rounded border border-[#252320] bg-[#0C0C0B] p-2.5 space-y-2.5">
                  <RoomSliderRow
                    label="Oda Genişliği (Duvar A)"
                    value={project.wallWidthCm}
                    min={120}
                    max={900}
                    step={5}
                    unit="cm"
                    onChange={(v) => onUpdateRoomLayout({ wallWidthCm: v })}
                  />
                  <RoomSliderRow
                    label={
                      shape === 'I'
                        ? 'Oda Derinliği / Alan'
                        : 'Oda Uzunluğu (Derinlik)'
                    }
                    value={project.sideWallWidthCm ?? 220}
                    min={120}
                    max={800}
                    step={5}
                    unit="cm"
                    onChange={(v) => onUpdateRoomLayout({ sideWallWidthCm: v })}
                  />
                  <RoomSliderRow
                    label="Tavan Yüksekliği"
                    value={project.wallHeightCm}
                    min={200}
                    max={400}
                    step={5}
                    unit="cm"
                    onChange={(v) => onUpdateRoomLayout({ wallHeightCm: v })}
                  />
                </div>

                {/* Doors & Windows Quick List */}
                <div className="rounded border border-[#252320] bg-[#0C0C0B] p-2.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-semibold text-[#9C968C]">
                      Kapı ({(project.doors ?? []).length}) &amp; Pencere (
                      {(project.windows ?? []).length})
                    </span>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={handleAddWindow}
                        className="rounded border border-[#5FA8E8]/40 bg-[#5FA8E8]/10 px-2 py-0.5 text-[10px] font-semibold text-[#9BD0FA]"
                      >
                        + Pencere
                      </button>
                      <button
                        type="button"
                        onClick={handleAddDoor}
                        className="rounded border border-[#D4A359]/45 bg-[#D4A359]/10 px-2 py-0.5 text-[10px] font-semibold text-[#D4A359]"
                      >
                        + Kapı
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {(project.doors ?? []).map((d, i) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => {
                          handleSelectDoor(d.id);
                          onChangeDrawer('inspector');
                        }}
                        className="rounded border border-[#252320] bg-[#141312] px-2 py-1 font-mono text-[10px] text-[#D4A359]"
                      >
                        Kapı {i + 1} • {d.wall}:{d.widthCm}
                      </button>
                    ))}
                    {(project.windows ?? []).map((w, i) => (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => {
                          handleSelectWindow(w.id);
                          onChangeDrawer('inspector');
                        }}
                        className="rounded border border-[#252320] bg-[#141312] px-2 py-1 font-mono text-[10px] text-[#9BD0FA]"
                      >
                        Pencere {i + 1} • {w.wall}:{w.widthCm}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* 5. CARPENTRY & SCENE SETTINGS DRAWER */}
            {activeDrawer === 'settings' && (
              <div className="space-y-2.5">
                <div className="rounded border border-[#252320] bg-[#0C0C0B] p-2.5 space-y-2">
                  <RoomSliderRow
                    label="Kapak & Çekmece Açıklığı"
                    value={Math.round(openRatio * 100)}
                    min={0}
                    max={100}
                    step={5}
                    unit="%"
                    onChange={(v) => onChangeOpenRatio(v / 100)}
                  />
                  <RoomSliderRow
                    label="Patlatma Mesafesi"
                    value={Math.round(explodeRatio * 100)}
                    min={0}
                    max={150}
                    step={5}
                    unit="%"
                    onChange={(v) => onChangeExplodeRatio(v / 100)}
                  />
                  <RoomSliderRow
                    label="Kapak Derz Boşluğu"
                    value={project.settings.doorGapMm}
                    min={1}
                    max={10}
                    step={1}
                    unit="mm"
                    onChange={(v) => onUpdateSettings({ doorGapMm: v })}
                  />
                  <RoomSliderRow
                    label="Baza Yüksekliği"
                    value={project.settings.plinthHeightCm}
                    min={5}
                    max={20}
                    step={1}
                    unit="cm"
                    onChange={(v) => onUpdateSettings({ plinthHeightCm: v })}
                  />
                </div>

                <div className="rounded border border-[#252320] bg-[#0C0C0B] p-2.5 space-y-1.5">
                  <span className="block text-[9px] font-semibold uppercase tracking-wider text-[#8C867C]">
                    Gövde Kalınlığı (mm)
                  </span>
                  <div className="grid grid-cols-3 gap-1">
                    {[16, 18, 22].map((mm) => (
                      <button
                        key={mm}
                        type="button"
                        onClick={() =>
                          onUpdateSettings({ boardThicknessMm: mm })
                        }
                        className={`rounded-xs py-1 font-mono text-[10px] font-bold ${
                          project.settings.boardThicknessMm === mm
                            ? 'bg-[#D4A359] text-[#0C0C0B]'
                            : 'bg-[#141312] text-[#8C867C]'
                        }`}
                      >
                        {mm} mm
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded border border-[#252320] bg-[#0C0C0B] p-2.5 space-y-1.5">
                  <span className="flex items-center gap-1 text-[9px] font-semibold uppercase tracking-wider text-[#8C867C]">
                    <SlidersHorizontal className="h-3 w-3" />
                    Sahne Görünüm Seçenekleri
                  </span>
                  <OptionalToggleRow
                    label="3D Ölçü Etiketleri"
                    checked={project.settings.showDimensions3D ?? false}
                    onToggle={() =>
                      onUpdateSettings({
                        showDimensions3D: !(
                          project.settings.showDimensions3D ?? false
                        ),
                      })
                    }
                  />
                  <OptionalToggleRow
                    label="Manyetik Oto-Yapışma"
                    checked={autoSnap}
                    onToggle={() => setAutoSnap((v) => !v)}
                  />
                  <OptionalToggleRow
                    label="Duvar Kılavuz Izgarası"
                    checked={project.settings.showWallGrid ?? true}
                    onToggle={() =>
                      onUpdateSettings({
                        showWallGrid: !(project.settings.showWallGrid ?? true),
                      })
                    }
                  />
                  <OptionalToggleRow
                    label="Tavan Tacı & Süpürgelik"
                    checked={project.settings.showCrownMolding ?? true}
                    onToggle={() =>
                      onUpdateSettings({
                        showCrownMolding: !(
                          project.settings.showCrownMolding ?? true
                        ),
                      })
                    }
                  />
                  <OptionalToggleRow
                    label="Kapı Geçiş / Açılış Alanı"
                    checked={project.settings.showDoorSwingArc ?? true}
                    onToggle={() =>
                      onUpdateSettings({
                        showDoorSwingArc: !(
                          project.settings.showDoorSwingArc ?? true
                        ),
                      })
                    }
                  />
                  <OptionalToggleRow
                    label="Tezgah Arası Alınlık"
                    checked={project.settings.showCountertopBacksplash ?? true}
                    onToggle={() =>
                      onUpdateSettings({
                        showCountertopBacksplash: !(
                          project.settings.showCountertopBacksplash ?? true
                        ),
                      })
                    }
                  />
                </div>

                <button
                  type="button"
                  onClick={onSnapAll}
                  className="w-full inline-flex items-center justify-center gap-1 rounded border border-[#D4A359]/40 bg-[#D4A359]/12 py-2 text-[11px] font-semibold text-[#D4A359]"
                >
                  <Magnet className="h-3.5 w-3.5" />
                  Tüm Dolapları Yapıştır
                </button>
              </div>
            )}
          </div>
        </aside>
      )}
    </div>
  );
}

function RoomSliderRow({
  label,
  value,
  min,
  max,
  step,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (v: number) => void;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] text-[#9C968C]">{label}</span>
        <div className="flex items-center gap-1">
          <input
            type="number"
            inputMode="numeric"
            min={min}
            max={max}
            value={value}
            onChange={(e) =>
              onChange(
                Math.max(min, Math.min(max, Number(e.target.value) || min))
              )
            }
            className="w-12 rounded border border-[#252320] bg-[#141312] px-1 py-0.5 text-right font-mono text-[11px] font-bold text-[#F3F1EC] tabular-nums outline-none focus:border-[#D4A359]"
          />
          <span className="font-mono text-[9px] text-[#8C867C]">{unit}</span>
        </div>
      </div>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={Math.max(min, Math.min(max, value))}
        onChange={(e) => onChange(Number(e.target.value))}
        className="cad-slider w-full"
      />
    </div>
  );
}

function OptionalToggleRow({
  label,
  checked,
  onToggle,
}: {
  label: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className="flex w-full items-center justify-between rounded border border-[#1E1C19] bg-[#141312] px-2 py-1 text-left transition hover:border-[#2E2B27]"
    >
      <span className="text-[10px] text-[#D0CAC0]">{label}</span>
      <span
        className={`rounded-xs px-1.5 py-0.5 font-mono text-[9px] font-bold ${
          checked
            ? 'bg-[#D4A359] text-[#0C0C0B]'
            : 'bg-[#252320] text-[#8C867C]'
        }`}
      >
        {checked ? 'AÇIK' : 'KAPALI'}
      </span>
    </button>
  );
}

function SliderStepperField({
  label,
  value,
  step,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  step: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="rounded border border-[#252320] bg-[#0C0C0B] p-1.5 space-y-1">
      <span className="block text-[9px] text-[#8C867C]">{label}</span>
      <div className="flex items-center justify-between gap-1">
        <button
          type="button"
          onClick={() => onChange(Math.max(min, value - step))}
          className="flex h-7 w-7 items-center justify-center rounded-xs bg-[#1A1815] text-[#F3F1EC] active:bg-[#D4A359] active:text-[#0C0C0B]"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <input
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          value={value}
          onChange={(e) =>
            onChange(
              Math.max(min, Math.min(max, Number(e.target.value) || min))
            )
          }
          className="w-11 bg-transparent text-center font-mono text-xs font-bold text-[#F3F1EC] tabular-nums outline-none"
        />
        <button
          type="button"
          onClick={() => onChange(Math.min(max, value + step))}
          className="flex h-7 w-7 items-center justify-center rounded-xs bg-[#1A1815] text-[#F3F1EC] active:bg-[#D4A359] active:text-[#0C0C0B]"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={Math.max(min, Math.min(max, value))}
        onChange={(e) => onChange(Number(e.target.value))}
        className="cad-slider w-full"
      />
    </div>
  );
}

function MiniCounter({
  label,
  value,
  max,
  onChange,
}: {
  label: string;
  value: number;
  max: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="flex items-center justify-between rounded border border-[#252320] bg-[#0C0C0B] px-2 py-1">
      <div>
        <span className="block text-[9px] text-[#8C867C]">{label}</span>
        <span className="font-mono text-xs font-bold text-[#F3F1EC] tabular-nums">
          {value}
        </span>
      </div>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onChange(Math.max(0, value - 1))}
          className="h-5 w-5 rounded-xs bg-[#1A1815] text-xs font-bold text-[#9C968C]"
        >
          -
        </button>
        <button
          type="button"
          onClick={() => onChange(Math.min(max, value + 1))}
          className="h-5 w-5 rounded-xs bg-[#1A1815] text-xs font-bold text-[#D4A359]"
        >
          +
        </button>
      </div>
    </div>
  );
}
