import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CATEGORY_MAP,
  DEFAULT_PRICING,
  DEFAULT_ROOM_DOOR,
  DEFAULT_ROOM_WINDOW,
  DEFAULT_SETTINGS,
  buildPresetModules,
  createInitialDemoProjects,
  instantiateTemplate,
} from '../data/presets';
import {
  fitProjectToRoomBounds,
  getActiveWalls,
  getModuleWall,
  resolveCollisionFreeDoorX,
  resolveCollisionFreeIslandPos,
  resolveCollisionFreeWindowX,
  resolveCollisionFreeX,
  snapModuleToNeighbor,
  snapModulesInZone,
  updateModuleWithAutoSnap,
} from '../engine/cabinet3d';
import type {
  CabinetColor,
  CabinetModule,
  ModuleTemplate,
  PerimeterWallId,
  PricingConfig,
  Project,
  ProjectCategory,
  ProjectSettings,
  RoomDoor,
  RoomShape,
  RoomWindow,
  WallId,
} from '../types/furniture';

const STORAGE_KEY_V2 = 'kesimpro_projects_v2';
const STORAGE_KEY_V1 = 'kesimpro_projects_v1';
const DEFAULT_PRICING_KEY = 'kesimpro_default_pricing_v1';
const SEED_ODA_KEY = 'kesimpro_v35_oda_seeded';
const SEED_DOOR_KEY = 'kesimpro_v36_door_seeded';
const SEED_WINDOW_KEY = 'kesimpro_v40_win_seeded';

function loadSavedDefaultPricing(): PricingConfig {
  try {
    const raw = localStorage.getItem(DEFAULT_PRICING_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PricingConfig>;
      return { ...DEFAULT_PRICING, ...parsed };
    }
  } catch {
    // ignore storage errors
  }
  return { ...DEFAULT_PRICING };
}

function normalizeProject(raw: Project): Project {
  const cat = CATEGORY_MAP[raw.category] ?? CATEGORY_MAP.mutfak;
  let doors: RoomDoor[] = raw.doors ?? [];
  if (
    raw.id === 'demo_mutfak_oda_360' &&
    raw.doors === undefined &&
    !localStorage.getItem(SEED_DOOR_KEY)
  ) {
    doors = [
      {
        id: 'door_oda_1',
        ...DEFAULT_ROOM_DOOR,
        wall: 'C',
        xCm: 35,
      },
    ];
    localStorage.setItem(SEED_DOOR_KEY, '1');
  }
  let windows: RoomWindow[] = raw.windows ?? [];
  if (
    raw.id === 'demo_mutfak_oda_360' &&
    raw.windows === undefined &&
    !localStorage.getItem(SEED_WINDOW_KEY)
  ) {
    windows = [
      {
        id: 'win_oda_1',
        ...DEFAULT_ROOM_WINDOW,
        wall: 'C',
        xCm: 165,
      },
    ];
    localStorage.setItem(SEED_WINDOW_KEY, '1');
  }
  return {
    ...raw,
    roomShape: raw.roomShape ?? 'I',
    sideWallWidthCm: raw.sideWallWidthCm ?? cat.defaultSideWallWidthCm,
    settings: { ...DEFAULT_SETTINGS, ...raw.settings },
    pricing: { ...DEFAULT_PRICING, ...raw.pricing },
    doors,
    windows,
    modules: (raw.modules ?? []).map((m) => ({
      ...m,
      wall: m.wall ?? 'A',
      doorStyle: m.doorStyle ?? 'standard',
      verticalDividers: m.verticalDividers ?? 0,
    })),
  };
}

function loadInitialProjects(): Project[] {
  try {
    const rawV2 = localStorage.getItem(STORAGE_KEY_V2);
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as Project[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        const normalized = parsed.map(normalizeProject);
        if (
          !localStorage.getItem(SEED_ODA_KEY) &&
          !normalized.some((p) => p.id === 'demo_mutfak_oda_360')
        ) {
          const odaDemo = createInitialDemoProjects().find(
            (p) => p.id === 'demo_mutfak_oda_360'
          );
          if (odaDemo) {
            localStorage.setItem(SEED_ODA_KEY, '1');
            return [normalized[0], odaDemo, ...normalized.slice(1)];
          }
        }
        return normalized;
      }
    }

    const demos = createInitialDemoProjects();
    const rawV1 = localStorage.getItem(STORAGE_KEY_V1);
    if (rawV1) {
      const parsedV1 = JSON.parse(rawV1) as Project[];
      if (Array.isArray(parsedV1)) {
        const customV1 = parsedV1
          .filter((p) => !p.id.startsWith('demo_'))
          .map(normalizeProject);
        return [...customV1, ...demos];
      }
    }
    return demos;
  } catch {
    return createInitialDemoProjects();
  }
}

