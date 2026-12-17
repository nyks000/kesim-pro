import {
  AlignLeft,
  AlignRight,
  Copy,
  DoorClosed,
  Flame,
  Magnet,
  Minus,
  Plus,
  RotateCw,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  CABINET_COLORS,
  CATEGORY_MAP,
  COUNTERTOP_COLORS,
  FLOOR_STYLE_LABELS,
  MODULE_TEMPLATES,
  ROOM_DOOR_COLORS,
  WALL_COLOR_PRESETS,
} from '../data/presets';
import {
  getActiveWalls,
  getModuleWall,
  getWallLengthCm,
} from '../engine/cabinet3d';
import type {
  CabinetColor,
  CabinetModule,
  CountertopColor,
  DoorStyle,
  DoorSwing,
  FloorStyle,
  ModuleTemplate,
  PerimeterWallId,
  Project,
  ProjectSettings,
  RoomDoor,
  RoomDoorColor,
  RoomShape,
  WallId,
} from '../types/furniture';
import {
  DoorBlueprintSvg,
  ModuleBlueprintSvg,
  RoomShapeSvg,
} from './CadIcons';
import { Scene3DView } from './Scene3DView';

interface DesignScreenProps {
  project: Project;
  onUpdateRoomLayout: (patch: {
    roomShape?: RoomShape;
    wallWidthCm?: number;
    sideWallWidthCm?: number;
    wallHeightCm?: number;
  }) => void;
  onUpdateSettings: (patch: Partial<ProjectSettings>) => void;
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
  onNotify?: (msg: string) => void;
}

