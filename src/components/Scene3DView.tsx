import { OrbitControls } from '@react-three/drei';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import {
  Box,
  DoorOpen,
  Expand,
  Layers,
  Magnet,
  Sparkles,
  Sun,
} from 'lucide-react';
import {
  Component,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import {
  CABINET_COLORS,
  CATEGORY_MAP,
  COUNTERTOP_COLORS,
  HANDLE_COLORS,
  ROOM_DOOR_COLORS,
  WALL_COLOR_PRESETS,
} from '../data/presets';
import {
  buildCabinet3DGeometry,
  getActiveWalls,
  getModuleWall,
  getModuleWorldTransform,
  getRoomDoorWorldTransform,
  getRoomWindowWorldTransform,
  type CabinetBoxPart,
  type DoorPart3D,
  type DrawerPart3D,
  type OvenNiche3D,
} from '../engine/cabinet3d';
import type {
  BacksplashStyle,
  CabinetModule,
  FloorStyle,
  PerimeterWallId,
  Project,
  ProjectSettings,
  RoomDoor,
  RoomShape,
  RoomWindow,
  WallId,
  WallStyle,
} from '../types/furniture';
import { ElevationView } from './ElevationView';
import {
  createBacksplashTexture,
  createDimensionLabelTexture,
  createFloorTexture,
  createWallTexture,
  createWindowSkyTexture,
  createWoodGrainTexture,
} from './roomTextures';

export type LightingMode = 'workshop' | 'showroom';
export type CameraPreset = 'angle' | 'front' | 'corner' | 'top';

interface Scene3DViewProps {
  project: Project;
  selectedModuleId: string | null;
  onSelectModule: (id: string) => void;
  onMoveModule: (
    moduleId: string,
    rawXCm: number,
    opts?: { wall?: WallId; zCm?: number }
  ) => number | null;
  selectedDoorId?: string | null;
  onSelectDoor?: (id: string) => void;
  onMoveDoor?: (
    doorId: string,
    rawXCm: number,
    wall?: PerimeterWallId
  ) => number | null;
  selectedWindowId?: string | null;
  onSelectWindow?: (id: string) => void;
  onMoveWindow?: (
    winId: string,
    rawXCm: number,
    wall?: PerimeterWallId
  ) => number | null;
  openRatio?: number;
  onChangeOpenRatio?: (ratio: number) => void;
  explodeRatio?: number;
  onChangeExplodeRatio?: (ratio: number) => void;
  onSnapAll: () => void;
  onUpdateSettings?: (patch: Partial<ProjectSettings>) => void;
  fullHeight?: boolean;
  hideToolbar?: boolean;
  presentationMode?: boolean;
  showDimensions3D?: boolean;
  surfaceMode?: '3d' | '2d';
  onChangeSurfaceMode?: (mode: '3d' | '2d') => void;
  lightingMode?: LightingMode;
  onChangeLightingMode?: (mode: LightingMode) => void;
  cameraPreset?: CameraPreset;
  presetSeq?: number;
  onRegisterCapture?: (fn: (() => string | null) | null) => void;
}

interface DragSession {
  kind: 'module' | 'door' | 'window';
  targetId: string;
  wall: WallId;
  startWall: WallId;
  widthCm: number;
  depthM: number;
  midY: number;
  isTouch: boolean;
  startClientX: number;
  startClientY: number;
  startXCm: number;
  startZCm: number;
  startHitCoord: number;
  startRoomZ: number;
  hasDragged: boolean;
  lockedTapOnly?: boolean;
  savedCamPos: THREE.Vector3 | null;
  savedTarget: THREE.Vector3 | null;
}

class WebGLErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

export function Scene3DView({
  project,
  selectedModuleId,
  onSelectModule,
  onMoveModule,
  selectedDoorId = null,
  onSelectDoor,
  onMoveDoor,
  selectedWindowId = null,
  onSelectWindow,
  onMoveWindow,
  openRatio: controlledOpenRatio,
  onChangeOpenRatio,
  explodeRatio: controlledExplodeRatio,
  onChangeExplodeRatio,
  onSnapAll,
  onUpdateSettings,
  fullHeight = false,
  hideToolbar = false,
  presentationMode = false,
  showDimensions3D,
  surfaceMode: controlledSurfaceMode,
  onChangeSurfaceMode,
  lightingMode: controlledLightingMode,
  onChangeLightingMode,
  cameraPreset: controlledCameraPreset,
  presetSeq: controlledPresetSeq,
  onRegisterCapture,
}: Scene3DViewProps) {
  const [internalSurfaceMode, setInternalSurfaceMode] = useState<'3d' | '2d'>('3d');
  const [internalLightingMode, setInternalLightingMode] =
    useState<LightingMode>('workshop');
  const [internalOpenRatio, setInternalOpenRatio] = useState(0);
  const [internalExplodeRatio, setInternalExplodeRatio] = useState(0);
  const surfaceMode = controlledSurfaceMode ?? internalSurfaceMode;
  const setSurfaceMode = onChangeSurfaceMode ?? setInternalSurfaceMode;
  const lightingMode = controlledLightingMode ?? internalLightingMode;
  const setLightingMode = onChangeLightingMode ?? setInternalLightingMode;
  const openRatio = controlledOpenRatio ?? internalOpenRatio;
  const setOpenRatio = onChangeOpenRatio ?? setInternalOpenRatio;
  const explodeRatio = controlledExplodeRatio ?? internalExplodeRatio;
  const setExplodeRatio = onChangeExplodeRatio ?? setInternalExplodeRatio;
  const [internalCameraPreset, setInternalCameraPreset] = useState<CameraPreset>(
    project.roomShape === 'L' || project.roomShape === 'O' ? 'corner' : 'angle'
  );
  const [internalPresetSeq, setInternalPresetSeq] = useState(0);
  const cameraPreset = controlledCameraPreset ?? internalCameraPreset;
  const presetSeq = controlledPresetSeq ?? internalPresetSeq;
  const [dragInfo, setDragInfo] = useState<{
    xCm: number;
    wall?: WallId;
    snapped: boolean;
  } | null>(null);

  useEffect(() => {
    setInternalCameraPreset(
      project.roomShape === 'L' || project.roomShape === 'O' ? 'corner' : 'angle'
    );
    setInternalPresetSeq((n) => n + 1);
  }, [project.id, project.roomShape]);

  const triggerPreset = (preset: CameraPreset) => {
    setInternalCameraPreset(preset);
    setInternalPresetSeq((n) => n + 1);
  };

  const effectiveShowDims =
    showDimensions3D ?? project.settings.showDimensions3D ?? false;

  if (surfaceMode === '2d') {
    return (
      <div className="flex h-full flex-col gap-2 overflow-y-auto p-2 bg-[#0C0C0B]">
        <div className="flex items-center justify-between border border-[#252320] bg-[#141312] px-3 py-1.5 rounded-md">
          <span className="font-mono text-[11px] font-semibold text-[#9C968C]">
            2D TEKNİK CEPHE
          </span>
          <div className="inline-flex border border-[#2A2723] bg-[#0D0D0C] p-0.5 rounded text-[11px]">
            <button
              type="button"
              onClick={() => setSurfaceMode('3d')}
              className="inline-flex items-center gap-1 rounded-xs px-2.5 py-1 font-medium text-[#9C968C] hover:text-[#F3F1EC]"
            >
              <Box className="h-3 w-3" />
              3D Sahne
            </button>
            <button
              type="button"
              onClick={() => setSurfaceMode('2d')}
              className="inline-flex items-center gap-1 rounded-xs bg-[#D4A359] px-2.5 py-1 font-semibold text-[#111110]"
            >
              <Layers className="h-3 w-3" />
              2D Cephe
            </button>
          </div>
        </div>
        <div className="flex-1 min-h-0">
          <ElevationView
            project={project}
            selectedModuleId={selectedModuleId}
            onSelectModule={onSelectModule}
            selectedDoorId={selectedDoorId}
            onSelectDoor={onSelectDoor}
            selectedWindowId={selectedWindowId}
            onSelectWindow={onSelectWindow}
          />
        </div>
      </div>
    );
  }

  return (
    <div
      className={`flex flex-col bg-[#0B0B0A] overflow-hidden ${
        hideToolbar ? 'h-full w-full' : 'border border-[#252320] bg-[#141312] rounded-md'
      } ${fullHeight ? 'h-full' : ''}`}
    >
      {/* Top CAD Viewport Toolbar (hidden in fullscreen chromeless studio mode) */}
      {!hideToolbar && (
        <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-[#252320] bg-[#161513] px-2.5 py-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="flex items-center gap-0.5 border border-[#2A2723] bg-[#0D0D0C] p-0.5 rounded">
              {(
                [
                  ['angle', '3D'],
                  ['front', 'Ön'],
                  ['corner', 'Köşe'],
                  ['top', 'Üst'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => triggerPreset(key)}
                  className={`rounded-xs px-2 py-0.5 text-[10px] font-semibold transition ${
                    cameraPreset === key
                      ? 'bg-[#D4A359] text-[#111110]'
                      : 'text-[#B5AFA4] hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() =>
                setLightingMode(
                  lightingMode === 'workshop' ? 'showroom' : 'workshop'
                )
              }
              className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[10px] font-semibold transition ${
                lightingMode === 'showroom'
                  ? 'border-[#D4A359] bg-[#D4A359] text-[#111110]'
                  : 'border-[#2A2723] bg-[#0D0D0C] text-[#F3F1EC]'
              }`}
            >
              {lightingMode === 'showroom' ? (
                <Sun className="h-3 w-3" />
              ) : (
                <Sparkles className="h-3 w-3 text-[#D4A359]" />
              )}
              {lightingMode === 'showroom' ? 'Sunum Işığı' : 'Atölye Modu'}
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {onUpdateSettings && (
              <div className="flex items-center gap-1 border border-[#2A2723] bg-[#0D0D0C] px-1.5 py-0.5 rounded">
                <span className="hidden sm:inline text-[9px] text-[#8C867C] mr-0.5">
                  Duvar
                </span>
                {WALL_COLOR_PRESETS.slice(0, 3).map((preset) => (
                  <button
                    key={preset.hex}
                    type="button"
                    title={`Duvar: ${preset.label}`}
                    onClick={() => onUpdateSettings({ wallColor: preset.hex })}
                    className={`h-3.5 w-3.5 rounded-full border transition ${
                      project.settings.wallColor?.toLowerCase() ===
                      preset.hex.toLowerCase()
                        ? 'border-[#D4A359] scale-110'
                        : 'border-[#45413B]'
                    }`}
                    style={{ backgroundColor: preset.hex }}
                  />
                ))}
                <input
                  type="color"
                  aria-label="Özel duvar rengi"
                  value={project.settings.wallColor || '#2A2723'}
                  onChange={(e) =>
                    onUpdateSettings({ wallColor: e.target.value })
                  }
                  className="h-4 w-4 cursor-pointer rounded border-0 bg-transparent p-0"
                />
              </div>
            )}
            <div className="inline-flex border border-[#2A2723] bg-[#0D0D0C] p-0.5 rounded text-[10px]">
              <button
                type="button"
                onClick={() => setSurfaceMode('3d')}
                className="inline-flex items-center gap-1 rounded-xs bg-[#D4A359] px-2 py-0.5 font-semibold text-[#111110]"
              >
                <Box className="h-3 w-3" />
                3D
              </button>
              <button
                type="button"
                onClick={() => setSurfaceMode('2d')}
                className="inline-flex items-center gap-1 rounded-xs px-2 py-0.5 font-medium text-[#9C968C] hover:text-[#F3F1EC]"
              >
                <Layers className="h-3 w-3" />
                2D
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3D Canvas Stage */}
      <WebGLErrorBoundary
        fallback={
          <ElevationView
            project={project}
            selectedModuleId={selectedModuleId}
            onSelectModule={onSelectModule}
            selectedDoorId={selectedDoorId}
            onSelectDoor={onSelectDoor}
            selectedWindowId={selectedWindowId}
            onSelectWindow={onSelectWindow}
          />
        }
      >
        <div
          className={`relative w-full overflow-hidden touch-none select-none bg-[#0B0B0A] ${
            fullHeight
              ? 'flex-1 min-h-0'
              : 'h-[38dvh] min-h-[240px] max-h-[330px] sm:h-[360px]'
          }`}
        >
          <Canvas
            shadows
            dpr={[1, 2]}
            camera={{ position: [2.6, 2.0, 4.0], fov: 42, near: 0.15, far: 36 }}
            gl={{
              antialias: true,
              preserveDrawingBuffer: true,
              toneMapping: THREE.ACESFilmicToneMapping,
            }}
          >
            <KitchenSceneContent
              project={project}
              selectedModuleId={presentationMode ? null : selectedModuleId}
              onSelectModule={onSelectModule}
              onMoveModule={onMoveModule}
              selectedDoorId={presentationMode ? null : selectedDoorId}
              onSelectDoor={onSelectDoor}
              onMoveDoor={onMoveDoor}
              selectedWindowId={presentationMode ? null : selectedWindowId}
              onSelectWindow={onSelectWindow}
              onMoveWindow={onMoveWindow}
              onDragFeedback={setDragInfo}
              lightingMode={lightingMode}
              openRatio={openRatio}
              explodeRatio={explodeRatio}
              cameraPreset={cameraPreset}
              presetSeq={presetSeq}
              presentationMode={presentationMode}
              showDimensions3D={effectiveShowDims}
              onRegisterCapture={onRegisterCapture}
            />
          </Canvas>

          {dragInfo && (
            <div className="pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-4 rounded border border-[#D4A359]/60 bg-[#141312]/90 px-2.5 py-1 font-mono text-[10px] text-[#F3F1EC] shadow-lg">
              {dragInfo.wall && (
                <span className="mr-1.5 text-[#B5AFA4]">
                  {dragInfo.wall === 'island' ? 'ADA' : `Duvar ${dragInfo.wall}`} •
                </span>
              )}
              X: <strong className="text-[#D4A359]">{dragInfo.xCm} cm</strong>
              {dragInfo.snapped && (
                <span className="ml-1.5 text-[#8EC882]">• YAPIŞTI</span>
              )}
            </div>
          )}
        </div>

        {/* Bottom CAD Action Bar (hidden in fullscreen chromeless studio mode) */}
        {!hideToolbar && (
          <div className="space-y-1.5 border-t border-[#252320] bg-[#161513] px-2.5 py-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="hidden sm:inline text-[10px] text-[#8C867C]">
                Tek parmak: Dolap taşı • Çift parmak: Sahneyi büyüt/kaydır
              </span>

              <div className="flex flex-1 sm:flex-initial items-center justify-between sm:justify-end gap-1.5">
                <button
                  type="button"
                  onClick={onSnapAll}
                  className="inline-flex min-h-[32px] items-center gap-1 rounded border border-[#2A2723] bg-[#0D0D0C] px-2.5 py-1 text-[10px] font-semibold text-[#D4A359] hover:border-[#D4A359]/60"
                >
                  <Magnet className="h-3 w-3" />
                  Yapıştır
                </button>
                <button
                  type="button"
                  onClick={() => setOpenRatio(openRatio > 0.05 ? 0 : 0.85)}
                  className={`inline-flex min-h-[32px] items-center gap-1 rounded border px-2.5 py-1 text-[10px] font-semibold transition ${
                    openRatio > 0.05
                      ? 'border-[#D4A359] bg-[#D4A359] text-[#111110]'
                      : 'border-[#2A2723] bg-[#0D0D0C] text-[#F3F1EC]'
                  }`}
                >
                  <DoorOpen className="h-3 w-3" />
                  {openRatio > 0.05 ? 'Kapat' : 'Kapak Aç'}
                </button>
                <button
                  type="button"
                  onClick={() => setExplodeRatio(explodeRatio > 0.05 ? 0 : 1)}
                  className={`inline-flex min-h-[32px] items-center gap-1 rounded border px-2.5 py-1 text-[10px] font-semibold transition ${
                    explodeRatio > 0.05
                      ? 'border-[#D4A359] bg-[#D4A359] text-[#111110]'
                      : 'border-[#2A2723] bg-[#0D0D0C] text-[#F3F1EC]'
                  }`}
                >
                  <Expand className="h-3 w-3" />
                  {explodeRatio > 0.05 ? 'Topla' : 'Patlat'}
                </button>
              </div>
            </div>
          </div>
        )}
      </WebGLErrorBoundary>
    </div>
  );
}

function CaptureHelper({
  onRegisterCapture,
}: {
  onRegisterCapture?: (fn: (() => string | null) | null) => void;
}) {
  const { gl, scene, camera } = useThree();

  useEffect(() => {
    if (!onRegisterCapture) return;
    const capture = () => {
      try {
        gl.render(scene, camera);
        return gl.domElement.toDataURL('image/png');
      } catch {
        return null;
      }
    };
    onRegisterCapture(capture);
    return () => onRegisterCapture(null);
  }, [gl, scene, camera, onRegisterCapture]);

  return null;
}

function KitchenSceneContent({
  project,
  selectedModuleId,
  onSelectModule,
  onMoveModule,
  selectedDoorId,
  onSelectDoor,
  onMoveDoor,
  selectedWindowId,
  onSelectWindow,
  onMoveWindow,
  onDragFeedback,
  lightingMode,
  openRatio,
  explodeRatio,
  cameraPreset,
  presetSeq,
  presentationMode,
  showDimensions3D,
  onRegisterCapture,
}: {
  project: Project;
  selectedModuleId: string | null;
  onSelectModule: (id: string) => void;
  onMoveModule: (
    moduleId: string,
    rawXCm: number,
    opts?: { wall?: WallId; zCm?: number }
  ) => number | null;
  selectedDoorId: string | null;
  onSelectDoor?: (id: string) => void;
  onMoveDoor?: (
    doorId: string,
    rawXCm: number,
    wall?: PerimeterWallId
  ) => number | null;
  selectedWindowId: string | null;
  onSelectWindow?: (id: string) => void;
  onMoveWindow?: (
    winId: string,
    rawXCm: number,
    wall?: PerimeterWallId
  ) => number | null;
  onDragFeedback: (
    info: { xCm: number; wall?: WallId; snapped: boolean } | null
  ) => void;
  lightingMode: LightingMode;
  openRatio: number;
  explodeRatio: number;
  cameraPreset: CameraPreset;
  presetSeq: number;
  presentationMode: boolean;
  showDimensions3D: boolean;
  onRegisterCapture?: (fn: (() => string | null) | null) => void;
}) {
  const { camera, gl } = useThree();
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const dragRef = useRef<DragSession | null>(null);
  const activePointersRef = useRef<Set<number>>(new Set());
  const wasMultiTouchRef = useRef(false);
  const [snapGuide, setSnapGuide] = useState<{
    wall: WallId;
    cm: number;
  } | null>(null);

  const shape: RoomShape = project.roomShape ?? 'I';
  const wallW = Math.max(1.2, project.wallWidthCm * 0.01);
  const sideW = Math.max(1.0, (project.sideWallWidthCm ?? 220) * 0.01);
  const wallH = Math.max(1.8, project.wallHeightCm * 0.01);
  const centerZ =
    shape === 'O' ? sideW / 2 : shape === 'L' ? sideW * 0.3 : 0;
  const activeWalls = useMemo(() => getActiveWalls(shape), [shape]);
  const perimeterWalls = useMemo(
    () => activeWalls.filter((w): w is 'A' | 'B' | 'C' | 'D' => w !== 'island'),
    [activeWalls]
  );
  const isShowroom = lightingMode === 'showroom';
  const hasCountertop = CATEGORY_MAP[project.category].hasCountertop;

  const floorStyle: FloorStyle =
    project.settings.floorStyle ?? (isShowroom ? 'oak_parquet' : 'dark_tile');
  const floorColorHex = project.settings.floorColor ?? '';
  const wallStyle: WallStyle = project.settings.wallStyle ?? 'matte_paint';
  const wallColorHex =
    project.settings.wallColor || (isShowroom ? '#EDEAE3' : '#2A2723');
  const countertopHex =
    COUNTERTOP_COLORS[project.settings.countertopColor ?? 'anthracite']?.hex ??
    '#2C2925';
  const backsplashStyle: BacksplashStyle =
    project.settings.backsplashStyle ?? 'match_countertop';

  const activeFloorTex = useMemo(
    () => createFloorTexture(floorStyle, floorColorHex),
    [floorStyle, floorColorHex]
  );
  const activeWallTex = useMemo(
    () => createWallTexture(wallStyle, wallColorHex),
    [wallStyle, wallColorHex]
  );
  const backsplashTex = useMemo(
    () => createBacksplashTexture(backsplashStyle, countertopHex),
    [backsplashStyle, countertopHex]
  );
  const windowSkyTex = useMemo(() => createWindowSkyTexture(), []);
  const oakGrainTex = useMemo(
    () => createWoodGrainTexture(CABINET_COLORS.oak.fill),
    []
  );
  const walnutGrainTex = useMemo(
    () => createWoodGrainTexture(CABINET_COLORS.walnut.fill),
    []
  );

  useEffect(() => () => activeFloorTex.dispose(), [activeFloorTex]);
  useEffect(() => () => activeWallTex.dispose(), [activeWallTex]);
  useEffect(() => () => backsplashTex.dispose(), [backsplashTex]);
  useEffect(
    () => () => {
      windowSkyTex.dispose();
      oakGrainTex.dispose();
      walnutGrainTex.dispose();
    },
    [windowSkyTex, oakGrainTex, walnutGrainTex]
  );

  const computeWallRayHit = useCallback(
    (
      clientX: number,
      clientY: number,
      wall: WallId,
      depthM: number,
      midY = 0.5
    ): { coordM: number; roomXM: number; roomZM: number } | null => {
      const rect = gl.domElement.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return null;
      const ndc = new THREE.Vector2(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1
      );
      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(ndc, camera);
      const hit = new THREE.Vector3();

      const floorHit = new THREE.Vector3();
      const horizPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -midY);
      const hasHoriz = raycaster.ray.intersectPlane(horizPlane, floorHit) !== null;
      const roomXM = hasHoriz ? floorHit.x + wallW / 2 : 0;
      const roomZM = hasHoriz ? floorHit.z + centerZ : 0;

      if (wall === 'island') {
        if (!hasHoriz) return null;
        return { coordM: roomXM, roomXM, roomZM };
      }

      if (wall === 'A') {
        const plane = new THREE.Plane(
          new THREE.Vector3(0, 0, 1),
          centerZ - depthM * 0.5
        );
        if (!raycaster.ray.intersectPlane(plane, hit)) {
          return hasHoriz ? { coordM: roomXM, roomXM, roomZM } : null;
        }
        return { coordM: hit.x + wallW / 2, roomXM, roomZM };
      }

      if (wall === 'B') {
        const plane = new THREE.Plane(
          new THREE.Vector3(-1, 0, 0),
          wallW / 2 - depthM * 0.5
        );
        if (!raycaster.ray.intersectPlane(plane, hit)) {
          return hasHoriz ? { coordM: roomZM, roomXM, roomZM } : null;
        }
        return { coordM: hit.z + centerZ, roomXM, roomZM };
      }

      if (wall === 'C') {
        const plane = new THREE.Plane(
          new THREE.Vector3(0, 0, -1),
          sideW - centerZ - depthM * 0.5
        );
        if (!raycaster.ray.intersectPlane(plane, hit)) {
          return hasHoriz ? { coordM: wallW - roomXM, roomXM, roomZM } : null;
        }
        return { coordM: wallW / 2 - hit.x, roomXM, roomZM };
      }

      // Wall D
      const plane = new THREE.Plane(
        new THREE.Vector3(1, 0, 0),
        wallW / 2 - depthM * 0.5
      );
      if (!raycaster.ray.intersectPlane(plane, hit)) {
        return hasHoriz ? { coordM: sideW - roomZM, roomXM, roomZM } : null;
      }
      return { coordM: sideW - (hit.z + centerZ), roomXM, roomZM };
    },
    [camera, centerZ, gl, sideW, wallW]
  );

  // Cancel any active item drag & restore initial item position when 2+ touches are detected
  const cancelDragForMultiTouch = useCallback(() => {
    const sess = dragRef.current;
    if (sess) {
      if (sess.hasDragged) {
        if (sess.kind === 'door' && onMoveDoor) {
          onMoveDoor(
            sess.targetId,
            sess.startXCm,
            (sess.startWall === 'island' ? 'A' : sess.startWall) as PerimeterWallId
          );
        } else if (sess.kind === 'window' && onMoveWindow) {
          onMoveWindow(
            sess.targetId,
            sess.startXCm,
            (sess.startWall === 'island' ? 'A' : sess.startWall) as PerimeterWallId
          );
        } else if (sess.kind === 'module') {
          onMoveModule(sess.targetId, sess.startXCm, {
            wall: sess.startWall,
            zCm: sess.startWall === 'island' ? sess.startZCm : undefined,
            // revert accurately
          });
        }
      }
      dragRef.current = null;
      setSnapGuide(null);
      onDragFeedback(null);
    }
    if (controlsRef.current) {
      controlsRef.current.enabled = true;
    }
  }, [onDragFeedback, onMoveDoor, onMoveModule, onMoveWindow]);

  useEffect(() => {
    const dom = gl.domElement;

    const onDomPointerDown = (ev: PointerEvent) => {
      activePointersRef.current.add(ev.pointerId);
      if (activePointersRef.current.size >= 2) {
        wasMultiTouchRef.current = true;
        cancelDragForMultiTouch();
      } else if (activePointersRef.current.size === 1) {
        wasMultiTouchRef.current = false;
      }
    };

    const onDomTouchStart = (ev: TouchEvent) => {
      if (ev.touches.length >= 2) {
        wasMultiTouchRef.current = true;
        cancelDragForMultiTouch();
      }
    };

    const onDomTouchEnd = (ev: TouchEvent) => {
      if (ev.touches.length === 0) {
        activePointersRef.current.clear();
        wasMultiTouchRef.current = false;
      }
    };

    const wallDistanceAndX = (w: 'A' | 'B' | 'C' | 'D', rx: number, rz: number) => {
      if (w === 'A') return { dist: Math.abs(rz), xM: rx };
      if (w === 'B') return { dist: Math.abs(wallW - rx), xM: rz };
      if (w === 'C') return { dist: Math.abs(sideW - rz), xM: wallW - rx };
      return { dist: Math.abs(rx), xM: sideW - rz };
    };

    const onPointerMove = (ev: PointerEvent) => {
      const sess = dragRef.current;
      if (!sess) return;
      if (wasMultiTouchRef.current || activePointersRef.current.size >= 2) {
        cancelDragForMultiTouch();
        return;
      }
      const distPx = Math.hypot(
        ev.clientX - sess.startClientX,
        ev.clientY - sess.startClientY
      );
      const dragThreshold = sess.isTouch ? 8 : 5;
      if (!sess.hasDragged && distPx < dragThreshold) return;
      if (sess.lockedTapOnly) {
        sess.hasDragged = true;
        return;
      }
      if (!sess.hasDragged) {
        sess.hasDragged = true;
        // Lock OrbitControls once single-finger drag is confirmed and restore camera pose before tiny drift
        if (controlsRef.current) {
          controlsRef.current.enabled = false;
          if (sess.savedCamPos && sess.savedTarget) {
            camera.position.copy(sess.savedCamPos);
            controlsRef.current.target.copy(sess.savedTarget);
            controlsRef.current.update();
          }
        }
      }

      const hit = computeWallRayHit(
        ev.clientX,
        ev.clientY,
        sess.wall,
        sess.depthM,
        sess.midY
      );
      if (!hit) return;

      if (sess.kind === 'door') {
        if (!onMoveDoor) return;
        const deltaCm = (hit.coordM - sess.startHitCoord) * 100;
        const rawXCm = sess.startXCm + deltaCm;
        const curWall = sess.wall === 'island' ? 'A' : sess.wall;
        const snappedTo = onMoveDoor(sess.targetId, rawXCm, curWall);
        setSnapGuide(snappedTo !== null ? { wall: curWall, cm: snappedTo } : null);
        onDragFeedback({
          xCm: Math.round(rawXCm),
          wall: curWall,
          snapped: snappedTo !== null,
        });
        return;
      }

      if (sess.kind === 'window') {
        if (!onMoveWindow) return;
        const deltaCm = (hit.coordM - sess.startHitCoord) * 100;
        const rawXCm = sess.startXCm + deltaCm;
        const curWall = sess.wall === 'island' ? 'A' : sess.wall;
        const snappedTo = onMoveWindow(sess.targetId, rawXCm, curWall);
        setSnapGuide(snappedTo !== null ? { wall: curWall, cm: snappedTo } : null);
        onDragFeedback({
          xCm: Math.round(rawXCm),
          wall: curWall,
          snapped: snappedTo !== null,
        });
        return;
      }

      if (sess.wall === 'island') {
        const rawXCm = sess.startXCm + (hit.roomXM - sess.startHitCoord) * 100;
        const rawZCm = sess.startZCm + (hit.roomZM - sess.startRoomZ) * 100;
        onMoveModule(sess.targetId, rawXCm, { wall: 'island', zCm: rawZCm });
        setSnapGuide(null);
        onDragFeedback({
          xCm: Math.round(rawXCm),
          wall: 'island',
          snapped: false,
        });
        return;
      }

      // Cross-wall transition when user drags module cleanly into another active perimeter wall's band
      if (perimeterWalls.length > 1) {
        const curInfo = wallDistanceAndX(sess.wall, hit.roomXM, hit.roomZM);
        if (curInfo.dist > 0.85) {
          let bestWall: 'A' | 'B' | 'C' | 'D' | null = null;
          let bestDist = 0.52;
          let bestXM = 0;
          for (const pw of perimeterWalls) {
            if (pw === sess.wall) continue;
            const info = wallDistanceAndX(pw, hit.roomXM, hit.roomZM);
            const len = pw === 'B' || pw === 'D' ? sideW : wallW;
            if (
              info.dist < bestDist &&
              info.xM >= -0.2 &&
              info.xM <= len + 0.2
            ) {
              bestDist = info.dist;
              bestWall = pw;
              bestXM = info.xM;
            }
          }
          if (bestWall) {
            const nextXCm = Math.max(
              0,
              Math.round(bestXM * 100 - sess.widthCm / 2)
            );
            const snappedTo = onMoveModule(sess.targetId, nextXCm, {
              wall: bestWall,
            });
            sess.wall = bestWall;
            sess.startXCm = nextXCm;
            const newHit = computeWallRayHit(
              ev.clientX,
              ev.clientY,
              bestWall,
              sess.depthM,
              sess.midY
            );
            sess.startHitCoord = newHit ? newHit.coordM : bestXM;
            setSnapGuide(
              snappedTo !== null ? { wall: bestWall, cm: snappedTo } : null
            );
            onDragFeedback({
              xCm: nextXCm,
              wall: bestWall,
              snapped: snappedTo !== null,
            });
            return;
          }
        }
      }

      const deltaCm = (hit.coordM - sess.startHitCoord) * 100;
      const rawXCm = sess.startXCm + deltaCm;
      const snappedTo = onMoveModule(sess.targetId, rawXCm, { wall: sess.wall });
      setSnapGuide(
        snappedTo !== null ? { wall: sess.wall, cm: snappedTo } : null
      );
      onDragFeedback({
        xCm: Math.round(rawXCm),
        wall: sess.wall,
        snapped: snappedTo !== null,
      });
    };

    const onPointerUp = (ev: PointerEvent) => {
      activePointersRef.current.delete(ev.pointerId);
      const sess = dragRef.current;
      if (sess) {
        if (!sess.hasDragged && !wasMultiTouchRef.current) {
          if (sess.kind === 'door') {
            onSelectDoor?.(sess.targetId);
          } else if (sess.kind === 'window') {
            onSelectWindow?.(sess.targetId);
          } else {
            onSelectModule(sess.targetId);
          }
        }
        dragRef.current = null;
        setSnapGuide(null);
        onDragFeedback(null);
        if (controlsRef.current) controlsRef.current.enabled = true;
      }
      if (activePointersRef.current.size === 0) {
        wasMultiTouchRef.current = false;
      }
    };

    dom.addEventListener('pointerdown', onDomPointerDown, { capture: true });
    dom.addEventListener('touchstart', onDomTouchStart, {
      capture: true,
      passive: true,
    });
    dom.addEventListener('touchend', onDomTouchEnd, {
      capture: true,
      passive: true,
    });
    dom.addEventListener('touchcancel', onDomTouchEnd, {
      capture: true,
      passive: true,
    });
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      dom.removeEventListener('pointerdown', onDomPointerDown, {
        capture: true,
      });
      dom.removeEventListener('touchstart', onDomTouchStart, {
        capture: true,
      });
      dom.removeEventListener('touchend', onDomTouchEnd, { capture: true });
      dom.removeEventListener('touchcancel', onDomTouchEnd, {
        capture: true,
      });
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, [
    camera,
    cancelDragForMultiTouch,
    computeWallRayHit,
    gl.domElement,
    onDragFeedback,
    onMoveDoor,
    onMoveModule,
    onMoveWindow,
    onSelectDoor,
    onSelectModule,
    onSelectWindow,
    perimeterWalls,
    sideW,
    wallW,
  ]);

  const canStartItemPointerDown = useCallback(
    (e: ThreeEvent<PointerEvent>): boolean => {
      if (presentationMode) return false;
      if (wasMultiTouchRef.current || activePointersRef.current.size >= 2) {
        return false;
      }
      if (e.nativeEvent.pointerType === 'mouse' && e.nativeEvent.button !== 0) {
        return false;
      }
      return true;
    },
    [presentationMode]
  );

  const handleModulePointerDown = useCallback(
    (mod: CabinetModule, e: ThreeEvent<PointerEvent>) => {
      if (!canStartItemPointerDown(e)) return;
      e.stopPropagation();

      if (mod.locked) {
        dragRef.current = {
          kind: 'module',
          targetId: mod.id,
          wall: getModuleWall(mod),
          startWall: getModuleWall(mod),
          widthCm: mod.widthCm,
          depthM: mod.depthCm * 0.01,
          midY: (mod.elevationCm + mod.heightCm * 0.5) * 0.01,
          isTouch: e.nativeEvent.pointerType === 'touch',
          startClientX: e.nativeEvent.clientX,
          startClientY: e.nativeEvent.clientY,
          startXCm: mod.xCm,
          startZCm: mod.zCm ?? 0,
          startHitCoord: 0,
          startRoomZ: 0,
          hasDragged: false,
          lockedTapOnly: true,
          savedCamPos: null,
          savedTarget: null,
        };
        return;
      }

      const isTouch = e.nativeEvent.pointerType === 'touch';
      const wall = getModuleWall(mod);
      const depthM = mod.depthCm * 0.01;
      const midY = (mod.elevationCm + mod.heightCm * 0.5) * 0.01;
      const startHit = computeWallRayHit(
        e.nativeEvent.clientX,
        e.nativeEvent.clientY,
        wall,
        depthM,
        midY
      );
      if (!startHit) {
        onSelectModule(mod.id);
        return;
      }
      // For mouse, lock OrbitControls immediately; for touch, keep OrbitControls active until 1-finger drag threshold passes so 2-finger pinch works seamlessly!
      if (!isTouch && controlsRef.current) {
        controlsRef.current.enabled = false;
      }
      dragRef.current = {
        kind: 'module',
        targetId: mod.id,
        wall,
        startWall: wall,
        widthCm: mod.widthCm,
        depthM,
        midY,
        isTouch,
        startClientX: e.nativeEvent.clientX,
        startClientY: e.nativeEvent.clientY,
        startXCm: mod.xCm,
        startZCm:
          mod.zCm ??
          Math.round(((project.sideWallWidthCm ?? 220) - mod.depthCm) / 2),
        startHitCoord: wall === 'island' ? startHit.roomXM : startHit.coordM,
        startRoomZ: startHit.roomZM,
        hasDragged: false,
        savedCamPos: camera.position.clone(),
        savedTarget: controlsRef.current
          ? controlsRef.current.target.clone()
          : null,
      };
    },
    [
      camera,
      canStartItemPointerDown,
      computeWallRayHit,
      onSelectModule,
      project.sideWallWidthCm,
    ]
  );

  const handleDoorPointerDown = useCallback(
    (door: RoomDoor, e: ThreeEvent<PointerEvent>) => {
      if (!canStartItemPointerDown(e)) return;
      e.stopPropagation();
      const isTouch = e.nativeEvent.pointerType === 'touch';
      const midY = (door.heightCm * 0.5) * 0.01;
      const startHit = computeWallRayHit(
        e.nativeEvent.clientX,
        e.nativeEvent.clientY,
        door.wall,
        0.08,
        midY
      );
      if (!startHit) {
        onSelectDoor?.(door.id);
        return;
      }
      if (!isTouch && controlsRef.current) controlsRef.current.enabled = false;
      dragRef.current = {
        kind: 'door',
        targetId: door.id,
        wall: door.wall,
        startWall: door.wall,
        widthCm: door.widthCm,
        depthM: 0.08,
        midY,
        isTouch,
        startClientX: e.nativeEvent.clientX,
        startClientY: e.nativeEvent.clientY,
        startXCm: door.xCm,
        startZCm: 0,
        startHitCoord: startHit.coordM,
        startRoomZ: startHit.roomZM,
        hasDragged: false,
        savedCamPos: camera.position.clone(),
        savedTarget: controlsRef.current
          ? controlsRef.current.target.clone()
          : null,
      };
    },
    [camera, canStartItemPointerDown, computeWallRayHit, onSelectDoor]
  );

  const handleWindowPointerDown = useCallback(
    (win: RoomWindow, e: ThreeEvent<PointerEvent>) => {
      if (!canStartItemPointerDown(e)) return;
      e.stopPropagation();
      const isTouch = e.nativeEvent.pointerType === 'touch';
      const midY = (win.sillHeightCm + win.heightCm * 0.5) * 0.01;
      const startHit = computeWallRayHit(
        e.nativeEvent.clientX,
        e.nativeEvent.clientY,
        win.wall,
        0.08,
        midY
      );
      if (!startHit) {
        onSelectWindow?.(win.id);
        return;
      }
      if (!isTouch && controlsRef.current) controlsRef.current.enabled = false;
      dragRef.current = {
        kind: 'window',
        targetId: win.id,
        wall: win.wall,
        startWall: win.wall,
        widthCm: win.widthCm,
        depthM: 0.08,
        midY,
        isTouch,
        startClientX: e.nativeEvent.clientX,
        startClientY: e.nativeEvent.clientY,
        startXCm: win.xCm,
        startZCm: 0,
        startHitCoord: startHit.coordM,
        startRoomZ: startHit.roomZM,
        hasDragged: false,
        savedCamPos: camera.position.clone(),
        savedTarget: controlsRef.current
          ? controlsRef.current.target.clone()
          : null,
      };
    },
    [camera, canStartItemPointerDown, computeWallRayHit, onSelectWindow]
  );

  // Continuous countertop spans per perimeter wall
  const buildCountertopSpans = useCallback(
    (wall: WallId) => {
      if (!hasCountertop) return [];
      const floors = project.modules
        .filter(
          (m) =>
            getModuleWall(m) === wall &&
            m.zone === 'floor' &&
            m.standaloneAppliance !== 'fridge' &&
            m.standaloneAppliance !== 'hood'
        )
        .sort((a, b) => a.xCm - b.xCm);

      const spans: Array<{ x: number; w: number; y: number; d: number }> = [];
      for (const m of floors) {
        const mx = m.xCm * 0.01;
        const mw = m.widthCm * 0.01;
        const my = (m.elevationCm + m.heightCm) * 0.01;
        const md = m.depthCm * 0.01;
        const prev = spans[spans.length - 1];
        if (
          prev &&
          Math.abs(prev.x + prev.w - mx) < 0.02 &&
          Math.abs(prev.y - my) < 0.02
        ) {
          prev.w += mw;
          prev.d = Math.max(prev.d, md);
        } else {
          spans.push({ x: mx, w: mw, y: my, d: md });
        }
      }
      return spans;
    },
    [hasCountertop, project.modules]
  );

  const spansByWall = useMemo(
    () =>
      perimeterWalls.map((wall) => ({
        wall,
        spans: buildCountertopSpans(wall),
      })),
    [buildCountertopSpans, perimeterWalls]
  );

  const visibleModules = useMemo(() => {
    const allowed = new Set(activeWalls);
    return project.modules.filter((m) => allowed.has(getModuleWall(m)));
  }, [activeWalls, project.modules]);

  const wallCabinets = useMemo(
    () =>
      visibleModules.filter(
        (m) => m.zone === 'wall' && m.standaloneAppliance !== 'hood'
      ),
    [visibleModules]
  );

  const sinkModules = useMemo(
    () => visibleModules.filter((m) => m.isSink),
    [visibleModules]
  );

  const cooktopModules = useMemo(
    () => visibleModules.filter((m) => m.hasCooktop),
    [visibleModules]
  );

  const islandCountertopModules = useMemo(
    () =>
      hasCountertop
        ? visibleModules.filter(
            (m) =>
              getModuleWall(m) === 'island' &&
              m.zone === 'floor' &&
              !m.standaloneAppliance
          )
        : [],
    [hasCountertop, visibleModules]
  );

  const visibleDoors = useMemo(() => {
    const allowed = new Set<WallId>(perimeterWalls);
    return (project.doors ?? []).filter((d) => allowed.has(d.wall));
  }, [perimeterWalls, project.doors]);

  const visibleWindows = useMemo(() => {
    const allowed = new Set<WallId>(perimeterWalls);
    return (project.windows ?? []).filter((w) => allowed.has(w.wall));
  }, [perimeterWalls, project.windows]);

  const showWallGrid = project.settings.showWallGrid ?? true;
  const showCrownMolding = project.settings.showCrownMolding ?? true;
  const showDoorSwingArc = project.settings.showDoorSwingArc ?? true;
  const showCountertopBacksplash =
    project.settings.showCountertopBacksplash ?? true;

  const wallOrigin = (w: 'A' | 'B' | 'C' | 'D'): {
    pos: [number, number, number];
    rot: [number, number, number];
    len: number;
  } => {
    if (w === 'B') return { pos: [wallW, 0, 0], rot: [0, -Math.PI / 2, 0], len: sideW };
    if (w === 'C') return { pos: [wallW, 0, sideW], rot: [0, Math.PI, 0], len: wallW };
    if (w === 'D') return { pos: [0, 0, sideW], rot: [0, Math.PI / 2, 0], len: sideW };
    return { pos: [0, 0, 0], rot: [0, 0, 0], len: wallW };
  };

  return (
    <>
      <CaptureHelper onRegisterCapture={onRegisterCapture} />
      <color attach="background" args={[isShowroom ? '#1E1A16' : '#0B0B0A']} />
      <fog
        attach="fog"
        args={[isShowroom ? '#1E1A16' : '#0B0B0A', 9.5, 22]}
      />

      {/* Lighting */}
      <ambientLight intensity={isShowroom ? 0.62 : 0.72} />
      <directionalLight
        position={[3.4, 5.2, 4.8]}
        intensity={isShowroom ? 1.55 : 1.3}
        color={isShowroom ? '#FFF3DF' : '#F8F5EF'}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-5.5}
        shadow-camera-right={5.5}
        shadow-camera-top={4.5}
        shadow-camera-bottom={-2}
        shadow-bias={-0.0005}
      />
      <directionalLight
        position={[-3.6, 3.0, -3.2]}
        intensity={isShowroom ? 0.55 : 0.62}
        color="#DDE6F2"
      />
      {isShowroom && (
        <pointLight
          position={[0, wallH - 0.3, 0.4]}
          intensity={1.7}
          distance={9}
          color="#FFD8A6"
        />
      )}

      <CameraRig
        controlsRef={controlsRef}
        wallW={wallW}
        sideW={sideW}
        wallH={wallH}
        centerZ={centerZ}
        roomShape={shape}
        preset={cameraPreset}
        presetSeq={presetSeq}
      />

      {/* Room Group */}
      <group position={[-wallW / 2, 0, -centerZ]}>
        {/* Dark studio ground backdrop well below floor slab (prevents Z-fighting) */}
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[wallW / 2, -0.045, sideW / 2]}
          receiveShadow
        >
          <planeGeometry args={[wallW + 6, sideW + 6]} />
          <meshStandardMaterial color="#0A0A09" roughness={0.95} />
        </mesh>

        {/* Solid 3D Room Floor Slab — top sits cleanly at y = 0.000 */}
        <mesh
          position={[wallW / 2, -0.018, sideW / 2]}
          receiveShadow
        >
          <boxGeometry args={[wallW, 0.036, sideW]} />
          <meshStandardMaterial
            map={activeFloorTex}
            color="#ffffff"
            roughness={
              floorStyle === 'light_marble' || floorStyle === 'dark_marble'
                ? 0.28
                : floorStyle === 'ceramic_beige'
                  ? 0.42
                  : floorStyle.includes('parquet') ||
                      floorStyle === 'herringbone_wood' ||
                      floorStyle === 'rustic_pine'
                    ? 0.52
                    : 0.85
            }
            metalness={0.05}
          />
        </mesh>
        {/* 4 Non-Overlapping Outer Perimeter Trim Strips around Floor Slab */}
        <mesh position={[wallW / 2, -0.02, -0.01]}>
          <boxGeometry args={[wallW + 0.04, 0.036, 0.02]} />
          <meshStandardMaterial color="#2D2923" roughness={0.7} />
        </mesh>
        <mesh position={[wallW / 2, -0.02, sideW + 0.01]}>
          <boxGeometry args={[wallW + 0.04, 0.036, 0.02]} />
          <meshStandardMaterial color="#2D2923" roughness={0.7} />
        </mesh>
        <mesh position={[-0.01, -0.02, sideW / 2]}>
          <boxGeometry args={[0.02, 0.036, sideW]} />
          <meshStandardMaterial color="#2D2923" roughness={0.7} />
        </mesh>
        <mesh position={[wallW + 0.01, -0.02, sideW / 2]}>
          <boxGeometry args={[0.02, 0.036, sideW]} />
          <meshStandardMaterial color="#2D2923" roughness={0.7} />
        </mesh>

        {/* Perimeter Walls A / B / C / D with smart camera cutaway in 'O' mode */}
        {perimeterWalls.map((wId) => {
          const { pos, rot, len } = wallOrigin(wId);
          return (
            <RoomWallMesh
              key={`wall_${wId}`}
              wallId={wId}
              position={pos}
              rotation={rot}
              lengthM={len}
              wallH={wallH}
              wallW={wallW}
              sideW={sideW}
              centerZ={centerZ}
              enableCutaway={shape === 'O'}
              wallTex={activeWallTex}
              wallStyle={wallStyle}
              isShowroom={isShowroom}
              showWallGrid={showWallGrid}
              showCrownMolding={showCrownMolding}
            />
          );
        })}

        {/* Architectural Room Doors (3D interactive + cutaway synced) */}
        {visibleDoors.map((door) => (
          <RoomDoor3D
            key={door.id}
            door={door}
            wallWidthCm={project.wallWidthCm}
            sideWallWidthCm={project.sideWallWidthCm ?? 220}
            wallW={wallW}
            sideW={sideW}
            centerZ={centerZ}
            enableCutaway={shape === 'O'}
            selected={door.id === selectedDoorId}
            openRatio={openRatio}
            showSwingArc={showDoorSwingArc}
            onPointerDown={(e) => handleDoorPointerDown(door, e)}
          />
        ))}

        {/* Architectural Room Windows with sky view (3D interactive + cutaway synced) */}
        {visibleWindows.map((win) => (
          <RoomWindow3D
            key={win.id}
            win={win}
            wallWidthCm={project.wallWidthCm}
            sideWallWidthCm={project.sideWallWidthCm ?? 220}
            wallW={wallW}
            sideW={sideW}
            centerZ={centerZ}
            enableCutaway={shape === 'O'}
            selected={win.id === selectedWindowId}
            skyTex={windowSkyTex}
            onPointerDown={(e) => handleWindowPointerDown(win, e)}
          />
        ))}

        {/* Countertops & Backsplash on each active perimeter wall */}
        {spansByWall.map(({ wall, spans }) => {
          const { pos, rot } = wallOrigin(wall);
          return spans.map((sp, i) => (
            <group key={`ct_${wall}_${i}`} position={pos} rotation={rot}>
              <mesh
                position={[sp.x + sp.w / 2, sp.y + 0.02, (sp.d + 0.02) / 2]}
                castShadow
                receiveShadow
              >
                <boxGeometry args={[sp.w, 0.04, sp.d + 0.025]} />
                <meshStandardMaterial
                  color={countertopHex}
                  roughness={0.34}
                  metalness={0.14}
                />
              </mesh>
              {showCountertopBacksplash && (
                <mesh
                  position={[sp.x + sp.w / 2, sp.y + 0.31, 0.008]}
                  receiveShadow
                >
                  <boxGeometry args={[sp.w, 0.54, 0.014]} />
                  <meshStandardMaterial
                    map={backsplashTex}
                    color="#ffffff"
                    roughness={backsplashStyle === 'white_marble' ? 0.3 : 0.62}
                  />
                </mesh>
              )}
            </group>
          ));
        })}

        {/* Island Countertop Slabs */}
        {islandCountertopModules.map((im) => {
          const tf = getModuleWorldTransform(
            im,
            project.wallWidthCm,
            project.sideWallWidthCm ?? 220
          );
          const { minX, maxX, minZ, maxZ, maxY } = tf.aabbCm;
          const cx = ((minX + maxX) * 0.5) * 0.01;
          const cz = ((minZ + maxZ) * 0.5) * 0.01;
          const sx = (maxX - minX) * 0.01 + 0.04;
          const sz = (maxZ - minZ) * 0.01 + 0.04;
          return (
            <mesh
              key={`ct_isl_${im.id}`}
              position={[cx, maxY * 0.01 + 0.02, cz]}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[sx, 0.04, sz]} />
              <meshStandardMaterial
                color={countertopHex}
                roughness={0.32}
                metalness={0.14}
              />
            </mesh>
          );
        })}

        {/* Sinks */}
        {sinkModules.map((sm) => {
          const tf = getModuleWorldTransform(
            sm,
            project.wallWidthCm,
            project.sideWallWidthCm ?? 220
          );
          const sx = (sm.widthCm * 0.01) / 2;
          const sy = sm.heightCm * 0.01 + 0.042;
          const sz = (sm.depthCm * 0.01) / 2;
          const sw = Math.min(0.54, sm.widthCm * 0.01 - 0.14);
          return (
            <group
              key={`sink_${sm.id}`}
              position={[
                tf.posCm[0] * 0.01,
                tf.posCm[1] * 0.01,
                tf.posCm[2] * 0.01,
              ]}
              rotation={[0, tf.rotY, 0]}
            >
              <group position={[sx, sy, sz]}>
                <mesh receiveShadow>
                  <boxGeometry args={[sw, 0.012, 0.4]} />
                  <meshStandardMaterial
                    color="#9AA2A8"
                    metalness={0.8}
                    roughness={0.26}
                  />
                </mesh>
                <mesh position={[0, 0.11, -0.17]} castShadow>
                  <cylinderGeometry args={[0.014, 0.018, 0.22, 12]} />
                  <meshStandardMaterial
                    color="#B9C0C6"
                    metalness={0.85}
                    roughness={0.2}
                  />
                </mesh>
                <mesh
                  position={[0, 0.21, -0.11]}
                  rotation={[Math.PI / 2, 0, 0]}
                >
                  <cylinderGeometry args={[0.01, 0.01, 0.12, 12]} />
                  <meshStandardMaterial
                    color="#B9C0C6"
                    metalness={0.85}
                    roughness={0.2}
                  />
                </mesh>
              </group>
            </group>
          );
        })}

        {/* 4-Burner Glass Cooktops */}
        {cooktopModules.map((cm) => {
          const tf = getModuleWorldTransform(
            cm,
            project.wallWidthCm,
            project.sideWallWidthCm ?? 220
          );
          const cx = (cm.widthCm * 0.01) / 2;
          const cy = cm.heightCm * 0.01 + 0.045;
          const cz = (cm.depthCm * 0.01) / 2;
          const cw = Math.min(0.62, cm.widthCm * 0.01 - 0.12);
          return (
            <group
              key={`hob_${cm.id}`}
              position={[
                tf.posCm[0] * 0.01,
                tf.posCm[1] * 0.01,
                tf.posCm[2] * 0.01,
              ]}
              rotation={[0, tf.rotY, 0]}
            >
              <group position={[cx, cy, cz]}>
                <mesh receiveShadow castShadow>
                  <boxGeometry args={[cw, 0.012, 0.48]} />
                  <meshStandardMaterial
                    color="#111214"
                    roughness={0.14}
                    metalness={0.45}
                  />
                </mesh>
                {[
                  [-cw * 0.24, -0.11, 0.07],
                  [cw * 0.24, -0.11, 0.09],
                  [-cw * 0.24, 0.11, 0.08],
                  [cw * 0.24, 0.11, 0.06],
                ].map(([bx, bz, br], bIdx) => (
                  <mesh
                    key={bIdx}
                    position={[bx, 0.008, bz]}
                    rotation={[-Math.PI / 2, 0, 0]}
                  >
                    <ringGeometry args={[br * 0.65, br, 20]} />
                    <meshStandardMaterial
                      color="#3A3C42"
                      metalness={0.65}
                      roughness={0.35}
                    />
                  </mesh>
                ))}
              </group>
            </group>
          );
        })}

        {/* Under-cabinet LED Light Strips */}
        {wallCabinets.map((wc) => {
          const tf = getModuleWorldTransform(
            wc,
            project.wallWidthCm,
            project.sideWallWidthCm ?? 220
          );
          const lx = (wc.widthCm * 0.01) / 2;
          const lw = Math.max(0.2, wc.widthCm * 0.01 - 0.04);
          const lz = wc.depthCm * 0.01 * 0.35;
          return (
            <group
              key={`led_${wc.id}`}
              position={[
                tf.posCm[0] * 0.01,
                tf.posCm[1] * 0.01,
                tf.posCm[2] * 0.01,
              ]}
              rotation={[0, tf.rotY, 0]}
            >
              <group position={[lx, -0.004, lz]}>
                <mesh>
                  <boxGeometry args={[lw, 0.006, 0.018]} />
                  <meshStandardMaterial
                    color="#FFE6BA"
                    emissive="#FFB95A"
                    emissiveIntensity={isShowroom ? 2.4 : 0.7}
                  />
                </mesh>
                {isShowroom && (
                  <pointLight
                    position={[0, -0.08, 0.08]}
                    intensity={0.5}
                    distance={1.6}
                    color="#FFC97D"
                  />
                )}
              </group>
            </group>
          );
        })}

        {/* Magnetic Snap Guide Line during drag */}
        {snapGuide && snapGuide.wall !== 'island' && (
          <group
            position={wallOrigin(snapGuide.wall).pos}
            rotation={wallOrigin(snapGuide.wall).rot}
          >
            <mesh position={[snapGuide.cm * 0.01, wallH / 2, 0.02]}>
              <boxGeometry args={[0.012, wallH, 0.012]} />
              <meshBasicMaterial color="#D4A359" />
            </mesh>
          </group>
        )}

        {/* Cabinet Modules & Appliances across all active walls + island */}
        {visibleModules.map((mod) => (
          <Cabinet3DItem
            key={mod.id}
            mod={mod}
            project={project}
            wallH={wallH}
            selected={mod.id === selectedModuleId}
            openRatio={openRatio}
            explodeRatio={explodeRatio}
            showDimensions3D={showDimensions3D}
            oakGrainTex={oakGrainTex}
            walnutGrainTex={walnutGrainTex}
            onPointerDown={(e) => handleModulePointerDown(mod, e)}
          />
        ))}
      </group>
    </>
  );
}

function RoomWallMesh({
  wallId,
  position,
  rotation,
  lengthM,
  wallH,
  wallW,
  sideW,
  centerZ,
  enableCutaway,
  wallTex,
  wallStyle,
  isShowroom,
  showWallGrid,
  showCrownMolding,
}: {
  wallId: 'A' | 'B' | 'C' | 'D';
  position: [number, number, number];
  rotation: [number, number, number];
  lengthM: number;
  wallH: number;
  wallW: number;
  sideW: number;
  centerZ: number;
  enableCutaway: boolean;
  wallTex: THREE.CanvasTexture;
  wallStyle: WallStyle;
  isShowroom: boolean;
  showWallGrid: boolean;
  showCrownMolding: boolean;
}) {
  const { camera } = useThree();
  const bodyRef = useRef<THREE.Group>(null);

  useFrame(() => {
    if (!bodyRef.current) return;
    if (!enableCutaway) {
      bodyRef.current.visible = true;
      return;
    }
    let behind = false;
    if (wallId === 'A') behind = camera.position.z < -centerZ + 0.12;
    else if (wallId === 'B') behind = camera.position.x > wallW / 2 - 0.12;
    else if (wallId === 'C') behind = camera.position.z > sideW - centerZ - 0.12;
    else if (wallId === 'D') behind = camera.position.x < -wallW / 2 + 0.12;
    bodyRef.current.visible = !behind;
  });

  const wallRoughness =
    wallStyle === 'white_marble' ||
    wallStyle === 'ceramic_tile' ||
    wallStyle === 'subway_tile'
      ? 0.42
      : wallStyle === 'wood_slat'
        ? 0.62
        : 0.88;

  return (
    <group position={position} rotation={rotation}>
      {/* Always visible low plinth baseboard guide */}
      {showCrownMolding && (
        <mesh position={[lengthM / 2, 0.03, 0.006]} receiveShadow>
          <boxGeometry args={[lengthM, 0.06, 0.012]} />
          <meshStandardMaterial color={isShowroom ? '#C4B8A5' : '#1D1B18'} />
        </mesh>
      )}

      {/* Full drywall + crown + workshop grid (hidden smoothly when camera orbits behind wall) */}
      <group ref={bodyRef}>
        <mesh position={[lengthM / 2, wallH / 2, -0.02]} receiveShadow>
          <boxGeometry args={[lengthM, wallH, 0.04]} />
          <meshStandardMaterial
            map={wallTex}
            color="#ffffff"
            roughness={wallRoughness}
          />
        </mesh>
        {showCrownMolding && (
          <mesh position={[lengthM / 2, wallH + 0.015, -0.01]}>
            <boxGeometry args={[lengthM, 0.03, 0.05]} />
            <meshStandardMaterial
              color={isShowroom ? '#35302B' : '#D4A359'}
              roughness={0.5}
            />
          </mesh>
        )}
        {!isShowroom && showWallGrid && (
          <>
            <WallGridLines lengthM={lengthM} wallH={wallH} />
            {wallId === 'A' && lengthM >= 1.6 && (
              <>
                <SocketMarker x={lengthM * 0.3} y={1.12} />
                <SocketMarker x={lengthM * 0.72} y={1.12} />
              </>
            )}
          </>
        )}
      </group>
    </group>
  );
}

function WallGridLines({
  lengthM,
  wallH,
}: {
  lengthM: number;
  wallH: number;
}) {
  const geo = useMemo(() => {
    const positions: number[] = [];
    const step = 0.3;
    for (let x = 0; x <= lengthM + 0.001; x += step) {
      const cx = Math.min(lengthM, x);
      positions.push(cx, 0, 0.006, cx, wallH, 0.006);
    }
    for (let y = 0; y <= wallH + 0.001; y += step) {
      const cy = Math.min(wallH, y);
      positions.push(0, cy, 0.006, lengthM, cy, 0.006);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(positions, 3)
    );
    return g;
  }, [lengthM, wallH]);

  useEffect(() => {
    return () => geo.dispose();
  }, [geo]);

  return (
    <lineSegments geometry={geo}>
      <lineBasicMaterial color="#3B362F" transparent opacity={0.8} />
    </lineSegments>
  );
}

function RoomDoor3D({
  door,
  wallWidthCm,
  sideWallWidthCm,
  wallW,
  sideW,
  centerZ,
  enableCutaway,
  selected,
  openRatio,
  showSwingArc,
  onPointerDown,
}: {
  door: RoomDoor;
  wallWidthCm: number;
  sideWallWidthCm: number;
  wallW: number;
  sideW: number;
  centerZ: number;
  enableCutaway: boolean;
  selected: boolean;
  openRatio: number;
  showSwingArc: boolean;
  onPointerDown: (e: ThreeEvent<PointerEvent>) => void;
}) {
  const { camera } = useThree();
  const bodyRef = useRef<THREE.Group>(null);
  const leafPivotRef = useRef<THREE.Group>(null);
  const rightLeafPivotRef = useRef<THREE.Group>(null);

  const tf = useMemo(
    () => getRoomDoorWorldTransform(door, wallWidthCm, sideWallWidthCm),
    [door, wallWidthCm, sideWallWidthCm]
  );
  const palette = ROOM_DOOR_COLORS[door.color] ?? ROOM_DOOR_COLORS.oak;
  const W = door.widthCm * 0.01;
  const H = door.heightCm * 0.01;
  const frameW = 0.065;
  const frameD = 0.075;
  const leafW = Math.max(0.3, W - 2 * frameW);
  const leafH = Math.max(0.8, H - frameW);
  const isDouble = door.widthCm >= 130;
  const isOut = door.swing.startsWith('out_');
  const isRightHinge = door.swing.endsWith('_right');

  useFrame((_, delta) => {
    if (bodyRef.current) {
      if (!enableCutaway) {
        bodyRef.current.visible = true;
      } else {
        let behind = false;
        if (door.wall === 'A') behind = camera.position.z < -centerZ + 0.12;
        else if (door.wall === 'B') behind = camera.position.x > wallW / 2 - 0.12;
        else if (door.wall === 'C')
          behind = camera.position.z > sideW - centerZ - 0.12;
        else if (door.wall === 'D') behind = camera.position.x < -wallW / 2 + 0.12;
        bodyRef.current.visible = !behind;
      }
    }

    const angleMag = Math.max(0.06, openRatio * 1.32);
    const step = Math.min(1, delta * 7);
    if (leafPivotRef.current) {
      const sign = isDouble
        ? isOut
          ? -1
          : 1
        : isRightHinge
          ? isOut
            ? 1
            : -1
          : isOut
            ? -1
            : 1;
      leafPivotRef.current.rotation.y = THREE.MathUtils.lerp(
        leafPivotRef.current.rotation.y,
        sign * angleMag,
        step
      );
    }
    if (rightLeafPivotRef.current) {
      const signR = isOut ? 1 : -1;
      rightLeafPivotRef.current.rotation.y = THREE.MathUtils.lerp(
        rightLeafPivotRef.current.rotation.y,
        signR * angleMag,
        step
      );
    }
  });

  const singleLeafW = isDouble ? leafW / 2 - 0.003 : leafW;

  return (
    <group
      position={[tf.posCm[0] * 0.01, 0, tf.posCm[2] * 0.01]}
      rotation={[0, tf.rotY, 0]}
      onPointerDown={onPointerDown}
    >
      {/* Floor Threshold */}
      <mesh position={[W / 2, 0.008, 0.018]} receiveShadow>
        <boxGeometry args={[W, 0.016, 0.07]} />
        <meshStandardMaterial color="#8E867B" roughness={0.5} metalness={0.2} />
      </mesh>

      {/* Optional Floor Swing Clearance Arc */}
      {showSwingArc && (
        <mesh
          position={[W / 2, 0.008, isOut ? -0.32 : 0.34]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <planeGeometry args={[W * 0.94, 0.62]} />
          <meshBasicMaterial
            color={selected ? '#D4A359' : '#7C7469'}
            transparent
            opacity={selected ? 0.18 : 0.09}
            depthWrite={false}
            polygonOffset
            polygonOffsetFactor={-2}
            polygonOffsetUnits={-2}
          />
        </mesh>
      )}

      {/* Tall Door Frame & Articulated Leaf(s) */}
      <group ref={bodyRef}>
        {/* Dark Interior Doorway Backing */}
        <mesh position={[W / 2, H / 2, -0.006]}>
          <boxGeometry args={[leafW, leafH, 0.018]} />
          <meshStandardMaterial color="#121110" roughness={0.9} />
        </mesh>
        {/* Left Jamb + Top Header + Right Jamb */}
        <mesh position={[frameW / 2, H / 2, 0.018]} castShadow receiveShadow>
          <boxGeometry args={[frameW, H, frameD]} />
          <meshStandardMaterial color={palette.frameHex} roughness={0.55} />
        </mesh>
        <mesh
          position={[W - frameW / 2, H / 2, 0.018]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[frameW, H, frameD]} />
          <meshStandardMaterial color={palette.frameHex} roughness={0.55} />
        </mesh>
        <mesh position={[W / 2, H - frameW / 2, 0.018]} castShadow receiveShadow>
          <boxGeometry args={[W, frameW, frameD]} />
          <meshStandardMaterial color={palette.frameHex} roughness={0.55} />
        </mesh>

        {/* Door Leaf (Single or Double) */}
        {isDouble ? (
          <>
            <group ref={leafPivotRef} position={[frameW, leafH / 2, 0.02]}>
              <mesh position={[singleLeafW / 2, 0, 0]} castShadow receiveShadow>
                <boxGeometry args={[singleLeafW, leafH - 0.01, 0.042]} />
                <meshStandardMaterial color={palette.leafHex} roughness={0.48} />
              </mesh>
              <mesh position={[singleLeafW - 0.06, -0.04, 0.028]}>
                <boxGeometry args={[0.09, 0.016, 0.024]} />
                <meshStandardMaterial
                  color="#C8CFD6"
                  metalness={0.82}
                  roughness={0.22}
                />
              </mesh>
            </group>
            <group ref={rightLeafPivotRef} position={[W - frameW, leafH / 2, 0.02]}>
              <mesh position={[-singleLeafW / 2, 0, 0]} castShadow receiveShadow>
                <boxGeometry args={[singleLeafW, leafH - 0.01, 0.042]} />
                <meshStandardMaterial color={palette.leafHex} roughness={0.48} />
              </mesh>
              <mesh position={[-singleLeafW + 0.06, -0.04, 0.028]}>
                <boxGeometry args={[0.09, 0.016, 0.024]} />
                <meshStandardMaterial
                  color="#C8CFD6"
                  metalness={0.82}
                  roughness={0.22}
                />
              </mesh>
            </group>
          </>
        ) : (
          <group
            ref={leafPivotRef}
            position={[isRightHinge ? W - frameW : frameW, leafH / 2, 0.02]}
          >
            <mesh
              position={[isRightHinge ? -singleLeafW / 2 : singleLeafW / 2, 0, 0]}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[singleLeafW, leafH - 0.01, 0.042]} />
              <meshStandardMaterial color={palette.leafHex} roughness={0.48} />
            </mesh>
            <mesh
              position={[
                isRightHinge ? -singleLeafW + 0.06 : singleLeafW - 0.06,
                -0.04,
                0.028,
              ]}
            >
              <boxGeometry args={[0.095, 0.016, 0.026]} />
              <meshStandardMaterial
                color="#C8CFD6"
                metalness={0.82}
                roughness={0.22}
              />
            </mesh>
          </group>
        )}

        {selected && (
          <mesh position={[W / 2, H / 2, 0.022]}>
            <boxGeometry args={[W + 0.02, H + 0.02, frameD + 0.03]} />
            <meshBasicMaterial
              color="#D4A359"
              wireframe
              transparent
              opacity={0.8}
            />
          </mesh>
        )}
      </group>
    </group>
  );
}

function RoomWindow3D({
  win,
  wallWidthCm,
  sideWallWidthCm,
  wallW,
  sideW,
  centerZ,
  enableCutaway,
  selected,
  skyTex,
  onPointerDown,
}: {
  win: RoomWindow;
  wallWidthCm: number;
  sideWallWidthCm: number;
  wallW: number;
  sideW: number;
  centerZ: number;
  enableCutaway: boolean;
  selected: boolean;
  skyTex: THREE.CanvasTexture;
  onPointerDown: (e: ThreeEvent<PointerEvent>) => void;
}) {
  const { camera } = useThree();
  const bodyRef = useRef<THREE.Group>(null);
  const tf = useMemo(
    () => getRoomWindowWorldTransform(win, wallWidthCm, sideWallWidthCm),
    [win, wallWidthCm, sideWallWidthCm]
  );
  const palette = ROOM_DOOR_COLORS[win.color] ?? ROOM_DOOR_COLORS.white;
  const W = win.widthCm * 0.01;
  const H = win.heightCm * 0.01;
  const sillY = win.sillHeightCm * 0.01;
  const frameT = 0.055;
  const frameD = 0.07;

  useFrame(() => {
    if (!bodyRef.current) return;
    if (!enableCutaway) {
      bodyRef.current.visible = true;
      return;
    }
    let behind = false;
    if (win.wall === 'A') behind = camera.position.z < -centerZ + 0.12;
    else if (win.wall === 'B') behind = camera.position.x > wallW / 2 - 0.12;
    else if (win.wall === 'C')
      behind = camera.position.z > sideW - centerZ - 0.12;
    else if (win.wall === 'D') behind = camera.position.x < -wallW / 2 + 0.12;
    bodyRef.current.visible = !behind;
  });

  return (
    <group
      position={[tf.posCm[0] * 0.01, sillY, tf.posCm[2] * 0.01]}
      rotation={[0, tf.rotY, 0]}
      onPointerDown={onPointerDown}
    >
      <group ref={bodyRef}>
        {/* Sky backdrop glass plane */}
        <mesh position={[W / 2, H / 2, 0.008]}>
          <planeGeometry args={[Math.max(0.2, W - frameT * 2), Math.max(0.2, H - frameT * 2)]} />
          <meshStandardMaterial
            map={skyTex}
            roughness={0.18}
            metalness={0.05}
            emissive="#4B7EB0"
            emissiveIntensity={0.2}
          />
        </mesh>
        {/* Subtle Glass Reflection Sheet */}
        <mesh position={[W / 2, H / 2, 0.02]}>
          <planeGeometry args={[Math.max(0.2, W - frameT * 2), Math.max(0.2, H - frameT * 2)]} />
          <meshStandardMaterial
            color="#DCEEFF"
            transparent
            opacity={0.18}
            roughness={0.08}
            metalness={0.35}
          />
        </mesh>
        {/* Outer Frame: Bottom Sill, Top Header, Left & Right Jambs */}
        <mesh position={[W / 2, frameT / 2, 0.028]} castShadow receiveShadow>
          <boxGeometry args={[W + 0.05, 0.032, frameD + 0.045]} />
          <meshStandardMaterial color={palette.frameHex} roughness={0.42} />
        </mesh>
        <mesh position={[W / 2, H - frameT / 2, 0.018]} castShadow receiveShadow>
          <boxGeometry args={[W, frameT, frameD]} />
          <meshStandardMaterial color={palette.leafHex} roughness={0.45} />
        </mesh>
        <mesh position={[frameT / 2, H / 2, 0.018]} castShadow receiveShadow>
          <boxGeometry args={[frameT, H, frameD]} />
          <meshStandardMaterial color={palette.leafHex} roughness={0.45} />
        </mesh>
        <mesh position={[W - frameT / 2, H / 2, 0.018]} castShadow receiveShadow>
          <boxGeometry args={[frameT, H, frameD]} />
          <meshStandardMaterial color={palette.leafHex} roughness={0.45} />
        </mesh>
        {/* Center Mullion when >= 95 cm wide */}
        {W >= 0.95 && (
          <mesh position={[W / 2, H / 2, 0.02]} castShadow>
            <boxGeometry args={[0.04, H - frameT, frameD * 0.72]} />
            <meshStandardMaterial color={palette.leafHex} roughness={0.45} />
          </mesh>
        )}
        {selected && (
          <mesh position={[W / 2, H / 2, 0.022]}>
            <boxGeometry args={[W + 0.03, H + 0.03, frameD + 0.04]} />
            <meshBasicMaterial
              color="#D4A359"
              wireframe
              transparent
              opacity={0.85}
            />
          </mesh>
        )}
      </group>
    </group>
  );
}

function SocketMarker({ x, y }: { x: number; y: number }) {
  return (
    <group position={[x, y, 0.005]}>
      <mesh>
        <boxGeometry args={[0.09, 0.06, 0.006]} />
        <meshStandardMaterial color="#3A3731" />
      </mesh>
      <mesh position={[-0.02, 0, 0.004]}>
        <cylinderGeometry args={[0.014, 0.014, 0.003, 12]} />
        <meshStandardMaterial color="#181715" />
      </mesh>
      <mesh position={[0.02, 0, 0.004]}>
        <cylinderGeometry args={[0.014, 0.014, 0.003, 12]} />
        <meshStandardMaterial color="#181715" />
      </mesh>
    </group>
  );
}

function CameraRig({
  controlsRef,
  wallW,
  sideW,
  wallH,
  centerZ,
  roomShape,
  preset,
  presetSeq,
}: {
  controlsRef: React.MutableRefObject<OrbitControlsImpl | null>;
  wallW: number;
  sideW: number;
  wallH: number;
  centerZ: number;
  roomShape: RoomShape;
  preset: CameraPreset;
  presetSeq: number;
}) {
  const { camera, size } = useThree();
  const animatingRef = useRef(true);
  const goalPos = useRef(new THREE.Vector3());
  const goalTarget = useRef(new THREE.Vector3());

  useEffect(() => {
    const aspect = Math.max(0.55, size.width / Math.max(1, size.height));
    const tanHalfV = Math.tan(THREE.MathUtils.degToRad(42 / 2));
    const tanHalfH = tanHalfV * aspect;
    const fitWidthDist = (wallW * 0.62) / tanHalfH + 0.95;
    const dist = Math.max(3.8, fitWidthDist);
    const centerY = wallH * 0.42;
    const targetZ = roomShape === 'O' ? 0 : roomShape === 'L' ? 0.15 : 0.25;

    if (preset === 'front') {
      goalPos.current.set(0, centerY + 0.2, dist + sideW * 0.35);
      goalTarget.current.set(0, centerY, targetZ);
    } else if (preset === 'corner') {
      goalPos.current.set(
        -wallW * 0.55,
        centerY + 1.05,
        dist + sideW * 0.45
      );
      goalTarget.current.set(roomShape === 'L' ? wallW * 0.12 : 0, centerY * 0.85, targetZ);
    } else if (preset === 'top') {
      goalPos.current.set(0, wallH + dist * 0.9, dist * 0.85);
      goalTarget.current.set(0, centerY * 0.6, targetZ);
    } else {
      goalPos.current.set(wallW * 0.35, centerY + 0.65, dist + sideW * 0.25);
      goalTarget.current.set(0, centerY, targetZ);
    }
    animatingRef.current = true;
  }, [preset, presetSeq, wallW, sideW, wallH, centerZ, roomShape, size.width, size.height]);

  useFrame((_, delta) => {
    if (!animatingRef.current) return;
    const step = Math.min(1, delta * 6);
    camera.position.lerp(goalPos.current, step);
    if (controlsRef.current) {
      controlsRef.current.target.lerp(goalTarget.current, step);
      controlsRef.current.update();
    }
    if (camera.position.distanceTo(goalPos.current) < 0.02) {
      animatingRef.current = false;
    }
  });

  const limitAzimuth = roomShape !== 'O';

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={1.3}
      maxDistance={16}
      minPolarAngle={0.18}
      maxPolarAngle={Math.PI / 2 - 0.04}
      minAzimuthAngle={limitAzimuth ? -Math.PI * 0.55 : -Infinity}
      maxAzimuthAngle={limitAzimuth ? Math.PI * 0.55 : Infinity}
      onStart={() => {
        animatingRef.current = false;
      }}
    />
  );
}

function DimensionSprite3D({
  wCm,
  hCm,
  pos,
  selected,
}: {
  wCm: number;
  hCm: number;
  pos: [number, number, number];
  selected: boolean;
}) {
  const tex = useMemo(
    () => createDimensionLabelTexture(`${wCm}×${hCm}`, selected),
    [wCm, hCm, selected]
  );
  useEffect(() => () => tex.dispose(), [tex]);

  return (
    <sprite position={pos} scale={[0.42, 0.11, 1]}>
      <spriteMaterial map={tex} transparent depthTest={false} />
    </sprite>
  );
}

function Cabinet3DItem({
  mod,
  project,
  wallH,
  selected,
  openRatio,
  explodeRatio,
  showDimensions3D,
  oakGrainTex,
  walnutGrainTex,
  onPointerDown,
}: {
  mod: CabinetModule;
  project: Project;
  wallH: number;
  selected: boolean;
  openRatio: number;
  explodeRatio: number;
  showDimensions3D: boolean;
  oakGrainTex: THREE.CanvasTexture;
  walnutGrainTex: THREE.CanvasTexture;
  onPointerDown: (e: ThreeEvent<PointerEvent>) => void;
}) {
  const geom = useMemo(
    () => buildCabinet3DGeometry(mod, project.settings),
    [mod, project.settings]
  );
  const tf = useMemo(
    () =>
      getModuleWorldTransform(
        mod,
        project.wallWidthCm,
        project.sideWallWidthCm ?? 220
      ),
    [mod, project.wallWidthCm, project.sideWallWidthCm]
  );
  const palette = CABINET_COLORS[mod.color] ?? CABINET_COLORS.oak;
  const carcassPalette =
    CABINET_COLORS[
      mod.carcassColor ?? project.settings.carcassColor ?? 'white'
    ] ?? CABINET_COLORS.white;
  const plinthPalette =
    CABINET_COLORS[project.settings.plinthColor ?? 'anthracite'] ??
    CABINET_COLORS.anthracite;
  const resolvedHandleColor =
    mod.handleColor && mod.handleColor !== 'auto'
      ? HANDLE_COLORS[mod.handleColor].hex
      : palette.handle;

  const frontTex =
    mod.color === 'oak'
      ? oakGrainTex
      : mod.color === 'walnut'
        ? walnutGrainTex
        : null;

  return (
    <group
      position={[tf.posCm[0] * 0.01, tf.posCm[1] * 0.01, tf.posCm[2] * 0.01]}
      rotation={[0, tf.rotY, 0]}
      onPointerDown={onPointerDown}
    >
      {/* Standalone Non-Cutlist 3D Appliances */}
      {geom.standaloneAppliance === 'hood' && (
        <Hood3DModel
          w={geom.widthM}
          h={geom.heightM}
          d={geom.depthM}
          elevM={geom.elevationM}
          wallH={wallH}
        />
      )}
      {geom.standaloneAppliance === 'fridge' && (
        <Fridge3DModel w={geom.widthM} h={geom.heightM} d={geom.depthM} />
      )}
      {geom.standaloneAppliance === 'dishwasher' && (
        <Dishwasher3DModel w={geom.widthM} h={geom.heightM} d={geom.depthM} />
      )}

      {/* Curved End Cabinet */}
      {geom.isCurvedEnd && (
        <CurvedEndCabinet3D
          mod={mod}
          geom={geom}
          boardT={Math.max(0.012, project.settings.boardThicknessMm * 0.001)}
          fill={palette.fill}
          carcassColor={carcassPalette.fill}
          plinthColor={plinthPalette.fill}
          grainTex={frontTex}
          explodeRatio={explodeRatio}
        />
      )}

      {/* Carcass / Back / Shelves / Plinth */}
      {!geom.isCurvedEnd &&
        geom.staticParts.map((part) => (
          <ExplodableStaticPart
            key={part.id}
            part={part}
            explodeRatio={explodeRatio}
            carcassColor={carcassPalette.fill}
            plinthColor={plinthPalette.fill}
          />
        ))}

      {/* Realistic 3D Built-In Oven Model inside open oven niche */}
      {geom.ovenNiche && (
        <BuiltInOven3DModel
          widthM={geom.widthM}
          niche={geom.ovenNiche}
          explodeRatio={explodeRatio}
        />
      )}

      {/* Articulated Doors (side-hinged + top-hinged lift-up) */}
      {geom.doors.map((door) => (
        <AnimatedDoor
          key={door.id}
          door={door}
          openRatio={openRatio}
          explodeRatio={explodeRatio}
          fill={palette.fill}
          handleColor={resolvedHandleColor}
          grainTex={frontTex}
        />
      ))}

      {/* Sliding Drawers */}
      {geom.drawers.map((drawer, idx) => (
        <AnimatedDrawer
          key={drawer.id}
          drawer={drawer}
          index={idx}
          openRatio={openRatio}
          explodeRatio={explodeRatio}
          fill={palette.fill}
          handleColor={resolvedHandleColor}
          grainTex={frontTex}
        />
      ))}

      {/* Optional 3D Dimension Label */}
      {showDimensions3D && (
        <DimensionSprite3D
          wCm={mod.widthCm}
          hCm={mod.heightCm}
          pos={[
            geom.widthM / 2,
            geom.heightM + 0.09,
            geom.depthM * 0.65,
          ]}
          selected={selected}
        />
      )}

      {/* Selection Highlight Wireframe */}
      {selected && (
        <mesh position={[geom.widthM / 2, geom.heightM / 2, geom.depthM / 2]}>
          <boxGeometry
            args={[
              geom.widthM + 0.014,
              geom.heightM + 0.014,
              geom.depthM + 0.036,
            ]}
          />
          <meshBasicMaterial
            color={mod.locked ? '#8EC882' : '#D4A359'}
            wireframe
            transparent
            opacity={0.78}
          />
        </mesh>
      )}
    </group>
  );
}

function BuiltInOven3DModel({
  widthM,
  niche,
  explodeRatio,
}: {
  widthM: number;
  niche: OvenNiche3D;
  explodeRatio: number;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const basePos = useMemo(
    () => new THREE.Vector3(widthM / 2, niche.centerY, niche.depthM * 0.52),
    [niche.centerY, niche.depthM, widthM]
  );
  const goalPos = useMemo(
    () =>
      new THREE.Vector3(
        widthM / 2,
        niche.centerY,
        niche.depthM * 0.52 + 0.34 * explodeRatio
      ),
    [explodeRatio, niche.centerY, niche.depthM, widthM]
  );

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    groupRef.current.position.lerp(goalPos, Math.min(1, delta * 7));
  });

  const ovW = Math.max(0.32, niche.widthM - 0.01);
  const ovH = Math.max(0.38, niche.heightM - 0.012);
  const ovD = Math.max(0.28, niche.depthM - 0.04);
  const frontZ = ovD / 2;

  return (
    <group ref={groupRef} position={[basePos.x, basePos.y, basePos.z]}>
      {/* Recessed Oven Cavity Shell */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[ovW, ovH, ovD]} />
        <meshStandardMaterial color="#2A2C30" metalness={0.55} roughness={0.42} />
      </mesh>
      {/* Brushed Inox Control Fascia Header */}
      <mesh position={[0, ovH * 0.4, frontZ + 0.008]} castShadow>
        <boxGeometry args={[ovW - 0.004, ovH * 0.16, 0.014]} />
        <meshStandardMaterial color="#9BA2AA" metalness={0.78} roughness={0.26} />
      </mesh>
      {/* Warm Digital Display LED */}
      <mesh position={[0, ovH * 0.4, frontZ + 0.017]}>
        <boxGeometry args={[0.11, 0.022, 0.004]} />
        <meshStandardMaterial
          color="#D4A359"
          emissive="#D4A359"
          emissiveIntensity={1.2}
        />
      </mesh>
      {/* 2 Rotary Knobs */}
      {[-ovW * 0.32, ovW * 0.32].map((kx, idx) => (
        <mesh
          key={idx}
          position={[kx, ovH * 0.4, frontZ + 0.022]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <cylinderGeometry args={[0.015, 0.015, 0.016, 14]} />
          <meshStandardMaterial color="#202225" metalness={0.6} roughness={0.3} />
        </mesh>
      ))}
      {/* Tinted Semi-Transparent Oven Door Glass + Interior Wire Shelf Hint */}
      <mesh position={[0, -ovH * 0.08, frontZ + 0.006]} castShadow>
        <boxGeometry args={[ovW - 0.016, ovH * 0.72, 0.012]} />
        <meshStandardMaterial
          color="#1D2024"
          metalness={0.35}
          roughness={0.14}
          transparent
          opacity={0.86}
        />
      </mesh>
      {/* Oven Interior Subtle Silver Rack Line */}
      <mesh position={[0, -ovH * 0.1, frontZ + 0.002]}>
        <boxGeometry args={[ovW * 0.72, 0.008, 0.006]} />
        <meshStandardMaterial color="#8E949B" metalness={0.7} roughness={0.3} />
      </mesh>
      {/* Brushed Aluminum Oven Bar Handle */}
      <mesh position={[0, ovH * 0.22, frontZ + 0.026]} castShadow>
        <boxGeometry args={[ovW * 0.78, 0.014, 0.016]} />
        <meshStandardMaterial color="#CED4DA" metalness={0.84} roughness={0.22} />
      </mesh>
    </group>
  );
}

function Hood3DModel({
  w,
  h,
  d,
  elevM,
  wallH,
}: {
  w: number;
  h: number;
  d: number;
  elevM: number;
  wallH: number;
}) {
  const chimneyH = Math.max(0.28, wallH - elevM - h * 0.55);
  return (
    <group>
      {/* Brushed Inox Chimney Duct */}
      <mesh
        position={[w / 2, h * 0.55 + chimneyH / 2, 0.13]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[Math.min(0.32, w * 0.38), chimneyH, 0.24]} />
        <meshStandardMaterial
          color="#A6ADB4"
          metalness={0.78}
          roughness={0.32}
        />
      </mesh>
      {/* Bottom motor housing & warm LED strip */}
      <mesh position={[w / 2, 0.06, 0.14]} castShadow receiveShadow>
        <boxGeometry args={[w * 0.94, 0.09, 0.26]} />
        <meshStandardMaterial
          color="#232528"
          metalness={0.5}
          roughness={0.4}
        />
      </mesh>
      <mesh position={[w / 2, 0.014, 0.14]}>
        <boxGeometry args={[w * 0.65, 0.006, 0.03]} />
        <meshStandardMaterial
          color="#FFF1D0"
          emissive="#FFCB7A"
          emissiveIntensity={1.6}
        />
      </mesh>
      {/* Angled Tempered Black Glass Visor */}
      <group position={[w / 2, h * 0.34, d * 0.55]} rotation={[-0.56, 0, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[w - 0.01, h * 0.72, 0.024]} />
          <meshStandardMaterial
            color="#121316"
            metalness={0.35}
            roughness={0.12}
          />
        </mesh>
        {/* Touch LED panel indicator */}
        <mesh position={[0, -h * 0.22, 0.014]}>
          <boxGeometry args={[0.14, 0.012, 0.004]} />
          <meshStandardMaterial
            color="#D4A359"
            emissive="#D4A359"
            emissiveIntensity={1.1}
          />
        </mesh>
      </group>
    </group>
  );
}

function Fridge3DModel({ w, h, d }: { w: number; h: number; d: number }) {
  const freezerH = h * 0.3;
  const upperH = h * 0.68;
  return (
    <group>
      {/* Main Body */}
      <mesh position={[w / 2, h / 2, d / 2 - 0.015]} castShadow receiveShadow>
        <boxGeometry args={[w - 0.01, h, d - 0.03]} />
        <meshStandardMaterial
          color="#788088"
          metalness={0.68}
          roughness={0.36}
        />
      </mesh>
      {/* Left Upper Door */}
      <mesh
        position={[w * 0.25, freezerH + upperH / 2 + 0.01, d - 0.012]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[w * 0.485, upperH, 0.025]} />
        <meshStandardMaterial
          color="#B5BDC4"
          metalness={0.76}
          roughness={0.26}
        />
      </mesh>
      {/* Right Upper Door */}
      <mesh
        position={[w * 0.75, freezerH + upperH / 2 + 0.01, d - 0.012]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[w * 0.485, upperH, 0.025]} />
        <meshStandardMaterial
          color="#B5BDC4"
          metalness={0.76}
          roughness={0.26}
        />
      </mesh>
      {/* Lower Freezer Door */}
      <mesh position={[w / 2, freezerH / 2, d - 0.012]} castShadow receiveShadow>
        <boxGeometry args={[w - 0.012, freezerH - 0.01, 0.025]} />
        <meshStandardMaterial
          color="#AEB6BD"
          metalness={0.76}
          roughness={0.28}
        />
      </mesh>
      {/* Vertical Handles */}
      <mesh position={[w * 0.45, freezerH + upperH * 0.45, d + 0.014]}>
        <boxGeometry args={[0.014, upperH * 0.52, 0.022]} />
        <meshStandardMaterial color="#25272A" metalness={0.6} roughness={0.3} />
      </mesh>
      <mesh position={[w * 0.55, freezerH + upperH * 0.45, d + 0.014]}>
        <boxGeometry args={[0.014, upperH * 0.52, 0.022]} />
        <meshStandardMaterial color="#25272A" metalness={0.6} roughness={0.3} />
      </mesh>
      {/* Dispenser recess */}
      <mesh position={[w * 0.25, freezerH + upperH * 0.52, d + 0.002]}>
        <boxGeometry args={[0.16, 0.24, 0.006]} />
        <meshStandardMaterial color="#18191B" roughness={0.25} />
      </mesh>
    </group>
  );
}

function Dishwasher3DModel({ w, h, d }: { w: number; h: number; d: number }) {
  return (
    <group>
      <mesh position={[w / 2, h / 2, d / 2]} castShadow receiveShadow>
        <boxGeometry args={[w - 0.008, h, d]} />
        <meshStandardMaterial
          color="#B4BCC3"
          metalness={0.74}
          roughness={0.28}
        />
      </mesh>
      {/* Dark Control Fascia */}
      <mesh position={[w / 2, h - 0.065, d + 0.004]}>
        <boxGeometry args={[w - 0.016, 0.11, 0.01]} />
        <meshStandardMaterial color="#1A1B1E" roughness={0.22} metalness={0.3} />
      </mesh>
      {/* Pocket handle & digital LED */}
      <mesh position={[w / 2, h - 0.08, d + 0.012]}>
        <boxGeometry args={[0.18, 0.02, 0.012]} />
        <meshStandardMaterial color="#45484E" metalness={0.7} roughness={0.3} />
      </mesh>
      <mesh position={[w * 0.22, h - 0.045, d + 0.01]}>
        <boxGeometry args={[0.07, 0.014, 0.004]} />
        <meshStandardMaterial
          color="#D4A359"
          emissive="#D4A359"
          emissiveIntensity={1.2}
        />
      </mesh>
    </group>
  );
}

function CurvedEndCabinet3D({
  mod,
  geom,
  boardT,
  fill,
  carcassColor,
  plinthColor,
  grainTex,
  explodeRatio,
}: {
  mod: CabinetModule;
  geom: ReturnType<typeof buildCabinet3DGeometry>;
  boardT: number;
  fill: string;
  carcassColor: string;
  plinthColor: string;
  grainTex: THREE.CanvasTexture | null;
  explodeRatio: number;
}) {
  const { widthM: W, heightM: H, depthM: D, elevationM } = geom;

  const quarterPlateGeo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(W, 0);
    shape.absellipse(0, 0, W, D, 0, Math.PI / 2, false, 0);
    shape.lineTo(0, D);
    shape.closePath();
    return new THREE.ExtrudeGeometry(shape, {
      depth: boardT,
      bevelEnabled: false,
      curveSegments: 24,
    });
  }, [W, D, boardT]);

  useEffect(() => {
    return () => quarterPlateGeo.dispose();
  }, [quarterPlateGeo]);

  const off = explodeRatio * 0.14;

  return (
    <group>
      {/* Back / Left Side Panels */}
      <mesh position={[boardT / 2 - off, H / 2, D / 2]} castShadow receiveShadow>
        <boxGeometry args={[boardT, H, D]} />
        <meshStandardMaterial color={carcassColor} roughness={0.72} />
      </mesh>
      <mesh position={[W / 2, H / 2, boardT / 2 - off]} castShadow receiveShadow>
        <boxGeometry args={[W, H, boardT]} />
        <meshStandardMaterial color={carcassColor} roughness={0.72} />
      </mesh>

      {/* Bottom & Top Quarter-Circle Plates */}
      <mesh
        geometry={quarterPlateGeo}
        position={[0, boardT - off, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          color={grainTex ? '#ffffff' : fill}
          map={grainTex}
          roughness={0.55}
        />
      </mesh>
      <mesh
        geometry={quarterPlateGeo}
        position={[0, H + off, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          color={grainTex ? '#ffffff' : fill}
          map={grainTex}
          roughness={0.55}
        />
      </mesh>

      {/* Curved Shelves */}
      {geom.staticParts.map((sp) => (
        <mesh
          key={sp.id}
          geometry={quarterPlateGeo}
          position={[0, sp.pos[1], 0]}
          rotation={[Math.PI / 2, 0, 0]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial color={carcassColor} roughness={0.72} />
        </mesh>
      ))}

      {/* Curved Front Door (if closed doorCount > 0) */}
      {mod.doorCount > 0 && mod.doorStyle !== 'open' && (
        <mesh
          position={[off, H / 2, off]}
          scale={[1, 1, D / Math.max(0.05, W)]}
          castShadow
          receiveShadow
        >
          <cylinderGeometry
            args={[W, W, H - 0.006, 24, 1, false, 0, Math.PI / 2]}
          />
          <meshStandardMaterial
            color={grainTex ? '#ffffff' : fill}
            map={grainTex}
            roughness={0.48}
          />
        </mesh>
      )}

      {/* Plinth */}
      {elevationM > 0.01 && (
        <mesh
          geometry={quarterPlateGeo}
          position={[0, 0, 0]}
          scale={[0.92, 0.92, elevationM / boardT]}
          rotation={[Math.PI / 2, 0, 0]}
          receiveShadow
        >
          <meshStandardMaterial color={plinthColor} roughness={0.8} />
        </mesh>
      )}
    </group>
  );
}

function ExplodableStaticPart({
  part,
  explodeRatio,
  carcassColor,
  plinthColor,
}: {
  part: CabinetBoxPart;
  explodeRatio: number;
  carcassColor: string;
  plinthColor: string;
}) {
  const ref = useRef<THREE.Mesh>(null);
  const goal = useMemo(
    () =>
      new THREE.Vector3(
        part.pos[0] + part.explodeDir[0] * explodeRatio,
        part.pos[1] + part.explodeDir[1] * explodeRatio,
        part.pos[2] + part.explodeDir[2] * explodeRatio
      ),
    [part.pos, part.explodeDir, explodeRatio]
  );

  useFrame((_, delta) => {
    if (!ref.current) return;
    ref.current.position.lerp(goal, Math.min(1, delta * 7));
  });

  const color =
    part.kind === 'plinth'
      ? plinthColor
      : part.kind === 'appliance'
        ? '#1C1D20'
        : part.kind === 'back'
          ? '#D8D2C7'
          : carcassColor;

  return (
    <mesh ref={ref} position={part.pos} castShadow receiveShadow>
      <boxGeometry args={part.size} />
      <meshStandardMaterial
        color={color}
        roughness={part.kind === 'appliance' ? 0.24 : 0.72}
        metalness={part.kind === 'appliance' ? 0.45 : 0.04}
      />
    </mesh>
  );
}

function AnimatedDoor({
  door,
  openRatio,
  explodeRatio,
  fill,
  handleColor,
  grainTex,
}: {
  door: DoorPart3D;
  openRatio: number;
  explodeRatio: number;
  fill: string;
  handleColor: string;
  grainTex: THREE.CanvasTexture | null;
}) {
  const pivotRef = useRef<THREE.Group>(null);
  const goalPos = useMemo(
    () =>
      new THREE.Vector3(
        door.pivotPos[0] + door.explodeDir[0] * explodeRatio,
        door.pivotPos[1] + door.explodeDir[1] * explodeRatio,
        door.pivotPos[2] + door.explodeDir[2] * explodeRatio
      ),
    [door.pivotPos, door.explodeDir, explodeRatio]
  );

  useFrame((_, delta) => {
    if (!pivotRef.current) return;
    const step = Math.min(1, delta * 7);
    pivotRef.current.position.lerp(goalPos, step);

    const effOpen = explodeRatio > 0.05 ? 0 : openRatio;
    if (door.openAxis === 'x') {
      const targetRotX = -1.2 * effOpen;
      pivotRef.current.rotation.x = THREE.MathUtils.lerp(
        pivotRef.current.rotation.x,
        targetRotX,
        step
      );
      pivotRef.current.rotation.y = THREE.MathUtils.lerp(
        pivotRef.current.rotation.y,
        0,
        step
      );
    } else {
      const targetRotY =
        (door.hingeSide === 'left' ? -1.4 : 1.4) * effOpen;
      pivotRef.current.rotation.y = THREE.MathUtils.lerp(
        pivotRef.current.rotation.y,
        targetRotY,
        step
      );
      pivotRef.current.rotation.x = THREE.MathUtils.lerp(
        pivotRef.current.rotation.x,
        0,
        step
      );
    }
  });

  return (
    <group ref={pivotRef} position={door.pivotPos}>
      <mesh position={door.panelOffset} castShadow receiveShadow>
        <boxGeometry args={door.size} />
        <meshStandardMaterial
          color={grainTex ? '#ffffff' : fill}
          map={grainTex}
          roughness={0.48}
          metalness={0.05}
        />
      </mesh>
      {door.handleSize[0] > 0.0005 && (
        <mesh position={door.handleOffset} castShadow>
          <boxGeometry args={door.handleSize} />
          <meshStandardMaterial
            color={handleColor}
            roughness={0.3}
            metalness={0.65}
          />
        </mesh>
      )}
    </group>
  );
}

function AnimatedDrawer({
  drawer,
  index,
  openRatio,
  explodeRatio,
  fill,
  handleColor,
  grainTex,
}: {
  drawer: DrawerPart3D;
  index: number;
  openRatio: number;
  explodeRatio: number;
  fill: string;
  handleColor: string;
  grainTex: THREE.CanvasTexture | null;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const goalPos = useMemo(() => {
    if (explodeRatio > 0.05) {
      return new THREE.Vector3(
        drawer.basePos[0] + drawer.explodeDir[0] * explodeRatio,
        drawer.basePos[1] + drawer.explodeDir[1] * explodeRatio,
        drawer.basePos[2] + drawer.explodeDir[2] * explodeRatio
      );
    }
    return new THREE.Vector3(
      drawer.basePos[0],
      drawer.basePos[1],
      drawer.basePos[2] +
        drawer.maxSlideM * (1 - index * 0.14) * openRatio
    );
  }, [drawer.basePos, drawer.explodeDir, drawer.maxSlideM, index, openRatio, explodeRatio]);

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    groupRef.current.position.lerp(goalPos, Math.min(1, delta * 7));
  });

  return (
    <group ref={groupRef} position={drawer.basePos}>
      <mesh castShadow receiveShadow>
        <boxGeometry args={drawer.frontSize} />
        <meshStandardMaterial
          color={grainTex ? '#ffffff' : fill}
          map={grainTex}
          roughness={0.48}
          metalness={0.05}
        />
      </mesh>
      {drawer.handleSize[0] > 0.0005 && (
        <mesh position={drawer.handleOffset} castShadow>
          <boxGeometry args={drawer.handleSize} />
          <meshStandardMaterial
            color={handleColor}
            roughness={0.3}
            metalness={0.65}
          />
        </mesh>
      )}
      {drawer.boxParts.map((bp, i) => (
        <mesh key={i} position={bp.pos} castShadow receiveShadow>
          <boxGeometry args={bp.size} />
          <meshStandardMaterial
            color={bp.isBack ? '#D2CCC0' : '#EAE6DD'}
            roughness={0.75}
          />
        </mesh>
      ))}
    </group>
  );
}
