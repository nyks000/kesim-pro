import {
  Armchair,
  Bath,
  ChefHat,
  Copy,
  DoorClosed,
  Plus,
  Sparkles,
  Trash2,
  Tv,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { CATEGORIES, CATEGORY_MAP } from '../data/presets';
import { calculateProjectCost, formatTRY } from '../engine/costing';
import { generateCutlist } from '../engine/cutlist';
import { optimizeCuttingPlan } from '../engine/nesting';
import type { Project, ProjectCategory } from '../types/furniture';

interface ProjectsScreenProps {
  projects: Project[];
  activeProjectId: string;
  onSelectProject: (id: string) => void;
  onCreateProject: (params: {
    name: string;
    customerName: string;
    category: ProjectCategory;
    wallWidthCm: number;
    wallHeightCm: number;
    usePreset: boolean;
  }) => void;
  onDuplicateProject: (id: string) => void;
  onDeleteProject: (id: string) => void;
}

const CATEGORY_ICONS: Record<ProjectCategory, typeof ChefHat> = {
  mutfak: ChefHat,
  banyo: Bath,
  vestiyer: DoorClosed,
  tv_unitesi: Tv,
  gardirop: Armchair,
};

export function ProjectsScreen({
  projects,
  activeProjectId,
  onSelectProject,
  onCreateProject,
  onDuplicateProject,
  onDeleteProject,
}: ProjectsScreenProps) {
  const [modalCategory, setModalCategory] = useState<ProjectCategory | null>(
    null
  );
  const [projName, setProjName] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [wallWidth, setWallWidth] = useState(360);
  const [wallHeight, setWallHeight] = useState(260);
  const [usePreset, setUsePreset] = useState(true);

  const openCreateModal = (cat: ProjectCategory) => {
    const meta = CATEGORY_MAP[cat];
    setModalCategory(cat);
    setProjName(`${meta.label} Projesi`);
    setCustomerName('');
    setWallWidth(meta.defaultWallWidthCm);
    setWallHeight(meta.defaultWallHeightCm);
    setUsePreset(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalCategory) return;
    onCreateProject({
      name: projName,
      customerName,
      category: modalCategory,
      wallWidthCm: wallWidth,
      wallHeightCm: wallHeight,
      usePreset,
    });
    setModalCategory(null);
  };

  return (
    <div className="space-y-5 pb-24">
      {/* Hero Banner */}
      <div className="rounded-2xl border border-[#2A2723] bg-gradient-to-br from-[#1E1C18] via-[#181715] to-[#131210] p-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#D4A359] text-[#111110] font-extrabold text-sm">
                K
              </span>
              <h1 className="text-lg font-bold tracking-tight text-[#F3F1EC]">
                Kesim<span className="text-[#D4A359]">Pro</span>
              </h1>
            </div>
            <p className="mt-1 text-xs text-[#9C968C]">
              Kategori seç, ölçüyü gir — kesim listesi, levha planı ve maliyet
              anında hazır.
            </p>
          </div>
          <span className="rounded-full border border-[#D4A359]/30 bg-[#D4A359]/10 px-2.5 py-1 text-[10px] font-semibold text-[#D4A359]">
            Atölye v1.0
          </span>
        </div>
      </div>

      {/* Category Cards */}
      <section>
        <div className="mb-2.5 flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#9C968C]">
            Yeni Proje Başlat
          </h2>
          <span className="text-[11px] text-[#D4A359]">Kategori Seçin</span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {CATEGORIES.map((cat, idx) => {
            const Icon = CATEGORY_ICONS[cat.id];
            const isLastOdd = idx === CATEGORIES.length - 1;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => openCreateModal(cat.id)}
                className={`group flex items-start gap-3 rounded-xl border border-[#262421] bg-[#1A1917] p-3 text-left transition active:scale-[0.98] hover:border-[#D4A359]/50 ${
                  isLastOdd ? 'col-span-2' : ''
                }`}
              >
                <div
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/10"
                  style={{ backgroundColor: `${cat.accentHex}20` }}
                >
                  <Icon
                    className="h-5 w-5"
                    style={{ color: cat.accentHex }}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-sm font-semibold text-[#F3F1EC]">
                      {cat.label}
                    </span>
                    <Plus className="h-3.5 w-3.5 text-[#9C968C] group-hover:text-[#D4A359]" />
                  </div>
                  <p className="mt-0.5 line-clamp-1 text-[11px] text-[#9C968C]">
                    {cat.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Saved Projects */}
      <section>
        <div className="mb-2.5 flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#9C968C]">
            Kayıtlı Projeler ({projects.length})
          </h2>
        </div>

        <div className="space-y-2.5">
          {projects.map((proj) => {
            const cat = CATEGORY_MAP[proj.category];
            const Icon = CATEGORY_ICONS[proj.category];
            const cutlist = generateCutlist(proj);
            const plan = optimizeCuttingPlan(cutlist.parts, proj.settings);
            const cost = calculateProjectCost(proj, cutlist, plan);
            const isActive = proj.id === activeProjectId;

            return (
              <div
                key={proj.id}
                onClick={() => onSelectProject(proj.id)}
                className={`cursor-pointer rounded-xl border p-3.5 transition active:scale-[0.99] ${
                  isActive
                    ? 'border-[#D4A359]/70 bg-[#1D1B17]'
                    : 'border-[#262421] bg-[#1A1917]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                      style={{ backgroundColor: `${cat.accentHex}22` }}
                    >
                      <Icon
                        className="h-4.5 w-4.5"
                        style={{ color: cat.accentHex }}
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="truncate text-sm font-semibold text-[#F3F1EC]">
                          {proj.name}
                        </h3>
                        {isActive && (
                          <span className="shrink-0 rounded bg-[#D4A359]/20 px-1.5 py-0.5 text-[9px] font-bold text-[#D4A359]">
                            AKTİF
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#9C968C]">
                        {cat.label} • {proj.wallWidthCm}×{proj.wallHeightCm} cm
                        {proj.customerName ? ` • ${proj.customerName}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      title="Kopyala"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDuplicateProject(proj.id);
                      }}
                      className="rounded-lg p-1.5 text-[#9C968C] hover:bg-[#262421] hover:text-[#F3F1EC]"
                    >
                      <Copy className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      title="Sil"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteProject(proj.id);
                      }}
                      className="rounded-lg p-1.5 text-[#9C968C] hover:bg-red-500/15 hover:text-red-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2 border-t border-[#262421] pt-2.5 text-[11px]">
                  <div>
                    <span className="text-[#8C867C]">Modül / Parça</span>
                    <p className="font-semibold text-[#F3F1EC] tabular-nums">
                      {proj.modules.length} mod. / {cutlist.totalPieceCount} ad.
                    </p>
                  </div>
                  <div>
                    <span className="text-[#8C867C]">Levha / Verim</span>
                    <p className="font-semibold text-[#F3F1EC] tabular-nums">
                      {plan.totalSheets} plaka • %{plan.overallEfficiencyPct}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-[#8C867C]">Tahmini Tutar</span>
                    <p className="font-bold text-[#D4A359] tabular-nums">
                      {formatTRY(cost.grandTotal)}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* New Project Modal */}
      {modalCategory && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-xs p-3">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-md rounded-2xl border border-[#2D2A26] bg-[#1A1917] p-4 shadow-2xl space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#D4A359]" />
                <h3 className="text-base font-bold text-[#F3F1EC]">
                  Yeni {CATEGORY_MAP[modalCategory].label} Projesi
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalCategory(null)}
                className="rounded-lg p-1 text-[#9C968C] hover:bg-[#262421]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-2.5">
              <div>
                <label className="mb-1 block text-xs text-[#9C968C]">
                  Proje Adı
                </label>
                <input
                  type="text"
                  value={projName}
                  onChange={(e) => setProjName(e.target.value)}
                  className="w-full rounded-xl border border-[#2E2B27] bg-[#121110] px-3 py-2 text-sm text-[#F3F1EC] outline-none focus:border-[#D4A359]"
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-[#9C968C]">
                  Müşteri / Atölye Notu (Opsiyonel)
                </label>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Örn: Ahmet Bey Daire 4"
                  className="w-full rounded-xl border border-[#2E2B27] bg-[#121110] px-3 py-2 text-sm text-[#F3F1EC] placeholder:text-[#5F5B54] outline-none focus:border-[#D4A359]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-xs text-[#9C968C]">
                    Duvar Genişliği (cm)
                  </label>
                  <input
                    type="number"
                    min={80}
                    max={1000}
                    value={wallWidth}
                    onChange={(e) => setWallWidth(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#2E2B27] bg-[#121110] px-3 py-2 text-sm text-[#F3F1EC] tabular-nums outline-none focus:border-[#D4A359]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[#9C968C]">
                    Tavan Yüksekliği (cm)
                  </label>
                  <input
                    type="number"
                    min={180}
                    max={450}
                    value={wallHeight}
                    onChange={(e) => setWallHeight(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#2E2B27] bg-[#121110] px-3 py-2 text-sm text-[#F3F1EC] tabular-nums outline-none focus:border-[#D4A359]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setUsePreset(true)}
                  className={`rounded-xl border p-2.5 text-left text-xs transition ${
                    usePreset
                      ? 'border-[#D4A359] bg-[#D4A359]/12 text-[#F3F1EC]'
                      : 'border-[#2E2B27] bg-[#121110] text-[#9C968C]'
                  }`}
                >
                  <div className="font-semibold">Örnek Yerleşimle</div>
                  <div className="mt-0.5 text-[10px] opacity-80">
                    Hazır modüllerle başla
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setUsePreset(false)}
                  className={`rounded-xl border p-2.5 text-left text-xs transition ${
                    !usePreset
                      ? 'border-[#D4A359] bg-[#D4A359]/12 text-[#F3F1EC]'
                      : 'border-[#2E2B27] bg-[#121110] text-[#9C968C]'
                  }`}
                >
                  <div className="font-semibold">Boş Duvar</div>
                  <div className="mt-0.5 text-[10px] opacity-80">
                    Modülleri tek tek ekle
                  </div>
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="w-full rounded-xl bg-[#D4A359] py-2.5 text-sm font-bold text-[#111110] transition active:scale-[0.98]"
            >
              Tasarım Ekranını Aç
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
