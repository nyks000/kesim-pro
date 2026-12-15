import { useMemo, useState } from 'react';
import { BottomNav, type AppTab } from './components/BottomNav';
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
    updateWall,
    updateSettings,
    updatePricing,
    addModuleFromTemplate,
    updateModule,
    duplicateModule,
    deleteModule,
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

  return (
    <div className="min-h-dvh bg-[#111110] text-[#F3F1EC]">
      {/* Sticky Compact App Header */}
      <header className="sticky top-0 z-30 border-b border-[#23211E] bg-[#141311]/95 backdrop-blur-md pt-safe">
        <div className="mx-auto flex max-w-lg items-center justify-between px-4 py-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#D4A359] text-xs font-extrabold text-[#111110]">
              K
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-sm font-bold text-[#F3F1EC]">
                  {activeTab === 'projects'
                    ? 'KesimPro'
                    : activeProject.name}
                </span>
              </div>
              {activeTab !== 'projects' && (
                <p className="text-[10px] text-[#8C867C]">
                  {CATEGORY_MAP[activeProject.category].label} •{' '}
                  {activeProject.wallWidthCm}×{activeProject.wallHeightCm} cm
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('cost')}
            className="shrink-0 rounded-lg border border-[#D4A359]/30 bg-[#D4A359]/10 px-2.5 py-1 text-xs font-bold text-[#D4A359] tabular-nums"
          >
            {formatTRY(cost.grandTotal)}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-lg px-3.5 pt-3.5">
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
            onUpdateWall={updateWall}
            onAddModule={addModuleFromTemplate}
            onUpdateModule={updateModule}
            onDuplicateModule={duplicateModule}
            onDeleteModule={deleteModule}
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
        <div className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-xl border border-[#D4A359]/40 bg-[#1D1B17] px-4 py-2 text-xs font-semibold text-[#F3F1EC] shadow-xl">
          {toast}
        </div>
      )}

      {/* Bottom Tab Navigation */}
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
