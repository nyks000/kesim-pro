import {
  ChevronDown,
  ChevronUp,
  FileText,
  RotateCcw,
  Save,
  Share2,
  Sliders,
} from 'lucide-react';
import { useState } from 'react';
import { DEFAULT_PRICING, KAPAK_COST_MODES } from '../data/presets';
import { formatTRY } from '../engine/costing';
import { exportProjectPdf, formatWhatsAppSummary } from '../engine/export';
import type {
  CostAnalysis,
  CutlistResult,
  KapakCostMode,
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
  onSavePricingAsDefault?: () => boolean;
  onResetPricingToFactory?: () => void;
  onNotify: (msg: string) => void;
}

export function CostAnalysisScreen({
  project,
  cutlist,
  plan,
  cost,
  onUpdatePricing,
  onSavePricingAsDefault,
  onResetPricingToFactory,
  onNotify,
}: CostAnalysisScreenProps) {
  const [editPricingOpen, setEditPricingOpen] = useState(true);
  const pricing = { ...DEFAULT_PRICING, ...project.pricing };
  const kapakMode: KapakCostMode = pricing.kapakCostMode ?? 'sheet';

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
    <div className="space-y-3.5 pb-8">
      <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-3">
        {/* Left Column: Hero Summary + Donut Breakdown */}
        <div className="space-y-3">
          <div className="rounded-md border border-[#D4A359]/40 bg-[#161410] p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#D4A359]">
                  PROJE TOPLAM MALİYETİ (FASON + MALZEME)
                </span>
                <p className="mt-1 font-mono text-3xl font-extrabold text-[#F3F1EC] tabular-nums">
                  {formatTRY(cost.grandTotal)}
                </p>
              </div>
              <div className="text-right font-mono">
                <span className="text-[10px] text-[#9C968C]">METRETÜL</span>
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

            <div className="mt-3 grid grid-cols-5 gap-1.5 border-t border-[#2D2A24] pt-2.5 text-center font-mono text-[10px] tabular-nums">
              <div>
                <span className="block text-[#8C867C]">Levha</span>
                <strong className="text-[#F3F1EC]">{plan.totalSheets}</strong>
              </div>
              <div>
                <span className="block text-[#8C867C]">Menteşe</span>
                <strong className="text-[#F3F1EC]">
                  {cutlist.hardware.hinges}
                </strong>
              </div>
              <div>
                <span className="block text-[#8C867C]">Ray</span>
                <strong className="text-[#F3F1EC]">
                  {cutlist.hardware.drawerSlides}
                </strong>
              </div>
              <div>
                <span className="block text-[#8C867C]">Piston</span>
                <strong className="text-[#F3F1EC]">
                  {cutlist.hardware.pistons}
                </strong>
              </div>
              <div>
                <span className="block text-[#8C867C]">Kulp</span>
                <strong className="text-[#F3F1EC]">
                  {cutlist.hardware.handles}
                </strong>
              </div>
            </div>
          </div>

          <div className="rounded-md border border-[#252320] bg-[#141312] p-4 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <div className="relative h-32 w-32 shrink-0 self-center sm:self-auto">
                <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
                  <circle
                    cx="70"
                    cy="70"
                    r={radius}
                    fill="none"
                    stroke="#252320"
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
                  <span className="font-mono text-[9px] text-[#8C867C]">
                    TOPLAM
                  </span>
                  <span className="font-mono text-xs font-extrabold text-[#F3F1EC] tabular-nums">
                    {formatTRY(cost.grandTotal)}
                  </span>
                </div>
              </div>

              <div className="flex-1 space-y-1.5 min-w-0">
                {cost.categories.slice(0, 6).map((cat) => (
                  <div
                    key={cat.key}
                    className="flex items-center justify-between gap-2 text-[11px]"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-xs"
                        style={{ backgroundColor: cat.color }}
                      />
                      <span className="truncate text-[#D4CFC7]">
                        {cat.label}
                      </span>
                    </div>
                    <span className="shrink-0 font-mono font-semibold text-[#F3F1EC] tabular-nums">
                      %{cat.percent}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-1.5 border-t border-[#252320] pt-3">
              {cost.categories.map((cat) => (
                <div
                  key={cat.key}
                  className="flex items-center justify-between rounded border border-[#22201D] bg-[#0C0C0B] px-3 py-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-3 w-1 shrink-0"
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
                  <div className="text-right shrink-0 font-mono tabular-nums">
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
        </div>

        {/* Right Column: Actions + Fason Unit Price Editor */}
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handlePdf}
              className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#D4A359] py-2.5 text-xs font-bold text-[#0C0C0B]"
            >
              <FileText className="h-4 w-4" />
              PDF Teklif İndir
            </button>
            <button
              type="button"
              onClick={handleShareWhatsApp}
              className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#252320] bg-[#141312] py-2.5 text-xs font-bold text-[#F3F1EC] hover:border-[#6E7F5E]"
            >
              <Share2 className="h-4 w-4 text-[#6E7F5E]" />
              WhatsApp Özeti
            </button>
          </div>

          <div className="rounded-md border border-[#252320] bg-[#141312] overflow-hidden">
            <button
              type="button"
              onClick={() => setEditPricingOpen((v) => !v)}
              className="flex w-full items-center justify-between px-3.5 py-2.5 text-left"
            >
              <div className="flex items-center gap-2">
                <Sliders className="h-4 w-4 text-[#D4A359]" />
                <span className="font-mono text-xs font-bold text-[#F3F1EC]">
                  SANAYİ &amp; FASON BİRİM FİYATLARI
                </span>
              </div>
              {editPricingOpen ? (
                <ChevronUp className="h-4 w-4 text-[#9C968C]" />
              ) : (
                <ChevronDown className="h-4 w-4 text-[#9C968C]" />
              )}
            </button>

            {editPricingOpen && (
              <div className="space-y-3 border-t border-[#252320] p-3">
                {/* Kapak Hesap Yöntemi (Plaka vs Membran/Akrilik/Lake m²) */}
                <div className="rounded border border-[#252320] bg-[#0C0C0B] p-2 space-y-1.5">
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#9C968C]">
                    Kapak Malzeme &amp; Hesaplama Tipi
                  </span>
                  <div className="grid grid-cols-2 gap-1">
                    {KAPAK_COST_MODES.map((km) => (
                      <button
                        key={km.id}
                        type="button"
                        onClick={() =>
                          onUpdatePricing({
                            kapakCostMode: km.id,
                            ...(km.id !== 'sheet'
                              ? { kapakM2Price: km.defaultM2Price }
                              : {}),
                          })
                        }
                        className={`rounded border px-2 py-1.5 text-left text-[10px] font-semibold transition ${
                          kapakMode === km.id
                            ? 'border-[#D4A359] bg-[#D4A359]/15 text-[#D4A359]'
                            : 'border-[#252320] bg-[#141312] text-[#9C968C]'
                        }`}
                      >
                        {km.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <PriceInput
                    label="Gövde Plaka (₺)"
                    value={pricing.govdeSheetPrice}
                    onChange={(v) => onUpdatePricing({ govdeSheetPrice: v })}
                  />
                  {kapakMode === 'sheet' ? (
                    <PriceInput
                      label="Kapak Plaka (₺)"
                      value={pricing.kapakSheetPrice}
                      onChange={(v) => onUpdatePricing({ kapakSheetPrice: v })}
                    />
                  ) : (
                    <PriceInput
                      label="Hazır Kapak / m² (₺)"
                      value={pricing.kapakM2Price ?? 1950}
                      onChange={(v) => onUpdatePricing({ kapakM2Price: v })}
                    />
                  )}
                  <PriceInput
                    label="Arkalık Plaka (₺)"
                    value={pricing.arkalikSheetPrice}
                    onChange={(v) => onUpdatePricing({ arkalikSheetPrice: v })}
                  />
                  <PriceInput
                    label="Tezgah / m (₺)"
                    value={pricing.countertopPricePerMeter}
                    onChange={(v) =>
                      onUpdatePricing({ countertopPricePerMeter: v })
                    }
                  />
                  <PriceInput
                    label="Fason Kesim / Plaka (₺)"
                    value={pricing.cuttingFeePerSheet}
                    onChange={(v) =>
                      onUpdatePricing({ cuttingFeePerSheet: v })
                    }
                  />
                  <PriceInput
                    label="Bant İşçiliği / m (₺)"
                    value={pricing.edgeBandingFeePerMeter}
                    onChange={(v) =>
                      onUpdatePricing({ edgeBandingFeePerMeter: v })
                    }
                  />
                  <PriceInput
                    label="Menteşe Adet (₺)"
                    value={pricing.hingePrice}
                    onChange={(v) => onUpdatePricing({ hingePrice: v })}
                  />
                  <PriceInput
                    label="Çekmece Rayı (₺)"
                    value={pricing.drawerSlidePrice}
                    onChange={(v) => onUpdatePricing({ drawerSlidePrice: v })}
                  />
                  <PriceInput
                    label="Gazlı Piston (₺)"
                    value={pricing.pistonPrice}
                    onChange={(v) => onUpdatePricing({ pistonPrice: v })}
                  />
                  <PriceInput
                    label="Kulp Adet (₺)"
                    value={pricing.handlePrice}
                    onChange={(v) => onUpdatePricing({ handlePrice: v })}
                  />
                  <PriceInput
                    label="Minifiks Takım (₺)"
                    value={pricing.minifixPrice ?? 12}
                    onChange={(v) => onUpdatePricing({ minifixPrice: v })}
                  />
                  <PriceInput
                    label="Raf Pimi Adet (₺)"
                    value={pricing.shelfPinPrice ?? 4}
                    onChange={(v) => onUpdatePricing({ shelfPinPrice: v })}
                  />
                  <PriceInput
                    label="PVC Bant Malz. / m (₺)"
                    value={pricing.edgeBandPricePerMeter}
                    onChange={(v) =>
                      onUpdatePricing({ edgeBandPricePerMeter: v })
                    }
                  />
                  <PriceInput
                    label="Nakliye & Montaj (₺)"
                    value={pricing.assemblyTransportFlat}
                    onChange={(v) =>
                      onUpdatePricing({ assemblyTransportFlat: v })
                    }
                  />
                  <PriceInput
                    label="Atölye Kâr Marjı (%)"
                    value={pricing.profitMarginPercent}
                    onChange={(v) =>
                      onUpdatePricing({ profitMarginPercent: v })
                    }
                  />
                </div>

                {/* Persistent Default Pricing Actions */}
                {(onSavePricingAsDefault || onResetPricingToFactory) && (
                  <div className="flex flex-wrap gap-2 pt-1 border-t border-[#252320]">
                    {onSavePricingAsDefault && (
                      <button
                        type="button"
                        onClick={() => {
                          const ok = onSavePricingAsDefault();
                          onNotify(
                            ok
                              ? 'Birim fiyatlar atölye varsayılanı olarak kaydedildi.'
                              : 'Fiyatlar kaydedilemedi.'
                          );
                        }}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded border border-[#D4A359]/50 bg-[#D4A359]/12 px-2.5 py-2 text-[11px] font-semibold text-[#D4A359] hover:bg-[#D4A359]/22"
                      >
                        <Save className="h-3.5 w-3.5" />
                        Varsayılan Fiyatım Yap
                      </button>
                    )}
                    {onResetPricingToFactory && (
                      <button
                        type="button"
                        onClick={() => {
                          onResetPricingToFactory();
                          onNotify('Birim fiyatlar fabrika değerlerine döndü.');
                        }}
                        className="inline-flex items-center justify-center gap-1 rounded border border-[#252320] bg-[#0C0C0B] px-2.5 py-2 text-[11px] font-semibold text-[#9C968C] hover:text-[#F3F1EC]"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Sıfırla
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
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
    <label className="rounded border border-[#252320] bg-[#0C0C0B] px-2.5 py-1.5">
      <span className="block text-[10px] text-[#8C867C]">{label}</span>
      <input
        type="number"
        inputMode="numeric"
        min={0}
        value={value}
        onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))}
        className="mt-0.5 w-full bg-transparent font-mono text-xs font-bold text-[#F3F1EC] tabular-nums outline-none"
      />
    </label>
  );
}
