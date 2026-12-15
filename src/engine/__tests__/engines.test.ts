import { describe, expect, it } from 'vitest';
import { createInitialDemoProjects } from '../../data/presets';
import type { CutPart, PlacedRect } from '../../types/furniture';
import { calculateProjectCost } from '../costing';
import { generateCutlist } from '../cutlist';
import { optimizeCuttingPlan } from '../nesting';

function rectsOverlap(a: PlacedRect, b: PlacedRect): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

describe('KesimPro Calculation Engines', () => {
  const demoProjects = createInitialDemoProjects();
  const kitchen = demoProjects[0];

  it('generateCutlist calculates accurate parts, 18mm deductions, sink rails, and hardware', () => {
    const res = generateCutlist(kitchen);

    expect(res.parts.length).toBeGreaterThan(20);
    expect(res.totalPieceCount).toBeGreaterThan(40);
    expect(res.totalAreaM2).toBeGreaterThan(5);
    expect(res.totalEdgeBandM).toBeGreaterThan(20);

    // Check Evye Alt Dolabı uses top rails instead of solid top tabla
    const sinkRails = res.parts.filter(
      (p) => p.partName === 'Üst Kayıt (Evye)'
    );
    expect(sinkRails.length).toBe(1);
    expect(sinkRails[0].qty).toBe(2);
    expect(sinkRails[0].widthMm).toBe(800 - 2 * 18); // 764 mm

    // Check hardware counts are positive and consistent
    expect(res.hardware.hinges).toBeGreaterThan(10);
    expect(res.hardware.drawerSlides).toBe(3);
    expect(res.hardware.handles).toBeGreaterThan(10);
    expect(res.hardware.legs).toBe(5 * 4); // 4 floor + 1 tall = 5 modules
    expect(res.hardware.countertopMeters).toBeCloseTo(3.0, 2); // 60 + 80 + 80 + 80 = 300 cm
  });

  it('optimizeCuttingPlan packs all demo parts inside board trim bounds with zero overlap', () => {
    const cutlist = generateCutlist(kitchen);
    const plan = optimizeCuttingPlan(cutlist.parts, kitchen.settings);

    expect(plan.unplacedParts).toEqual([]);
    expect(plan.placedPieces).toBe(plan.totalPieces);
    expect(plan.totalSheets).toBeGreaterThanOrEqual(3);
    expect(plan.overallEfficiencyPct).toBeGreaterThan(30);
    expect(plan.overallEfficiencyPct).toBeLessThanOrEqual(100);

    const trim = kitchen.settings.trimMm;
    const maxW = kitchen.settings.boardWidthMm - trim;
    const maxH = kitchen.settings.boardHeightMm - trim;

    for (const mat of Object.values(plan.byMaterial)) {
      for (const sheet of mat.sheets) {
        for (let i = 0; i < sheet.placed.length; i++) {
          const r = sheet.placed[i];
          expect(r.x).toBeGreaterThanOrEqual(trim);
          expect(r.y).toBeGreaterThanOrEqual(trim);
          expect(r.x + r.width).toBeLessThanOrEqual(maxW);
          expect(r.y + r.height).toBeLessThanOrEqual(maxH);

          for (let j = i + 1; j < sheet.placed.length; j++) {
            expect(rectsOverlap(r, sheet.placed[j])).toBe(false);
          }
        }
      }
    }
  });

  it('optimizeCuttingPlan flags oversized parts instead of looping or crashing', () => {
    const oversized: CutPart[] = [
      {
        id: 'big_1',
        code: 'G99',
        moduleId: 'm1',
        moduleLabel: 'Büyük Parça',
        partName: 'Devasa Panel',
        materialGroup: 'govde',
        thicknessMm: 18,
        widthMm: 3500,
        heightMm: 2900,
        qty: 1,
        edgeBand: { top: false, bottom: false, left: false, right: false },
        canRotate: true,
      },
    ];
    const plan = optimizeCuttingPlan(oversized, kitchen.settings);
    expect(plan.unplacedParts.length).toBe(1);
    expect(plan.placedPieces).toBe(0);
  });

  it('optimizeCuttingPlan respects grainLock when rotating would otherwise be needed', () => {
    // Board usable 2080 x 2780. Part 2400 x 500 only fits upright (unrotated) or rotated?
    // Actually 2400 > 2080, so width=2400, height=500 fits ONLY if rotated to 500 x 2400.
    const longPart: CutPart[] = [
      {
        id: 'long_1',
        code: 'G1',
        moduleId: 'm1',
        moduleLabel: 'Uzun Parça',
        partName: 'Uzun Yan',
        materialGroup: 'govde',
        thicknessMm: 18,
        widthMm: 2400,
        heightMm: 500,
        qty: 1,
        edgeBand: { top: false, bottom: false, left: false, right: false },
        canRotate: true,
      },
    ];

    const freePlan = optimizeCuttingPlan(longPart, {
      ...kitchen.settings,
      grainLock: false,
    });
    expect(freePlan.placedPieces).toBe(1);
    expect(freePlan.byMaterial.govde.sheets[0].placed[0].rotated).toBe(true);

    const lockedPlan = optimizeCuttingPlan(longPart, {
      ...kitchen.settings,
      grainLock: true,
    });
    expect(lockedPlan.placedPieces).toBe(0);
    expect(lockedPlan.unplacedParts.length).toBe(1);
  });

  it('calculateProjectCost produces consistent totals, ~100% category sum, and reacts to pricing edits', () => {
    const cutlist = generateCutlist(kitchen);
    const plan = optimizeCuttingPlan(cutlist.parts, kitchen.settings);
    const cost = calculateProjectCost(kitchen, cutlist, plan);

    expect(cost.grandTotal).toBeGreaterThan(10_000);
    expect(cost.pricePerLinearMeter).toBeGreaterThan(3_000);
    const pctSum = cost.categories.reduce((s, c) => s + c.percent, 0);
    expect(pctSum).toBeGreaterThan(99);
    expect(pctSum).toBeLessThan(101);

    const pricierProject = {
      ...kitchen,
      pricing: {
        ...kitchen.pricing,
        govdeSheetPrice: kitchen.pricing.govdeSheetPrice + 1000,
      },
    };
    const costHigher = calculateProjectCost(pricierProject, cutlist, plan);
    expect(costHigher.grandTotal).toBeGreaterThan(cost.grandTotal);
  });
});
