import {
  AlignLeft,
  AlignRight,
  Copy,
  Minus,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  CABINET_COLORS,
  CATEGORY_MAP,
  MODULE_TEMPLATES,
} from '../data/presets';
import type {
  CabinetColor,
  CabinetModule,
  ModuleTemplate,
  Project,
} from '../types/furniture';
import { ElevationView } from './ElevationView';

interface DesignScreenProps {
  project: Project;
  onUpdateWall: (w: number, h: number) => void;
  onAddModule: (template: ModuleTemplate) => CabinetModule | null;
  onUpdateModule: (id: string, patch: Partial<CabinetModule>) => void;
  onDuplicateModule: (id: string) => CabinetModule | null;
  onDeleteModule: (id: string) => void;
}

const COLOR_KEYS: CabinetColor[] = [
  'oak',
  'sage',
  'cream',
  'anthracite',
  'walnut',
  'white',
];

export function DesignScreen({
  project,
  onUpdateWall,
  onAddModule,
  onUpdateModule,
  onDuplicateModule,
  onDeleteModule,
}: DesignScreenProps) {
  const [selectedId, setSelectedId] = useState<string | null>(
    () => project.modules[0]?.id ?? null
  );
  const [pickerOpen, setPickerOpen] = useState(false);

  useEffect(() => {
    if (!project.modules.some((m) => m.id === selectedId)) {
      setSelectedId(project.modules[0]?.id ?? null);
    }
  }, [project.id, project.modules, selectedId]);

  const selectedMod = project.modules.find((m) => m.id === selectedId) ?? null;
  const templates = MODULE_TEMPLATES.filter(
    (t) => t.category === project.category
  );

  // Horizontal usage on floor+tall row
  const floorEndCm = project.modules
    .filter((m) => m.zone === 'floor' || m.zone === 'tall')
    .reduce((max, m) => Math.max(max, m.xCm + m.widthCm), 0);
  const remainingCm = project.wallWidthCm - floorEndCm;

  const handleAdd = (tpl: ModuleTemplate) => {
    const added = onAddModule(tpl);
    if (added) setSelectedId(added.id);
    setPickerOpen(false);
  };

  return (
    <div className="space-y-3.5 pb-24">
      {/* Wall Header Bar */}
      <div className="rounded-2xl border border-[#262421] bg-[#1A1917] p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[#D4A359]">
              {CATEGORY_MAP[project.category].label}
            </p>
            <h2 className="truncate text-sm font-bold text-[#F3F1EC]">
              {project.name}
            </h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <label className="flex flex-col items-end">
              <span className="text-[9px] text-[#8C867C]">En (cm)</span>
              <input
                type="number"
                min={80}
                max={1000}
                value={project.wallWidthCm}
                onChange={(e) =>
                  onUpdateWall(Number(e.target.value), project.wallHeightCm)
                }
                className="w-16 rounded-lg border border-[#2E2B27] bg-[#111110] px-2 py-1 text-right text-xs font-semibold text-[#F3F1EC] tabular-nums outline-none focus:border-[#D4A359]"
              />
            </label>
            <label className="flex flex-col items-end">
              <span className="text-[9px] text-[#8C867C]">Boy (cm)</span>
              <input
                type="number"
                min={180}
                max={450}
                value={project.wallHeightCm}
                onChange={(e) =>
                  onUpdateWall(project.wallWidthCm, Number(e.target.value))
                }
                className="w-16 rounded-lg border border-[#2E2B27] bg-[#111110] px-2 py-1 text-right text-xs font-semibold text-[#F3F1EC] tabular-nums outline-none focus:border-[#D4A359]"
              />
            </label>
          </div>
        </div>

        {/* Wall Occupancy Bar */}
        <div className="mt-2.5 flex items-center justify-between text-[11px]">
          <span className="text-[#9C968C] tabular-nums">
            Doluluk: <strong className="text-[#F3F1EC]">{floorEndCm}</strong> /{' '}
            {project.wallWidthCm} cm
          </span>
          <span
            className={`font-semibold tabular-nums ${
              remainingCm < 0 ? 'text-red-400' : 'text-[#6E7F5E]'
            }`}
          >
            {remainingCm >= 0
              ? `${remainingCm} cm boşluk`
              : `${Math.abs(remainingCm)} cm taşma!`}
          </span>
        </div>
        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#111110]">
          <div
            className={`h-full rounded-full transition-all ${
              remainingCm < 0 ? 'bg-red-500' : 'bg-[#D4A359]'
            }`}
            style={{
              width: `${Math.min(100, Math.round((floorEndCm / Math.max(1, project.wallWidthCm)) * 100))}%`,
            }}
          />
        </div>
      </div>

      {/* Live 2D / Isometric Preview */}
      <ElevationView
        project={project}
        selectedModuleId={selectedId}
        onSelectModule={setSelectedId}
      />

      {/* Quick Add Strip */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-[#9C968C]">
            Hızlı Modül Ekle
          </span>
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="inline-flex items-center gap-1 rounded-lg bg-[#D4A359]/15 px-2.5 py-1 text-[11px] font-semibold text-[#D4A359] border border-[#D4A359]/30"
          >
            <Plus className="h-3.5 w-3.5" />
            Tüm Modüller
          </button>
        </div>

        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          {templates.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => handleAdd(tpl)}
              className="shrink-0 rounded-xl border border-[#2A2723] bg-[#1A1917] px-3 py-2 text-left active:scale-95 hover:border-[#D4A359]/60"
            >
              <div className="flex items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{
                    backgroundColor: CABINET_COLORS[tpl.defaultColor].fill,
                  }}
                />
                <span className="text-xs font-semibold text-[#F3F1EC]">
                  + {tpl.shortLabel}
                </span>
              </div>
              <span className="block text-[10px] text-[#8C867C] tabular-nums">
                {tpl.widthCm}×{tpl.heightCm} cm
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Module Selector Chips */}
      {project.modules.length > 0 && (
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {project.modules.map((m, idx) => {
            const active = m.id === selectedId;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelectedId(m.id)}
                className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-medium border tabular-nums transition ${
                  active
                    ? 'border-[#D4A359] bg-[#D4A359]/15 text-[#D4A359]'
                    : 'border-[#262421] bg-[#161513] text-[#9C968C]'
                }`}
              >
                #{idx + 1} {m.label.split(' ')[0]} ({m.widthCm})
              </button>
            );
          })}
        </div>
      )}

      {/* Selected Module Inspector */}
      {selectedMod ? (
        <div className="rounded-2xl border border-[#2A2723] bg-[#1A1917] p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#F3F1EC]">
                {selectedMod.label}
              </h3>
              <p className="text-[11px] text-[#8C867C]">
                {selectedMod.zone === 'wall'
                  ? 'Üst Duvar Modülü'
                  : selectedMod.zone === 'tall'
                    ? 'Boy Dolap Modülü'
                    : 'Alt Taban Modülü'}
              </p>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  const dup = onDuplicateModule(selectedMod.id);
                  if (dup) setSelectedId(dup.id);
                }}
                className="rounded-lg border border-[#2E2B27] bg-[#121110] p-2 text-[#9C968C] hover:text-[#F3F1EC]"
                title="Modülü Kopyala"
              >
                <Copy className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onDeleteModule(selectedMod.id)}
                className="rounded-lg border border-[#2E2B27] bg-[#121110] p-2 text-red-400 hover:bg-red-500/15"
                title="Modülü Sil"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Numeric Dimensions */}
          <div className="grid grid-cols-2 gap-2.5">
            <StepperField
              label="Genişlik (cm)"
              value={selectedMod.widthCm}
              step={5}
              min={20}
              max={240}
              onChange={(v) => onUpdateModule(selectedMod.id, { widthCm: v })}
            />
            <StepperField
              label="Yükseklik (cm)"
              value={selectedMod.heightCm}
              step={2}
              min={25}
              max={260}
              onChange={(v) => onUpdateModule(selectedMod.id, { heightCm: v })}
            />
            <StepperField
              label="Derinlik (cm)"
              value={selectedMod.depthCm}
              step={2}
              min={15}
              max={80}
              onChange={(v) => onUpdateModule(selectedMod.id, { depthCm: v })}
            />
            <StepperField
              label="Sol Konum X (cm)"
              value={selectedMod.xCm}
              step={10}
              min={0}
              max={Math.max(0, project.wallWidthCm - selectedMod.widthCm)}
              onChange={(v) => onUpdateModule(selectedMod.id, { xCm: v })}
            />
          </div>

          {/* Door / Drawer / Shelf counts */}
          <div className="grid grid-cols-3 gap-2">
            <MiniCounter
              label="Kapak"
              value={selectedMod.doorCount}
              max={4}
              onChange={(v) => onUpdateModule(selectedMod.id, { doorCount: v })}
            />
            <MiniCounter
              label="Çekmece"
              value={selectedMod.drawerCount}
              max={6}
              onChange={(v) =>
                onUpdateModule(selectedMod.id, { drawerCount: v })
              }
            />
            <MiniCounter
              label="İç Raf"
              value={selectedMod.shelfCount}
              max={8}
              onChange={(v) =>
                onUpdateModule(selectedMod.id, { shelfCount: v })
              }
            />
          </div>

          {/* Color & Align */}
          <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#262421]">
            <div className="flex items-center gap-1.5">
              {COLOR_KEYS.map((c) => (
                <button
                  key={c}
                  type="button"
                  title={CABINET_COLORS[c].label}
                  onClick={() => onUpdateModule(selectedMod.id, { color: c })}
                  className={`h-6 w-6 rounded-full border-2 transition ${
                    selectedMod.color === c
                      ? 'border-[#D4A359] scale-110'
                      : 'border-[#2E2B27]'
                  }`}
                  style={{ backgroundColor: CABINET_COLORS[c].fill }}
                />
              ))}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onUpdateModule(selectedMod.id, { xCm: 0 })}
                className="inline-flex items-center gap-1 rounded-lg border border-[#2E2B27] bg-[#121110] px-2 py-1 text-[10px] text-[#9C968C]"
              >
                <AlignLeft className="h-3 w-3" />
                Sola
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateModule(selectedMod.id, {
                    xCm: Math.max(0, project.wallWidthCm - selectedMod.widthCm),
                  })
                }
                className="inline-flex items-center gap-1 rounded-lg border border-[#2E2B27] bg-[#121110] px-2 py-1 text-[10px] text-[#9C968C]"
              >
                Sağa
                <AlignRight className="h-3 w-3" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-[#2E2B27] bg-[#161513] p-6 text-center">
          <p className="text-sm text-[#9C968C]">
            Bu duvarda henüz modül yok. Yukarıdan modül ekleyerek başlayın.
          </p>
        </div>
      )}

      {/* Full Template Picker Sheet */}
      {pickerOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-3">
          <div className="w-full max-w-md max-h-[80vh] overflow-y-auto rounded-2xl border border-[#2D2A26] bg-[#1A1917] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#F3F1EC]">
                {CATEGORY_MAP[project.category].label} Modülleri
              </h3>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="rounded-lg p-1 text-[#9C968C]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2">
              {templates.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => handleAdd(tpl)}
                  className="flex items-center justify-between rounded-xl border border-[#2A2723] bg-[#121110] p-3 text-left hover:border-[#D4A359]"
                >
                  <div>
                    <div className="text-sm font-semibold text-[#F3F1EC]">
                      {tpl.label}
                    </div>
                    <div className="text-[11px] text-[#8C867C] tabular-nums">
                      {tpl.widthCm} × {tpl.heightCm} × {tpl.depthCm} cm •{' '}
                      {tpl.doorCount} kapak, {tpl.drawerCount} çekmece,{' '}
                      {tpl.shelfCount} raf
                    </div>
                  </div>
                  <Plus className="h-5 w-5 text-[#D4A359]" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StepperField({
  label,
  value,
  step,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  step: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="rounded-xl border border-[#2A2723] bg-[#121110] p-2">
      <span className="block text-[10px] text-[#8C867C] mb-1">{label}</span>
      <div className="flex items-center justify-between gap-1">
        <button
          type="button"
          onClick={() => onChange(Math.max(min, value - step))}
          className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#1F1D1A] text-[#F3F1EC] active:bg-[#D4A359] active:text-[#111110]"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <input
          type="number"
          min={min}
          max={max}
          value={value}
          onChange={(e) =>
            onChange(Math.max(min, Math.min(max, Number(e.target.value) || min)))
          }
          className="w-12 bg-transparent text-center text-sm font-bold text-[#F3F1EC] tabular-nums outline-none"
        />
        <button
          type="button"
          onClick={() => onChange(Math.min(max, value + step))}
          className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#1F1D1A] text-[#F3F1EC] active:bg-[#D4A359] active:text-[#111110]"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

function MiniCounter({
  label,
  value,
  max,
  onChange,
}: {
  label: string;
  value: number;
  max: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-[#2A2723] bg-[#121110] px-2 py-1.5">
      <div>
        <span className="block text-[9px] text-[#8C867C]">{label}</span>
        <span className="text-xs font-bold text-[#F3F1EC] tabular-nums">
          {value}
        </span>
      </div>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onChange(Math.max(0, value - 1))}
          className="h-6 w-6 rounded bg-[#1F1D1A] text-xs font-bold text-[#9C968C]"
        >
          -
        </button>
        <button
          type="button"
          onClick={() => onChange(Math.min(max, value + 1))}
          className="h-6 w-6 rounded bg-[#1F1D1A] text-xs font-bold text-[#D4A359]"
        >
          +
        </button>
      </div>
    </div>
  );
}
