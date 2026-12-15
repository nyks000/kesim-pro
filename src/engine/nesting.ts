import type {
  CutPart,
  MaterialGroup,
  MaterialPlanSummary,
  OptimizationResult,
  PlacedRect,
  PlacedSheet,
  ProjectSettings,
  UnplacedPart,
} from '../types/furniture';

interface FreeRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface SheetState {
  sheetIndex: number;
  freeRects: FreeRect[];
  placed: PlacedRect[];
  usedAreaMm2: number;
}

interface PieceItem {
  partId: string;
  code: string;
  partName: string;
  moduleLabel: string;
  materialGroup: MaterialGroup;
  width: number;
  height: number;
  allowRotate: boolean;
}

const MATERIAL_LABELS: Record<MaterialGroup, string> = {
  govde: 'Gövde (18 mm)',
  kapak: 'Kapak (18 mm)',
  arkalik: 'Arkalık (8 mm)',
};

function splitGuillotine(
  rect: FreeRect,
  pw: number,
  ph: number,
  kerf: number
): FreeRect[] {
  const remW = rect.w - pw - kerf;
  const remH = rect.h - ph - kerf;

  // Option A: Horizontal cut first (full-width top/bottom remainder, right strip of height ph)
  const optA: FreeRect[] = [];
  if (remW > 0) {
    optA.push({ x: rect.x + pw + kerf, y: rect.y, w: remW, h: ph });
  }
  if (remH > 0) {
    optA.push({ x: rect.x, y: rect.y + ph + kerf, w: rect.w, h: remH });
  }

  // Option B: Vertical cut first (full-height right remainder, bottom strip of width pw)
  const optB: FreeRect[] = [];
  if (remW > 0) {
    optB.push({ x: rect.x + pw + kerf, y: rect.y, w: remW, h: rect.h });
  }
  if (remH > 0) {
    optB.push({ x: rect.x, y: rect.y + ph + kerf, w: pw, h: remH });
  }

  const maxAreaA = optA.reduce((mx, r) => Math.max(mx, r.w * r.h), 0);
  const maxAreaB = optB.reduce((mx, r) => Math.max(mx, r.w * r.h), 0);
  return maxAreaA >= maxAreaB ? optA : optB;
}

function findBestPlacement(
  sheet: SheetState,
  w: number,
  h: number,
  allowRotate: boolean
): {
  freeIdx: number;
  pw: number;
  ph: number;
  rotated: boolean;
  scoreShort: number;
  scoreLong: number;
} | null {
  let best: {
    freeIdx: number;
    pw: number;
    ph: number;
    rotated: boolean;
    scoreShort: number;
    scoreLong: number;
  } | null = null;

  for (let i = 0; i < sheet.freeRects.length; i++) {
    const fr = sheet.freeRects[i];
    const orientations: Array<{ pw: number; ph: number; rotated: boolean }> = [];
    if (w <= fr.w && h <= fr.h) {
      orientations.push({ pw: w, ph: h, rotated: false });
    }
    if (allowRotate && w !== h && h <= fr.w && w <= fr.h) {
      orientations.push({ pw: h, ph: w, rotated: true });
    }

    for (const ori of orientations) {
      const leftoverX = fr.w - ori.pw;
      const leftoverY = fr.h - ori.ph;
      const scoreShort = Math.min(leftoverX, leftoverY);
      const scoreLong = Math.max(leftoverX, leftoverY);

      if (
        !best ||
        scoreShort < best.scoreShort ||
        (scoreShort === best.scoreShort && scoreLong < best.scoreLong)
      ) {
        best = {
          freeIdx: i,
          pw: ori.pw,
          ph: ori.ph,
          rotated: ori.rotated,
          scoreShort,
          scoreLong,
        };
      }
    }
  }

  return best;
}

