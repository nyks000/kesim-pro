import { Box, Layers } from 'lucide-react';
import { useState } from 'react';
import { CABINET_COLORS, CATEGORY_MAP } from '../data/presets';
import type { CabinetModule, Project } from '../types/furniture';

interface ElevationViewProps {
  project: Project;
  selectedModuleId: string | null;
  onSelectModule: (id: string) => void;
}

export function ElevationView({
  project,
  selectedModuleId,
  onSelectModule,
}: ElevationViewProps) {
  const [viewMode, setViewMode] = useState<'2d' | 'iso'>('2d');
  const { wallWidthCm, wallHeightCm, modules, category } = project;
  const hasCountertop = CATEGORY_MAP[category].hasCountertop;

  // SVG coordinate system: add margins for wall dimension labels
  const marginL = 24;
  const marginR = 16;
  const marginT = 22;
  const marginB = 28;
  const vw = Math.max(120, wallWidthCm);
  const vh = Math.max(180, wallHeightCm);
  const totalW = vw + marginL + marginR;
  const totalH = vh + marginT + marginB;

  const cmToY = (elevationFromFloorCm: number, hCm: number) =>
    marginT + (vh - elevationFromFloorCm - hCm);

  // Countertop runs continuously over floor modules
  const floorModules = modules.filter((m) => m.zone === 'floor');

  return (
    <div className="rounded-2xl border border-[#262421] bg-[#161513] p-3">
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-semibold text-[#D4A359] tabular-nums">
            {wallWidthCm} × {wallHeightCm} cm
          </span>
          <span className="text-[11px] text-[#8C867C]">
            • {modules.length} modül
          </span>
        </div>

        <div className="inline-flex rounded-lg border border-[#2A2723] bg-[#111110] p-0.5 text-[11px]">
          <button
            type="button"
            onClick={() => setViewMode('2d')}
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium transition ${
              viewMode === '2d'
                ? 'bg-[#D4A359] text-[#111110]'
                : 'text-[#9C968C]'
            }`}
          >
            <Layers className="h-3 w-3" />
            2D Cephe
          </button>
          <button
            type="button"
            onClick={() => setViewMode('iso')}
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium transition ${
              viewMode === 'iso'
                ? 'bg-[#D4A359] text-[#111110]'
                : 'text-[#9C968C]'
            }`}
          >
            <Box className="h-3 w-3" />
            3D Bakış
          </button>
        </div>
      </div>

      <div className="w-full overflow-hidden rounded-xl bg-[#111110] border border-[#23211E]">
        {viewMode === '2d' ? (
          <svg
            viewBox={`0 0 ${totalW} ${totalH}`}
            className="w-full h-auto max-h-[280px] select-none"
            preserveAspectRatio="xMidYMid meet"
          >
            <defs>
              <pattern
                id="wallGrid"
                width="30"
                height="30"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M 30 0 L 0 0 0 30"
                  fill="none"
                  stroke="#22201D"
                  strokeWidth="0.6"
                />
              </pattern>
            </defs>

            {/* Wall Background */}
            <rect
              x={marginL}
              y={marginT}
              width={vw}
              height={vh}
              fill="#181715"
            />
            <rect
              x={marginL}
              y={marginT}
              width={vw}
              height={vh}
              fill="url(#wallGrid)"
            />
            <rect
              x={marginL}
              y={marginT}
              width={vw}
              height={vh}
              fill="none"
              stroke="#34312C"
              strokeWidth="1"
            />

            {/* Floor Line */}
            <line
              x1={marginL - 6}
              y1={marginT + vh}
              x2={marginL + vw + 6}
              y2={marginT + vh}
              stroke="#D4A359"
              strokeOpacity="0.45"
              strokeWidth="1.2"
            />

            {/* Height Dimension (Left) */}
            <line
              x1={marginL - 9}
              y1={marginT}
              x2={marginL - 9}
              y2={marginT + vh}
              stroke="#D4A359"
              strokeOpacity="0.6"
              strokeWidth="0.7"
            />
            <text
              x={marginL - 12}
              y={marginT + vh / 2}
              fill="#D4A359"
              fontSize="8.5"
              textAnchor="middle"
              transform={`rotate(-90 ${marginL - 12} ${marginT + vh / 2})`}
            >
              {wallHeightCm} cm
            </text>

            {/* Width Dimension (Top) */}
            <line
              x1={marginL}
              y1={marginT - 8}
              x2={marginL + vw}
              y2={marginT - 8}
              stroke="#D4A359"
              strokeOpacity="0.6"
              strokeWidth="0.7"
            />
            <text
              x={marginL + vw / 2}
              y={marginT - 11}
              fill="#D4A359"
              fontSize="9"
              fontWeight="bold"
              textAnchor="middle"
            >
              {wallWidthCm} cm
            </text>

            {/* Modules */}
            {modules.map((mod) => (
              <Module2DRect
                key={mod.id}
                mod={mod}
                x={marginL + mod.xCm}
                y={cmToY(mod.elevationCm, mod.heightCm)}
                floorY={marginT + vh}
                selected={mod.id === selectedModuleId}
                onSelect={() => onSelectModule(mod.id)}
              />
            ))}

            {/* Countertop over floor modules */}
            {hasCountertop &&
              floorModules.map((mod) => {
                const topY = cmToY(mod.elevationCm, mod.heightCm);
                return (
                  <rect
                    key={`ct_${mod.id}`}
                    x={marginL + mod.xCm}
                    y={topY - 4}
                    width={mod.widthCm}
                    height={4}
                    fill="#2B2823"
                    stroke="#504A41"
                    strokeWidth="0.5"
                  />
                );
              })}
          </svg>
        ) : (
          <IsometricPreview
            project={project}
            selectedModuleId={selectedModuleId}
            onSelectModule={onSelectModule}
          />
        )}
      </div>
    </div>
  );
}

