import { Download, FileText, Search, Share2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  buildCutlistCsv,
  downloadTextFile,
  exportProjectPdf,
  formatWhatsAppSummary,
} from '../engine/export';
import type {
  CostAnalysis,
  CutlistResult,
  MaterialGroup,
  OptimizationResult,
  Project,
} from '../types/furniture';

interface CutlistScreenProps {
  project: Project;
  cutlist: CutlistResult;
  plan: OptimizationResult;
  cost: CostAnalysis;
  onNotify: (msg: string) => void;
}

const MAT_BADGE: Record<MaterialGroup, { label: string; cls: string }> = {
  govde: {
    label: 'GÖVDE',
    cls: 'bg-[#D4A359]/15 text-[#D4A359] border-[#D4A359]/30',
  },
  kapak: {
    label: 'KAPAK',
    cls: 'bg-[#6E7F5E]/20 text-[#9AB384] border-[#6E7F5E]/40',
  },
  arkalik: {
    label: 'ARKALIK',
    cls: 'bg-[#8C867C]/15 text-[#B9B3A9] border-[#8C867C]/30',
  },
};

export function CutlistScreen({
  project,
  cutlist,
  plan,
  cost,
  onNotify,
}: CutlistScreenProps) {
  const [filter, setFilter] = useState<'all' | MaterialGroup>('all');
  const [query, setQuery] = useState('');

  const filteredParts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return cutlist.parts.filter((p) => {
      if (filter !== 'all' && p.materialGroup !== filter) return false;
      if (!q) return true;
      return (
        p.code.toLowerCase().includes(q) ||
        p.partName.toLowerCase().includes(q) ||
        p.moduleLabel.toLowerCase().includes(q)
      );
    });
  }, [cutlist.parts, filter, query]);

  const handleCsv = () => {
    const csv = buildCutlistCsv(project, cutlist);
    downloadTextFile(
      `${project.name.toLowerCase().replace(/\s+/g, '-')}-kesim.csv`,
      csv,
      'text/csv;charset=utf-8;'
    );
    onNotify('Kesim listesi CSV olarak indirildi.');
  };

  const handleCopySummary = async () => {
    const text = formatWhatsAppSummary(project, cutlist, plan, cost);
    try {
      if (navigator.share) {
        await navigator.share({ title: project.name, text });
        return;
      }
    } catch {
      // fallback
    }
    try {
      await navigator.clipboard.writeText(text);
      onNotify('WhatsApp özeti panoya kopyalandı.');
    } catch {
      onNotify('Özet kopyalanamadı.');
    }
  };

  const handlePdf = async () => {
    const res = await exportProjectPdf(project, cutlist, plan, cost);
    onNotify(
      res === 'shared' ? 'PDF raporu paylaşıldı.' : 'PDF raporu indirildi.'
    );
  };

  return (
    <div className="space-y-3.5 pb-8">
      {/* Top KPI + Actions Bar */}
      <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-2.5">
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-md border border-[#252320] bg-[#141312] p-2.5">
            <span className="font-mono text-[10px] text-[#8C867C]">
              TOPLAM PARÇA
            </span>
            <p className="font-mono text-base font-bold text-[#F3F1EC] tabular-nums">
              {cutlist.totalPieceCount}{' '}
              <span className="text-[11px] font-normal text-[#8C867C]">ad.</span>
            </p>
          </div>
          <div className="rounded-md border border-[#252320] bg-[#141312] p-2.5">
            <span className="font-mono text-[10px] text-[#8C867C]">
              NET ALAN
            </span>
            <p className="font-mono text-base font-bold text-[#D4A359] tabular-nums">
              {cutlist.totalAreaM2}{' '}
              <span className="text-[11px] font-normal text-[#8C867C]">m²</span>
            </p>
          </div>
          <div className="rounded-md border border-[#252320] bg-[#141312] p-2.5">
            <span className="font-mono text-[10px] text-[#8C867C]">
              PVC KENAR BANDI
            </span>
            <p className="font-mono text-base font-bold text-[#F3F1EC] tabular-nums">
              {cutlist.totalEdgeBandM}{' '}
              <span className="text-[11px] font-normal text-[#8C867C]">m</span>
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={handlePdf}
            className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#D4A359] px-3 py-2 text-xs font-bold text-[#0C0C0B]"
          >
            <FileText className="h-3.5 w-3.5" />
            PDF
          </button>
          <button
            type="button"
            onClick={handleCsv}
            className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#252320] bg-[#141312] px-3 py-2 text-xs font-semibold text-[#F3F1EC] hover:border-[#D4A359]/60"
          >
            <Download className="h-3.5 w-3.5 text-[#D4A359]" />
            CSV
          </button>
          <button
            type="button"
            onClick={handleCopySummary}
            className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#252320] bg-[#141312] px-3 py-2 text-xs font-semibold text-[#F3F1EC] hover:border-[#6E7F5E]"
          >
            <Share2 className="h-3.5 w-3.5 text-[#6E7F5E]" />
            Paylaş
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#8C867C]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Parça, modül veya kod ara (örn: Kapak, G1)..."
            className="w-full rounded-md border border-[#252320] bg-[#141312] pl-8 pr-3 py-1.5 text-xs text-[#F3F1EC] placeholder:text-[#6E6961] outline-none focus:border-[#D4A359]"
          />
        </div>

        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {(
            [
              ['all', `Tümü (${cutlist.parts.length})`],
              ['govde', 'Gövde 18mm'],
              ['kapak', 'Kapak 18mm'],
              ['arkalik', 'Arkalık 8mm'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`shrink-0 rounded border px-2.5 py-1 text-[11px] font-semibold transition ${
                filter === key
                  ? 'border-[#D4A359] bg-[#D4A359]/15 text-[#D4A359]'
                  : 'border-[#252320] bg-[#141312] text-[#9C968C]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Technical Cutlist Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
        {filteredParts.map((part) => {
          const badge = MAT_BADGE[part.materialGroup];
          return (
            <div
              key={part.id}
              className="flex items-center justify-between gap-2 rounded-md border border-[#252320] bg-[#141312] px-3 py-2"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="rounded-xs bg-[#0C0C0B] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#D4A359] border border-[#2A2723]">
                    {part.code}
                  </span>
                  <span className="truncate text-xs font-semibold text-[#F3F1EC]">
                    {part.partName}
                  </span>
                  <span
                    className={`rounded-xs border px-1 py-0.5 font-mono text-[9px] font-bold ${badge.cls}`}
                  >
                    {badge.label}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-[11px] text-[#8C867C]">
                  {part.moduleLabel} • {part.thicknessMm} mm
                </p>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <div
                  title="Kenar Bandı Yönleri"
                  className="grid grid-cols-3 grid-rows-3 h-5 w-5 rounded-xs bg-[#0C0C0B] p-0.5 border border-[#252320]"
                >
                  <div
                    className={`col-start-2 h-0.5 ${part.edgeBand.top ? 'bg-[#D4A359]' : 'bg-[#2A2723]'}`}
                  />
                  <div
                    className={`row-start-2 w-0.5 ${part.edgeBand.left ? 'bg-[#D4A359]' : 'bg-[#2A2723]'}`}
                  />
                  <div className="row-start-2 col-start-2 bg-[#1E1C19]" />
                  <div
                    className={`row-start-2 col-start-3 w-0.5 justify-self-end ${part.edgeBand.right ? 'bg-[#D4A359]' : 'bg-[#2A2723]'}`}
                  />
                  <div
                    className={`row-start-3 col-start-2 h-0.5 self-end ${part.edgeBand.bottom ? 'bg-[#D4A359]' : 'bg-[#2A2723]'}`}
                  />
                </div>

                <div className="text-right font-mono tabular-nums">
                  <div className="text-xs font-bold text-[#F3F1EC]">
                    {part.widthMm} × {part.heightMm}
                  </div>
                  <div className="text-[10px] font-semibold text-[#D4A359]">
                    {part.qty} ad.
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        {filteredParts.length === 0 && (
          <div className="md:col-span-2 rounded-md border border-dashed border-[#2A2723] p-6 text-center text-xs text-[#8C867C]">
            Gösterilecek parça bulunamadı.
          </div>
        )}
      </div>
    </div>
  );
}
