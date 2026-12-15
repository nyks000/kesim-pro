import { useCallback, useEffect, useState } from 'react';
import {
  CATEGORY_MAP,
  DEFAULT_PRICING,
  DEFAULT_SETTINGS,
  buildPresetModules,
  createInitialDemoProjects,
  instantiateTemplate,
} from '../data/presets';
import type {
  CabinetModule,
  ModuleTemplate,
  PricingConfig,
  Project,
  ProjectCategory,
  ProjectSettings,
} from '../types/furniture';

const STORAGE_KEY = 'kesimpro_projects_v1';

function loadInitialProjects(): Project[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Project[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // ignore storage errors
  }
  return createInitialDemoProjects();
}

function computeNextSnapX(
  modules: CabinetModule[],
  template: ModuleTemplate,
  wallWidthCm: number
): number {
  const relevant = modules.filter((m) =>
    template.zone === 'wall'
      ? m.zone === 'wall' || m.zone === 'tall'
      : m.zone === 'floor' || m.zone === 'tall'
  );
  if (relevant.length === 0) return 0;

  // Sort occupied intervals [start, end]
  const intervals = relevant
    .map((m) => ({ start: m.xCm, end: m.xCm + m.widthCm }))
    .sort((a, b) => a.start - b.start);

  // Find first gap that fits template.widthCm
  let cursor = 0;
  for (const iv of intervals) {
    if (iv.start - cursor >= template.widthCm) {
      return cursor;
    }
    cursor = Math.max(cursor, iv.end);
  }

  return Math.max(0, Math.min(cursor, Math.max(0, wallWidthCm - template.widthCm)));
}

export function useProjects() {
  const [projects, setProjects] = useState<Project[]>(loadInitialProjects);
  const [activeProjectId, setActiveProjectId] = useState<string>(
    () => loadInitialProjects()[0]?.id ?? 'demo_mutfak_360'
  );

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
    } catch {
      // ignore quota errors
    }
  }, [projects]);

  const activeProject =
    projects.find((p) => p.id === activeProjectId) ?? projects[0];

  const updateProject = useCallback(
    (projectId: string, updater: (prev: Project) => Project) => {
      setProjects((prev) =>
        prev.map((p) =>
          p.id === projectId
            ? { ...updater(p), updatedAt: new Date().toISOString() }
            : p
        )
      );
    },
    []
  );

  const createProject = useCallback(
    (params: {
      name: string;
      customerName: string;
      category: ProjectCategory;
      wallWidthCm: number;
      wallHeightCm: number;
      usePreset: boolean;
    }): Project => {
      const catMeta = CATEGORY_MAP[params.category];
      const id = `proj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const newProj: Project = {
        id,
        name: params.name.trim() || `${catMeta.label} Projesi`,
        customerName: params.customerName.trim(),
        category: params.category,
        wallWidthCm: Math.max(80, params.wallWidthCm || catMeta.defaultWallWidthCm),
        wallHeightCm: Math.max(180, params.wallHeightCm || catMeta.defaultWallHeightCm),
        modules: params.usePreset ? buildPresetModules(params.category) : [],
        settings: { ...DEFAULT_SETTINGS },
        pricing: { ...DEFAULT_PRICING },
        updatedAt: new Date().toISOString(),
      };
      setProjects((prev) => [newProj, ...prev]);
      setActiveProjectId(id);
      return newProj;
    },
    []
  );

  const duplicateProject = useCallback((projectId: string) => {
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
        settings: { ...orig.settings },
        pricing: { ...orig.pricing },
        updatedAt: new Date().toISOString(),
      };
      setActiveProjectId(copyId);
      return [copy, ...prev];
    });
  }, []);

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
    [activeProjectId]
  );

  const updateWall = useCallback(
    (wallWidthCm: number, wallHeightCm: number) => {
      if (!activeProject) return;
      updateProject(activeProject.id, (p) => ({
        ...p,
        wallWidthCm: Math.max(80, Math.min(1000, wallWidthCm)),
        wallHeightCm: Math.max(180, Math.min(450, wallHeightCm)),
      }));
    },
    [activeProject, updateProject]
  );

  const updateSettings = useCallback(
    (patch: Partial<ProjectSettings>) => {
      if (!activeProject) return;
      updateProject(activeProject.id, (p) => ({
        ...p,
        settings: { ...p.settings, ...patch },
      }));
    },
    [activeProject, updateProject]
  );

  const updatePricing = useCallback(
    (patch: Partial<PricingConfig>) => {
      if (!activeProject) return;
      updateProject(activeProject.id, (p) => ({
        ...p,
        pricing: { ...p.pricing, ...patch },
      }));
    },
    [activeProject, updateProject]
  );

  const addModuleFromTemplate = useCallback(
    (template: ModuleTemplate): CabinetModule | null => {
      if (!activeProject) return null;
      const xCm = computeNextSnapX(
        activeProject.modules,
        template,
        activeProject.wallWidthCm
      );
      const newMod = instantiateTemplate(
        template,
        xCm,
        `${Date.now().toString(36).slice(-4)}`
      );
      updateProject(activeProject.id, (p) => ({
        ...p,
        modules: [...p.modules, newMod],
      }));
      return newMod;
    },
    [activeProject, updateProject]
  );

  const updateModule = useCallback(
    (moduleId: string, patch: Partial<CabinetModule>) => {
      if (!activeProject) return;
      updateProject(activeProject.id, (p) => ({
        ...p,
        modules: p.modules.map((m) =>
          m.id === moduleId ? { ...m, ...patch } : m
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
      const nextX = Math.max(
        0,
        Math.min(
          activeProject.wallWidthCm - orig.widthCm,
          orig.xCm + orig.widthCm
        )
      );
      const copy: CabinetModule = {
        ...orig,
        id: `${orig.id}_dup_${Date.now().toString(36).slice(-4)}`,
        xCm: nextX,
      };
      updateProject(activeProject.id, (p) => ({
        ...p,
        modules: [...p.modules, copy],
      }));
      return copy;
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

  return {
    projects,
    activeProject,
    activeProjectId,
    setActiveProjectId,
    createProject,
    duplicateProject,
    deleteProject,
    updateWall,
    updateSettings,
    updatePricing,
    addModuleFromTemplate,
    updateModule,
    duplicateModule,
    deleteModule,
  };
}