const COLOR_KEYS: CabinetColor[] = [
  'oak',
  'sage',
  'cream',
  'anthracite',
  'walnut',
  'white',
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

export function DesignScreen({
  project,
  onUpdateRoomLayout,
  onUpdateSettings,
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
  onNotify,
}: DesignScreenProps) {
  const [selectedId, setSelectedId] = useState<string | null>(
    () => project.modules[0]?.id ?? null
  );
  const [selectedDoorId, setSelectedDoorId] = useState<string | null>(null);
  const [autoSnap, setAutoSnap] = useState(true);
  const [openRatio, setOpenRatio] = useState(0);
  const [explodeRatio, setExplodeRatio] = useState(0);
  const [roomTab, setRoomTab] = useState<'room' | 'settings'>('room');
  const [targetWall, setTargetWall] = useState<WallId>('A');
  const [libFilter, setLibFilter] = useState<'all' | 'floor' | 'wall' | 'tall'>(
    'all'
  );
  const [mobileDock, setMobileDock] = useState<'library' | 'inspector' | 'room'>(
    'inspector'
  );

  useEffect(() => {
    if (selectedDoorId && !(project.doors ?? []).some((d) => d.id === selectedDoorId)) {
      setSelectedDoorId(null);
    }
    if (!selectedDoorId && !project.modules.some((m) => m.id === selectedId)) {
      setSelectedId(project.modules[0]?.id ?? null);
    }
  }, [project.id, project.modules, project.doors, selectedId, selectedDoorId]);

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
  const selectedMod = selectedDoor
    ? null
    : (project.modules.find((m) => m.id === selectedId) ?? null);
  const templates = MODULE_TEMPLATES.filter((t) => {
    if (t.category !== project.category) return false;
    if (libFilter === 'all') return true;
    return t.zone === libFilter;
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

  const floorEndA = project.modules
    .filter((m) => getModuleWall(m) === 'A' && m.zone !== 'wall')
    .reduce((max, m) => Math.max(max, m.xCm + m.widthCm), 0);

  const handleSelectModule = (id: string) => {
    setSelectedDoorId(null);
    setSelectedId(id);
  };

  const handleSelectDoor = (id: string) => {
    setSelectedDoorId(id);
  };

  const handleAdd = (tpl: ModuleTemplate) => {
    const added = onAddModule(tpl, activeWallForNew);
    if (added) {
      setSelectedDoorId(null);
      setSelectedId(added.id);
      setMobileDock('inspector');
    } else {
      onNotify?.('Seçili duvarda çakışmasız boş yer kalmadı.');
    }
  };

  const handleAddDoor = () => {
    const preferred: PerimeterWallId =
      activeWallForNew === 'island' ? 'C' : activeWallForNew;
    const added = onAddDoor(
      activePerimeterWalls.includes(preferred) ? preferred : activePerimeterWalls[0]
    );
    if (added) {
      setSelectedDoorId(added.id);
      setMobileDock('inspector');
    } else {
      onNotify?.('Aktif duvarlarda oda kapısı için 90 cm çakışmasız yer kalmadı.');
    }
  };

  const wallLabelShort = (w: WallId) => (w === 'island' ? 'Ada' : w);

  const libraryPanel = (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center justify-between gap-1">
        <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#9C968C]">
          MODÜL KÜTÜPHANESİ
        </span>
        {hasMultiWalls && (
          <div className="inline-flex flex-wrap rounded border border-[#2A2723] bg-[#0C0C0B] p-0.5 text-[10px]">
            {activeWalls.map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setTargetWall(w)}
                className={`rounded-xs px-1.5 py-0.5 font-mono font-bold ${
                  activeWallForNew === w
                    ? 'bg-[#D4A359] text-[#0C0C0B]'
                    : 'text-[#8C867C]'
                }`}
              >
                +{wallLabelShort(w)}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Zone Filter Pills */}
      <div className="grid grid-cols-4 gap-1">
        {(
          [
            ['all', 'Tümü'],
            ['floor', 'Alt'],
            ['wall', 'Üst'],
            ['tall', 'Boy/Cihaz'],
          ] as const
        ).map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            onClick={() => setLibFilter(k)}
            className={`rounded border py-1 text-[10px] font-semibold transition ${
              libFilter === k
                ? 'border-[#D4A359] bg-[#D4A359]/15 text-[#D4A359]'
                : 'border-[#252320] bg-[#0C0C0B] text-[#8C867C]'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      {/* Blueprint Grid */}
      <div className="grid grid-cols-2 md:grid-cols-1 gap-1.5">
        {templates.map((tpl) => (
          <button
            key={tpl.id}
            type="button"
            onClick={() => handleAdd(tpl)}
            className="group flex items-center gap-2 rounded border border-[#252320] bg-[#0C0C0B] p-2 text-left transition hover:border-[#D4A359]/70 hover:bg-[#191715]"
          >
            <div className="shrink-0 rounded border border-[#252320] bg-[#141312] p-1 text-[#D4A359]">
              <ModuleBlueprintSvg item={tpl} className="h-7 w-7" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[11px] font-semibold text-[#F3F1EC]">
                {tpl.shortLabel}
              </div>
              <div className="font-mono text-[9px] text-[#8C867C] tabular-nums">
                {tpl.widthCm}×{tpl.heightCm}×{tpl.depthCm}
                {tpl.standaloneAppliance ? ' • CİHAZ' : ''}
              </div>
            </div>
            <Plus className="h-3.5 w-3.5 shrink-0 text-[#6E6961] group-hover:text-[#D4A359]" />
          </button>
        ))}
      </div>
    </div>
  );

  const roomPanel = (
    <div className="space-y-2.5">
      {/* Header + Room / Settings Subtabs */}
      <div className="flex items-center justify-between gap-1.5">
        <div className="grid flex-1 grid-cols-2 rounded border border-[#252320] bg-[#0C0C0B] p-0.5 text-[10px]">
          <button
            type="button"
            onClick={() => setRoomTab('room')}
            className={`rounded-xs py-1 font-bold transition ${
              roomTab === 'room'
                ? 'bg-[#D4A359] text-[#0C0C0B]'
                : 'text-[#8C867C] hover:text-[#F3F1EC]'
            }`}
          >
            Oda &amp; Kapı
          </button>
          <button
            type="button"
            onClick={() => setRoomTab('settings')}
            className={`inline-flex items-center justify-center gap-1 rounded-xs py-1 font-bold transition ${
              roomTab === 'settings'
                ? 'bg-[#D4A359] text-[#0C0C0B]'
                : 'text-[#8C867C] hover:text-[#F3F1EC]'
            }`}
          >
            <SlidersHorizontal className="h-3 w-3" />
            Ayarlar
          </button>
        </div>
        <span className="font-mono text-[10px] text-[#D4A359] tabular-nums shrink-0">
          {floorEndA}/{project.wallWidthCm}
        </span>
      </div>

      {roomTab === 'room' ? (
        <>
          {/* Room Shape I vs L vs O */}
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

          {/* Room Size Sliders (Genişlik, Uzunluk/Derinlik, Tavan) */}
          <div className="rounded border border-[#252320] bg-[#0C0C0B] p-2 space-y-2">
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

          {/* Oda Kapıları Section */}
          <div className="rounded border border-[#252320] bg-[#0C0C0B] p-2 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[9px] font-semibold uppercase tracking-wider text-[#8C867C]">
                Oda Kapıları ({(project.doors ?? []).length})
              </span>
              <button
                type="button"
                onClick={handleAddDoor}
                className="inline-flex items-center gap-1 rounded border border-[#D4A359]/50 bg-[#D4A359]/12 px-2 py-0.5 text-[10px] font-semibold text-[#D4A359] hover:bg-[#D4A359]/22"
              >
                <DoorClosed className="h-3 w-3" />
                + Oda Kapısı
              </button>
            </div>
            {(project.doors ?? []).length > 0 ? (
              <div className="flex flex-wrap gap-1">
                {(project.doors ?? []).map((d, i) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => handleSelectDoor(d.id)}
                    className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                      d.id === selectedDoorId
                        ? 'border-[#D4A359] bg-[#D4A359] text-[#0C0C0B]'
                        : 'border-[#252320] bg-[#141312] text-[#D0CAC0]'
                    }`}
                  >
                    Kapı {i + 1} • {d.wall}:{d.widthCm}
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-[10px] text-[#6E6961]">
                Odaya giriş kapısı ekleyip duvar üzerinde sürükleyebilirsin.
              </p>
            )}
          </div>

          {/* Wall Color & Floor Texture */}
          <div className="rounded border border-[#252320] bg-[#0C0C0B] p-2 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[9px] font-semibold uppercase tracking-wider text-[#8C867C]">
                Duvar Rengi
              </span>
              <div className="flex items-center gap-1">
                {WALL_COLOR_PRESETS.map((wp) => (
                  <button
                    key={wp.hex}
                    type="button"
                    title={wp.label}
                    onClick={() => onUpdateSettings({ wallColor: wp.hex })}
                    className={`h-4 w-4 rounded-full border transition ${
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
                  aria-label="Duvar rengi seç"
                  value={project.settings.wallColor || '#2A2723'}
                  onChange={(e) => onUpdateSettings({ wallColor: e.target.value })}
                  className="h-4 w-5 cursor-pointer rounded border-0 bg-transparent p-0"
                />
              </div>
            </div>

            <div>
              <span className="block text-[9px] font-semibold uppercase tracking-wider text-[#8C867C] mb-1">
                Zemin Dokusu
              </span>
              <div className="grid grid-cols-2 gap-1">
                {(Object.keys(FLOOR_STYLE_LABELS) as FloorStyle[]).map((fs) => (
                  <button
                    key={fs}
                    type="button"
                    onClick={() => onUpdateSettings({ floorStyle: fs })}
                    className={`rounded-xs py-1 text-[9px] font-semibold border transition ${
                      project.settings.floorStyle === fs
                        ? 'border-[#D4A359] bg-[#D4A359]/15 text-[#D4A359]'
                        : 'border-[#252320] bg-[#141312] text-[#8C867C]'
                    }`}
                  >
                    {FLOOR_STYLE_LABELS[fs]}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </>
      ) : (
        /* Slider'lı & Opsiyonel Ayarlar Sekmesi */
        <div className="space-y-2">
          <div className="rounded border border-[#252320] bg-[#0C0C0B] p-2 space-y-2">
            <RoomSliderRow
              label="Kapak & Çekmece Açıklığı"
              value={Math.round(openRatio * 100)}
              min={0}
              max={100}
              step={5}
              unit="%"
              onChange={(v) => setOpenRatio(v / 100)}
            />
            <RoomSliderRow
              label="Patlatma Mesafesi"
              value={Math.round(explodeRatio * 100)}
              min={0}
              max={150}
              step={5}
              unit="%"
              onChange={(v) => setExplodeRatio(v / 100)}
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

          <div className="rounded border border-[#252320] bg-[#0C0C0B] p-2 space-y-2">
            <div>
              <span className="block text-[9px] font-semibold uppercase tracking-wider text-[#8C867C] mb-1">
                Gövde Kalınlığı (mm)
              </span>
              <div className="grid grid-cols-3 gap-1">
                {[16, 18, 22].map((mm) => (
                  <button
                    key={mm}
                    type="button"
                    onClick={() => onUpdateSettings({ boardThicknessMm: mm })}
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

            <div>
              <span className="block text-[9px] font-semibold uppercase tracking-wider text-[#8C867C] mb-1">
                Tezgah Rengi
              </span>
              <div className="grid grid-cols-4 gap-1">
                {(Object.keys(COUNTERTOP_COLORS) as CountertopColor[]).map(
                  (ct) => (
                    <button
                      key={ct}
                      type="button"
                      onClick={() => onUpdateSettings({ countertopColor: ct })}
                      className={`rounded-xs border py-1 text-[9px] font-semibold transition ${
                        (project.settings.countertopColor ?? 'anthracite') === ct
                          ? 'border-[#D4A359] bg-[#D4A359]/15 text-[#D4A359]'
                          : 'border-[#252320] bg-[#141312] text-[#8C867C]'
                      }`}
                    >
                      {COUNTERTOP_COLORS[ct].label}
                    </button>
                  )
                )}
              </div>
            </div>
          </div>

          <div className="rounded border border-[#252320] bg-[#0C0C0B] p-2 space-y-1.5">
            <span className="block text-[9px] font-semibold uppercase tracking-wider text-[#8C867C]">
              Opsiyonel Sahne Ayarları
            </span>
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
                  showCrownMolding: !(project.settings.showCrownMolding ?? true),
                })
              }
            />
            <OptionalToggleRow
              label="Kapı Geçiş / Açılış Alanı"
              checked={project.settings.showDoorSwingArc ?? true}
              onToggle={() =>
                onUpdateSettings({
                  showDoorSwingArc: !(project.settings.showDoorSwingArc ?? true),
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
            className="w-full inline-flex items-center justify-center gap-1 rounded border border-[#D4A359]/40 bg-[#D4A359]/12 py-1.5 text-[11px] font-semibold text-[#D4A359]"
          >
            <Magnet className="h-3.5 w-3.5" />
            Tüm Dolapları Yapıştır
          </button>
        </div>
      )}
    </div>
  );

  const inspectorPanel = (
    <div className="space-y-2.5">
      {/* Module & Door Quick Selector Chips */}
      {(project.modules.length > 0 || (project.doors ?? []).length > 0) && (
        <div className="flex gap-1 overflow-x-auto no-scrollbar pb-0.5">
          {(project.doors ?? []).map((d, idx) => (
            <button
              key={d.id}
              type="button"
              onClick={() => handleSelectDoor(d.id)}
              className={`shrink-0 rounded border px-2 py-1 font-mono text-[10px] font-semibold tabular-nums transition ${
                d.id === selectedDoorId
                  ? 'border-[#D4A359] bg-[#D4A359]/20 text-[#D4A359]'
                  : 'border-[#252320] bg-[#0C0C0B] text-[#B89D6A]'
              }`}
            >
              Kapı {idx + 1} {d.wall}:{d.widthCm}
            </button>
          ))}
          {project.modules.map((m, idx) => {
            const active = !selectedDoor && m.id === selectedId;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => handleSelectModule(m.id)}
                className={`shrink-0 rounded border px-2 py-1 font-mono text-[10px] font-semibold tabular-nums transition ${
                  active
                    ? 'border-[#D4A359] bg-[#D4A359]/15 text-[#D4A359]'
                    : 'border-[#252320] bg-[#0C0C0B] text-[#8C867C]'
                }`}
              >
                #{idx + 1} {hasMultiWalls ? `${wallLabelShort(getModuleWall(m))}:` : ''}
                {m.widthCm}
              </button>
            );
          })}
        </div>
      )}

      {selectedDoor ? (
        <div className="space-y-2.5">
          <div className="flex items-start justify-between gap-2 border-b border-[#252320] pb-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="shrink-0 rounded border border-[#252320] bg-[#0C0C0B] p-1 text-[#D4A359]">
                <DoorBlueprintSvg swing={selectedDoor.swing} className="h-8 w-8" />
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
              }}
              className="rounded border border-[#252320] bg-[#0C0C0B] p-1.5 text-red-400 hover:bg-red-500/15"
              title="Kapıyı Sil"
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
                    const ok = onUpdateDoor(selectedDoor.id, { wall: wId });
                    if (!ok) {
                      onNotify?.(`Duvar ${wId} üzerinde kapı için boş yer yok.`);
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

          <div className="grid grid-cols-1 gap-1.5">
            <SliderStepperField
              label="Kapı Genişliği (cm)"
              value={selectedDoor.widthCm}
              step={5}
              min={70}
              max={160}
              onChange={(v) => {
                const ok = onUpdateDoor(selectedDoor.id, { widthCm: v });
                if (!ok) {
                  onNotify?.('Kapı genişliği yan dolaplarla çakışıyor.');
                }
              }}
            />
            <SliderStepperField
              label="Kapı Yüksekliği (cm)"
              value={selectedDoor.heightCm}
              step={5}
              min={190}
              max={Math.max(190, Math.min(250, project.wallHeightCm))}
              onChange={(v) => onUpdateDoor(selectedDoor.id, { heightCm: v })}
            />
            <SliderStepperField
              label="Duvar Konumu X (cm)"
              value={selectedDoor.xCm}
              step={5}
              min={0}
              max={Math.max(0, selectedDoorWallLimit - selectedDoor.widthCm)}
              onChange={(v) => onMoveDoor(selectedDoor.id, v, selectedDoor.wall)}
            />
          </div>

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
                    const ok = onUpdateDoor(selectedDoor.id, { swing: sw.id });
                    if (!ok) {
                      onNotify?.('Bu yönde açılış yan dolapla çakışıyor.');
                    }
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
              {(Object.keys(ROOM_DOOR_COLORS) as RoomDoorColor[]).map((dc) => (
                <button
                  key={dc}
                  type="button"
                  title={ROOM_DOOR_COLORS[dc].label}
                  onClick={() => onUpdateDoor(selectedDoor.id, { color: dc })}
                  className={`h-5 w-5 rounded-full border-2 transition ${
                    selectedDoor.color === dc
                      ? 'border-[#D4A359] scale-110'
                      : 'border-[#2E2B27]'
                  }`}
                  style={{ backgroundColor: ROOM_DOOR_COLORS[dc].leafHex }}
                />
              ))}
            </div>
          </div>
        </div>
      ) : selectedMod ? (
        <div className="space-y-2.5">
          {/* Header with Live Blueprint Icon */}
          <div className="flex items-start justify-between gap-2 border-b border-[#252320] pb-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="shrink-0 rounded border border-[#252320] bg-[#0C0C0B] p-1 text-[#D4A359]">
                <ModuleBlueprintSvg item={selectedMod} className="h-8 w-8" />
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

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const dup = onDuplicateModule(selectedMod.id);
                  if (dup) setSelectedId(dup.id);
                  else onNotify?.('Kopya için çakışmasız boş yer bulunamadı.');
                }}
                className="rounded border border-[#252320] bg-[#0C0C0B] p-1.5 text-[#9C968C] hover:text-[#F3F1EC]"
                title="Kopyala"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onDeleteModule(selectedMod.id)}
                className="rounded border border-[#252320] bg-[#0C0C0B] p-1.5 text-red-400 hover:bg-red-500/15"
                title="Sil"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Wall / Island Transfer */}
          {hasMultiWalls && (
            <div className="flex flex-wrap gap-1">
              {activeWalls.map((wId) => (
                <button
                  key={wId}
                  type="button"
                  onClick={() =>
                    onUpdateModule(selectedMod.id, { wall: wId }, false)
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

          {/* Island Z & 90° Rotate Controls */}
          {selectedWall === 'island' && (
            <div className="grid grid-cols-2 gap-1.5">
              <SliderStepperField
                label="Ada Konum Z (cm)"
                value={
                  selectedMod.zCm ??
                  Math.round(
                    ((project.sideWallWidthCm ?? 220) - selectedMod.depthCm) / 2
                  )
                }
                step={5}
                min={0}
                max={Math.max(
                  0,
                  (project.sideWallWidthCm ?? 220) - selectedMod.depthCm
                )}
                onChange={(v) =>
                  onUpdateModule(selectedMod.id, { zCm: v }, false)
                }
              />
              <button
                type="button"
                onClick={() => {
                  const nextDeg = (((selectedMod.islandRotationDeg ?? 0) + 90) %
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

          {/* Dimensions */}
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
                max={Math.min(190, Math.max(0, project.wallHeightCm - selectedMod.heightCm))}
                onChange={(v) =>
                  onUpdateModule(selectedMod.id, { elevationCm: v }, false)
                }
              />
            </div>
          </div>

          {/* Carpentry Interior & Door Controls (hidden for standalone appliances) */}
          {!selectedMod.standaloneAppliance && (
            <>
              {/* Door Style */}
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
                                  : ds.id === 'left' || ds.id === 'right'
                                    ? Math.max(1, Math.min(1, selectedMod.doorCount || 1))
                                    : Math.max(1, selectedMod.doorCount),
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

              {/* Counts */}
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
                            : (selectedMod.doorStyle ?? 'standard') === 'open'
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
                    onUpdateModule(selectedMod.id, { drawerCount: v }, false)
                  }
                />
                <MiniCounter
                  label="İç Raf"
                  value={selectedMod.shelfCount}
                  max={8}
                  onChange={(v) =>
                    onUpdateModule(selectedMod.id, { shelfCount: v }, false)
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

              {/* Cooktop toggle for mutfak floor cabinets */}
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

              {/* Color Swatches */}
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#252320]">
                <div className="flex items-center gap-1.5">
                  {COLOR_KEYS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      title={CABINET_COLORS[c].label}
                      onClick={() =>
                        onUpdateModule(selectedMod.id, { color: c }, false)
                      }
                      className={`h-5 w-5 rounded-full border-2 transition ${
                        selectedMod.color === c
                          ? 'border-[#D4A359] scale-110'
                          : 'border-[#2E2B27]'
                      }`}
                      style={{ backgroundColor: CABINET_COLORS[c].fill }}
                    />
                  ))}
                </div>
                <span className="font-mono text-[10px] text-[#9C968C]">
                  {CABINET_COLORS[selectedMod.color].label}
                </span>
              </div>
            </>
          )}

          {/* Neighbor Snap Buttons */}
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
          Modül seçin veya kütüphaneden ekleyin.
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop 3-Pane Industrial CAD Studio */}
      <div className="hidden md:grid h-full min-h-0 grid-rows-[minmax(0,1fr)] grid-cols-[260px_1fr_290px] gap-2.5">
        <aside className="flex min-h-0 flex-col gap-3 overflow-y-auto rounded-md border border-[#252320] bg-[#141312] p-2.5">
          {roomPanel}
          <div className="border-t border-[#252320] pt-2.5">{libraryPanel}</div>
        </aside>

        <section className="min-w-0 min-h-0 h-full">
          <Scene3DView
            project={project}
            selectedModuleId={selectedDoor ? null : selectedId}
            onSelectModule={handleSelectModule}
            onMoveModule={(id, x, opts) =>
              onMoveModule(id, x, { ...opts, magnetic: autoSnap })
            }
            selectedDoorId={selectedDoorId}
            onSelectDoor={handleSelectDoor}
            onMoveDoor={onMoveDoor}
            openRatio={openRatio}
            onChangeOpenRatio={setOpenRatio}
            explodeRatio={explodeRatio}
            onChangeExplodeRatio={setExplodeRatio}
            onSnapAll={onSnapAll}
            onUpdateSettings={onUpdateSettings}
            fullHeight
          />
        </section>

        <aside className="min-h-0 overflow-y-auto rounded-md border border-[#252320] bg-[#141312] p-2.5">
          {inspectorPanel}
        </aside>
      </div>

      {/* Mobile / Narrow Viewport CAD Layout */}
      <div className="md:hidden space-y-2.5 pb-28">
        <Scene3DView
          project={project}
          selectedModuleId={selectedDoor ? null : selectedId}
          onSelectModule={(id) => {
            handleSelectModule(id);
            setMobileDock('inspector');
          }}
          onMoveModule={(id, x, opts) =>
            onMoveModule(id, x, { ...opts, magnetic: autoSnap })
          }
          selectedDoorId={selectedDoorId}
          onSelectDoor={(id) => {
            handleSelectDoor(id);
            setMobileDock('inspector');
          }}
          onMoveDoor={onMoveDoor}
          openRatio={openRatio}
          onChangeOpenRatio={setOpenRatio}
          explodeRatio={explodeRatio}
          onChangeExplodeRatio={setExplodeRatio}
          onSnapAll={onSnapAll}
          onUpdateSettings={onUpdateSettings}
        />

        {/* Mobile Dock Switcher */}
        <div className="grid grid-cols-3 gap-1 rounded-md border border-[#252320] bg-[#141312] p-1">
          {(
            [
              ['inspector', 'Seçili Modül'],
              ['library', `+ Modül (${CATEGORY_MAP[project.category].label})`],
              ['room', 'Oda & Ayar'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setMobileDock(id)}
              className={`min-h-[38px] rounded-xs px-1 py-1.5 text-[11px] font-semibold transition ${
                mobileDock === id
                  ? 'bg-[#D4A359] text-[#0C0C0B]'
                  : 'text-[#9C968C]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="rounded-md border border-[#252320] bg-[#141312] p-3">
          {mobileDock === 'inspector' && inspectorPanel}
          {mobileDock === 'library' && libraryPanel}
          {mobileDock === 'room' && roomPanel}
        </div>
      </div>
    </>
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
              onChange(Math.max(min, Math.min(max, Number(e.target.value) || min)))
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
            onChange(Math.max(min, Math.min(max, Number(e.target.value) || min)))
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
