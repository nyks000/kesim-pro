export type ProjectCategory =
  | 'mutfak'
  | 'banyo'
  | 'vestiyer'
  | 'tv_unitesi'
  | 'gardirop';

export type RoomShape = 'I' | 'L' | 'O';
export type PerimeterWallId = 'A' | 'B' | 'C' | 'D';
export type WallId = PerimeterWallId | 'island';
export type WallStyle =
  | 'matte_paint'
  | 'ceramic_tile'
  | 'subway_tile'
  | 'white_marble'
  | 'wood_slat'
  | 'travertine_stone'
  | 'micro_concrete';
export type FloorStyle =
  | 'oak_parquet'
  | 'walnut_parquet'
  | 'herringbone_wood'
  | 'rustic_pine'
  | 'light_marble'
  | 'dark_marble'
  | 'ceramic_beige'
  | 'concrete'
  | 'dark_tile';
export type BacksplashStyle =
  | 'match_countertop'
  | 'white_marble'
  | 'subway_tile'
  | 'anthracite'
  | 'oak';
export type DoorSwing = 'in_left' | 'in_right' | 'out_left' | 'out_right';
export type RoomDoorColor = 'oak' | 'walnut' | 'white' | 'anthracite';
export type CountertopColor = 'anthracite' | 'marble' | 'oak' | 'concrete';
export type CabinetZone = 'floor' | 'wall' | 'tall';
export type DoorStyle = 'standard' | 'left' | 'right' | 'lift_up' | 'open';
export type StandaloneApplianceType = 'hood' | 'fridge' | 'dishwasher';
export type HandleStyle =
  | 'bar_modern'
  | 'knob_round'
  | 'edge_profile'
  | 'handleless';
export type HandleOrientation = 'auto' | 'vertical' | 'horizontal';
export type HandlePosition = 'auto' | 'top' | 'middle' | 'bottom';
export type HandleColorId = 'auto' | 'black' | 'brass' | 'inox';
export type KapakCostMode = 'sheet' | 'm2_membran' | 'm2_akrilik' | 'm2_lake';

export interface RoomDoor {
  id: string;
  label: string;
  wall: PerimeterWallId;
  xCm: number;
  widthCm: number;
  heightCm: number;
  swing: DoorSwing;
  color: RoomDoorColor;
}

export interface RoomWindow {
  id: string;
  label: string;
  wall: PerimeterWallId;
  xCm: number;
  widthCm: number;
  heightCm: number;
  sillHeightCm: number;
  color: RoomDoorColor;
}

export type CabinetColor =
  | 'oak'
  | 'sage'
  | 'cream'
  | 'anthracite'
  | 'walnut'
  | 'white'
  | 'cashmere'
  | 'black_matte';

export type MaterialGroup = 'govde' | 'kapak' | 'arkalik';

export interface CabinetModule {
  id: string;
  templateId: string;
  label: string;
  zone: CabinetZone;
  wall?: WallId;
  widthCm: number;
  heightCm: number;
  depthCm: number;
  xCm: number;
  zCm?: number;
  islandRotationDeg?: 0 | 90 | 180 | 270;
  elevationCm: number;
  shelfCount: number;
  drawerCount: number;
  doorCount: number;
  doorStyle?: DoorStyle;
  verticalDividers?: number;
  color: CabinetColor;
  carcassColor?: CabinetColor;
  handleStyle?: HandleStyle;
  handleOrientation?: HandleOrientation;
  handlePosition?: HandlePosition;
  handleColor?: HandleColorId;
  locked?: boolean;
  isSink?: boolean;
  isAppliance?: boolean;
  isCurvedEnd?: boolean;
  isCorner?: boolean;
  hasCooktop?: boolean;
  standaloneAppliance?: StandaloneApplianceType;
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
  wallColor: string;
  wallStyle?: WallStyle;
  floorStyle: FloorStyle;
  floorColor?: string;
  carcassColor?: CabinetColor;
  plinthColor?: CabinetColor;
  backsplashStyle?: BacksplashStyle;
  showDimensions3D?: boolean;
  showWallGrid: boolean;
  showCrownMolding: boolean;
  showDoorSwingArc: boolean;
  showCountertopBacksplash: boolean;
  countertopColor: CountertopColor;
}

export interface PricingConfig {
  govdeSheetPrice: number;
  kapakSheetPrice: number;
  arkalikSheetPrice: number;
  edgeBandPricePerMeter: number;
  hingePrice: number;
  drawerSlidePrice: number;
  handlePrice: number;
  pistonPrice: number;
  legPrice: number;
  countertopPricePerMeter: number;
  cuttingFeePerSheet: number;
  edgeBandingFeePerMeter: number;
  assemblyTransportFlat: number;
  profitMarginPercent: number;
  kapakCostMode?: KapakCostMode;
  kapakM2Price?: number;
  minifixPrice?: number;
  shelfPinPrice?: number;
}

export interface Project {
  id: string;
  name: string;
  customerName: string;
  category: ProjectCategory;
  roomShape?: RoomShape;
  wallWidthCm: number;
  sideWallWidthCm?: number;
  wallHeightCm: number;
  modules: CabinetModule[];
  doors?: RoomDoor[];
  windows?: RoomWindow[];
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
  pistons: number;
  legs: number;
  shelfPins: number;
  minifixSets: number;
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
  fasonSubtotal: number;
  profitAmount: number;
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
  doorStyle?: DoorStyle;
  verticalDividers?: number;
  defaultColor: CabinetColor;
  isSink?: boolean;
  isAppliance?: boolean;
  isCurvedEnd?: boolean;
  isCorner?: boolean;
  hasCooktop?: boolean;
  standaloneAppliance?: StandaloneApplianceType;
}

export interface CategoryMeta {
  id: ProjectCategory;
  label: string;
  subtitle: string;
  defaultWallWidthCm: number;
  defaultSideWallWidthCm: number;
  defaultWallHeightCm: number;
  hasCountertop: boolean;
  accentHex: string;
}
