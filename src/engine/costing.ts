import type {
  CostAnalysis,
  CostCategoryItem,
  CutlistResult,
  OptimizationResult,
  Project,
} from '../types/furniture';

export function calculateProjectCost(
  project: Project,
  cutlist: CutlistResult,
  plan: OptimizationResult
): CostAnalysis {
  const { pricing, modules } = project;
  const { hardware, totalEdgeBandM } = cutlist;

  const govdeSheets = plan.byMaterial.govde.sheetCount;
  const kapakSheets = plan.byMaterial.kapak.sheetCount;
  const arkalikSheets = plan.byMaterial.arkalik.sheetCount;

  const woodCost =
    govdeSheets * pricing.govdeSheetPrice +
    kapakSheets * pricing.kapakSheetPrice +
    arkalikSheets * pricing.arkalikSheetPrice;

  const accessoriesCost =
    hardware.hinges * pricing.hingePrice +
    hardware.drawerSlides * pricing.drawerSlidePrice +
    hardware.handles * pricing.handlePrice;

  const countertopCost = Math.round(
    hardware.countertopMeters * pricing.countertopPricePerMeter
  );

  const edgeBandCost = Math.round(
    totalEdgeBandM * pricing.edgeBandPricePerMeter
  );

  // Vida, kavelye, askı elemanı, tutkal ve ayak toplamı
  const fastenersAndGlue =
    modules.length * 140 + hardware.shelfPins * 4;
  const hardwareAndLegsCost =
    hardware.legs * pricing.legPrice + fastenersAndGlue;

  const materialSubtotal =
    woodCost +
    accessoriesCost +
    countertopCost +
    edgeBandCost +
    hardwareAndLegsCost;

  const laborCost = Math.round(
    materialSubtotal * (Math.max(0, pricing.laborPercent) / 100)
  );
  const overheadCost = Math.round(
    materialSubtotal * (Math.max(0, pricing.overheadPercent) / 100)
  );

  const rawCategories: Array<Omit<CostCategoryItem, 'percent'>> = [
    {
      key: 'ahsap',
      label: 'Ahşap & Levha',
      detail: `${govdeSheets} Gövde + ${kapakSheets} Kapak + ${arkalikSheets} Arkalık`,
      amount: woodCost,
      color: '#D4A359',
    },
    {
      key: 'aksesuar',
      label: 'Aksesuar',
      detail: `${hardware.hinges} Menteşe, ${hardware.drawerSlides} Ray, ${hardware.handles} Kulp`,
      amount: accessoriesCost,
      color: '#6E7F5E',
    },
    {
      key: 'iscilik',
      label: 'Kesim & İşçilik',
      detail: `%${pricing.laborPercent} atölye & montaj`,
      amount: laborCost,
      color: '#B87C4C',
    },
    {
      key: 'bilesen',
      label: 'Tezgah & Bileşen',
      detail:
        hardware.countertopMeters > 0
          ? `${hardware.countertopMeters.toFixed(2)} m tezgah`
          : 'Tezgah yok',
      amount: countertopCost,
      color: '#6E9A9E',
    },
    {
      key: 'gider',
      label: 'Proje & Genel Gider',
      detail: `%${pricing.overheadPercent} nakliye & fire payı`,
      amount: overheadCost,
      color: '#8C7B9E',
    },
    {
      key: 'hirdavat',
      label: 'Hırdavat & Ayak',
      detail: `${hardware.legs} ayak, vida, tutkal`,
      amount: hardwareAndLegsCost,
      color: '#9C968C',
    },
    {
      key: 'kb',
      label: 'PVC Kenar Bandı',
      detail: `${totalEdgeBandM} m bant`,
      amount: edgeBandCost,
      color: '#C75D4E',
    },
  ];

  const grandTotal = rawCategories.reduce((sum, item) => sum + item.amount, 0);

  const categories: CostCategoryItem[] = rawCategories
    .filter((c) => c.amount > 0)
    .sort((a, b) => b.amount - a.amount)
    .map((c) => ({
      ...c,
      percent:
        grandTotal > 0 ? Number(((c.amount / grandTotal) * 100).toFixed(1)) : 0,
    }));

  const floorOrTallMaxEnd = modules
    .filter((m) => m.zone === 'floor' || m.zone === 'tall')
    .reduce((sum, m) => sum + m.widthCm, 0);
  const linearMeters = Number(
    Math.max(0.5, floorOrTallMaxEnd / 100).toFixed(2)
  );
  const pricePerLinearMeter =
    linearMeters > 0 ? Math.round(grandTotal / linearMeters) : grandTotal;

  return {
    categories,
    materialSubtotal,
    grandTotal,
    linearMeters,
    pricePerLinearMeter,
  };
}

export function formatTRY(amount: number): string {
  return new Intl.NumberFormat('tr-TR', {
    maximumFractionDigits: 0,
  }).format(Math.round(amount)) + ' ₺';
}