function activeWallModules(project: Project): CabinetModule[] {
  const allowed = new Set(getActiveWalls(project.roomShape ?? 'I'));
  return project.modules.filter((m) => allowed.has(getModuleWall(m)));
}

function activeWallDoors(project: Project): RoomDoor[] {
  const allowed = new Set(getActiveWalls(project.roomShape ?? 'I'));
  return (project.doors ?? []).filter((d) => allowed.has(d.wall));
}

function activeWallWindows(project: Project): RoomWindow[] {
  const allowed = new Set(getActiveWalls(project.roomShape ?? 'I'));
  return (project.windows ?? []).filter((w) => allowed.has(w.wall));
}

interface HistoryStack {
  projectId: string;
  past: Project[];
  future: Project[];
  lastPushTs: number;
}

export function useProjects() {
  const [projects, setProjects] = useState<Project[]>(loadInitialProjects);
  const [activeProjectId, setActiveProjectIdState] = useState<string>(
    () => loadInitialProjects()[0]?.id ?? 'demo_mutfak_360'
  );
  const historyRef = useRef<HistoryStack>({
    projectId: activeProjectId,
    past: [],
    future: [],
    lastPushTs: 0,
  });
  const [historyMeta, setHistoryMeta] = useState({
    canUndo: false,
    canRedo: false,
  });

  const syncHistoryMeta = useCallback(() => {
    setHistoryMeta({
      canUndo: historyRef.current.past.length > 0,
      canRedo: historyRef.current.future.length > 0,
    });
  }, []);

  const setActiveProjectId = useCallback(
    (id: string) => {
      setActiveProjectIdState(id);
      historyRef.current = {
        projectId: id,
        past: [],
        future: [],
        lastPushTs: 0,
      };
      syncHistoryMeta();
    },
    [syncHistoryMeta]
  );

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_V2, JSON.stringify(projects));
    } catch {
      // ignore quota errors
    }
  }, [projects]);

  const activeProject =
    projects.find((p) => p.id === activeProjectId) ?? projects[0];

  const updateProject = useCallback(
    (
      projectId: string,
      updater: (prev: Project) => Project,
      opts?: { recordHistory?: boolean; coalesce?: boolean }
    ) => {
      const recordHistory = opts?.recordHistory ?? true;
      const coalesce = opts?.coalesce ?? false;
      setProjects((prev) =>
        prev.map((p) => {
          if (p.id !== projectId) return p;
          const next = { ...updater(p), updatedAt: new Date().toISOString() };
          if (recordHistory) {
            const h = historyRef.current;
            if (h.projectId !== projectId) {
              h.projectId = projectId;
              h.past = [];
              h.future = [];
              h.lastPushTs = 0;
            }
            const now = Date.now();
            if (!coalesce || h.past.length === 0 || now - h.lastPushTs > 450) {
              h.past = [...h.past.slice(-29), p];
            }
            h.future = [];
            h.lastPushTs = now;
            setTimeout(syncHistoryMeta, 0);
          }
          return next;
        })
      );
    },
    [syncHistoryMeta]
  );

  const undo = useCallback(() => {
    if (!activeProject) return false;
    const h = historyRef.current;
    if (h.projectId !== activeProject.id || h.past.length === 0) return false;
    const prevSnapshot = h.past[h.past.length - 1];
    h.past = h.past.slice(0, -1);
    h.future = [activeProject, ...h.future.slice(0, 29)];
    h.lastPushTs = 0;
    setProjects((prev) =>
      prev.map((p) => (p.id === activeProject.id ? prevSnapshot : p))
    );
    syncHistoryMeta();
    return true;
  }, [activeProject, syncHistoryMeta]);

  const redo = useCallback(() => {
    if (!activeProject) return false;
    const h = historyRef.current;
    if (h.projectId !== activeProject.id || h.future.length === 0) return false;
    const nextSnapshot = h.future[0];
    h.future = h.future.slice(1);
    h.past = [...h.past.slice(-29), activeProject];
    h.lastPushTs = 0;
    setProjects((prev) =>
      prev.map((p) => (p.id === activeProject.id ? nextSnapshot : p))
    );
    syncHistoryMeta();
    return true;
  }, [activeProject, syncHistoryMeta]);

  const createProject = useCallback(
    (params: {
      name: string;
      customerName: string;
      category: ProjectCategory;
      roomShape?: RoomShape;
      wallWidthCm: number;
      sideWallWidthCm?: number;
      wallHeightCm: number;
      usePreset: boolean;
    }): Project => {
      const catMeta = CATEGORY_MAP[params.category];
      const id = `proj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const shape = params.roomShape ?? 'I';
      const newProj: Project = {
        id,
        name: params.name.trim() || `${catMeta.label} Projesi`,
        customerName: params.customerName.trim(),
        category: params.category,
        roomShape: shape,
        wallWidthCm: Math.max(80, params.wallWidthCm || catMeta.defaultWallWidthCm),
        sideWallWidthCm: Math.max(
          80,
          params.sideWallWidthCm || catMeta.defaultSideWallWidthCm
        ),
        wallHeightCm: Math.max(
          180,
          params.wallHeightCm || catMeta.defaultWallHeightCm
        ),
        modules: params.usePreset ? buildPresetModules(params.category) : [],
        doors: [],
        windows: [],
        settings: { ...DEFAULT_SETTINGS },
        pricing: loadSavedDefaultPricing(),
        updatedAt: new Date().toISOString(),
      };
      setProjects((prev) => [newProj, ...prev]);
      setActiveProjectId(id);
      return newProj;
    },
    [setActiveProjectId]
  );

  const duplicateProject = useCallback(
    (projectId: string) => {
      setProjects((prev) => {
        const orig = prev.find((p) => p.id === projectId);
        if (!orig) return prev;
        const copyId = `proj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const copy: Project = {
          ...orig,
          id: copyId,
          name: `${orig.name} (Kopya)`,
          modules: orig.modules.map((m, idx) => ({
            ...m,
            id: `${m.id}_c${idx}_${Date.now().toString(36).slice(-3)}`,
          })),
          doors: (orig.doors ?? []).map((d) => ({ ...d })),
          windows: (orig.windows ?? []).map((w) => ({ ...w })),
          settings: { ...orig.settings },
          pricing: { ...orig.pricing },
          updatedAt: new Date().toISOString(),
        };
        setActiveProjectId(copyId);
        return [copy, ...prev];
      });
    },
    [setActiveProjectId]
  );

  const deleteProject = useCallback(
    (projectId: string) => {
      setProjects((prev) => {
        const filtered = prev.filter((p) => p.id !== projectId);
        if (filtered.length === 0) {
          const fallback = createInitialDemoProjects();
          setActiveProjectId(fallback[0].id);
          return fallback;
        }
        if (activeProjectId === projectId) {
          setActiveProjectId(filtered[0].id);
        }
        return filtered;
      });
    },
    [activeProjectId, setActiveProjectId]
  );

  const updateRoomLayout = useCallback(
    (patch: {
      roomShape?: RoomShape;
      wallWidthCm?: number;
      sideWallWidthCm?: number;
      wallHeightCm?: number;
    }) => {
      if (!activeProject) return;
      updateProject(
        activeProject.id,
        (p) => {
          const nextShape = patch.roomShape ?? p.roomShape ?? 'I';
          const prevW = p.wallWidthCm;
          const prevSide = p.sideWallWidthCm ?? 220;
          const reqW =
            patch.wallWidthCm !== undefined
              ? Math.max(80, Math.min(1000, patch.wallWidthCm))
              : prevW;
          const reqSide =
            patch.sideWallWidthCm !== undefined
              ? Math.max(80, Math.min(800, patch.sideWallWidthCm))
              : prevSide;
          const reqH =
            patch.wallHeightCm !== undefined
              ? Math.max(180, Math.min(450, patch.wallHeightCm))
              : p.wallHeightCm;

          const doors = p.doors ?? [];
          const windows = p.windows ?? [];
          let fit = fitProjectToRoomBounds({
            modules: p.modules,
            doors,
            windows,
            roomShape: nextShape,
            wallWidthCm: reqW,
            sideWallWidthCm: reqSide,
            wallHeightCm: reqH,
          });

          if (!fit.ok && patch.wallWidthCm !== undefined && reqW < prevW) {
            let lo = reqW;
            let hi = prevW;
            while (lo < hi) {
              const mid = Math.floor((lo + hi) / 2);
              const probe = fitProjectToRoomBounds({
                modules: p.modules,
                doors,
                windows,
                roomShape: nextShape,
                wallWidthCm: mid,
                sideWallWidthCm: reqSide,
                wallHeightCm: reqH,
              });
              if (probe.ok) {
                fit = probe;
                hi = mid;
              } else {
                lo = mid + 1;
              }
            }
          } else if (
            !fit.ok &&
            patch.sideWallWidthCm !== undefined &&
            reqSide < prevSide
          ) {
            let lo = reqSide;
            let hi = prevSide;
            while (lo < hi) {
              const mid = Math.floor((lo + hi) / 2);
              const probe = fitProjectToRoomBounds({
                modules: p.modules,
                doors,
                windows,
                roomShape: nextShape,
                wallWidthCm: reqW,
                sideWallWidthCm: mid,
                wallHeightCm: reqH,
              });
              if (probe.ok) {
                fit = probe;
                hi = mid;
              } else {
                lo = mid + 1;
              }
            }
          }

          if (!fit.ok) {
            return {
              ...p,
              roomShape: nextShape,
              wallHeightCm: fit.wallHeightCm,
            };
          }

          return {
            ...p,
            roomShape: nextShape,
            wallWidthCm: fit.wallWidthCm,
            sideWallWidthCm: fit.sideWallWidthCm,
            wallHeightCm: fit.wallHeightCm,
            modules: fit.modules,
            doors: fit.doors,
            windows: fit.windows,
          };
        },
        { coalesce: true }
      );
    },
    [activeProject, updateProject]
  );

  const updateWall = useCallback(
    (wallWidthCm: number, wallHeightCm: number) => {
      updateRoomLayout({ wallWidthCm, wallHeightCm });
    },
    [updateRoomLayout]
  );

  const updateSettings = useCallback(
    (patch: Partial<ProjectSettings>) => {
      if (!activeProject) return;
      updateProject(
        activeProject.id,
        (p) => ({
          ...p,
          settings: { ...p.settings, ...patch },
          modules:
            patch.plinthHeightCm !== undefined
              ? p.modules.map((m) =>
                  (m.zone === 'floor' || m.zone === 'tall') &&
                  !m.standaloneAppliance &&
                  m.elevationCm <= 18
                    ? { ...m, elevationCm: patch.plinthHeightCm! }
                    : m
                )
              : p.modules,
        }),
        { coalesce: true }
      );
    },
    [activeProject, updateProject]
  );

  const updatePricing = useCallback(
    (patch: Partial<PricingConfig>) => {
      if (!activeProject) return;
      updateProject(
        activeProject.id,
        (p) => ({
          ...p,
          pricing: { ...p.pricing, ...patch },
        }),
        { coalesce: true }
      );
    },
    [activeProject, updateProject]
  );

  const savePricingAsDefault = useCallback(() => {
    if (!activeProject) return false;
    try {
      localStorage.setItem(
        DEFAULT_PRICING_KEY,
        JSON.stringify({ ...DEFAULT_PRICING, ...activeProject.pricing })
      );
      return true;
    } catch {
      return false;
    }
  }, [activeProject]);

  const resetPricingToFactory = useCallback(() => {
    try {
      localStorage.removeItem(DEFAULT_PRICING_KEY);
    } catch {
      // ignore
    }
    if (!activeProject) return;
    updateProject(activeProject.id, (p) => ({
      ...p,
      pricing: { ...DEFAULT_PRICING },
    }));
  }, [activeProject, updateProject]);

  const applyBulkCabinetColor = useCallback(
    (
      target: 'all_doors' | 'floor_doors' | 'wall_doors' | 'carcass' | 'plinth',
      color: CabinetColor
    ) => {
      if (!activeProject) return;
      updateProject(activeProject.id, (p) => {
        if (target === 'carcass') {
          return {
            ...p,
            settings: { ...p.settings, carcassColor: color },
            modules: p.modules.map((m) => ({ ...m, carcassColor: undefined })),
          };
        }
        if (target === 'plinth') {
          return {
            ...p,
            settings: { ...p.settings, plinthColor: color },
          };
        }
        return {
          ...p,
          modules: p.modules.map((m) => {
            if (m.standaloneAppliance) return m;
            if (
              target === 'all_doors' ||
              (target === 'wall_doors' && m.zone === 'wall') ||
              (target === 'floor_doors' && m.zone !== 'wall')
            ) {
              return { ...m, color };
            }
            return m;
          }),
        };
      });
    },
    [activeProject, updateProject]
  );

  const addModuleFromTemplate = useCallback(
    (
      template: ModuleTemplate,
      targetWall: WallId = 'A'
    ): CabinetModule | null => {
      if (!activeProject) return null;
      const shape = activeProject.roomShape ?? 'I';
      const allowed = getActiveWalls(shape);
      const wall: WallId = allowed.includes(targetWall) ? targetWall : 'A';
      const sideW = activeProject.sideWallWidthCm ?? 220;
      const activeMods = activeWallModules(activeProject);
      const activeDoors = activeWallDoors(activeProject);
      const activeWindows = activeWallWindows(activeProject);
      const probe = instantiateTemplate(
        template,
        0,
        `${Date.now().toString(36).slice(-4)}`,
        wall
      );

      let placed: CabinetModule;
      if (wall === 'island') {
        const prefX = Math.round((activeProject.wallWidthCm - template.widthCm) / 2);
        const prefZ = Math.round((sideW - template.depthCm) / 2);
        const res = resolveCollisionFreeIslandPos(
          activeMods,
          probe,
          activeProject.wallWidthCm,
          sideW,
          prefX,
          prefZ,
          activeDoors,
          activeWindows
        );
        if (!res) return null;
        placed = { ...probe, xCm: res.xCm, zCm: res.zCm, islandRotationDeg: 0 };
      } else {
        const res = resolveCollisionFreeX(
          activeMods,
          probe,
          activeProject.wallWidthCm,
          sideW,
          0,
          0,
          activeDoors,
          activeWindows
        );
        if (!res) return null;
        placed = { ...probe, xCm: res.xCm };
      }

      updateProject(activeProject.id, (p) => ({
        ...p,
        modules: [...p.modules, placed],
      }));
      return placed;
    },
    [activeProject, updateProject]
  );

  const updateModule = useCallback(
    (
      moduleId: string,
      patch: Partial<CabinetModule>,
      autoSnap = true
    ) => {
      if (!activeProject) return;
      updateProject(
        activeProject.id,
        (p) => {
          const activeIds = new Set(activeWallModules(p).map((m) => m.id));
          const activeList = p.modules.filter(
            (m) => activeIds.has(m.id) || m.id === moduleId
          );
          const updatedActive = updateModuleWithAutoSnap(
            activeList,
            moduleId,
            patch,
            p.wallWidthCm,
            autoSnap,
            p.sideWallWidthCm ?? 220,
            activeWallDoors(p),
            activeWallWindows(p)
          );
          const byId = new Map(updatedActive.map((m) => [m.id, m]));
          return {
            ...p,
            modules: p.modules.map((m) => byId.get(m.id) ?? m),
          };
        },
        { coalesce: true }
      );
    },
    [activeProject, updateProject]
  );

  const moveModuleInRoom = useCallback(
    (
      moduleId: string,
      opts: { wall?: WallId; xCm: number; zCm?: number; magnetic?: boolean }
    ): number | null => {
      if (!activeProject) return null;
      const target = activeProject.modules.find((m) => m.id === moduleId);
      if (!target || target.locked) return null;
      const shape = activeProject.roomShape ?? 'I';
      const allowed = getActiveWalls(shape);
      const nextWall =
        opts.wall && allowed.includes(opts.wall)
          ? opts.wall
          : getModuleWall(target);
      const sideW = activeProject.sideWallWidthCm ?? 220;
      const activeMods = activeWallModules(activeProject);
      const activeDoors = activeWallDoors(activeProject);
      const activeWindows = activeWallWindows(activeProject);
      const magnetic = opts.magnetic ?? true;

      if (nextWall === 'island') {
        const res = resolveCollisionFreeIslandPos(
          activeMods,
          { ...target, wall: 'island' },
          activeProject.wallWidthCm,
          sideW,
          opts.xCm,
          opts.zCm ?? target.zCm,
          activeDoors,
          activeWindows
        );
        if (!res) return null;
        updateProject(
          activeProject.id,
          (p) => ({
            ...p,
            modules: p.modules.map((m) =>
              m.id === moduleId
                ? {
                    ...m,
                    wall: 'island',
                    xCm: res.xCm,
                    zCm: res.zCm,
                    islandRotationDeg: m.islandRotationDeg ?? 0,
                  }
                : m
            ),
          }),
          { coalesce: true }
        );
        return null;
      }

      const candidate = { ...target, wall: nextWall, zCm: undefined };
      const res = resolveCollisionFreeX(
        activeMods,
        candidate,
        activeProject.wallWidthCm,
        sideW,
        opts.xCm,
        magnetic ? 6 : 0,
        activeDoors,
        activeWindows
      );
      if (!res) return null;

      updateProject(
        activeProject.id,
        (p) => ({
          ...p,
          modules: p.modules.map((m) =>
            m.id === moduleId
              ? { ...m, wall: nextWall, xCm: res.xCm, zCm: undefined }
              : m
          ),
        }),
        { coalesce: true }
      );
      return res.snappedToCm;
    },
    [activeProject, updateProject]
  );

  const moveModuleOnWall = useCallback(
    (moduleId: string, rawXCm: number, magnetic = true): number | null => {
      return moveModuleInRoom(moduleId, { xCm: rawXCm, magnetic });
    },
    [moveModuleInRoom]
  );

  const snapAllModules = useCallback(() => {
    if (!activeProject) return;
    updateProject(activeProject.id, (p) => ({
      ...p,
      modules: snapModulesInZone(
        p.modules,
        p.wallWidthCm,
        p.sideWallWidthCm ?? 220,
        p.roomShape ?? 'I',
        p.doors ?? [],
        p.windows ?? []
      ),
    }));
  }, [activeProject, updateProject]);

  const snapModule = useCallback(
    (moduleId: string, direction: 'left' | 'right') => {
      if (!activeProject) return;
      updateProject(activeProject.id, (p) => ({
        ...p,
        modules: snapModuleToNeighbor(
          p.modules,
          moduleId,
          direction,
          p.wallWidthCm,
          p.sideWallWidthCm ?? 220,
          activeWallDoors(p),
          activeWallWindows(p)
        ),
      }));
    },
    [activeProject, updateProject]
  );

  const duplicateModule = useCallback(
    (moduleId: string): CabinetModule | null => {
      if (!activeProject) return null;
      const orig = activeProject.modules.find((m) => m.id === moduleId);
      if (!orig) return null;
      const sideW = activeProject.sideWallWidthCm ?? 220;
      const activeMods = activeWallModules(activeProject);
      const activeDoors = activeWallDoors(activeProject);
      const activeWindows = activeWallWindows(activeProject);
      const probe: CabinetModule = {
        ...orig,
        locked: false,
        id: `${orig.id}_dup_${Date.now().toString(36).slice(-4)}`,
      };

      let placed: CabinetModule;
      if (getModuleWall(orig) === 'island') {
        const res = resolveCollisionFreeIslandPos(
          activeMods,
          probe,
          activeProject.wallWidthCm,
          sideW,
          orig.xCm + 10,
          (orig.zCm ?? 100) + 10,
          activeDoors,
          activeWindows
        );
        if (!res) return null;
        placed = { ...probe, xCm: res.xCm, zCm: res.zCm };
      } else {
        const res = resolveCollisionFreeX(
          activeMods,
          probe,
          activeProject.wallWidthCm,
          sideW,
          orig.xCm + orig.widthCm,
          0,
          activeDoors,
          activeWindows
        );
        if (!res) return null;
        placed = { ...probe, xCm: res.xCm };
      }

      updateProject(activeProject.id, (p) => ({
        ...p,
        modules: [...p.modules, placed],
      }));
      return placed;
    },
    [activeProject, updateProject]
  );

  const deleteModule = useCallback(
    (moduleId: string) => {
      if (!activeProject) return;
      updateProject(activeProject.id, (p) => ({
        ...p,
        modules: p.modules.filter((m) => m.id !== moduleId),
      }));
    },
    [activeProject, updateProject]
  );

  const addRoomDoor = useCallback(
    (preferredWall?: PerimeterWallId): RoomDoor | null => {
      if (!activeProject) return null;
      const shape = activeProject.roomShape ?? 'I';
      const perimeterWalls = getActiveWalls(shape).filter(
        (w): w is PerimeterWallId => w !== 'island'
      );
      const tryOrder: PerimeterWallId[] =
        preferredWall && perimeterWalls.includes(preferredWall)
          ? [preferredWall, ...perimeterWalls.filter((w) => w !== preferredWall)]
          : [...perimeterWalls].reverse();

      const sideW = activeProject.sideWallWidthCm ?? 220;
      const activeMods = activeWallModules(activeProject);
      const activeDoors = activeWallDoors(activeProject);
      const activeWindows = activeWallWindows(activeProject);
      const maxDoorH = Math.min(210, activeProject.wallHeightCm);

      for (const wall of tryOrder) {
        const candidate: RoomDoor = {
          id: `door_${Date.now().toString(36).slice(-5)}`,
          ...DEFAULT_ROOM_DOOR,
          heightCm: maxDoorH,
          wall,
          xCm: 0,
        };
        const res = resolveCollisionFreeDoorX(
          activeMods,
          activeDoors,
          candidate,
          activeProject.wallWidthCm,
          sideW,
          0,
          0,
          activeWindows
        );
        if (res) {
          const placed = { ...candidate, xCm: res.xCm };
          updateProject(activeProject.id, (p) => ({
            ...p,
            doors: [...(p.doors ?? []), placed],
          }));
          return placed;
        }
      }
      return null;
    },
    [activeProject, updateProject]
  );

  const updateRoomDoor = useCallback(
    (doorId: string, patch: Partial<RoomDoor>): boolean => {
      if (!activeProject) return false;
      const target = (activeProject.doors ?? []).find((d) => d.id === doorId);
      if (!target) return false;
      const shape = activeProject.roomShape ?? 'I';
      const perimeterWalls = getActiveWalls(shape).filter(
        (w): w is PerimeterWallId => w !== 'island'
      );
      const nextWall =
        patch.wall && perimeterWalls.includes(patch.wall)
          ? patch.wall
          : target.wall;
      const candidate: RoomDoor = {
        ...target,
        ...patch,
        wall: nextWall,
        heightCm: Math.min(
          patch.heightCm ?? target.heightCm,
          activeProject.wallHeightCm
        ),
      };
      const sideW = activeProject.sideWallWidthCm ?? 220;
      const activeMods = activeWallModules(activeProject);
      const activeDoors = activeWallDoors(activeProject);
      const activeWindows = activeWallWindows(activeProject);

      const res = resolveCollisionFreeDoorX(
        activeMods,
        activeDoors,
        candidate,
        activeProject.wallWidthCm,
        sideW,
        candidate.xCm,
        0,
        activeWindows
      );
      if (!res) return false;

      updateProject(
        activeProject.id,
        (p) => ({
          ...p,
          doors: (p.doors ?? []).map((d) =>
            d.id === doorId ? { ...candidate, xCm: res.xCm } : d
          ),
        }),
        { coalesce: true }
      );
      return true;
    },
    [activeProject, updateProject]
  );

  const moveRoomDoor = useCallback(
    (
      doorId: string,
      rawXCm: number,
      targetWall?: PerimeterWallId
    ): number | null => {
      if (!activeProject) return null;
      const target = (activeProject.doors ?? []).find((d) => d.id === doorId);
      if (!target) return null;
      const shape = activeProject.roomShape ?? 'I';
      const perimeterWalls = getActiveWalls(shape).filter(
        (w): w is PerimeterWallId => w !== 'island'
      );
      const wall =
        targetWall && perimeterWalls.includes(targetWall)
          ? targetWall
          : target.wall;
      const sideW = activeProject.sideWallWidthCm ?? 220;
      const candidate = { ...target, wall };
      const res = resolveCollisionFreeDoorX(
        activeWallModules(activeProject),
        activeWallDoors(activeProject),
        candidate,
        activeProject.wallWidthCm,
        sideW,
        rawXCm,
        5,
        activeWallWindows(activeProject)
      );
      if (!res) return null;

      updateProject(
        activeProject.id,
        (p) => ({
          ...p,
          doors: (p.doors ?? []).map((d) =>
            d.id === doorId ? { ...d, wall, xCm: res.xCm } : d
          ),
        }),
        { coalesce: true }
      );
      return res.snappedToCm;
    },
    [activeProject, updateProject]
  );

  const deleteRoomDoor = useCallback(
    (doorId: string) => {
      if (!activeProject) return;
      updateProject(activeProject.id, (p) => ({
        ...p,
        doors: (p.doors ?? []).filter((d) => d.id !== doorId),
      }));
    },
    [activeProject, updateProject]
  );

  const addRoomWindow = useCallback(
    (preferredWall?: PerimeterWallId): RoomWindow | null => {
      if (!activeProject) return null;
      const shape = activeProject.roomShape ?? 'I';
      const perimeterWalls = getActiveWalls(shape).filter(
        (w): w is PerimeterWallId => w !== 'island'
      );
      const tryOrder: PerimeterWallId[] =
        preferredWall && perimeterWalls.includes(preferredWall)
          ? [preferredWall, ...perimeterWalls.filter((w) => w !== preferredWall)]
          : [...perimeterWalls];

      const sideW = activeProject.sideWallWidthCm ?? 220;
      const activeMods = activeWallModules(activeProject);
      const activeDoors = activeWallDoors(activeProject);
      const activeWindows = activeWallWindows(activeProject);
      const maxWinH = Math.min(
        DEFAULT_ROOM_WINDOW.heightCm,
        Math.max(60, activeProject.wallHeightCm - DEFAULT_ROOM_WINDOW.sillHeightCm - 15)
      );

      for (const wall of tryOrder) {
        const candidate: RoomWindow = {
          id: `win_${Date.now().toString(36).slice(-5)}`,
          ...DEFAULT_ROOM_WINDOW,
          heightCm: maxWinH,
          wall,
          xCm: 0,
        };
        const res = resolveCollisionFreeWindowX(
          activeMods,
          activeDoors,
          activeWindows,
          candidate,
          activeProject.wallWidthCm,
          sideW,
          0,
          0
        );
        if (res) {
          const placed = { ...candidate, xCm: res.xCm };
          updateProject(activeProject.id, (p) => ({
            ...p,
            windows: [...(p.windows ?? []), placed],
          }));
          return placed;
        }
      }
      return null;
    },
    [activeProject, updateProject]
  );

  const updateRoomWindow = useCallback(
    (winId: string, patch: Partial<RoomWindow>): boolean => {
      if (!activeProject) return false;
      const target = (activeProject.windows ?? []).find((w) => w.id === winId);
      if (!target) return false;
      const shape = activeProject.roomShape ?? 'I';
      const perimeterWalls = getActiveWalls(shape).filter(
        (w): w is PerimeterWallId => w !== 'island'
      );
      const nextWall =
        patch.wall && perimeterWalls.includes(patch.wall)
          ? patch.wall
          : target.wall;
      const nextSill = Math.max(
        40,
        Math.min(
          activeProject.wallHeightCm - 50,
          patch.sillHeightCm ?? target.sillHeightCm
        )
      );
      const nextH = Math.max(
        40,
        Math.min(
          activeProject.wallHeightCm - nextSill - 5,
          patch.heightCm ?? target.heightCm
        )
      );
      const candidate: RoomWindow = {
        ...target,
        ...patch,
        wall: nextWall,
        sillHeightCm: nextSill,
        heightCm: nextH,
      };
      const sideW = activeProject.sideWallWidthCm ?? 220;
      const res = resolveCollisionFreeWindowX(
        activeWallModules(activeProject),
        activeWallDoors(activeProject),
        activeWallWindows(activeProject),
        candidate,
        activeProject.wallWidthCm,
        sideW,
        candidate.xCm,
        0
      );
      if (!res) return false;

      updateProject(
        activeProject.id,
        (p) => ({
          ...p,
          windows: (p.windows ?? []).map((w) =>
            w.id === winId ? { ...candidate, xCm: res.xCm } : w
          ),
        }),
        { coalesce: true }
      );
      return true;
    },
    [activeProject, updateProject]
  );

  const moveRoomWindow = useCallback(
    (
      winId: string,
      rawXCm: number,
      targetWall?: PerimeterWallId
    ): number | null => {
      if (!activeProject) return null;
      const target = (activeProject.windows ?? []).find((w) => w.id === winId);
      if (!target) return null;
      const shape = activeProject.roomShape ?? 'I';
      const perimeterWalls = getActiveWalls(shape).filter(
        (w): w is PerimeterWallId => w !== 'island'
      );
      const wall =
        targetWall && perimeterWalls.includes(targetWall)
          ? targetWall
          : target.wall;
      const sideW = activeProject.sideWallWidthCm ?? 220;
      const candidate = { ...target, wall };
      const res = resolveCollisionFreeWindowX(
        activeWallModules(activeProject),
        activeWallDoors(activeProject),
        activeWallWindows(activeProject),
        candidate,
        activeProject.wallWidthCm,
        sideW,
        rawXCm,
        5
      );
      if (!res) return null;

      updateProject(
        activeProject.id,
        (p) => ({
          ...p,
          windows: (p.windows ?? []).map((w) =>
            w.id === winId ? { ...w, wall, xCm: res.xCm } : w
          ),
        }),
        { coalesce: true }
      );
      return res.snappedToCm;
    },
    [activeProject, updateProject]
  );

  const deleteRoomWindow = useCallback(
    (winId: string) => {
      if (!activeProject) return;
      updateProject(activeProject.id, (p) => ({
        ...p,
        windows: (p.windows ?? []).filter((w) => w.id !== winId),
      }));
    },
    [activeProject, updateProject]
  );

  return {
    projects,
    activeProject,
    activeProjectId,
    setActiveProjectId,
    canUndo: historyMeta.canUndo,
    canRedo: historyMeta.canRedo,
    undo,
    redo,
    createProject,
    duplicateProject,
    deleteProject,
    updateRoomLayout,
    updateWall,
    updateSettings,
    updatePricing,
    savePricingAsDefault,
    resetPricingToFactory,
    applyBulkCabinetColor,
    addModuleFromTemplate,
    updateModule,
    moveModuleInRoom,
    moveModuleOnWall,
    snapAllModules,
    snapModule,
    duplicateModule,
    deleteModule,
    addRoomDoor,
    updateRoomDoor,
    moveRoomDoor,
    deleteRoomDoor,
    addRoomWindow,
    updateRoomWindow,
    moveRoomWindow,
    deleteRoomWindow,
  };
}