function packMaterialGroup(
  group: MaterialGroup,
  items: PieceItem[],
  settings: ProjectSettings,
  unplacedOut: UnplacedPart[]
): MaterialPlanSummary {
  const boardW = Math.max(600, settings.boardWidthMm);
  const boardH = Math.max(600, settings.boardHeightMm);
  const trim = Math.max(0, settings.trimMm);
  const kerf = Math.max(0, settings.kerfMm);

  const usableW = Math.max(100, boardW - 2 * trim);
  const usableH = Math.max(100, boardH - 2 * trim);
  const boardArea = boardW * boardH;

  const sorted = [...items].sort((a, b) => {
    const maxA = Math.max(a.width, a.height);
    const maxB = Math.max(b.width, b.height);
    if (maxB !== maxA) return maxB - maxA;
    return b.width * b.height - a.width * a.height;
  });

  const sheets: SheetState[] = [];
  let placedCount = 0;

  for (const item of sorted) {
    const fitsNormal = item.width <= usableW && item.height <= usableH;
    const fitsRotated =
      item.allowRotate && item.height <= usableW && item.width <= usableH;

    if (!fitsNormal && !fitsRotated) {
      unplacedOut.push({
        code: item.code,
        partName: item.partName,
        widthMm: item.width,
        heightMm: item.height,
        reason: `Parça (${item.width}×${item.height} mm) net levha alanına (${usableW}×${usableH} mm) sığmıyor.`,
      });
      continue;
    }

    let placed = false;

    for (const sheet of sheets) {
      const candidate = findBestPlacement(
        sheet,
        item.width,
        item.height,
        item.allowRotate
      );
      if (candidate) {
        const fr = sheet.freeRects[candidate.freeIdx];
        sheet.placed.push({
          partId: item.partId,
          code: item.code,
          partName: item.partName,
          moduleLabel: item.moduleLabel,
          materialGroup: group,
          x: fr.x,
          y: fr.y,
          width: candidate.pw,
          height: candidate.ph,
          rotated: candidate.rotated,
        });
        sheet.usedAreaMm2 += candidate.pw * candidate.ph;
        const splits = splitGuillotine(fr, candidate.pw, candidate.ph, kerf);
        sheet.freeRects.splice(candidate.freeIdx, 1, ...splits);
        placed = true;
        placedCount++;
        break;
      }
    }

    if (!placed) {
      const newSheet: SheetState = {
        sheetIndex: sheets.length + 1,
        freeRects: [{ x: trim, y: trim, w: usableW, h: usableH }],
        placed: [],
        usedAreaMm2: 0,
      };
      const candidate = findBestPlacement(
        newSheet,
        item.width,
        item.height,
        item.allowRotate
      );
      if (candidate) {
        const fr = newSheet.freeRects[candidate.freeIdx];
        newSheet.placed.push({
          partId: item.partId,
          code: item.code,
          partName: item.partName,
          moduleLabel: item.moduleLabel,
          materialGroup: group,
          x: fr.x,
          y: fr.y,
          width: candidate.pw,
          height: candidate.ph,
          rotated: candidate.rotated,
        });
        newSheet.usedAreaMm2 += candidate.pw * candidate.ph;
        const splits = splitGuillotine(fr, candidate.pw, candidate.ph, kerf);
        newSheet.freeRects.splice(candidate.freeIdx, 1, ...splits);
        sheets.push(newSheet);
        placedCount++;
      }
    }
  }

  const placedSheets: PlacedSheet[] = sheets.map((s) => ({
    sheetIndex: s.sheetIndex,
    materialGroup: group,
    boardWidthMm: boardW,
    boardHeightMm: boardH,
    trimMm: trim,
    placed: s.placed,
    usedAreaMm2: s.usedAreaMm2,
    totalAreaMm2: boardArea,
    efficiencyPct: Number(((s.usedAreaMm2 / boardArea) * 100).toFixed(1)),
  }));

  const totalUsed = placedSheets.reduce((sum, s) => sum + s.usedAreaMm2, 0);
  const totalBoardArea = placedSheets.length * boardArea;
  const eff =
    totalBoardArea > 0 ? Number(((totalUsed / totalBoardArea) * 100).toFixed(1)) : 0;

  return {
    materialGroup: group,
    label: MATERIAL_LABELS[group],
    sheets: placedSheets,
    sheetCount: placedSheets.length,
    totalPieces: items.length,
    placedPieces: placedCount,
    efficiencyPct: eff,
  };
}

export function optimizeCuttingPlan(
  parts: CutPart[],
  settings: ProjectSettings
): OptimizationResult {
  const buckets: Record<MaterialGroup, PieceItem[]> = {
    govde: [],
    kapak: [],
    arkalik: [],
  };

  for (const part of parts) {
    const allowRotate = !settings.grainLock && part.canRotate;
    for (let q = 0; q < part.qty; q++) {
      buckets[part.materialGroup].push({
        partId: `${part.id}_${q + 1}`,
        code: part.code,
        partName: part.partName,
        moduleLabel: part.moduleLabel,
        materialGroup: part.materialGroup,
        width: part.widthMm,
        height: part.heightMm,
        allowRotate,
      });
    }
  }

  const unplacedParts: UnplacedPart[] = [];
  const govde = packMaterialGroup('govde', buckets.govde, settings, unplacedParts);
  const kapak = packMaterialGroup('kapak', buckets.kapak, settings, unplacedParts);
  const arkalik = packMaterialGroup(
    'arkalik',
    buckets.arkalik,
    settings,
    unplacedParts
  );

  const totalSheets = govde.sheetCount + kapak.sheetCount + arkalik.sheetCount;
  const totalPieces = govde.totalPieces + kapak.totalPieces + arkalik.totalPieces;
  const placedPieces =
    govde.placedPieces + kapak.placedPieces + arkalik.placedPieces;

  const allSheets = [...govde.sheets, ...kapak.sheets, ...arkalik.sheets];
  const totalUsedArea = allSheets.reduce((s, sh) => s + sh.usedAreaMm2, 0);
  const totalBoardArea = allSheets.reduce((s, sh) => s + sh.totalAreaMm2, 0);
  const overallEfficiencyPct =
    totalBoardArea > 0
      ? Number(((totalUsedArea / totalBoardArea) * 100).toFixed(1))
      : 0;
  const overallWastePct =
    totalBoardArea > 0 ? Number((100 - overallEfficiencyPct).toFixed(1)) : 0;

  return {
    byMaterial: { govde, kapak, arkalik },
    totalSheets,
    totalPieces,
    placedPieces,
    overallEfficiencyPct,
    overallWastePct,
    unplacedParts,
  };
}
