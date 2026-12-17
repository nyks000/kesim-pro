import { Copy, Plus, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { CATEGORIES, CATEGORY_MAP } from '../data/presets';
import { calculateProjectCost, formatTRY } from '../engine/costing';
import { generateCutlist } from '../engine/cutlist';
import { optimizeCuttingPlan } from '../engine/nesting';
import type { Project, ProjectCategory, RoomShape } from '../types/furniture';
import {
  CategoryBlueprintSvg,
  KesimProLogo,
  RoomShapeSvg,
} from './CadIcons';

interface ProjectsScreenProps {
  projects: Project[];
  activeProjectId: string;
  onSelectProject: (id: string) => void;
  onCreateProject: (params: {
    name: string;
    customerName: string;
    category: ProjectCategory;
    roomShape: RoomShape;
    wallWidthCm: number;
    sideWallWidthCm: number;
    wallHeightCm: number;
    usePreset: boolean;
  }) => void;
  onDuplicateProject: (id: string) => void;
  onDeleteProject: (id: string) => void;
}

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
  const [roomShape, setRoomShape] = useState<RoomShape>('I');
  const [wallWidth, setWallWidth] = useState(360);
  const [sideWallWidth, setSideWallWidth] = useState(220);
  const [wallHeight, setWallHeight] = useState(260);
  const [usePreset, setUsePreset] = useState(true);

  const openCreateModal = (cat: ProjectCategory) => {
    const meta = CATEGORY_MAP[cat];
    setModalCategory(cat);
    setProjName(`${meta.label} Projesi`);
    setCustomerName('');
    setRoomShape('I');
    setWallWidth(meta.defaultWallWidthCm);
    setSideWallWidth(meta.defaultSideWallWidthCm);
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
      roomShape,
      wallWidthCm: wallWidth,
      sideWallWidthCm: sideWallWidth,
      wallHeightCm: wallHeight,
      usePreset,
    });
    setModalCategory(null);
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Category Launch Grid with Bespoke CAD Blueprints */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2 border-b border-[#252320] pb-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <KesimProLogo className="h-8 w-8 shrink-0" />
            <div className="min-w-0">
              <h1 className="text-sm font-bold tracking-wide text-[#F3F1EC]">
                YENİ PROJE ŞABLONU SEÇİN
              </h1>
              <p className="text-[11px] text-[#8C867C]">
                Düz (I), Köşe (L) ve 4 Duvar Oda (4D) ile parametrik çizim ve kesim stüdyosu
              </p>
            </div>
          </div>
          <span className="hidden sm:inline shrink-0 font-mono text-[10px] text-[#D4A359]">
            5 KATEGORİ
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => openCreateModal(cat.id)}
              className="group flex flex-col justify-between rounded-md border border-[#252320] bg-[#141312] p-3 text-left transition hover:border-[#D4A359]/70 hover:bg-[#191715]"
            >
              <div className="flex items-start justify-between">
                <div className="rounded border border-[#2A2723] bg-[#0C0C0B] p-1.5 text-[#D4A359]">
                  <CategoryBlueprintSvg
                    category={cat.id}
                    className="h-9 w-9"
                  />
                </div>
                <Plus className="h-4 w-4 text-[#6E6961] group-hover:text-[#D4A359]" />
              </div>

              <div className="mt-3">
                <div className="text-xs font-bold tracking-wide text-[#F3F1EC]">
                  {cat.label}
                </div>
                <div className="mt-0.5 text-[10px] text-[#8C867C] line-clamp-1">
                  {cat.subtitle}
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Saved Projects Workspace Grid */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between border-b border-[#252320] pb-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#9C968C]">
            KAYITLI PROJELER ({projects.length})
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {projects.map((proj) => {
            const cat = CATEGORY_MAP[proj.category];
            const cutlist = generateCutlist(proj);
            const plan = optimizeCuttingPlan(cutlist.parts, proj.settings);
            const cost = calculateProjectCost(proj, cutlist, plan);
            const isActive = proj.id === activeProjectId;

            return (
              <div
                key={proj.id}
                onClick={() => onSelectProject(proj.id)}
                className={`cursor-pointer rounded-md border p-3.5 transition ${
                  isActive
                    ? 'border-[#D4A359] bg-[#181612]'
                    : 'border-[#252320] bg-[#141312] hover:border-[#3A3731]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="shrink-0 rounded border border-[#2A2723] bg-[#0C0C0B] p-1.5 text-[#D4A359]">
                      <CategoryBlueprintSvg
                        category={proj.category}
                        className="h-7 w-7"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h3 className="truncate text-sm font-bold text-[#F3F1EC]">
                          {proj.name}
                        </h3>
                        {isActive && (
                          <span className="shrink-0 rounded-xs bg-[#D4A359] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#0C0C0B]">
                            AKTİF
                          </span>
                        )}
                      </div>
                      <p className="font-mono text-[10px] text-[#8C867C]">
                        {cat.label} •{' '}
                        {proj.roomShape === 'O'
                          ? `4 Duvar Oda ${proj.wallWidthCm}×${proj.sideWallWidthCm ?? 220}`
                          : proj.roomShape === 'L'
                            ? `L ${proj.wallWidthCm}×${proj.sideWallWidthCm ?? 220}`
                            : `${proj.wallWidthCm}×${proj.wallHeightCm}`}{' '}
                        cm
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
                      className="rounded p-1.5 text-[#8C867C] hover:bg-[#252320] hover:text-[#F3F1EC]"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Sil"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteProject(proj.id);
                      }}
                      className="rounded p-1.5 text-[#8C867C] hover:bg-red-500/15 hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2 border-t border-[#23211E] pt-2.5 font-mono text-[11px]">
                  <div>
                    <span className="block text-[9px] text-[#8C867C]">
                      MODÜL / PARÇA
                    </span>
                    <span className="font-semibold text-[#F3F1EC] tabular-nums">
                      {proj.modules.length} / {cutlist.totalPieceCount}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[9px] text-[#8C867C]">
                      LEVHA / VERİM
                    </span>
                    <span className="font-semibold text-[#F3F1EC] tabular-nums">
                      {plan.totalSheets} pl. • %{plan.overallEfficiencyPct}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="block text-[9px] text-[#8C867C]">
                      TEKLİF
                    </span>
                    <span className="font-bold text-[#D4A359] tabular-nums">
                      {formatTRY(cost.grandTotal)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* New Project Modal */}
      {modalCategory && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 p-2 sm:p-3">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-md max-h-[88dvh] overflow-y-auto rounded-md border border-[#2E2B27] bg-[#141312] p-4 shadow-2xl space-y-3.5"
          >
            <div className="flex items-center justify-between border-b border-[#252320] pb-2">
              <h3 className="text-sm font-bold text-[#F3F1EC]">
                YENİ {CATEGORY_MAP[modalCategory].label.toUpperCase()} PROJESİ
              </h3>
              <button
                type="button"
                onClick={() => setModalCategory(null)}
                className="rounded p-1 text-[#9C968C] hover:bg-[#252320]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[10px] font-semibold text-[#9C968C]">
                    Proje Adı
                  </label>
                  <input
                    type="text"
                    value={projName}
                    onChange={(e) => setProjName(e.target.value)}
                    className="w-full rounded border border-[#2E2B27] bg-[#0C0C0B] px-2.5 py-1.5 text-xs text-[#F3F1EC] outline-none focus:border-[#D4A359]"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-semibold text-[#9C968C]">
                    Müşteri / Not
                  </label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Örn: Daire 4"
                    className="w-full rounded border border-[#2E2B27] bg-[#0C0C0B] px-2.5 py-1.5 text-xs text-[#F3F1EC] placeholder:text-[#5F5B54] outline-none focus:border-[#D4A359]"
                  />
                </div>
              </div>

              {/* Room Shape Selector (I vs L vs O) */}
              <div>
                <span className="mb-1 block text-[10px] font-semibold text-[#9C968C]">
                  Oda / Duvar Tipi
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setRoomShape('I')}
                    className={`flex items-center gap-1.5 rounded border p-2 text-left text-xs ${
                      roomShape === 'I'
                        ? 'border-[#D4A359] bg-[#D4A359]/12 text-[#F3F1EC]'
                        : 'border-[#2E2B27] bg-[#0C0C0B] text-[#9C968C]'
                    }`}
                  >
                    <RoomShapeSvg shape="I" className="h-4 w-4 shrink-0 text-[#D4A359]" />
                    <div className="min-w-0">
                      <div className="font-semibold text-[11px]">Düz (I)</div>
                      <div className="text-[9px] opacity-75">Tek hat</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRoomShape('L')}
                    className={`flex items-center gap-1.5 rounded border p-2 text-left text-xs ${
                      roomShape === 'L'
                        ? 'border-[#D4A359] bg-[#D4A359]/12 text-[#F3F1EC]'
                        : 'border-[#2E2B27] bg-[#0C0C0B] text-[#9C968C]'
                    }`}
                  >
                    <RoomShapeSvg shape="L" className="h-4 w-4 shrink-0 text-[#D4A359]" />
                    <div className="min-w-0">
                      <div className="font-semibold text-[11px]">Köşe (L)</div>
                      <div className="text-[9px] opacity-75">A + B</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRoomShape('O')}
                    className={`flex items-center gap-1.5 rounded border p-2 text-left text-xs ${
                      roomShape === 'O'
                        ? 'border-[#D4A359] bg-[#D4A359]/12 text-[#F3F1EC]'
                        : 'border-[#2E2B27] bg-[#0C0C0B] text-[#9C968C]'
                    }`}
                  >
                    <RoomShapeSvg shape="O" className="h-4 w-4 shrink-0 text-[#D4A359]" />
                    <div className="min-w-0">
                      <div className="font-semibold text-[11px]">Oda (4D)</div>
                      <div className="text-[9px] opacity-75">4 Duvar+Ada</div>
                    </div>
                  </button>
                </div>
              </div>

              {/* Wall dimensions with sliders */}
              <div className="space-y-2 rounded border border-[#252320] bg-[#0C0C0B] p-2.5">
                <div>
                  <div className="mb-1 flex items-center justify-between text-[10px]">
                    <span className="text-[#9C968C]">Oda Genişliği — Duvar A</span>
                    <span className="font-mono font-bold text-[#D4A359] tabular-nums">
                      {wallWidth} cm
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={120}
                      max={900}
                      step={5}
                      value={wallWidth}
                      onChange={(e) => setWallWidth(Number(e.target.value))}
                      className="cad-slider flex-1"
                    />
                    <input
                      type="number"
                      inputMode="numeric"
                      min={80}
                      max={1000}
                      value={wallWidth}
                      onChange={(e) => setWallWidth(Number(e.target.value))}
                      className="w-16 rounded border border-[#2E2B27] bg-[#141312] px-2 py-1 font-mono text-xs text-[#F3F1EC] tabular-nums outline-none focus:border-[#D4A359]"
                    />
                  </div>
                </div>
                <div>
                  <div className="mb-1 flex items-center justify-between text-[10px]">
                    <span className="text-[#9C968C]">
                      {roomShape === 'I'
                        ? 'Oda Derinliği / Uzunluğu'
                        : 'Oda Uzunluğu (Duvar B/D)'}
                    </span>
                    <span className="font-mono font-bold text-[#D4A359] tabular-nums">
                      {sideWallWidth} cm
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={120}
                      max={800}
                      step={5}
                      value={sideWallWidth}
                      onChange={(e) => setSideWallWidth(Number(e.target.value))}
                      className="cad-slider flex-1"
                    />
                    <input
                      type="number"
                      inputMode="numeric"
                      min={80}
                      max={800}
                      value={sideWallWidth}
                      onChange={(e) => setSideWallWidth(Number(e.target.value))}
                      className="w-16 rounded border border-[#2E2B27] bg-[#141312] px-2 py-1 font-mono text-xs text-[#F3F1EC] tabular-nums outline-none focus:border-[#D4A359]"
                    />
                  </div>
                </div>
                <div>
                  <div className="mb-1 flex items-center justify-between text-[10px]">
                    <span className="text-[#9C968C]">Tavan Yüksekliği</span>
                    <span className="font-mono font-bold text-[#D4A359] tabular-nums">
                      {wallHeight} cm
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={200}
                      max={400}
                      step={5}
                      value={wallHeight}
                      onChange={(e) => setWallHeight(Number(e.target.value))}
                      className="cad-slider flex-1"
                    />
                    <input
                      type="number"
                      inputMode="numeric"
                      min={180}
                      max={450}
                      value={wallHeight}
                      onChange={(e) => setWallHeight(Number(e.target.value))}
                      className="w-16 rounded border border-[#2E2B27] bg-[#141312] px-2 py-1 font-mono text-xs text-[#F3F1EC] tabular-nums outline-none focus:border-[#D4A359]"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setUsePreset(true)}
                  className={`rounded border p-2 text-left text-xs ${
                    usePreset
                      ? 'border-[#D4A359] bg-[#D4A359]/12 text-[#F3F1EC]'
                      : 'border-[#2E2B27] bg-[#0C0C0B] text-[#9C968C]'
                  }`}
                >
                  <div className="font-semibold">Örnek Yerleşimle</div>
                  <div className="text-[10px] opacity-75">Hazır başlangıç</div>
                </button>
                <button
                  type="button"
                  onClick={() => setUsePreset(false)}
                  className={`rounded border p-2 text-left text-xs ${
                    !usePreset
                      ? 'border-[#D4A359] bg-[#D4A359]/12 text-[#F3F1EC]'
                      : 'border-[#2E2B27] bg-[#0C0C0B] text-[#9C968C]'
                  }`}
                >
                  <div className="font-semibold">Boş Duvar</div>
                  <div className="text-[10px] opacity-75">Sıfırdan diz</div>
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="w-full rounded bg-[#D4A359] py-2 text-xs font-bold text-[#0C0C0B] hover:bg-[#dfb26b]"
            >
              3D TASARIM STÜDYOSUNU AÇ
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
