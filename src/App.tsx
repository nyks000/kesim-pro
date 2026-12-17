import { useMemo, useState } from 'react';
import { APP_NAV_ITEMS, BottomNav, type AppTab } from './components/BottomNav';
import { KesimProLogo } from './components/CadIcons';
import { CostAnalysisScreen } from './components/CostAnalysisScreen';
import { CutlistScreen } from './components/CutlistScreen';
import { CuttingPlanScreen } from './components/CuttingPlanScreen';
import { DesignScreen } from './components/DesignScreen';
import { ProjectsScreen } from './components/ProjectsScreen';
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
    createProject,
    duplicateProject,
    deleteProject,
    updateRoomLayout,
    updateSettings,
    updatePricing,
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
  } = useProjects();

  const [activeTab, setActiveTab] = useState<AppTab>('projects');
  const [toast, setToast] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2600);
  };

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

  return (
    <div
      className={`${
        isStudioDesign
          ? 'min-h-dvh md:h-dvh md:overflow-hidden'
          : 'min-h-dvh'
      } bg-[#0C0C0B] text-[#F3F1EC] flex flex-col`}
    >
      {/* Top Industrial CAD Header Bar */}
      <header className="sticky top-0 z-30 border-b border-[#252320] bg-[#141312] pt-safe">
        <div className="flex h-11 items-center justify-between gap-3 px-3 md:px-4">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setActiveTab('projects')}
              className="flex items-center gap-1.5 shrink-0"
            >
              <KesimProLogo className="h-7 w-7 shrink-0" />
              <div className="text-left leading-tight">
                <span className="block text-sm font-bold tracking-tight text-[#F3F1EC]">
                  Kesim<span className="text-[#D4A359]">Pro</span>
                </span>
                <span className="sm:hidden block max-w-[140px] truncate font-mono text-[9px] text-[#8C867C]">
                  {activeProject.name}
                </span>
              </div>
            </button>

            <span className="hidden sm:inline text-[#35322D]">|</span>

            <div className="hidden sm:flex items-center gap-2 min-w-0">
              <span className="truncate text-xs font-medium text-[#D0CAC0]">
                {activeProject.name}
              </span>
              <span className="shrink-0 rounded-xs border border-[#2A2723] bg-[#0C0C0B] px-1.5 py-0.5 font-mono text-[10px] text-[#9C968C]">
                {CATEGORY_MAP[activeProject.category].label.toUpperCase()} •{' '}
                {activeProject.roomShape === 'O'
                  ? `Oda:${activeProject.wallWidthCm}×${activeProject.sideWallWidthCm ?? 220}`
                  : activeProject.roomShape === 'L'
                    ? `L:${activeProject.wallWidthCm}×${activeProject.sideWallWidthCm ?? 220}`
                    : `${activeProject.wallWidthCm}×${activeProject.wallHeightCm}`}{' '}
                cm
              </span>
            </div>
          </div>

          {/* Desktop CAD Tab Strip */}
          <nav className="hidden md:flex items-center gap-1">
            {APP_NAV_ITEMS.map(({ id, shortCad, Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-[11px] font-semibold tracking-wide transition ${
                    active
                      ? 'bg-[#D4A359] text-[#0C0C0B]'
                      : 'text-[#9C968C] hover:bg-[#1E1C19] hover:text-[#F3F1EC]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {shortCad}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden lg:inline font-mono text-[11px] text-[#9C968C] tabular-nums">
              {cutlist.totalPieceCount} parça • {plan.totalSheets} levha
            </span>
            <button
              type="button"
              onClick={() => setActiveTab('cost')}
              className="rounded border border-[#D4A359]/40 bg-[#D4A359]/10 px-2.5 py-1 font-mono text-xs font-bold text-[#D4A359] tabular-nums hover:bg-[#D4A359]/20"
            >
              {formatTRY(cost.grandTotal)}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        className={
          isStudioDesign
            ? 'flex-1 min-h-0 w-full p-2 md:p-2.5 md:overflow-hidden'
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
            onUpdateRoomLayout={updateRoomLayout}
            onUpdateSettings={updateSettings}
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
            onNotify={notify}
          />
        )}
      </main>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-20 md:bottom-5 left-1/2 z-50 -translate-x-1/2 rounded border border-[#D4A359]/60 bg-[#1A1815] px-4 py-2 font-mono text-xs font-semibold text-[#F3F1EC] shadow-2xl">
          {toast}
        </div>
      )}

      {/* Mobile Bottom Tab Navigation */}
      <BottomNav
        activeTab={activeTab}
        onChange={setActiveTab}
        moduleCount={activeProject.modules.length}
        sheetCount={plan.totalSheets}
      />
    </div>
  );
}

export default App;
