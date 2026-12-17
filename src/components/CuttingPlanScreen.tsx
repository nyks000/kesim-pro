import { AlertTriangle, Lock, Unlock } from 'lucide-react';
import { useState } from 'react';
import type {
  MaterialGroup,
  OptimizationResult,
  PlacedSheet,
  Project,
  ProjectSettings,
} from '../types/furniture';

interface CuttingPlanScreenProps {
  project: Project;
  plan: OptimizationResult;
  onUpdateSettings: (patch: Partial<ProjectSettings>) => void;
}

const MAT_COLORS: Record<MaterialGroup, string> = {
  govde: '#B5894A',
  kapak: '#6E7F5E',
  arkalik: '#6D6860',
};

export function CuttingPlanScreen({
  project,
  plan,
  onUpdateSettings,
}: CuttingPlanScreenProps) {
  const [activeMat, setActiveMat] = useState<MaterialGroup>('govde');
  const { settings } = project;
  const matPlan = plan.byMaterial[activeMat];

  return (
    <div className="space-y-3.5 pb-8">
      {/* KPI + Settings Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-md border border-[#252320] bg-[#141312] p-2.5">
            <span className="font-mono text-[10px] text-[#8C867C]">
              TOPLAM LEVHA
            </span>
            <p className="font-mono text-base font-bold text-[#F3F1EC] tabular-nums">
              {plan.totalSheets}{' '}
              <span className="text-[11px] font-normal text-[#8C867C]">
                plaka
              </span>
            </p>
          </div>
          <div className="rounded-md border border-[#252320] bg-[#141312] p-2.5">
            <span className="font-mono text-[10px] text-[#8C867C]">
              YERLEŞEN
            </span>
            <p className="font-mono text-base font-bold text-[#F3F1EC] tabular-nums">
              {plan.placedPieces}/{plan.totalPieces}
            </p>
          </div>
          <div className="rounded-md border border-[#252320] bg-[#141312] p-2.5">
            <span className="font-mono text-[10px] text-[#8C867C]">VERİM</span>
            <p className="font-mono text-base font-bold text-[#D4A359] tabular-nums">
              %{plan.overallEfficiencyPct}
            </p>
          </div>
        </div>

        {/* Board & Saw Settings */}
        <div className="rounded-md border border-[#252320] bg-[#141312] p-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] font-bold text-[#9C968C]">
              LEVHA &amp; TESTERE PARAMETRELERİ
            </span>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({ grainLock: !settings.grainLock })
              }
              className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-semibold transition ${
                settings.grainLock
                  ? 'border-[#D4A359] bg-[#D4A359]/15 text-[#D4A359]'
                  : 'border-[#2A2723] bg-[#0C0C0B] text-[#9C968C]'
              }`}
            >
              {settings.grainLock ? (
                <Lock className="h-3 w-3" />
              ) : (
                <Unlock className="h-3 w-3" />
              )}
              Damar {settings.grainLock ? 'Kilitli' : 'Serbest'}
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({ boardWidthMm: 2100, boardHeightMm: 2800 })
              }
              className={`rounded border px-2 py-1 text-left font-mono text-[11px] tabular-nums ${
                settings.boardWidthMm === 2100 && settings.boardHeightMm === 2800
                  ? 'border-[#D4A359] bg-[#D4A359]/12 text-[#D4A359] font-bold'
                  : 'border-[#252320] bg-[#0C0C0B] text-[#9C968C]'
              }`}
            >
              2100×2800
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({ boardWidthMm: 1830, boardHeightMm: 3660 })
              }
              className={`rounded border px-2 py-1 text-left font-mono text-[11px] tabular-nums ${
                settings.boardWidthMm === 1830 && settings.boardHeightMm === 3660
                  ? 'border-[#D4A359] bg-[#D4A359]/12 text-[#D4A359] font-bold'
                  : 'border-[#252320] bg-[#0C0C0B] text-[#9C968C]'
              }`}
            >
              1830×3660
            </button>
            <div className="flex items-center justify-center gap-1 rounded border border-[#252320] bg-[#0C0C0B] px-1.5 py-1 font-mono text-[11px] text-[#F3F1EC] tabular-nums">
              <span className="text-[9px] text-[#8C867C]">K/T:</span>
              <input
                type="number"
                min={0}
                max={12}
                value={settings.kerfMm}
                onChange={(e) =>
                  onUpdateSettings({ kerfMm: Number(e.target.value) || 0 })
                }
                className="w-6 bg-transparent text-center outline-none border-b border-[#3A3732]"
              />
              <span>/</span>
              <input
                type="number"
                min={0}
                max={30}
                value={settings.trimMm}
                onChange={(e) =>
                  onUpdateSettings({ trimMm: Number(e.target.value) || 0 })
                }
                className="w-6 bg-transparent text-center outline-none border-b border-[#3A3732]"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Unplaced warning */}
      {plan.unplacedParts.length > 0 && (
        <div className="rounded-md border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-200 space-y-1">
          <div className="flex items-center gap-1.5 font-bold text-red-400">
            <AlertTriangle className="h-4 w-4" />
            Plakaya Sığmayan Parçalar ({plan.unplacedParts.length})
          </div>
          {plan.unplacedParts.map((u, i) => (
            <p key={i} className="text-[11px] opacity-90">
              • {u.code} {u.partName}: {u.reason}
            </p>
          ))}
        </div>
      )}

      {/* Material Tabs */}
      <div className="grid grid-cols-3 gap-2">
        {(['govde', 'kapak', 'arkalik'] as MaterialGroup[]).map((mat) => {
          const summary = plan.byMaterial[mat];
          const active = activeMat === mat;
          return (
            <button
              key={mat}
              type="button"
              onClick={() => setActiveMat(mat)}
              className={`rounded-md border p-2 text-left transition ${
                active
                  ? 'border-[#D4A359] bg-[#D4A359]/12'
                  : 'border-[#252320] bg-[#141312]'
              }`}
            >
              <div className="text-xs font-bold text-[#F3F1EC]">
                {mat === 'govde'
                  ? 'Gövde (18mm)'
                  : mat === 'kapak'
                    ? 'Kapak (18mm)'
                    : 'Arkalık (8mm)'}
              </div>
              <div className="font-mono text-[10px] text-[#9C968C] tabular-nums">
                {summary.sheetCount} levha • %{summary.efficiencyPct}
              </div>
            </button>
          );
        })}
      </div>

      {/* Sheet Visualizations Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {matPlan.sheets.map((sheet) => (
          <SheetDiagram
            key={`${sheet.materialGroup}_${sheet.sheetIndex}`}
            sheet={sheet}
            fillColor={MAT_COLORS[activeMat]}
          />
        ))}

        {matPlan.sheets.length === 0 && (
          <div className="md:col-span-2 rounded-md border border-dashed border-[#2A2723] p-6 text-center text-xs text-[#8C867C]">
            Bu malzeme grubunda kesilecek parça yok.
          </div>
        )}
      </div>
    </div>
  );
}

function SheetDiagram({
  sheet,
  fillColor,
}: {
  sheet: PlacedSheet;
  fillColor: string;
}) {
  const { boardWidthMm: bw, boardHeightMm: bh, trimMm, placed } = sheet;
  const patternId = `hatch_${sheet.materialGroup}_${sheet.sheetIndex}`;

  return (
    <div className="rounded-md border border-[#252320] bg-[#141312] p-3 space-y-2">
      <div className="flex items-center justify-between text-xs">
        <span className="font-mono font-bold text-[#F3F1EC]">
          LEVHA #{sheet.sheetIndex}{' '}
          <span className="font-normal text-[#8C867C] tabular-nums">
            ({bw}×{bh} mm)
          </span>
        </span>
        <span className="rounded-xs bg-[#D4A359]/15 px-2 py-0.5 font-mono text-[11px] font-bold text-[#D4A359] tabular-nums">
          %{sheet.efficiencyPct} • {placed.length} parça
        </span>
      </div>

      <div className="rounded overflow-hidden border border-[#2C2925] bg-[#0C0C0B]">
        <svg
          viewBox={`0 0 ${bw} ${bh}`}
          className="w-full h-auto max-h-[340px]"
          preserveAspectRatio="xMidYMid meet"
        >
          <defs>
            <pattern
              id={patternId}
              width="48"
              height="48"
              patternTransform="rotate(45 0 0)"
              patternUnits="userSpaceOnUse"
            >
              <line
                x1="0"
                y1="0"
                x2="0"
                y2="48"
                stroke="#25221E"
                strokeWidth="8"
              />
            </pattern>
          </defs>

          <rect x={0} y={0} width={bw} height={bh} fill={`url(#${patternId})`} />
          <rect
            x={trimMm}
            y={trimMm}
            width={bw - 2 * trimMm}
            height={bh - 2 * trimMm}
            fill="none"
            stroke="#443F37"
            strokeWidth="4"
            strokeDasharray="18 12"
          />

          {placed.map((rect, idx) => {
            const minDim = Math.min(rect.width, rect.height);
            const showLabel = minDim >= 120;
            const fontSize = Math.max(34, Math.min(58, minDim * 0.22));
            return (
              <g key={`${rect.partId}_${idx}`}>
                <rect
                  x={rect.x}
                  y={rect.y}
                  width={rect.width}
                  height={rect.height}
                  fill={fillColor}
                  fillOpacity={0.88}
                  stroke="#0C0C0B"
                  strokeWidth="4"
                />
                {showLabel && (
                  <>
                    <text
                      x={rect.x + rect.width / 2}
                      y={rect.y + rect.height / 2 - fontSize * 0.2}
                      fill="#111110"
                      fontSize={fontSize}
                      fontWeight="bold"
                      textAnchor="middle"
                    >
                      {rect.code}
                      {rect.rotated ? ' ↻' : ''}
                    </text>
                    <text
                      x={rect.x + rect.width / 2}
                      y={rect.y + rect.height / 2 + fontSize * 0.85}
                      fill="#1E1C19"
                      fontSize={fontSize * 0.72}
                      fontWeight="600"
                      textAnchor="middle"
                    >
                      {rect.width}×{rect.height}
                    </text>
                  </>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
