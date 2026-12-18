import {
  Box,
  Camera,
  DoorOpen,
  Expand,
  Eye,
  FolderKanban,
  Layers,
  Magnet,
  Menu,
  MoreVertical,
  Paintbrush,
  PlusCircle,
  Redo2,
  Ruler,
  Save,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Undo2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BottomNav, type AppTab } from './components/BottomNav';
import { CategoryBlueprintSvg, KesimProLogo } from './components/CadIcons';
import { CostAnalysisScreen } from './components/CostAnalysisScreen';
import { CutlistScreen } from './components/CutlistScreen';
import { CuttingPlanScreen } from './components/CuttingPlanScreen';
import {
  DesignScreen,
  type DesignDrawerId,
} from './components/DesignScreen';
import { ProjectsScreen } from './components/ProjectsScreen';
import type {
  CameraPreset,
  LightingMode,
} from './components/Scene3DView';
import { CATEGORY_MAP } from './data/presets';
import { calculateProjectCost, formatTRY } from './engine/costing';
import { generateCutlist } from './engine/cutlist';
import { optimizeCuttingPlan } from './engine/nesting';
import { useProjects } from './store/useProjects';

export function App() {
  const {
    projects,
    activeProject,
    activeProjectId,
    setActiveProjectId,
    canUndo,
    canRedo,
    undo,
    redo,
    createProject,
    duplicateProject,
    deleteProject,
    updateRoomLayout,
    updateSettings,
    updatePricing,
    savePricingAsDefault,
    resetPricingToFactory,
    applyBulkCabinetColor,
    addModuleFromTemplate,
    updateModule,
    moveModuleInRoom,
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
  } = useProjects();

  const [activeTab, setActiveTab] = useState<AppTab>('design');
  const [toast, setToast] = useState<string | null>(null);
  const [designDrawer, setDesignDrawer] = useState<DesignDrawerId>(null);
  const [leftMenuOpen, setLeftMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [presentationMode, setPresentationMode] = useState(false);
  const [surfaceMode, setSurfaceMode] = useState<'3d' | '2d'>('3d');
  const [lightingMode, setLightingMode] = useState<LightingMode>('showroom');
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('corner');
  const [presetSeq, setPresetSeq] = useState(0);
  const [openRatio, setOpenRatio] = useState(0);
  const [explodeRatio, setExplodeRatio] = useState(0);
  const captureFnRef = useRef<(() => string | null) | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2600);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          if (redo()) notify('İleri alındı');
        } else {
          if (undo()) notify('Geri alındı');
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        if (redo()) notify('İleri alındı');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [undo, redo, notify]);

  const registerCapture = useCallback((fn: (() => string | null) | null) => {
    captureFnRef.current = fn;
  }, []);

  const handleCaptureScreenshot = useCallback(async () => {
    const fn = captureFnRef.current;
    if (!fn) {
      notify('3D sahne hazır değil.');
      return;
    }
    const dataUrl = fn();
    if (!dataUrl) {
      notify('Ekran görüntüsü alınamadı.');
      return;
    }
    try {
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      const safeName =
        activeProject.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/gi, '-')
          .replace(/^-|-$/g, '') || 'kesimpro-3d';
      const filename = `${safeName}.png`;
      const file = new File([blob], filename, { type: 'image/png' });

      if (
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [file] })
      ) {
        try {
          await navigator.share({
            title: activeProject.name,
            files: [file],
          });
          notify('Ekran görüntüsü paylaşıldı.');
          return;
        } catch {
          // fallback to download
        }
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1200);
      notify('Ekran görüntüsü kaydedildi.');
    } catch {
      notify('Görüntü kaydedilemedi.');
    }
  }, [activeProject.name, notify]);

  const cutlist = useMemo(
    () => generateCutlist(activeProject),
    [activeProject]
  );

  const plan = useMemo(
    () => optimizeCuttingPlan(cutlist.parts, activeProject.settings),
    [cutlist.parts, activeProject.settings]
  );

  const cost = useMemo(
    () => calculateProjectCost(activeProject, cutlist, plan),
    [activeProject, cutlist, plan]
  );

  const isStudioDesign = activeTab === 'design';
  const showHeader = !(isStudioDesign && presentationMode);

  const triggerDrawer = (drawer: DesignDrawerId) => {
    setMoreMenuOpen(false);
    setLeftMenuOpen(false);
    setSurfaceMode('3d');
    setDesignDrawer((curr) => (curr === drawer ? null : drawer));
  };

  return (
    <div
      className={`${
        isStudioDesign ? 'h-dvh overflow-hidden' : 'min-h-dvh'
      } bg-[#0C0C0B] text-[#F3F1EC] flex flex-col`}
    >
      {/* Top Industrial CAD Thin Header Bar (hidden in Presentation Mode) */}
      {showHeader && (
        <header className="sticky top-0 z-40 border-b border-[#252320] bg-[#141312] pt-safe shrink-0">
          <div className="flex h-10 items-center justify-between gap-1.5 px-2 md:px-3">
            {/* Left: Hamburger + Brand / Project */}
            <div className="flex items-center gap-1.5 min-w-0">
              <button
                type="button"
                aria-label="Proje menüsü"
                onClick={() => {
                  setMoreMenuOpen(false);
                  setLeftMenuOpen((v) => !v);
                }}
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded border transition ${
                  leftMenuOpen
                    ? 'border-[#D4A359] bg-[#D4A359] text-[#0C0C0B]'
                    : 'border-[#252320] bg-[#0C0C0B] text-[#F3F1EC] hover:border-[#D4A359]/60'
                }`}
              >
                <Menu className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('design');
                  setLeftMenuOpen(false);
                }}
                className="flex items-center gap-1.5 min-w-0"
              >
                <KesimProLogo className="h-6 w-6 shrink-0" />
                <div className="text-left leading-tight min-w-0 hidden sm:block">
                  <span className="block text-xs font-bold tracking-tight text-[#F3F1EC]">
                    Kesim<span className="text-[#D4A359]">Pro</span>
                  </span>
                  <span className="block max-w-[130px] truncate font-mono text-[9px] text-[#8C867C]">
                    {activeProject.name}
                  </span>
                </div>
              </button>
            </div>

            {/* Center: Quick Top Tabs (always accessible in landscape & desktop) */}
            <nav className="flex items-center gap-0.5 sm:gap-1 overflow-x-auto no-scrollbar">
              {(
                [
                  ['design', '3D'],
                  ['cutlist', 'Kesim'],
                  ['plan', 'Plan'],
                  ['cost', formatTRY(cost.grandTotal)],
                ] as const
              ).map(([id, label]) => {
                const active = activeTab === id;
                const isCost = id === 'cost';
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setActiveTab(id);
                      setMoreMenuOpen(false);
                      setLeftMenuOpen(false);
                    }}
                    className={`shrink-0 rounded px-2 py-1 text-[10px] sm:text-[11px] font-bold tracking-wide transition tabular-nums ${
                      active
                        ? 'bg-[#D4A359] text-[#0C0C0B]'
                        : isCost
                          ? 'border border-[#D4A359]/40 bg-[#D4A359]/10 text-[#D4A359]'
                          : 'text-[#9C968C] hover:bg-[#1E1C19] hover:text-[#F3F1EC]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </nav>

            {/* Right: 3D Scene Studio Tools (Undo, Redo, Eye, Colors, Room, More) */}
            {isStudioDesign ? (
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  title="Geri Al"
                  disabled={!canUndo}
                  onClick={() => {
                    if (undo()) notify('Geri alındı');
                  }}
                  className="flex h-8 w-8 items-center justify-center rounded border border-[#252320] bg-[#0C0C0B] text-[#F3F1EC] disabled:opacity-30"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  title="İleri Al"
                  disabled={!canRedo}
                  onClick={() => {
                    if (redo()) notify('İleri alındı');
                  }}
                  className="hidden sm:flex h-8 w-8 items-center justify-center rounded border border-[#252320] bg-[#0C0C0B] text-[#F3F1EC] disabled:opacity-30"
                >
                  <Redo2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  title="Sunum / Gezinti Modu"
                  onClick={() => {
                    setDesignDrawer(null);
                    setMoreMenuOpen(false);
                    setLeftMenuOpen(false);
                    setSurfaceMode('3d');
                    setPresentationMode(true);
                  }}
                  className="flex h-8 w-8 items-center justify-center rounded border border-[#252320] bg-[#0C0C0B] text-[#D4A359] hover:border-[#D4A359]"
                >
                  <Eye className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  title="Renk & Ev Kaplamaları"
                  onClick={() => triggerDrawer('colors')}
                  className={`flex h-8 w-8 items-center justify-center rounded border transition ${
                    designDrawer === 'colors'
                      ? 'border-[#D4A359] bg-[#D4A359] text-[#0C0C0B]'
                      : 'border-[#252320] bg-[#0C0C0B] text-[#F3F1EC]'
                  }`}
                >
                  <Paintbrush className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  title="Oda Ölçüleri"
                  onClick={() => triggerDrawer('room')}
                  className={`flex h-8 w-8 items-center justify-center rounded border transition ${
                    designDrawer === 'room'
                      ? 'border-[#D4A359] bg-[#D4A359] text-[#0C0C0B]'
                      : 'border-[#252320] bg-[#0C0C0B] text-[#F3F1EC]'
                  }`}
                >
                  <Ruler className="h-3.5 w-3.5" />
                </button>

                <div className="relative">
                  <button
                    type="button"
                    title="Görünüm & Araçlar"
                    onClick={() => setMoreMenuOpen((v) => !v)}
                    className={`flex h-8 w-8 items-center justify-center rounded border transition ${
                      moreMenuOpen
                        ? 'border-[#D4A359] bg-[#D4A359] text-[#0C0C0B]'
                        : 'border-[#252320] bg-[#0C0C0B] text-[#F3F1EC]'
                    }`}
                  >
                    <MoreVertical className="h-3.5 w-3.5" />
                  </button>

                  {moreMenuOpen && (
                    <div className="absolute right-0 top-10 z-50 w-56 rounded-md border border-[#2E2B27] bg-[#141312] p-1.5 shadow-2xl space-y-1">
                      <button
                        type="button"
                        onClick={() => {
                          updateSettings({
                            showDimensions3D: !(
                              activeProject.settings.showDimensions3D ?? false
                            ),
                          });
                        }}
                        className="flex w-full items-center justify-between rounded px-2.5 py-1.5 text-[11px] font-semibold text-[#F3F1EC] hover:bg-[#1E1C19]"
                      >
                        <span>3D Ölçüler</span>
                        <span
                          className={`rounded-xs px-1.5 py-0.5 font-mono text-[9px] ${
                            activeProject.settings.showDimensions3D
                              ? 'bg-[#D4A359] text-[#0C0C0B]'
                              : 'bg-[#252320] text-[#8C867C]'
                          }`}
                        >
                          {activeProject.settings.showDimensions3D
                            ? 'AÇIK'
                            : 'KAPALI'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setOpenRatio((r) => (r > 0.05 ? 0 : 0.85));
                          setMoreMenuOpen(false);
                        }}
                        className="flex w-full items-center justify-between rounded px-2.5 py-1.5 text-[11px] font-semibold text-[#F3F1EC] hover:bg-[#1E1C19]"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <DoorOpen className="h-3.5 w-3.5 text-[#D4A359]" />
                          {openRatio > 0.05
                            ? 'Kapakları Kapat'
                            : 'Kapakları Aç'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setExplodeRatio((r) => (r > 0.05 ? 0 : 1));
                          setMoreMenuOpen(false);
                        }}
                        className="flex w-full items-center justify-between rounded px-2.5 py-1.5 text-[11px] font-semibold text-[#F3F1EC] hover:bg-[#1E1C19]"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <Expand className="h-3.5 w-3.5 text-[#D4A359]" />
                          {explodeRatio > 0.05 ? 'Dolabı Topla' : 'Parçaları Patlat'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setLightingMode((m) =>
                            m === 'workshop' ? 'showroom' : 'workshop'
                          );
                          setMoreMenuOpen(false);
                        }}
                        className="flex w-full items-center justify-between rounded px-2.5 py-1.5 text-[11px] font-semibold text-[#F3F1EC] hover:bg-[#1E1C19]"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          {lightingMode === 'showroom' ? (
                            <Sparkles className="h-3.5 w-3.5 text-[#D4A359]" />
                          ) : (
                            <Sun className="h-3.5 w-3.5 text-[#D4A359]" />
                          )}
                          {lightingMode === 'showroom'
                            ? 'Atölye Işığına Geç'
                            : 'Sunum Işığına Geç'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setSurfaceMode((m) => (m === '3d' ? '2d' : '3d'));
                          setDesignDrawer(null);
                          setMoreMenuOpen(false);
                        }}
                        className="flex w-full items-center justify-between rounded px-2.5 py-1.5 text-[11px] font-semibold text-[#F3F1EC] hover:bg-[#1E1C19]"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          {surfaceMode === '3d' ? (
                            <Layers className="h-3.5 w-3.5 text-[#D4A359]" />
                          ) : (
                            <Box className="h-3.5 w-3.5 text-[#D4A359]" />
                          )}
                          {surfaceMode === '3d'
                            ? '2D Teknik Cephe'
                            : '3D Sahneye Dön'}
                        </span>
                      </button>

                      <div className="border-t border-[#252320] pt-1">
                        <span className="block px-2 pb-1 text-[9px] font-semibold uppercase text-[#8C867C]">
                          Kamera Açısı
                        </span>
                        <div className="grid grid-cols-4 gap-1 px-1">
                          {(
                            [
                              ['angle', '3D'],
                              ['front', 'Ön'],
                              ['corner', 'Köşe'],
                              ['top', 'Üst'],
                            ] as const
                          ).map(([key, lbl]) => (
                            <button
                              key={key}
                              type="button"
                              onClick={() => {
                                setCameraPreset(key);
                                setPresetSeq((n) => n + 1);
                                setMoreMenuOpen(false);
                              }}
                              className={`rounded py-1 text-[10px] font-semibold ${
                                cameraPreset === key
                                  ? 'bg-[#D4A359] text-[#0C0C0B]'
                                  : 'bg-[#0C0C0B] text-[#9C968C]'
                              }`}
                            >
                              {lbl}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="border-t border-[#252320] pt-1 space-y-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            snapAllModules();
                            setMoreMenuOpen(false);
                            notify('Tüm dolaplar hizalandı.');
                          }}
                          className="flex w-full items-center gap-1.5 rounded px-2.5 py-1.5 text-[11px] font-semibold text-[#D4A359] hover:bg-[#1E1C19]"
                        >
                          <Magnet className="h-3.5 w-3.5" />
                          Tüm Dolapları Yapıştır
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMoreMenuOpen(false);
                            handleCaptureScreenshot();
                          }}
                          className="flex w-full items-center gap-1.5 rounded px-2.5 py-1.5 text-[11px] font-semibold text-[#F3F1EC] hover:bg-[#1E1C19]"
                        >
                          <Camera className="h-3.5 w-3.5 text-[#D4A359]" />
                          Fotoğraf Çek (PNG)
                        </button>
                        <button
                          type="button"
                          onClick={() => triggerDrawer('settings')}
                          className="flex w-full items-center gap-1.5 rounded px-2.5 py-1.5 text-[11px] font-semibold text-[#F3F1EC] hover:bg-[#1E1C19]"
                        >
                          <SlidersHorizontal className="h-3.5 w-3.5 text-[#D4A359]" />
                          Marangozluk Ayarları
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="hidden md:flex items-center gap-2 shrink-0">
                <span className="font-mono text-[10px] text-[#9C968C] tabular-nums">
                  {cutlist.totalPieceCount} parça • {plan.totalSheets} levha
                </span>
              </div>
            )}
          </div>
        </header>
      )}

      {/* Left Hamburger Project Drawer (Projeyi Kaydet / Yeni Oluştur / Projelerim / Ayarlar) */}
      {leftMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-black/60 backdrop-blur-[2px]"
          onClick={() => setLeftMenuOpen(false)}
        >
          <aside
            className="flex h-full w-72 max-w-[85vw] flex-col border-r border-[#2A2723] bg-[#141312] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#252320] px-3.5 py-3">
              <div className="flex items-center gap-2">
                <KesimProLogo className="h-7 w-7" />
                <div>
                  <div className="text-sm font-bold text-[#F3F1EC]">
                    Kesim<span className="text-[#D4A359]">Pro</span>
                  </div>
                  <div className="font-mono text-[9px] text-[#8C867C]">
                    3D &amp; Kesim Stüdyosu
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLeftMenuOpen(false)}
                className="rounded p-1 text-[#9C968C] hover:bg-[#252320]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  setLeftMenuOpen(false);
                  notify(`"${activeProject.name}" kaydedildi.`);
                }}
                className="flex w-full items-center gap-2.5 rounded border border-[#D4A359]/40 bg-[#D4A359]/12 px-3 py-2 text-xs font-semibold text-[#D4A359]"
              >
                <Save className="h-4 w-4" />
                Projeyi Kaydet
              </button>

              <button
                type="button"
                onClick={() => {
                  setLeftMenuOpen(false);
                  setActiveTab('projects');
                }}
                className="flex w-full items-center gap-2.5 rounded border border-[#252320] bg-[#0C0C0B] px-3 py-2 text-xs font-semibold text-[#F3F1EC] hover:border-[#D4A359]/60"
              >
                <PlusCircle className="h-4 w-4 text-[#D4A359]" />
                Yeni Oluştur / Şablonlar
              </button>

              <button
                type="button"
                onClick={() => {
                  setLeftMenuOpen(false);
                  setActiveTab('projects');
                }}
                className="flex w-full items-center gap-2.5 rounded border border-[#252320] bg-[#0C0C0B] px-3 py-2 text-xs font-semibold text-[#F3F1EC] hover:border-[#D4A359]/60"
              >
                <FolderKanban className="h-4 w-4 text-[#D4A359]" />
                Tüm Projelerim ({projects.length})
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('design');
                  triggerDrawer('settings');
                }}
                className="flex w-full items-center gap-2.5 rounded border border-[#252320] bg-[#0C0C0B] px-3 py-2 text-xs font-semibold text-[#F3F1EC] hover:border-[#D4A359]/60"
              >
                <SlidersHorizontal className="h-4 w-4 text-[#D4A359]" />
                Marangozluk &amp; Sahne Ayarları
              </button>

              <div className="border-t border-[#252320] pt-2.5 space-y-1.5">
                <span className="block px-1 font-mono text-[9px] font-bold uppercase tracking-wider text-[#8C867C]">
                  Müşteri Kayıtları
                </span>
                {projects.map((p) => {
                  const active = p.id === activeProjectId;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setActiveProjectId(p.id);
                        setActiveTab('design');
                        setLeftMenuOpen(false);
                      }}
                      className={`flex w-full items-center gap-2 rounded border p-2 text-left transition ${
                        active
                          ? 'border-[#D4A359] bg-[#D4A359]/12'
                          : 'border-[#252320] bg-[#0C0C0B] hover:border-[#3A3731]'
                      }`}
                    >
                      <div className="shrink-0 rounded border border-[#252320] bg-[#141312] p-1 text-[#D4A359]">
                        <CategoryBlueprintSvg
                          category={p.category}
                          className="h-6 w-6"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[11px] font-bold text-[#F3F1EC]">
                          {p.name}
                        </div>
                        <div className="truncate font-mono text-[9px] text-[#8C867C]">
                          {p.customerName || CATEGORY_MAP[p.category].label} •{' '}
                          {p.wallWidthCm}×{p.sideWallWidthCm ?? 220}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <main
        className={
          isStudioDesign
            ? 'flex-1 min-h-0 w-full overflow-hidden'
            : 'flex-1 mx-auto w-full max-w-6xl px-3 md:px-5 pt-3.5 pb-24 md:pb-8'
        }
      >
        {activeTab === 'projects' && (
          <ProjectsScreen
            projects={projects}
            activeProjectId={activeProjectId}
            onSelectProject={(id) => {
              setActiveProjectId(id);
              setActiveTab('design');
            }}
            onCreateProject={(params) => {
              createProject(params);
              setActiveTab('design');
            }}
            onDuplicateProject={duplicateProject}
            onDeleteProject={deleteProject}
          />
        )}

        {activeTab === 'design' && (
          <DesignScreen
            project={activeProject}
            activeDrawer={designDrawer}
            onChangeDrawer={setDesignDrawer}
            presentationMode={presentationMode}
            onExitPresentation={() => setPresentationMode(false)}
            surfaceMode={surfaceMode}
            onChangeSurfaceMode={setSurfaceMode}
            lightingMode={lightingMode}
            onChangeLightingMode={setLightingMode}
            cameraPreset={cameraPreset}
            presetSeq={presetSeq}
            openRatio={openRatio}
            onChangeOpenRatio={setOpenRatio}
            explodeRatio={explodeRatio}
            onChangeExplodeRatio={setExplodeRatio}
            onRegisterCapture={registerCapture}
            onCaptureScreenshot={handleCaptureScreenshot}
            onUpdateRoomLayout={updateRoomLayout}
            onUpdateSettings={updateSettings}
            onApplyBulkColor={applyBulkCabinetColor}
            onAddModule={addModuleFromTemplate}
            onUpdateModule={updateModule}
            onMoveModule={(id, xCm, opts) =>
              moveModuleInRoom(id, { xCm, ...opts })
            }
            onSnapAll={snapAllModules}
            onSnapModule={snapModule}
            onDuplicateModule={duplicateModule}
            onDeleteModule={deleteModule}
            onAddDoor={addRoomDoor}
            onUpdateDoor={updateRoomDoor}
            onMoveDoor={moveRoomDoor}
            onDeleteDoor={deleteRoomDoor}
            onAddWindow={addRoomWindow}
            onUpdateWindow={updateRoomWindow}
            onMoveWindow={moveRoomWindow}
            onDeleteWindow={deleteRoomWindow}
            onNotify={notify}
          />
        )}

        {activeTab === 'cutlist' && (
          <CutlistScreen
            project={activeProject}
            cutlist={cutlist}
            plan={plan}
            cost={cost}
            onNotify={notify}
          />
        )}

        {activeTab === 'plan' && (
          <CuttingPlanScreen
            project={activeProject}
            plan={plan}
            onUpdateSettings={updateSettings}
          />
        )}

        {activeTab === 'cost' && (
          <CostAnalysisScreen
            project={activeProject}
            cutlist={cutlist}
            plan={plan}
            cost={cost}
            onUpdatePricing={updatePricing}
            onSavePricingAsDefault={savePricingAsDefault}
            onResetPricingToFactory={resetPricingToFactory}
            onNotify={notify}
          />
        )}
      </main>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-16 md:bottom-5 left-1/2 z-50 -translate-x-1/2 rounded border border-[#D4A359]/60 bg-[#1A1815] px-4 py-2 font-mono text-xs font-semibold text-[#F3F1EC] shadow-2xl">
          {toast}
        </div>
      )}

      {/* Mobile Bottom Tab Navigation (hidden in fullscreen 3D design studio so 100% canvas is usable in portrait & landscape) */}
      {!isStudioDesign && (
        <BottomNav
          activeTab={activeTab}
          onChange={setActiveTab}
          moduleCount={activeProject.modules.length}
          sheetCount={plan.totalSheets}
        />
      )}
    </div>
  );
}

export default App;
