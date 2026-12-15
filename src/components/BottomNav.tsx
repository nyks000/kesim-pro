import {
  FolderKanban,
  LayoutGrid,
  ListChecks,
  PieChart,
  Ruler,
} from 'lucide-react';

export type AppTab = 'projects' | 'design' | 'cutlist' | 'plan' | 'cost';

interface BottomNavProps {
  activeTab: AppTab;
  onChange: (tab: AppTab) => void;
  moduleCount: number;
  sheetCount: number;
}

const NAV_ITEMS: Array<{
  id: AppTab;
  label: string;
  Icon: typeof FolderKanban;
}> = [
  { id: 'projects', label: 'Projeler', Icon: FolderKanban },
  { id: 'design', label: 'Tasarım', Icon: Ruler },
  { id: 'cutlist', label: 'Kesim', Icon: ListChecks },
  { id: 'plan', label: 'Plan', Icon: LayoutGrid },
  { id: 'cost', label: 'Maliyet', Icon: PieChart },
];

export function BottomNav({
  activeTab,
  onChange,
  moduleCount,
  sheetCount,
}: BottomNavProps) {
  return (
    <nav className="fixed bottom-0 inset-x-0 z-40 border-t border-[#262421] bg-[#161513]/95 backdrop-blur-md pb-safe">
      <div className="mx-auto grid max-w-lg grid-cols-5">
        {NAV_ITEMS.map(({ id, label, Icon }) => {
          const active = activeTab === id;
          const badge =
            id === 'design' && moduleCount > 0
              ? moduleCount
              : id === 'plan' && sheetCount > 0
                ? sheetCount
                : null;

          return (
            <button
              key={id}
              type="button"
              onClick={() => onChange(id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 py-2 transition-colors ${
                active
                  ? 'text-[#D4A359]'
                  : 'text-[#8C867C] active:text-[#F3F1EC]'
              }`}
            >
              {active && (
                <span className="absolute top-0 h-0.5 w-8 rounded-full bg-[#D4A359]" />
              )}
              <div className="relative">
                <Icon className="h-5 w-5" strokeWidth={active ? 2.2 : 1.8} />
                {badge !== null && (
                  <span className="absolute -right-2.5 -top-1 rounded-full bg-[#262421] px-1 text-[9px] font-semibold text-[#D4A359] tabular-nums border border-[#3A3732]">
                    {badge}
                  </span>
                )}
              </div>
              <span className="text-[10px] font-medium tracking-tight">
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
