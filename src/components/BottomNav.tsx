import {
  FolderKanban,
  LayoutGrid,
  ListChecks,
  PieChart,
  Ruler,
} from 'lucide-react';

export type AppTab = 'projects' | 'design' | 'cutlist' | 'plan' | 'cost';

export const APP_NAV_ITEMS: Array<{
  id: AppTab;
  label: string;
  shortCad: string;
  Icon: typeof FolderKanban;
}> = [
  { id: 'projects', label: 'Projeler', shortCad: 'PROJELER', Icon: FolderKanban },
  { id: 'design', label: 'Tasarım', shortCad: '3D TASARIM', Icon: Ruler },
  { id: 'cutlist', label: 'Kesim', shortCad: 'KESİM LİSTESİ', Icon: ListChecks },
  { id: 'plan', label: 'Plan', shortCad: 'LEVHA PLANI', Icon: LayoutGrid },
  { id: 'cost', label: 'Maliyet', shortCad: 'MALİYET', Icon: PieChart },
];

interface BottomNavProps {
  activeTab: AppTab;
  onChange: (tab: AppTab) => void;
  moduleCount: number;
  sheetCount: number;
}

export function BottomNav({
  activeTab,
  onChange,
  moduleCount,
  sheetCount,
}: BottomNavProps) {
  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[#252320] bg-[#141312]/95 backdrop-blur-md pb-safe">
      <div className="mx-auto grid max-w-lg grid-cols-5">
        {APP_NAV_ITEMS.map(({ id, label, Icon }) => {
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
                <span className="absolute top-0 h-0.5 w-8 bg-[#D4A359]" />
              )}
              <div className="relative">
                <Icon className="h-4.5 w-4.5" strokeWidth={active ? 2.2 : 1.75} />
                {badge !== null && (
                  <span className="absolute -right-2.5 -top-1 rounded-xs bg-[#1E1C19] px-1 text-[9px] font-mono font-semibold text-[#D4A359] tabular-nums border border-[#35322D]">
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
