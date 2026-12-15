import { ChevronDown, ChevronUp, FileText, Share2, Sliders } from 'lucide-react';
import { useState } from 'react';
import { formatTRY } from '../engine/costing';
import { exportProjectPdf, formatWhatsAppSummary } from '../engine/export';
import type {
  CostAnalysis,
  CutlistResult,
  OptimizationResult,
  PricingConfig,
  Project,
} from '../types/furniture';

interface CostAnalysisScreenProps {
  project: Project;
  cutlist: CutlistResult;
  plan: OptimizationResult;
  cost: CostAnalysis;
  onUpdatePricing: (patch: Partial<PricingConfig>) => void;
  onNotify: (msg: string) => void;
}

export function CostAnalysisScreen({
  project,
  cutlist,
  plan,
  cost,
  onUpdatePricing,
  onNotify,
}: CostAnalysisScreenProps) {
  const [editPricingOpen, setEditPricingOpen] = useState(false);

  // Donut chart geometry
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  let cumulativePct = 0;

  const handleShareWhatsApp = async () => {
    const text = formatWhatsAppSummary(project, cutlist, plan, cost);
    try {
      if (navigator.share) {
        await navigator.share({ title: `${project.name} Teklif`, text });
        return;
      }
    } catch {
      // fallback
    }
    try {
      await navigator.clipboard.writeText(text);
      onNotify('Teklif özeti panoya kopyalandı.');
    } catch {
      onNotify('Kopyalama başarısız.');
    }
  };

  const handlePdf = async () => {
    const res = await exportProjectPdf(project, cutlist, plan, cost);
    onNotify(
      res === 'shared' ? 'PDF teklif paylaşıldı.' : 'PDF teklif indirildi.'
    );
  };

  return (
    <div className="space-y-3.5 pb-24">
      {/* Hero Total Card */}
      <div className="rounded-2xl border border-[#D4A359]/35 bg-gradient-to-br from-[#201D18] to-[#161513] p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#D4A359]">
              Tahmini Proje Maliyeti
            </span>
            <p className="mt-1 text-3xl font-extrabold text-[#F3F1EC] tabular-nums">
              {formatTRY(cost.grandTotal)}
            </p>
          </div>
          <div className="text-right">
            <span className="text-[10px] text-[#9C968C]">Metretül</span>
            <p className="text-sm font-bold text-[#D4A359] tabular-nums">
              {formatTRY(cost.pricePerLinearMeter)}
              <span className="text-[10px] font-normal text-[#9C968C]">
                {' '}
                / m
              </span>
            </p>
            <p className="text-[10px] text-[#8C867C] tabular-nums">
              ({cost.linearMeters} mtül)
            </p>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-4 gap-1.5 border-t border-[#2D2A24] pt-2.5 text-center text-[10px] tabular-nums">
          <div>
            <span className="block text-[#8C867C]">Levha</span>
            <strong className="text-[#F3F1EC]">{plan.totalSheets} ad.</strong>
          </div>
          <div>
            <span className="block text-[#8C867C]">Menteşe</span>
            <strong className="text-[#F3F1EC]">
              {cutlist.hardware.hinges} ad.
            </strong>
          </div>
          <div>
            <span className="block text-[#8C867C]">Ray</span>
            <strong className="text-[#F3F1EC]">
              {cutlist.hardware.drawerSlides} tk.
            </strong>
          </div>
          <div>
            <span className="block text-[#8C867C]">Kulp</span>
            <strong className="text-[#F3F1EC]">
              {cutlist.hardware.handles} ad.
            </strong>
          </div>
        </div>
      </div>

      {/* Donut Chart + Breakdown */}
      <div className="rounded-2xl border border-[#262421] bg-[#1A1917] p-4 space-y-4">
        <div className="flex items-center gap-4">
          <div className="relative h-32 w-32 shrink-0">
            <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke="#262421"
                strokeWidth="18"
              />
              {cost.categories.map((cat) => {
                const dash = (cat.percent / 100) * circumference;
                const offset = -(cumulativePct / 100) * circumference;
                cumulativePct += cat.percent;
                return (
                  <circle
                    key={cat.key}
                    cx="70"
                    cy="70"
                    r={radius}
                    fill="none"
                    stroke={cat.color}
                    strokeWidth="18"
                    strokeDasharray={`${dash} ${circumference - dash}`}
                    strokeDashoffset={offset}
                  />
                );
              })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-[9px] text-[#8C867C]">TOPLAM</span>
              <span className="text-xs font-extrabold text-[#F3F1EC] tabular-nums">
                {formatTRY(cost.grandTotal)}
              </span>
            </div>
          </div>

          <div className="flex-1 space-y-1.5 min-w-0">
            {cost.categories.slice(0, 5).map((cat) => (
              <div
                key={cat.key}
                className="flex items-center justify-between gap-2 text-[11px]"
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: cat.color }}
                  />
                  <span className="truncate text-[#D4CFC7]">{cat.label}</span>
                </div>
                <span className="shrink-0 font-semibold text-[#F3F1EC] tabular-nums">
                  %{cat.percent}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Full Cost Table */}
        <div className="space-y-1.5 border-t border-[#262421] pt-3">
          {cost.categories.map((cat) => (
            <div
              key={cat.key}
              className="flex items-center justify-between rounded-xl bg-[#121110] px-3 py-2"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="h-3 w-1 shrink-0 rounded-full"
                  style={{ backgroundColor: cat.color }}
                />
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-[#F3F1EC]">
                    {cat.label}
                  </div>
                  <div className="truncate text-[10px] text-[#8C867C]">
                    {cat.detail}
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0 tabular-nums">
                <div className="text-xs font-bold text-[#F3F1EC]">
                  {formatTRY(cat.amount)}
                </div>
                <div className="text-[10px] text-[#9C968C]">
                  %{cat.percent}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={handlePdf}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#D4A359] py-3 text-xs font-bold text-[#111110] active:scale-95"
        >
          <FileText className="h-4 w-4" />
          PDF Teklif İndir
        </button>
        <button
          type="button"
          onClick={handleShareWhatsApp}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#2E2B27] bg-[#1A1917] py-3 text-xs font-bold text-[#F3F1EC] active:scale-95"
        >
          <Share2 className="h-4 w-4 text-[#6E7F5E]" />
          WhatsApp Özeti
        </button>
      </div>

      {/* Unit Price Editor Accordion */}
      <div className="rounded-2xl border border-[#262421] bg-[#1A1917] overflow-hidden">
        <button
          type="button"
          onClick={() => setEditPricingOpen((v) => !v)}
          className="flex w-full items-center justify-between px-4 py-3 text-left"
        >
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-[#D4A359]" />
            <span className="text-xs font-bold text-[#F3F1EC]">
              Birim Fiyatları Düzenle
            </span>
          </div>
          {editPricingOpen ? (
            <ChevronUp className="h-4 w-4 text-[#9C968C]" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[#9C968C]" />
          )}
        </button>

        {editPricingOpen && (
          <div className="grid grid-cols-2 gap-2.5 border-t border-[#262421] p-3.5">
            <PriceInput
              label="Gövde Plaka (₺)"
              value={project.pricing.govdeSheetPrice}
              onChange={(v) => onUpdatePricing({ govdeSheetPrice: v })}
            />
            <PriceInput
              label="Kapak Plaka (₺)"
              value={project.pricing.kapakSheetPrice}
              onChange={(v) => onUpdatePricing({ kapakSheetPrice: v })}
            />
            <PriceInput
              label="Arkalık Plaka (₺)"
              value={project.pricing.arkalikSheetPrice}
              onChange={(v) => onUpdatePricing({ arkalikSheetPrice: v })}
            />
            <PriceInput
              label="Tezgah / m (₺)"
              value={project.pricing.countertopPricePerMeter}
              onChange={(v) => onUpdatePricing({ countertopPricePerMeter: v })}
            />
            <PriceInput
              label="Menteşe Adet (₺)"
              value={project.pricing.hingePrice}
              onChange={(v) => onUpdatePricing({ hingePrice: v })}
            />
            <PriceInput
              label="Çekmece Rayı (₺)"
              value={project.pricing.drawerSlidePrice}
              onChange={(v) => onUpdatePricing({ drawerSlidePrice: v })}
            />
            <PriceInput
              label="Kulp Adet (₺)"
              value={project.pricing.handlePrice}
              onChange={(v) => onUpdatePricing({ handlePrice: v })}
            />
            <PriceInput
              label="Kenar Bandı / m (₺)"
              value={project.pricing.edgeBandPricePerMeter}
              onChange={(v) => onUpdatePricing({ edgeBandPricePerMeter: v })}
            />
            <PriceInput
              label="İşçilik Oranı (%)"
              value={project.pricing.laborPercent}
              onChange={(v) => onUpdatePricing({ laborPercent: v })}
            />
            <PriceInput
              label="Genel Gider (%)"
              value={project.pricing.overheadPercent}
              onChange={(v) => onUpdatePricing({ overheadPercent: v })}
            />
          </div>
        )}
      </div>
    </div>
  );
}

function PriceInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="rounded-xl border border-[#2A2723] bg-[#121110] px-2.5 py-1.5">
      <span className="block text-[10px] text-[#8C867C]">{label}</span>
      <input
        type="number"
        min={0}
        value={value}
        onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))}
        className="mt-0.5 w-full bg-transparent text-xs font-bold text-[#F3F1EC] tabular-nums outline-none"
      />
    </label>
  );
}