function Module2DRect({
  mod,
  x,
  y,
  floorY,
  selected,
  onSelect,
}: {
  mod: CabinetModule;
  x: number;
  y: number;
  floorY: number;
  selected: boolean;
  onSelect: () => void;
}) {
  const palette = CABINET_COLORS[mod.color];
  const w = mod.widthCm;
  const h = mod.heightCm;

  return (
    <g onClick={onSelect} className="cursor-pointer">
      {/* Plinth (Baza) */}
      {(mod.zone === 'floor' || mod.zone === 'tall') &&
        mod.elevationCm > 0 && (
          <rect
            x={x + 1}
            y={y + h}
            width={Math.max(4, w - 2)}
            height={Math.max(1, floorY - (y + h))}
            fill="#1D1C1A"
            stroke="#36332E"
            strokeWidth="0.5"
          />
        )}

      {/* Main Carcass & Front */}
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        fill={palette.fill}
        stroke={selected ? '#D4A359' : palette.stroke}
        strokeWidth={selected ? 2.2 : 0.9}
        rx={1}
      />

      {/* Drawers */}
      {mod.drawerCount > 0 &&
        Array.from({ length: mod.drawerCount }).map((_, idx) => {
          const drawerTotalH =
            mod.doorCount > 0
              ? h * Math.min(0.45, mod.drawerCount * 0.14)
              : h;
          const dh = drawerTotalH / mod.drawerCount;
          const dy =
            mod.doorCount > 0 ? y + h - drawerTotalH + idx * dh : y + idx * dh;
          return (
            <g key={idx}>
              <rect
                x={x + 1.5}
                y={dy + 1}
                width={Math.max(4, w - 3)}
                height={Math.max(2, dh - 2)}
                fill="none"
                stroke={palette.stroke}
                strokeWidth="0.7"
              />
              <line
                x1={x + w * 0.36}
                y1={dy + dh / 2}
                x2={x + w * 0.64}
                y2={dy + dh / 2}
                stroke={palette.handle}
                strokeWidth="1.3"
                strokeLinecap="round"
              />
            </g>
          );
        })}

      {/* Doors */}
      {mod.doorCount > 0 &&
        Array.from({ length: mod.doorCount }).map((_, idx) => {
          const doorAreaH =
            mod.drawerCount > 0
              ? h - h * Math.min(0.45, mod.drawerCount * 0.14)
              : h;
          const dw = w / mod.doorCount;
          const dx = x + idx * dw;
          const handleX =
            mod.doorCount === 1
              ? dx + dw - 5
              : idx % 2 === 0
                ? dx + dw - 4.5
                : dx + 4.5;
          const handleY =
            mod.zone === 'wall' ? y + doorAreaH - 12 : y + 12;

          return (
            <g key={idx}>
              <rect
                x={dx + 1}
                y={y + 1}
                width={Math.max(4, dw - 2)}
                height={Math.max(6, doorAreaH - 2)}
                fill="none"
                stroke={palette.stroke}
                strokeWidth="0.7"
              />
              <line
                x1={handleX}
                y1={handleY - 5}
                x2={handleX}
                y2={handleY + 5}
                stroke={palette.handle}
                strokeWidth="1.4"
                strokeLinecap="round"
              />
            </g>
          );
        })}

      {/* Sink indicator */}
      {mod.isSink && (
        <ellipse
          cx={x + w / 2}
          cy={y - 4}
          rx={Math.min(18, w * 0.25)}
          ry={2.2}
          fill="#8C969E"
        />
      )}

      {/* Selection halo */}
      {selected && (
        <rect
          x={x - 1}
          y={y - 1}
          width={w + 2}
          height={h + 2}
          fill="none"
          stroke="#D4A359"
          strokeWidth="1.2"
          strokeDasharray="3 2"
        />
      )}

      {/* Width Label */}
      <text
        x={x + w / 2}
        y={mod.zone === 'wall' ? y - 5 : floorY + 12}
        fill={selected ? '#D4A359' : '#B9B3A9'}
        fontSize="8"
        fontWeight={selected ? 'bold' : 'normal'}
        textAnchor="middle"
      >
        {mod.widthCm} cm
      </text>
    </g>
  );
}

