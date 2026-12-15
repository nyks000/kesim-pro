export type ProjectCategory =
  | 'mutfak'
  | 'banyo'
  | 'vestiyer'
  | 'tv_unitesi'
  | 'gardirop';

export type CabinetZone = 'floor' | 'wall' | 'tall';

export type CabinetColor =
  | 'oak'
  | 'sage'
  | 'cream'
  | 'anthracite'
  | 'walnut'
  | 'white';

export type MaterialGroup = 'govde' | 'kapak' | 'arkalik';

export interface CabinetModule {
  id: string;
  templateId: string;
  label: string;
  zone: CabinetZone;
  widthCm: number;
  heightCm: number;
  depthCm: number;
  xCm: number;
  elevationCm: number;
  shelfCount: number;
  drawerCount: number;
  doorCount: number;
  color: CabinetColor;
  isSink?: boolean;
  isAppliance?: boolean;
}

export interface ProjectSettings {
  boardThicknessMm: number;
  backThicknessMm: number;
  doorGapMm: number;
  edgeBandMm: number;
  plinthHeightCm: number;
  boardWidthMm: number;
  boardHeightMm: number;
  kerfMm: number;
  trimMm: number;
  grainLock: boolean;
}

export interface PricingConfig {
  govdeSheetPrice: number;
  kapakSheetPrice: number;
  arkalikSheetPrice: number;
  edgeBandPricePerMeter: number;
  hingePrice: number;
  drawerSlidePrice: number;
  handlePrice: number;
  legPrice: number;
  countertopPricePerMeter: number;
  laborPercent: number;
  overheadPercent: number;
}

export interface Project {
  id: string;
  name: string;
  customerName: string;
  category: ProjectCategory;
  wallWidthCm: number;
  wallHeightCm: number;
  modules: CabinetModule[];
  settings: ProjectSettings;
  pricing: PricingConfig;
  updatedAt: string;
}

export interface EdgeBanding {
  top: boolean;
  bottom: boolean;
  left: boolean;
  right: boolean;
}

export interface CutPart {
  id: string;
  code: string;
  moduleId: string;
  moduleLabel: string;
  partName: string;
  materialGroup: MaterialGroup;
  thicknessMm: number;
  widthMm: number;
  heightMm: number;
  qty: number;
  edgeBand: EdgeBanding;
  canRotate: boolean;
}

export interface HardwareSummary {
  hinges: number;
  drawerSlides: number;
  handles: number;
  legs: number;
  shelfPins: number;
  countertopMeters: number;
}

export interface CutlistResult {
  parts: CutPart[];
  hardware: HardwareSummary;
  totalAreaM2: number;
  totalEdgeBandM: number;
  totalPieceCount: number;
}

export interface PlacedRect {
  partId: string;
  code: string;
  partName: string;
  moduleLabel: string;
  materialGroup: MaterialGroup;
  x: number;
  y: number;
  width: number;
  height: number;
  rotated: boolean;
}

export interface PlacedSheet {
  sheetIndex: number;
  materialGroup: MaterialGroup;
  boardWidthMm: number;
  boardHeightMm: number;
  trimMm: number;
  placed: PlacedRect[];
  usedAreaMm2: number;
  totalAreaMm2: number;
  efficiencyPct: number;
}

export interface UnplacedPart {
  code: string;
  partName: string;
  widthMm: number;
  heightMm: number;
  reason: string;
}

export interface MaterialPlanSummary {
  materialGroup: MaterialGroup;
  label: string;
  sheets: PlacedSheet[];
  sheetCount: number;
  totalPieces: number;
  placedPieces: number;
  efficiencyPct: number;
}

export interface OptimizationResult {
  byMaterial: Record<MaterialGroup, MaterialPlanSummary>;
  totalSheets: number;
  totalPieces: number;
  placedPieces: number;
  overallEfficiencyPct: number;
  overallWastePct: number;
  unplacedParts: UnplacedPart[];
}

export interface CostCategoryItem {
  key: string;
  label: string;
  detail: string;
  amount: number;
  percent: number;
  color: string;
}

export interface CostAnalysis {
  categories: CostCategoryItem[];
  materialSubtotal: number;
  grandTotal: number;
  linearMeters: number;
  pricePerLinearMeter: number;
}

export interface ModuleTemplate {
  id: string;
  category: ProjectCategory;
  label: string;
  shortLabel: string;
  zone: CabinetZone;
  widthCm: number;
  heightCm: number;
  depthCm: number;
  elevationCm: number;
  shelfCount: number;
  drawerCount: number;
  doorCount: number;
  defaultColor: CabinetColor;
  isSink?: boolean;
  isAppliance?: boolean;
}

export interface CategoryMeta {
  id: ProjectCategory;
  label: string;
  subtitle: string;
  defaultWallWidthCm: number;
  defaultWallHeightCm: number;
  hasCountertop: boolean;
  accentHex: string;
}
