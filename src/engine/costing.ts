import { DEFAULT_PRICING, KAPAK_COST_MODES } from '../data/presets';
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
  const pricing = { ...DEFAULT_PRICING, ...project.pricing };
  const { modules } = project;
  const { hardware, totalEdgeBandM, parts } = cutlist;

  const govdeSheets = plan.byMaterial.govde.sheetCount;
  const kapakSheets = plan.byMaterial.kapak.sheetCount;
  const arkalikSheets = plan.byMaterial.arkalik.sheetCount;

  const kapakMode = pricing.kapakCostMode ?? 'sheet';
  const isM2Kapak = kapakMode !== 'sheet';
  const kapakAreaM2 = parts
    .filter((p) => p.materialGroup === 'kapak')
    .reduce((sum, p) => sum + (p.widthMm * p.heightMm * p.qty) / 1_000_000, 0);

  const kapakCost = isM2Kapak
    ? Math.round(kapakAreaM2 * (pricing.kapakM2Price ?? 1950))
    : kapakSheets * pricing.kapakSheetPrice;

  const woodCost =
    govdeSheets * pricing.govdeSheetPrice +
    kapakCost +
    arkalikSheets * pricing.arkalikSheetPrice;

  const kapakModeMeta = KAPAK_COST_MODES.find((m) => m.id === kapakMode);
  const kapakDetail = isM2Kapak
    ? `${govdeSheets} Gövde + ${kapakAreaM2.toFixed(2)} m² ${kapakModeMeta?.shortLabel ?? 'Kapak'} + ${arkalikSheets} Arkalık`
    : `${govdeSheets} Gövde + ${kapakSheets} Kapak + ${arkalikSheets} Arkalık`;

  const accessoriesCost =
    hardware.hinges * pricing.hingePrice +
    hardware.drawerSlides * pricing.drawerSlidePrice +
    hardware.handles * pricing.handlePrice +
    hardware.pistons * pricing.pistonPrice;

  const countertopCost = Math.round(
    hardware.countertopMeters * pricing.countertopPricePerMeter
  );

  const edgeBandCost = Math.round(
    totalEdgeBandM * pricing.edgeBandPricePerMeter
  );

  const shelfPinUnit = pricing.shelfPinPrice ?? 4;
  const minifixUnit = pricing.minifixPrice ?? 12;
  const hardwareAndLegsCost =
    hardware.legs * pricing.legPrice +
    hardware.shelfPins * shelfPinUnit +
    hardware.minifixSets * minifixUnit;

  // When doors are ordered ready-made by m² (Membran/Akrilik/Lake), workshop cuts only govde + arkalik sheets
  const cutSheetsCount = isM2Kapak
    ? govdeSheets + arkalikSheets
    : plan.totalSheets;
  const fasonCuttingCost = cutSheetsCount * pricing.cuttingFeePerSheet;
  const fasonBandingCost = Math.round(
    totalEdgeBandM * pricing.edgeBandingFeePerMeter
  );
  const fasonSubtotal = fasonCuttingCost + fasonBandingCost;

  const transportAssemblyCost =
    modules.length > 0 ? pricing.assemblyTransportFlat : 0;

  const materialSubtotal =
    woodCost +
    accessoriesCost +
    countertopCost +
    edgeBandCost +
    hardwareAndLegsCost;

  const baseCost = materialSubtotal + fasonSubtotal + transportAssemblyCost;
  const profitAmount = Math.round(
    baseCost * (Math.max(0, pricing.profitMarginPercent) / 100)
  );

  const rawCategories: Array<Omit<CostCategoryItem, 'percent'>> = [
    {
      key: 'ahsap',
      label: 'Ahşap & Kapak',
      detail: kapakDetail,
      amount: woodCost,
      color: '#D4A359',
    },
    {
      key: 'fason',
      label: 'Fason Kesim & Bant İşçiliği',
      detail: `${cutSheetsCount} plaka kesim + ${totalEdgeBandM} m bantlama`,
      amount: fasonSubtotal,
      color: '#B87C4C',
    },
    {
      key: 'aksesuar',
      label: 'Aksesuar & Mekanizma',
      detail: `${hardware.hinges} Menteşe, ${hardware.drawerSlides} Ray, ${hardware.pistons} Piston, ${hardware.handles} Kulp`,
      amount: accessoriesCost,
      color: '#6E7F5E',
    },
    {
      key: 'bilesen',
      label: 'Tezgah & Mermerit',
      detail:
        hardware.countertopMeters > 0
          ? `${hardware.countertopMeters.toFixed(2)} m tezgah`
          : 'Tezgah yok',
      amount: countertopCost,
      color: '#6E9A9E',
    },
    {
      key: 'montaj',
      label: 'Nakliye & Montaj',
      detail: 'Atölyeden adrese kurulum',
      amount: transportAssemblyCost,
      color: '#8C7B9E',
    },
    {
      key: 'kar',
      label: 'Atölye Kâr Marjı',
      detail: `%${pricing.profitMarginPercent} işletme kârı`,
      amount: profitAmount,
      color: '#5B8A72',
    },
    {
      key: 'hirdavat',
      label: 'Bağlantı & Ayak',
      detail: `${hardware.legs} ayak, ${hardware.minifixSets} minifiks, ${hardware.shelfPins} raf pimi`,
      amount: hardwareAndLegsCost,
      color: '#9C968C',
    },
    {
      key: 'kb',
      label: 'PVC Kenar Bandı (Malz.)',
      detail: `${totalEdgeBandM} m 0.8mm PVC`,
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

  const floorOrTallWidthSum = modules
    .filter((m) => m.zone === 'floor' || m.zone === 'tall')
    .reduce((sum, m) => sum + m.widthCm, 0);
  const linearMeters = Number(
    Math.max(0.5, floorOrTallWidthSum / 100).toFixed(2)
  );
  const pricePerLinearMeter =
    linearMeters > 0 ? Math.round(grandTotal / linearMeters) : grandTotal;

  return {
    categories,
    materialSubtotal,
    fasonSubtotal,
    profitAmount,
    grandTotal,
    linearMeters,
    pricePerLinearMeter,
  };
}

export function formatTRY(amount: number): string {
  return (
    new Intl.NumberFormat('tr-TR', {
      maximumFractionDigits: 0,
    }).format(Math.round(amount)) + ' ₺'
  );
}