function IsometricPreview({
  project,
  selectedModuleId,
  onSelectModule,
}: {
  project: Project;
  selectedModuleId: string | null;
  onSelectModule: (id: string) => void;
}) {
  const { wallWidthCm, wallHeightCm, modules } = project;
  // Simple oblique/isometric projection: depth shifts right (+0.45*D) and up (-0.32*D)
  const depthOffsetX = 0.42;
  const depthOffsetY = 0.28;
  const padL = 20;
  const padT = 36;
  const padR = 45;
  const padB = 22;

  const vw = Math.max(120, wallWidthCm);
  const vh = Math.max(180, wallHeightCm);
  const totalW = vw + padL + padR;
  const totalH = vh + padT + padB;

  // Sort back-to-front (wall/tall/floor left to right)
  const sorted = [...modules].sort((a, b) => a.xCm - b.xCm);

  return (
    <svg
      viewBox={`0 0 ${totalW} ${totalH}`}
      className="w-full h-auto max-h-[280px] select-none"
      preserveAspectRatio="xMidYMid meet"
    >
      {/* Back Wall Plane */}
      <polygon
        points={`${padL},${padT} ${padL + vw},${padT} ${padL + vw},${padT + vh} ${padL},${padT + vh}`}
        fill="#1D1B18"
        stroke="#2E2B26"
        strokeWidth="1"
      />
      {/* Floor Plane */}
      <polygon
        points={`${padL},${padT + vh} ${padL + vw},${padT + vh} ${padL + vw - 30},${padT + vh + 20} ${padL - 15},${padT + vh + 20}`}
        fill="#24201A"
        stroke="#363129"
        strokeWidth="0.8"
      />

      {sorted.map((mod) => {
        const pal = CABINET_COLORS[mod.color];
        const dx = mod.depthCm * depthOffsetX;
        const dy = mod.depthCm * depthOffsetY;
        const backX = padL + mod.xCm;
        const backY = padT + (vh - mod.elevationCm - mod.heightCm);
        // Project forward toward viewer (left-down)
        const fx = backX - dx;
        const fy = backY + dy;
        const w = mod.widthCm;
        const h = mod.heightCm;
        const selected = mod.id === selectedModuleId;

        return (
          <g
            key={mod.id}
            onClick={() => onSelectModule(mod.id)}
            className="cursor-pointer"
          >
            {/* Top face */}
            <polygon
              points={`${fx},${fy} ${fx + w},${fy} ${backX + w},${backY} ${backX},${backY}`}
              fill={pal.shade}
              stroke={selected ? '#D4A359' : pal.stroke}
              strokeWidth="0.7"
            />
            {/* Right side face */}
            <polygon
              points={`${fx + w},${fy} ${backX + w},${backY} ${backX + w},${backY + h} ${fx + w},${fy + h}`}
              fill={pal.shade}
              stroke={selected ? '#D4A359' : pal.stroke}
              strokeWidth="0.7"
            />
            {/* Front face */}
            <rect
              x={fx}
              y={fy}
              width={w}
              height={h}
              fill={pal.fill}
              stroke={selected ? '#D4A359' : pal.stroke}
              strokeWidth={selected ? 2 : 0.8}
            />
            {/* Subtle door split */}
            {mod.doorCount === 2 && (
              <line
                x1={fx + w / 2}
                y1={fy + 2}
                x2={fx + w / 2}
                y2={fy + h - 2}
                stroke={pal.stroke}
                strokeWidth="0.7"
              />
            )}
          </g>
        );
      })}
    </svg>
  );
}
