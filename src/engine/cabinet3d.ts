import type {
  CabinetModule,
  PerimeterWallId,
  ProjectSettings,
  RoomDoor,
  RoomShape,
  RoomWindow,
  StandaloneApplianceType,
  WallId,
} from '../types/furniture';

export type Vec3 = [number, number, number];

export interface CabinetBoxPart {
  id: string;
  kind: 'carcass' | 'back' | 'shelf' | 'plinth' | 'appliance';
  pos: Vec3;
  size: Vec3;
  explodeDir: Vec3;
}

export interface DoorPart3D {
  id: string;
  pivotPos: Vec3;
  panelOffset: Vec3;
  size: Vec3;
  hingeSide: 'left' | 'right' | 'top';
  openAxis: 'y' | 'x';
  handleOffset: Vec3;
  handleSize: Vec3;
  explodeDir: Vec3;
}

export interface DrawerBoxPiece3D {
  pos: Vec3;
  size: Vec3;
  isBack?: boolean;
}

export interface DrawerPart3D {
  id: string;
  basePos: Vec3;
  frontSize: Vec3;
  handleOffset: Vec3;
  handleSize: Vec3;
  boxParts: DrawerBoxPiece3D[];
  maxSlideM: number;
  explodeDir: Vec3;
}

export interface OvenNiche3D {
  centerY: number;
  widthM: number;
  heightM: number;
  depthM: number;
}

export interface Cabinet3DGeometry {
  widthM: number;
  heightM: number;
  depthM: number;
  elevationM: number;
  isCurvedEnd: boolean;
  isAppliance: boolean;
  hasCooktop: boolean;
  standaloneAppliance?: StandaloneApplianceType;
  ovenNiche?: OvenNiche3D;
  staticParts: CabinetBoxPart[];
  doors: DoorPart3D[];
  drawers: DrawerPart3D[];
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function buildCabinet3DGeometry(
  mod: CabinetModule,
  settings: ProjectSettings
): Cabinet3DGeometry {
  const W = Math.max(0.15, mod.widthCm * 0.01);
  const H = Math.max(0.2, mod.heightCm * 0.01);
  const D = Math.max(0.15, mod.depthCm * 0.01);
  const elevationM = Math.max(0, mod.elevationCm * 0.01);

  if (mod.standaloneAppliance) {
    return {
      widthM: W,
      heightM: H,
      depthM: D,
      elevationM,
      isCurvedEnd: false,
      isAppliance: true,
      hasCooktop: false,
      standaloneAppliance: mod.standaloneAppliance,
      staticParts: [],
      doors: [],
      drawers: [],
    };
  }

  const T = clamp(settings.boardThicknessMm, 8, 30) * 0.001;
  const BT = clamp(settings.backThicknessMm, 3, 18) * 0.001;
  const gap = clamp(settings.doorGapMm, 1, 12) * 0.001;
  const doorT = T;

  const innerW = Math.max(0.05, W - 2 * T);
  const divCount = clamp(mod.verticalDividers ?? 0, 0, 2);
  const doorStyle = mod.doorStyle ?? 'standard';
  const effectiveDoorCount = doorStyle === 'open' ? 0 : mod.doorCount;

  const staticParts: CabinetBoxPart[] = [];
  const doors: DoorPart3D[] = [];
  const drawers: DrawerPart3D[] = [];

  if (mod.isCurvedEnd) {
    // Curved quarter-round end cabinet renders special extruded meshes in Scene3DView
    if (mod.shelfCount > 0) {
      const usableH = Math.max(0.08, H - 2 * T);
      const step = usableH / (mod.shelfCount + 1);
      for (let i = 0; i < mod.shelfCount; i++) {
        staticParts.push({
          id: `curved_shelf_${i}`,
          kind: 'shelf',
          pos: [0, T + step * (i + 1), 0],
          size: [W, T, D],
          explodeDir: [0.12, (i - (mod.shelfCount - 1) / 2) * 0.05, 0.14],
        });
      }
    }
    return {
      widthM: W,
      heightM: H,
      depthM: D,
      elevationM,
      isCurvedEnd: true,
      isAppliance: false,
      hasCooktop: Boolean(mod.hasCooktop),
      staticParts,
      doors,
      drawers,
    };
  }

  // Left & Right side carcass panels
  staticParts.push({
    id: 'side_left',
    kind: 'carcass',
    pos: [T / 2, H / 2, D / 2],
    size: [T, H, D],
    explodeDir: [-0.22, 0, 0],
  });
  staticParts.push({
    id: 'side_right',
    kind: 'carcass',
    pos: [W - T / 2, H / 2, D / 2],
    size: [T, H, D],
    explodeDir: [0.22, 0, 0],
  });

  // Bottom & Top carcass panels (Sink module uses 2 top rails)
  staticParts.push({
    id: 'bottom_panel',
    kind: 'carcass',
    pos: [W / 2, T / 2, D / 2],
    size: [innerW, T, D],
    explodeDir: [0, -0.18, 0],
  });

  if (mod.isSink) {
    const railD = Math.min(0.1, D * 0.25);
    staticParts.push({
      id: 'top_rail_back',
      kind: 'carcass',
      pos: [W / 2, H - T / 2, railD / 2],
      size: [innerW, T, railD],
      explodeDir: [0, 0.2, -0.1],
    });
    staticParts.push({
      id: 'top_rail_front',
      kind: 'carcass',
      pos: [W / 2, H - T / 2, D - railD / 2],
      size: [innerW, T, railD],
      explodeDir: [0, 0.2, 0.1],
    });
  } else {
    staticParts.push({
      id: 'top_panel',
      kind: 'carcass',
      pos: [W / 2, H - T / 2, D / 2],
      size: [innerW, T, D],
      explodeDir: [0, 0.22, 0],
    });
  }

  // Back panel (8mm) — keep explodeDir nearly flush with wall so it doesn't poke out behind
  staticParts.push({
    id: 'back_panel',
    kind: 'back',
    pos: [W / 2, H / 2, BT / 2 + 0.004],
    size: [Math.max(0.05, W - 0.014), Math.max(0.05, H - 0.014), BT],
    explodeDir: [0, 0.06, -0.02],
  });

  // Tall Built-in Oven Niche (uncovered 60cm recess between lower drawer zone and upper doors)
  const isTallOvenNiche =
    Boolean(mod.isAppliance) &&
    H >= 1.2 &&
    (mod.drawerCount > 0 ||
      mod.templateId.includes('ankastre') ||
      mod.label.toLowerCase().includes('fırın'));

  const bottomZoneH = isTallOvenNiche ? Math.min(0.72, H * 0.36) : 0;
  const nicheH = isTallOvenNiche
    ? Math.min(0.6, Math.max(0.42, H - bottomZoneH - 0.3))
    : 0;
  const topStartY = bottomZoneH + nicheH;
  const ovenNiche: OvenNiche3D | undefined = isTallOvenNiche
    ? {
        centerY: bottomZoneH + nicheH / 2,
        widthM: innerW,
        heightM: nicheH,
        depthM: D,
      }
    : undefined;

  if (isTallOvenNiche) {
    staticParts.push({
      id: 'oven_bottom_shelf',
      kind: 'carcass',
      pos: [W / 2, bottomZoneH - T / 2, D / 2],
      size: [innerW, T, D],
      explodeDir: [0, -0.04, 0.16],
    });
    staticParts.push({
      id: 'oven_top_shelf',
      kind: 'carcass',
      pos: [W / 2, topStartY + T / 2, D / 2],
      size: [innerW, T, D],
      explodeDir: [0, 0.08, 0.16],
    });
  }

  // Internal vertical dividers
  const compartments = divCount + 1;
  const compW = Math.max(0.05, (innerW - divCount * T) / compartments);
  const divD = Math.max(0.08, D - 0.02);
  const divZ = D - divD / 2 - 0.004;
  for (let dIdx = 0; dIdx < divCount; dIdx++) {
    const divX = T + (dIdx + 1) * compW + dIdx * T + T / 2;
    staticParts.push({
      id: `divider_${dIdx}`,
      kind: 'carcass',
      pos: [divX, H / 2, divZ],
      size: [T, Math.max(0.1, H - 2 * T), divD],
      explodeDir: [0, 0, 0.12],
    });
  }

  // Interior shelves (upper zone only when tall oven niche is present)
  if (mod.shelfCount > 0) {
    const shelfZoneStart = isTallOvenNiche ? topStartY + T : T;
    const shelfZoneEnd = H - T;
    const usableH = Math.max(0.08, shelfZoneEnd - shelfZoneStart);
    const step = usableH / (mod.shelfCount + 1);
    const shelfD = Math.max(0.08, D - 0.025);
    const shelfZ = D - shelfD / 2 - 0.006;
    for (let cIdx = 0; cIdx < compartments; cIdx++) {
      const compCenterX = T + cIdx * (compW + T) + compW / 2;
      for (let i = 0; i < mod.shelfCount; i++) {
        staticParts.push({
          id: `shelf_${cIdx}_${i}`,
          kind: 'shelf',
          pos: [compCenterX, shelfZoneStart + step * (i + 1), shelfZ],
          size: [Math.max(0.04, compW - 0.002), T, shelfD],
          explodeDir: [0, (i - (mod.shelfCount - 1) / 2) * 0.05, 0.18],
        });
      }
    }
  }

  // Recessed floor plinth (for floor & tall modules resting near floor)
  if (
    (mod.zone === 'floor' || mod.zone === 'tall') &&
    elevationM > 0.01 &&
    elevationM <= 0.18
  ) {
    const plinthD = Math.max(0.1, D - 0.05);
    staticParts.push({
      id: 'plinth',
      kind: 'plinth',
      pos: [W / 2, -elevationM / 2, plinthD / 2 + 0.005],
      size: [W, elevationM, plinthD],
      explodeDir: [0, -0.26, 0.08],
    });
  }

  // Drawers
  const handleStyle = mod.handleStyle ?? 'bar_modern';
  const handleOrientation = mod.handleOrientation ?? 'auto';
  const handlePosition = mod.handlePosition ?? 'auto';
  const isHandleless = handleStyle === 'handleless';
  const hasDrawers = mod.drawerCount > 0;
  const drawerAreaH = hasDrawers
    ? isTallOvenNiche
      ? bottomZoneH
      : effectiveDoorCount > 0
        ? H * Math.min(0.45, mod.drawerCount * 0.14)
        : H
    : 0;

  if (hasDrawers) {
    const slotH = drawerAreaH / mod.drawerCount;
    const klapaH = Math.max(0.06, slotH - gap);
    const klapaW = Math.max(0.08, W - gap);
    const boxD = Math.max(0.16, D - 0.06);
    const boxSideH = Math.max(0.05, Math.min(0.16, klapaH - 0.035));
    const boxInnerW = Math.max(0.06, innerW - 0.026 - 2 * T);
    const boxOuterW = boxInnerW + 2 * T;
    const barW = Math.min(0.18, klapaW * 0.36);

    const drawerHandleSize: Vec3 = isHandleless
      ? [0, 0, 0]
      : handleStyle === 'knob_round'
        ? [0.022, 0.022, 0.022]
        : handleStyle === 'edge_profile'
          ? [Math.max(0.08, klapaW - 0.012), 0.012, 0.016]
          : handleOrientation === 'vertical'
            ? [0.012, Math.min(0.12, klapaH * 0.52), 0.018]
            : [barW, 0.012, 0.018];

    const drawerHandleY =
      handleStyle === 'edge_profile' || handlePosition === 'top'
        ? klapaH / 2 - 0.016
        : handlePosition === 'bottom'
          ? -klapaH / 2 + 0.016
          : 0;

    for (let i = 0; i < mod.drawerCount; i++) {
      const centerY = drawerAreaH - (i + 0.5) * slotH;
      const boxCenterZ = -(doorT / 2 + 0.012 + boxD / 2);
      const boxBottomY = -klapaH / 2 + 0.018;

      drawers.push({
        id: `drawer_${i}`,
        basePos: [W / 2, centerY, D + doorT / 2 + 0.001],
        frontSize: [klapaW, klapaH, doorT],
        handleOffset: [0, drawerHandleY, doorT / 2 + 0.011],
        handleSize: drawerHandleSize,
        boxParts: [
          {
            pos: [-boxOuterW / 2 + T / 2, boxBottomY + boxSideH / 2, boxCenterZ],
            size: [T, boxSideH, boxD],
          },
          {
            pos: [boxOuterW / 2 - T / 2, boxBottomY + boxSideH / 2, boxCenterZ],
            size: [T, boxSideH, boxD],
          },
          {
            pos: [0, boxBottomY + boxSideH / 2, boxCenterZ - boxD / 2 + T / 2],
            size: [boxInnerW, boxSideH, T],
          },
          {
            pos: [0, boxBottomY + 0.004, boxCenterZ],
            size: [boxInnerW, 0.008, boxD],
            isBack: true,
          },
        ],
        maxSlideM: Math.min(0.36, boxD * 0.72),
        explodeDir: [0, (mod.drawerCount - 1 - i) * 0.02, 0.34 + i * 0.04],
      });
    }
  }

  // Doors (standard / left / right / lift_up) — skip open oven niche band
  if (effectiveDoorCount > 0) {
    const doorStartY = isTallOvenNiche ? topStartY : drawerAreaH;
    const doorAreaH = Math.max(0.15, H - doorStartY);

    if (doorStyle === 'lift_up') {
      const slotH = doorAreaH / effectiveDoorCount;
      const flapW = Math.max(0.1, W - gap);
      const flapH = Math.max(0.1, slotH - gap);
      const handleW = Math.min(0.22, flapW * 0.28);
      const flapHandleSize: Vec3 = isHandleless
        ? [0, 0, 0]
        : handleStyle === 'knob_round'
          ? [0.022, 0.022, 0.022]
          : handleStyle === 'edge_profile'
            ? [Math.max(0.1, flapW - 0.012), 0.012, 0.016]
            : handleOrientation === 'vertical'
              ? [0.012, Math.min(0.14, flapH * 0.42), 0.018]
              : [handleW, 0.012, 0.018];
      const flapHandleY =
        handlePosition === 'top'
          ? -0.04
          : handlePosition === 'middle'
            ? -flapH / 2
            : -flapH + 0.04;

      for (let i = 0; i < effectiveDoorCount; i++) {
        const slotTopY = doorStartY + doorAreaH - i * slotH;
        const hingeY = slotTopY - gap / 2;
        doors.push({
          id: `door_${i}`,
          pivotPos: [W / 2, hingeY, D + doorT / 2 + 0.001],
          panelOffset: [0, -flapH / 2, 0],
          size: [flapW, flapH, doorT],
          hingeSide: 'top',
          openAxis: 'x',
          handleOffset: [0, flapHandleY, doorT / 2 + 0.011],
          handleSize: flapHandleSize,
          explodeDir: [0, (effectiveDoorCount - 1 - i) * 0.06, 0.36],
        });
      }
    } else {
      const slotW = W / effectiveDoorCount;
      const doorW = Math.max(0.08, slotW - gap);
      const doorH = Math.max(0.12, doorAreaH - gap);
      const doorCenterY = doorStartY + doorAreaH / 2;
      const handleH = Math.min(0.16, doorH * 0.24);
      const handleBarW = Math.min(0.16, doorW * 0.45);
      const isHoriz =
        handleStyle === 'edge_profile' || handleOrientation === 'horizontal';
      const doorHandleSize: Vec3 = isHandleless
        ? [0, 0, 0]
        : handleStyle === 'knob_round'
          ? [0.022, 0.022, 0.022]
          : handleStyle === 'edge_profile'
            ? [Math.max(0.06, doorW - 0.014), 0.012, 0.016]
            : isHoriz
              ? [handleBarW, 0.012, 0.018]
              : [0.012, handleH, 0.018];

      const autoY =
        mod.zone === 'wall'
          ? -doorH / 2 + Math.min(0.11, doorH * 0.22)
          : doorH / 2 - Math.min(0.11, doorH * 0.22);
      const handleYOffset =
        handlePosition === 'top'
          ? doorH / 2 - Math.min(0.09, doorH * 0.18)
          : handlePosition === 'bottom'
            ? -doorH / 2 + Math.min(0.09, doorH * 0.18)
            : handlePosition === 'middle'
              ? 0
              : autoY;

      for (let i = 0; i < effectiveDoorCount; i++) {
        const hingeSide: 'left' | 'right' =
          doorStyle === 'right'
            ? 'right'
            : doorStyle === 'left'
              ? 'left'
              : effectiveDoorCount === 1
                ? 'left'
                : i % 2 === 0
                  ? 'left'
                  : 'right';

        const doorCenterX = (i + 0.5) * slotW;
        const hingeX =
          hingeSide === 'left'
            ? doorCenterX - doorW / 2
            : doorCenterX + doorW / 2;
        const panelXOffset = hingeSide === 'left' ? doorW / 2 : -doorW / 2;
        const handleInset =
          handleStyle === 'edge_profile'
            ? doorW / 2
            : isHoriz
              ? Math.min(doorW / 2, handleBarW / 2 + 0.028)
              : Math.min(0.04, doorW * 0.16);
        const handleXOffset =
          hingeSide === 'left' ? doorW - handleInset : -(doorW - handleInset);

        doors.push({
          id: `door_${i}`,
          pivotPos: [hingeX, doorCenterY, D + doorT / 2 + 0.001],
          panelOffset: [panelXOffset, 0, 0],
          size: [doorW, doorH, doorT],
          hingeSide,
          openAxis: 'y',
          handleOffset: [handleXOffset, handleYOffset, doorT / 2 + 0.011],
          handleSize: doorHandleSize,
          explodeDir: [hingeSide === 'left' ? -0.08 : 0.08, 0, 0.36],
        });
      }
    }
  }

  return {
    widthM: W,
    heightM: H,
    depthM: D,
    elevationM,
    isCurvedEnd: false,
    isAppliance: Boolean(mod.isAppliance),
    hasCooktop: Boolean(mod.hasCooktop),
    ovenNiche,
    staticParts,
    doors,
    drawers,
  };
}

export interface WorldAABB3D {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface ModuleWorldTransform {
  wall: WallId;
  posCm: [number, number, number];
  rotY: number;
  aabbCm: WorldAABB3D;
}

export function getModuleWall(mod: CabinetModule): WallId {
  if (
    mod.wall === 'B' ||
    mod.wall === 'C' ||
    mod.wall === 'D' ||
    mod.wall === 'island'
  ) {
    return mod.wall;
  }
  return 'A';
}

export function getActiveWalls(roomShape: RoomShape = 'I'): WallId[] {
  if (roomShape === 'O') return ['A', 'B', 'C', 'D', 'island'];
  if (roomShape === 'L') return ['A', 'B'];
  return ['A'];
}

export function getWallLengthCm(
  wall: WallId,
  wallWidthCm: number,
  sideWallWidthCm: number
): number {
  if (wall === 'B' || wall === 'D') return sideWallWidthCm;
  return wallWidthCm;
}

export function getModuleWorldTransform(
  mod: CabinetModule,
  wallWidthCm: number,
  sideWallWidthCm = 220
): ModuleWorldTransform {
  const wall = getModuleWall(mod);
  const w = mod.widthCm;
  const h = mod.heightCm;
  const d = mod.depthCm;
  const hasFrontOverhang =
    (mod.doorCount > 0 && mod.doorStyle !== 'open') ||
    mod.drawerCount > 0 ||
    (mod.zone === 'floor' && d >= 56);
  const effectiveD = hasFrontOverhang ? Math.ceil(d + 1.8) : d;
  const minY =
    mod.zone === 'wall' || mod.elevationCm > 18 ? mod.elevationCm : 0;
  const maxY = mod.elevationCm + h;

  if (wall === 'B') {
    const minX = wallWidthCm - effectiveD;
    const maxX = wallWidthCm;
    const minZ = mod.xCm;
    const maxZ = mod.xCm + w;
    return {
      wall,
      posCm: [wallWidthCm, mod.elevationCm, mod.xCm],
      rotY: -Math.PI / 2,
      aabbCm: { minX, maxX, minY, maxY, minZ, maxZ },
    };
  }

  if (wall === 'C') {
    const minX = wallWidthCm - mod.xCm - w;
    const maxX = wallWidthCm - mod.xCm;
    const minZ = sideWallWidthCm - effectiveD;
    const maxZ = sideWallWidthCm;
    return {
      wall,
      posCm: [wallWidthCm - mod.xCm, mod.elevationCm, sideWallWidthCm],
      rotY: Math.PI,
      aabbCm: { minX, maxX, minY, maxY, minZ, maxZ },
    };
  }

  if (wall === 'D') {
    const minX = 0;
    const maxX = effectiveD;
    const minZ = sideWallWidthCm - mod.xCm - w;
    const maxZ = sideWallWidthCm - mod.xCm;
    return {
      wall,
      posCm: [0, mod.elevationCm, sideWallWidthCm - mod.xCm],
      rotY: Math.PI / 2,
      aabbCm: { minX, maxX, minY, maxY, minZ, maxZ },
    };
  }

  if (wall === 'island') {
    const deg = mod.islandRotationDeg ?? 0;
    const minX = mod.xCm;
    const minZ = mod.zCm ?? Math.round((sideWallWidthCm - d) / 2);
    const spanX = deg === 90 || deg === 270 ? effectiveD : w;
    const spanZ = deg === 90 || deg === 270 ? w : effectiveD;

    let originX = minX;
    let originZ = minZ;
    let rotY = 0;
    if (deg === 90) {
      originX = minX;
      originZ = minZ + w;
      rotY = Math.PI / 2;
    } else if (deg === 180) {
      originX = minX + w;
      originZ = minZ + d;
      rotY = Math.PI;
    } else if (deg === 270) {
      originX = minX + d;
      originZ = minZ;
      rotY = -Math.PI / 2;
    }

    return {
      wall,
      posCm: [originX, mod.elevationCm, originZ],
      rotY,
      aabbCm: {
        minX,
        maxX: minX + spanX,
        minY,
        maxY,
        minZ,
        maxZ: minZ + spanZ,
      },
    };
  }

  // Wall A (default)
  return {
    wall: 'A',
    posCm: [mod.xCm, mod.elevationCm, 0],
    rotY: 0,
    aabbCm: {
      minX: mod.xCm,
      maxX: mod.xCm + w,
      minY,
      maxY,
      minZ: 0,
      maxZ: effectiveD,
    },
  };
}

export function getModuleWorldAABB(
  mod: CabinetModule,
  wallWidthCm: number,
  sideWallWidthCm = 220
): WorldAABB3D {
  return getModuleWorldTransform(mod, wallWidthCm, sideWallWidthCm).aabbCm;
}

function getWallMountedOpeningTransform(
  wall: PerimeterWallId,
  xCm: number,
  widthCm: number,
  minY: number,
  maxY: number,
  clearanceD: number,
  wallWidthCm: number,
  sideWallWidthCm: number
): ModuleWorldTransform {
  if (wall === 'B') {
    return {
      wall: 'B',
      posCm: [wallWidthCm, 0, xCm],
      rotY: -Math.PI / 2,
      aabbCm: {
        minX: wallWidthCm - clearanceD,
        maxX: wallWidthCm,
        minY,
        maxY,
        minZ: xCm,
        maxZ: xCm + widthCm,
      },
    };
  }

  if (wall === 'C') {
    return {
      wall: 'C',
      posCm: [wallWidthCm - xCm, 0, sideWallWidthCm],
      rotY: Math.PI,
      aabbCm: {
        minX: wallWidthCm - xCm - widthCm,
        maxX: wallWidthCm - xCm,
        minY,
        maxY,
        minZ: sideWallWidthCm - clearanceD,
        maxZ: sideWallWidthCm,
      },
    };
  }

  if (wall === 'D') {
    return {
      wall: 'D',
      posCm: [0, 0, sideWallWidthCm - xCm],
      rotY: Math.PI / 2,
      aabbCm: {
        minX: 0,
        maxX: clearanceD,
        minY,
        maxY,
        minZ: sideWallWidthCm - xCm - widthCm,
        maxZ: sideWallWidthCm - xCm,
      },
    };
  }

  return {
    wall: 'A',
    posCm: [xCm, 0, 0],
    rotY: 0,
    aabbCm: {
      minX: xCm,
      maxX: xCm + widthCm,
      minY,
      maxY,
      minZ: 0,
      maxZ: clearanceD,
    },
  };
}

export function getRoomDoorWorldTransform(
  door: RoomDoor,
  wallWidthCm: number,
  sideWallWidthCm = 220
): ModuleWorldTransform {
  const clearanceD = door.swing.startsWith('in_')
    ? Math.min(75, Math.max(62, Math.round(door.widthCm * 0.8)))
    : 62;
  return getWallMountedOpeningTransform(
    door.wall,
    door.xCm,
    door.widthCm,
    0,
    door.heightCm,
    clearanceD,
    wallWidthCm,
    sideWallWidthCm
  );
}

export function getRoomDoorWorldAABB(
  door: RoomDoor,
  wallWidthCm: number,
  sideWallWidthCm = 220
): WorldAABB3D {
  return getRoomDoorWorldTransform(door, wallWidthCm, sideWallWidthCm).aabbCm;
}

export function getRoomWindowWorldTransform(
  win: RoomWindow,
  wallWidthCm: number,
  sideWallWidthCm = 220
): ModuleWorldTransform {
  const tf = getWallMountedOpeningTransform(
    win.wall,
    win.xCm,
    win.widthCm,
    win.sillHeightCm,
    win.sillHeightCm + win.heightCm,
    42,
    wallWidthCm,
    sideWallWidthCm
  );
  return {
    ...tf,
    posCm: [tf.posCm[0], win.sillHeightCm, tf.posCm[2]],
  };
}

export function getRoomWindowWorldAABB(
  win: RoomWindow,
  wallWidthCm: number,
  sideWallWidthCm = 220
): WorldAABB3D {
  return getRoomWindowWorldTransform(win, wallWidthCm, sideWallWidthCm).aabbCm;
}

export function boxesOverlap3D(
  a: WorldAABB3D,
  b: WorldAABB3D,
  epsilonCm = 0.2
): boolean {
  return (
    a.minX < b.maxX - epsilonCm &&
    a.maxX > b.minX + epsilonCm &&
    a.minY < b.maxY - epsilonCm &&
    a.maxY > b.minY + epsilonCm &&
    a.minZ < b.maxZ - epsilonCm &&
    a.maxZ > b.minZ + epsilonCm
  );
}

export function hasModuleCollision3D(
  modules: CabinetModule[],
  candidate: CabinetModule,
  wallWidthCm: number,
  sideWallWidthCm = 220,
  ignoreIds: Set<string> | string[] = [],
  roomDoors: RoomDoor[] = [],
  roomWindows: RoomWindow[] = []
): boolean {
  const ignore =
    ignoreIds instanceof Set ? ignoreIds : new Set<string>(ignoreIds);
  const candBox = getModuleWorldAABB(candidate, wallWidthCm, sideWallWidthCm);
  for (const other of modules) {
    if (other.id === candidate.id || ignore.has(other.id)) continue;
    const otherBox = getModuleWorldAABB(other, wallWidthCm, sideWallWidthCm);
    if (boxesOverlap3D(candBox, otherBox)) {
      return true;
    }
  }
  for (const door of roomDoors) {
    if (ignore.has(door.id)) continue;
    const doorBox = getRoomDoorWorldAABB(door, wallWidthCm, sideWallWidthCm);
    if (boxesOverlap3D(candBox, doorBox)) {
      return true;
    }
  }
  for (const win of roomWindows) {
    if (ignore.has(win.id)) continue;
    const winBox = getRoomWindowWorldAABB(win, wallWidthCm, sideWallWidthCm);
    if (boxesOverlap3D(candBox, winBox)) {
      return true;
    }
  }
  return false;
}

export function hasDoorCollision3D(
  modules: CabinetModule[],
  doors: RoomDoor[],
  candidateDoor: RoomDoor,
  wallWidthCm: number,
  sideWallWidthCm = 220,
  ignoreIds: Set<string> | string[] = [],
  roomWindows: RoomWindow[] = []
): boolean {
  const ignore =
    ignoreIds instanceof Set ? ignoreIds : new Set<string>(ignoreIds);
  const candBox = getRoomDoorWorldAABB(
    candidateDoor,
    wallWidthCm,
    sideWallWidthCm
  );
  for (const other of doors) {
    if (other.id === candidateDoor.id || ignore.has(other.id)) continue;
    const otherBox = getRoomDoorWorldAABB(other, wallWidthCm, sideWallWidthCm);
    if (boxesOverlap3D(candBox, otherBox)) {
      return true;
    }
  }
  for (const win of roomWindows) {
    if (ignore.has(win.id)) continue;
    const winBox = getRoomWindowWorldAABB(win, wallWidthCm, sideWallWidthCm);
    if (boxesOverlap3D(candBox, winBox)) {
      return true;
    }
  }
  for (const mod of modules) {
    if (ignore.has(mod.id)) continue;
    const modBox = getModuleWorldAABB(mod, wallWidthCm, sideWallWidthCm);
    if (boxesOverlap3D(candBox, modBox)) {
      return true;
    }
  }
  return false;
}

export function hasWindowCollision3D(
  modules: CabinetModule[],
  doors: RoomDoor[],
  windows: RoomWindow[],
  candidateWin: RoomWindow,
  wallWidthCm: number,
  sideWallWidthCm = 220,
  ignoreIds: Set<string> | string[] = []
): boolean {
  const ignore =
    ignoreIds instanceof Set ? ignoreIds : new Set<string>(ignoreIds);
  const candBox = getRoomWindowWorldAABB(
    candidateWin,
    wallWidthCm,
    sideWallWidthCm
  );
  for (const other of windows) {
    if (other.id === candidateWin.id || ignore.has(other.id)) continue;
    const otherBox = getRoomWindowWorldAABB(other, wallWidthCm, sideWallWidthCm);
    if (boxesOverlap3D(candBox, otherBox)) {
      return true;
    }
  }
  for (const door of doors) {
    if (ignore.has(door.id)) continue;
    const doorBox = getRoomDoorWorldAABB(door, wallWidthCm, sideWallWidthCm);
    if (boxesOverlap3D(candBox, doorBox)) {
      return true;
    }
  }
  for (const mod of modules) {
    if (ignore.has(mod.id)) continue;
    const modBox = getModuleWorldAABB(mod, wallWidthCm, sideWallWidthCm);
    if (boxesOverlap3D(candBox, modBox)) {
      return true;
    }
  }
  return false;
}

export function resolveCollisionFreeDoorX(
  modules: CabinetModule[],
  doors: RoomDoor[],
  candidateDoor: RoomDoor,
  wallWidthCm: number,
  sideWallWidthCm = 220,
  preferredXCm?: number,
  snapThresholdCm = 5,
  roomWindows: RoomWindow[] = []
): { xCm: number; snappedToCm: number | null } | null {
  const wallLimitCm = getWallLengthCm(
    candidateDoor.wall,
    wallWidthCm,
    sideWallWidthCm
  );
  const maxX = Math.max(0, wallLimitCm - candidateDoor.widthCm);
  if (candidateDoor.widthCm > wallLimitCm + 0.1) return null;

  const targetRawX = preferredXCm ?? candidateDoor.xCm;
  const clamped = clamp(Math.round(targetRawX), 0, maxX);

  const sameWallMods = modules.filter(
    (m) => getModuleWall(m) === candidateDoor.wall
  );
  const sameWallDoors = doors.filter(
    (d) => d.id !== candidateDoor.id && d.wall === candidateDoor.wall
  );
  const sameWallWindows = roomWindows.filter(
    (w) => w.wall === candidateDoor.wall
  );

  const snapCandidates: Array<{ x: number; guide: number }> = [
    { x: 0, guide: 0 },
    { x: maxX, guide: wallLimitCm },
  ];
  if (wallLimitCm >= candidateDoor.widthCm + 60) {
    snapCandidates.push({ x: 60, guide: 60 });
    snapCandidates.push({
      x: wallLimitCm - 60 - candidateDoor.widthCm,
      guide: wallLimitCm - 60,
    });
  }
  for (const b of sameWallMods) {
    snapCandidates.push({ x: b.xCm + b.widthCm, guide: b.xCm + b.widthCm });
    snapCandidates.push({ x: b.xCm - candidateDoor.widthCm, guide: b.xCm });
  }
  for (const d of sameWallDoors) {
    snapCandidates.push({ x: d.xCm + d.widthCm, guide: d.xCm + d.widthCm });
    snapCandidates.push({ x: d.xCm - candidateDoor.widthCm, guide: d.xCm });
  }
  for (const w of sameWallWindows) {
    snapCandidates.push({ x: w.xCm + w.widthCm, guide: w.xCm + w.widthCm });
    snapCandidates.push({ x: w.xCm - candidateDoor.widthCm, guide: w.xCm });
  }

  let testX = clamped;
  let snappedGuide: number | null = null;
  let bestSnapDist = snapThresholdCm + 1;

  for (const c of snapCandidates) {
    if (c.x < 0 || c.x > maxX) continue;
    const dist = Math.abs(clamped - c.x);
    if (dist <= snapThresholdCm && dist < bestSnapDist) {
      const probe = { ...candidateDoor, xCm: c.x };
      if (
        !hasDoorCollision3D(
          modules,
          doors,
          probe,
          wallWidthCm,
          sideWallWidthCm,
          [],
          roomWindows
        )
      ) {
        bestSnapDist = dist;
        testX = c.x;
        snappedGuide = c.guide;
      }
    }
  }

  if (
    !hasDoorCollision3D(
      modules,
      doors,
      { ...candidateDoor, xCm: testX },
      wallWidthCm,
      sideWallWidthCm,
      [],
      roomWindows
    )
  ) {
    return { xCm: testX, snappedToCm: snappedGuide };
  }

  const maxOffset = Math.ceil(maxX);
  for (let offset = 1; offset <= maxOffset; offset++) {
    for (const cx of [clamped - offset, clamped + offset]) {
      if (cx < 0 || cx > maxX) continue;
      if (
        !hasDoorCollision3D(
          modules,
          doors,
          { ...candidateDoor, xCm: cx },
          wallWidthCm,
          sideWallWidthCm,
          [],
          roomWindows
        )
      ) {
        return { xCm: cx, snappedToCm: null };
      }
    }
  }

  return null;
}

export function resolveCollisionFreeWindowX(
  modules: CabinetModule[],
  doors: RoomDoor[],
  windows: RoomWindow[],
  candidateWin: RoomWindow,
  wallWidthCm: number,
  sideWallWidthCm = 220,
  preferredXCm?: number,
  snapThresholdCm = 5
): { xCm: number; snappedToCm: number | null } | null {
  const wallLimitCm = getWallLengthCm(
    candidateWin.wall,
    wallWidthCm,
    sideWallWidthCm
  );
  const maxX = Math.max(0, wallLimitCm - candidateWin.widthCm);
  if (candidateWin.widthCm > wallLimitCm + 0.1) return null;

  const targetRawX = preferredXCm ?? candidateWin.xCm;
  const clamped = clamp(Math.round(targetRawX), 0, maxX);

  const sameWallMods = modules.filter(
    (m) => getModuleWall(m) === candidateWin.wall
  );
  const sameWallDoors = doors.filter((d) => d.wall === candidateWin.wall);
  const sameWallWindows = windows.filter(
    (w) => w.id !== candidateWin.id && w.wall === candidateWin.wall
  );

  const snapCandidates: Array<{ x: number; guide: number }> = [
    { x: 0, guide: 0 },
    { x: maxX, guide: wallLimitCm },
  ];
  if (wallLimitCm >= candidateWin.widthCm + 60) {
    snapCandidates.push({ x: 60, guide: 60 });
    snapCandidates.push({
      x: wallLimitCm - 60 - candidateWin.widthCm,
      guide: wallLimitCm - 60,
    });
  }
  for (const b of sameWallMods) {
    snapCandidates.push({ x: b.xCm + b.widthCm, guide: b.xCm + b.widthCm });
    snapCandidates.push({ x: b.xCm - candidateWin.widthCm, guide: b.xCm });
  }
  for (const d of sameWallDoors) {
    snapCandidates.push({ x: d.xCm + d.widthCm, guide: d.xCm + d.widthCm });
    snapCandidates.push({ x: d.xCm - candidateWin.widthCm, guide: d.xCm });
  }
  for (const w of sameWallWindows) {
    snapCandidates.push({ x: w.xCm + w.widthCm, guide: w.xCm + w.widthCm });
    snapCandidates.push({ x: w.xCm - candidateWin.widthCm, guide: w.xCm });
  }

  let testX = clamped;
  let snappedGuide: number | null = null;
  let bestSnapDist = snapThresholdCm + 1;

  for (const c of snapCandidates) {
    if (c.x < 0 || c.x > maxX) continue;
    const dist = Math.abs(clamped - c.x);
    if (dist <= snapThresholdCm && dist < bestSnapDist) {
      const probe = { ...candidateWin, xCm: c.x };
      if (
        !hasWindowCollision3D(
          modules,
          doors,
          windows,
          probe,
          wallWidthCm,
          sideWallWidthCm
        )
      ) {
        bestSnapDist = dist;
        testX = c.x;
        snappedGuide = c.guide;
      }
    }
  }

  if (
    !hasWindowCollision3D(
      modules,
      doors,
      windows,
      { ...candidateWin, xCm: testX },
      wallWidthCm,
      sideWallWidthCm
    )
  ) {
    return { xCm: testX, snappedToCm: snappedGuide };
  }

  const maxOffset = Math.ceil(maxX);
  for (let offset = 1; offset <= maxOffset; offset++) {
    for (const cx of [clamped - offset, clamped + offset]) {
      if (cx < 0 || cx > maxX) continue;
      if (
        !hasWindowCollision3D(
          modules,
          doors,
          windows,
          { ...candidateWin, xCm: cx },
          wallWidthCm,
          sideWallWidthCm
        )
      ) {
        return { xCm: cx, snappedToCm: null };
      }
    }
  }

  return null;
}

export function resolveCollisionFreeX(
  modules: CabinetModule[],
  candidate: CabinetModule,
  wallWidthCm: number,
  sideWallWidthCm = 220,
  preferredXCm?: number,
  snapThresholdCm = 6,
  roomDoors: RoomDoor[] = [],
  roomWindows: RoomWindow[] = []
): { xCm: number; snappedToCm: number | null } | null {
  const wall = getModuleWall(candidate);
  const wallLimitCm = getWallLengthCm(wall, wallWidthCm, sideWallWidthCm);
  const maxX = Math.max(0, wallLimitCm - candidate.widthCm);
  if (candidate.widthCm > wallLimitCm + 0.1) return null;

  const targetRawX = preferredXCm ?? candidate.xCm;
  const clamped = clamp(Math.round(targetRawX), 0, maxX);

  const sameWallNeighbors = modules.filter(
    (m) =>
      m.id !== candidate.id &&
      getModuleWall(m) === wall &&
      ((m.zone === 'wall') === (candidate.zone === 'wall') ||
        m.zone === 'tall' ||
        candidate.zone === 'tall')
  );
  const sameWallDoors = roomDoors.filter((d) => d.wall === wall);
  const sameWallWindows = roomWindows.filter((w) => w.wall === wall);

  // Snap candidates: wall ends, corner depth clearances (~60cm), neighbor, door & window flush edges
  const snapCandidates: Array<{ x: number; guide: number }> = [
    { x: 0, guide: 0 },
    { x: maxX, guide: wallLimitCm },
  ];
  if (wallLimitCm >= candidate.widthCm + 60) {
    snapCandidates.push({ x: 60, guide: 60 });
    snapCandidates.push({
      x: wallLimitCm - 60 - candidate.widthCm,
      guide: wallLimitCm - 60,
    });
  }
  for (const b of sameWallNeighbors) {
    snapCandidates.push({ x: b.xCm + b.widthCm, guide: b.xCm + b.widthCm });
    snapCandidates.push({ x: b.xCm - candidate.widthCm, guide: b.xCm });
  }
  for (const d of sameWallDoors) {
    snapCandidates.push({ x: d.xCm + d.widthCm, guide: d.xCm + d.widthCm });
    snapCandidates.push({ x: d.xCm - candidate.widthCm, guide: d.xCm });
  }
  for (const w of sameWallWindows) {
    snapCandidates.push({ x: w.xCm + w.widthCm, guide: w.xCm + w.widthCm });
    snapCandidates.push({ x: w.xCm - candidate.widthCm, guide: w.xCm });
  }

  let testX = clamped;
  let snappedGuide: number | null = null;
  let bestSnapDist = snapThresholdCm + 1;

  for (const c of snapCandidates) {
    if (c.x < 0 || c.x > maxX) continue;
    const dist = Math.abs(clamped - c.x);
    if (dist <= snapThresholdCm && dist < bestSnapDist) {
      const probe = { ...candidate, xCm: c.x };
      if (
        !hasModuleCollision3D(
          modules,
          probe,
          wallWidthCm,
          sideWallWidthCm,
          [],
          roomDoors,
          roomWindows
        )
      ) {
        bestSnapDist = dist;
        testX = c.x;
        snappedGuide = c.guide;
      }
    }
  }

  if (
    !hasModuleCollision3D(
      modules,
      { ...candidate, xCm: testX },
      wallWidthCm,
      sideWallWidthCm,
      [],
      roomDoors,
      roomWindows
    )
  ) {
    return { xCm: testX, snappedToCm: snappedGuide };
  }

  // Fallback: search outward in 1 cm steps from clamped for nearest collision-free x
  const maxOffset = Math.ceil(maxX);
  for (let offset = 1; offset <= maxOffset; offset++) {
    const candidatesToTry = [clamped - offset, clamped + offset];
    for (const cx of candidatesToTry) {
      if (cx < 0 || cx > maxX) continue;
      if (
        !hasModuleCollision3D(
          modules,
          { ...candidate, xCm: cx },
          wallWidthCm,
          sideWallWidthCm,
          [],
          roomDoors,
          roomWindows
        )
      ) {
        return { xCm: cx, snappedToCm: null };
      }
    }
  }

  return null;
}

export function resolveCollisionFreeIslandPos(
  modules: CabinetModule[],
  candidate: CabinetModule,
  wallWidthCm: number,
  sideWallWidthCm = 220,
  preferredXCm?: number,
  preferredZCm?: number,
  roomDoors: RoomDoor[] = [],
  roomWindows: RoomWindow[] = []
): { xCm: number; zCm: number } | null {
  const deg = candidate.islandRotationDeg ?? 0;
  const spanX = deg === 90 || deg === 270 ? candidate.depthCm : candidate.widthCm;
  const spanZ = deg === 90 || deg === 270 ? candidate.widthCm : candidate.depthCm;
  const maxX = Math.max(0, wallWidthCm - spanX);
  const maxZ = Math.max(0, sideWallWidthCm - spanZ);
  if (spanX > wallWidthCm + 0.1 || spanZ > sideWallWidthCm + 0.1) return null;

  const baseX = clamp(
    Math.round(preferredXCm ?? candidate.xCm),
    0,
    maxX
  );
  const baseZ = clamp(
    Math.round(
      preferredZCm ??
        candidate.zCm ??
        Math.round((sideWallWidthCm - spanZ) / 2)
    ),
    0,
    maxZ
  );

  const probe = (xCm: number, zCm: number) =>
    !hasModuleCollision3D(
      modules,
      { ...candidate, wall: 'island', xCm, zCm },
      wallWidthCm,
      sideWallWidthCm,
      [],
      roomDoors,
      roomWindows
    );

  if (probe(baseX, baseZ)) {
    return { xCm: baseX, zCm: baseZ };
  }

  // Coarse spiral search (step 5 cm) then fine search around center
  const maxRadius = Math.max(wallWidthCm, sideWallWidthCm);
  for (let r = 5; r <= maxRadius; r += 5) {
    for (let dx = -r; dx <= r; dx += 5) {
      for (const dz of [-r, r]) {
        const x = baseX + dx;
        const z = baseZ + dz;
        if (x >= 0 && x <= maxX && z >= 0 && z <= maxZ && probe(x, z)) {
          return { xCm: x, zCm: z };
        }
      }
    }
    for (let dz = -r + 5; dz <= r - 5; dz += 5) {
      for (const dx of [-r, r]) {
        const x = baseX + dx;
        const z = baseZ + dz;
        if (x >= 0 && x <= maxX && z >= 0 && z <= maxZ && probe(x, z)) {
          return { xCm: x, zCm: z };
        }
      }
    }
  }

  return null;
}

function sameRowAndWall(a: CabinetModule, b: CabinetModule): boolean {
  return (
    getModuleWall(a) === getModuleWall(b) &&
    (a.zone === 'wall') === (b.zone === 'wall')
  );
}

export function snapModulesInZone(
  modules: CabinetModule[],
  wallWidthCm: number,
  sideWallWidthCm = 220,
  roomShape: RoomShape = 'I',
  roomDoors: RoomDoor[] = [],
  roomWindows: RoomWindow[] = []
): CabinetModule[] {
  const placed: CabinetModule[] = [];
  const wallsOrder = getActiveWalls(roomShape);
  const allowedSet = new Set(wallsOrder);
  const activeDoors = roomDoors.filter((d) => allowedSet.has(d.wall));
  const activeWindows = roomWindows.filter((w) => allowedSet.has(w.wall));

  // Keep locked modules pinned first so unlocked neighbors snap around them
  for (const m of modules) {
    if (m.locked && allowedSet.has(getModuleWall(m))) {
      placed.push(m);
    }
  }

  const orderedWallIds: WallId[] = wallsOrder.filter((w) => w !== 'island');
  for (const wallId of orderedWallIds) {
    const limitCm = getWallLengthCm(wallId, wallWidthCm, sideWallWidthCm);
    const wallMods = modules.filter(
      (m) => !m.locked && getModuleWall(m) === wallId
    );
    const floorAndTall = wallMods
      .filter((m) => m.zone !== 'wall')
      .sort((a, b) => a.xCm - b.xCm);
    const wallOnly = wallMods
      .filter((m) => m.zone === 'wall')
      .sort((a, b) => a.xCm - b.xCm);

    for (const m of [...floorAndTall, ...wallOnly]) {
      let chosenX = m.xCm;
      const maxX = Math.max(0, limitCm - m.widthCm);
      let found = false;
      for (let x = 0; x <= maxX; x++) {
        if (
          !hasModuleCollision3D(
            placed,
            { ...m, xCm: x },
            wallWidthCm,
            sideWallWidthCm,
            [],
            activeDoors,
            activeWindows
          )
        ) {
          chosenX = x;
          found = true;
          break;
        }
      }
      if (!found) {
        const fallback = resolveCollisionFreeX(
          placed,
          m,
          wallWidthCm,
          sideWallWidthCm,
          m.xCm,
          0,
          activeDoors,
          activeWindows
        );
        chosenX = fallback ? fallback.xCm : Math.min(m.xCm, maxX);
      }
      placed.push({ ...m, xCm: chosenX });
    }
  }

  const placedIds = new Set(placed.map((p) => p.id));
  for (const m of modules) {
    if (placedIds.has(m.id)) continue;
    if (getModuleWall(m) === 'island') {
      const res = resolveCollisionFreeIslandPos(
        placed,
        m,
        wallWidthCm,
        sideWallWidthCm,
        m.xCm,
        m.zCm,
        activeDoors,
        activeWindows
      );
      placed.push(res ? { ...m, xCm: res.xCm, zCm: res.zCm } : m);
    } else {
      placed.push(m);
    }
  }

  const byId = new Map(placed.map((p) => [p.id, p]));
  return modules.map((m) => byId.get(m.id) ?? m);
}

export function updateModuleWithAutoSnap(
  modules: CabinetModule[],
  moduleId: string,
  patch: Partial<CabinetModule>,
  wallWidthCm: number,
  autoSnap: boolean,
  sideWallWidthCm = 220,
  roomDoors: RoomDoor[] = [],
  roomWindows: RoomWindow[] = []
): CabinetModule[] {
  const target = modules.find((m) => m.id === moduleId);
  if (!target) return modules;

  const updatedTarget: CabinetModule = { ...target, ...patch };
  const targetWall = getModuleWall(updatedTarget);
  const oldWidth = target.widthCm;
  const deltaW = updatedTarget.widthCm - oldWidth;

  let working = modules.map((m) => {
    if (m.id === moduleId) return updatedTarget;
    if (
      autoSnap &&
      !m.locked &&
      deltaW !== 0 &&
      patch.xCm === undefined &&
      patch.wall === undefined &&
      targetWall !== 'island' &&
      sameRowAndWall(m, target) &&
      m.xCm >= target.xCm + oldWidth - 0.5
    ) {
      const limitCm = getWallLengthCm(targetWall, wallWidthCm, sideWallWidthCm);
      return {
        ...m,
        xCm: Math.max(
          0,
          Math.min(Math.max(0, limitCm - m.widthCm), m.xCm + deltaW)
        ),
      };
    }
    return m;
  });

  // Ensure the edited module never collides in 3D after resize/move/wall change
  const others = working.filter((m) => m.id !== moduleId);
  if (targetWall === 'island') {
    const res = resolveCollisionFreeIslandPos(
      others,
      updatedTarget,
      wallWidthCm,
      sideWallWidthCm,
      updatedTarget.xCm,
      updatedTarget.zCm,
      roomDoors,
      roomWindows
    );
    if (!res) {
      return modules;
    }
    working = working.map((m) =>
      m.id === moduleId ? { ...m, xCm: res.xCm, zCm: res.zCm } : m
    );
  } else if (
    hasModuleCollision3D(
      others,
      updatedTarget,
      wallWidthCm,
      sideWallWidthCm,
      [],
      roomDoors,
      roomWindows
    )
  ) {
    const res = resolveCollisionFreeX(
      others,
      updatedTarget,
      wallWidthCm,
      sideWallWidthCm,
      updatedTarget.xCm,
      0,
      roomDoors,
      roomWindows
    );
    if (!res) {
      return modules;
    }
    working = working.map((m) =>
      m.id === moduleId ? { ...m, xCm: res.xCm } : m
    );
  }

  return working;
}

export function snapModuleToNeighbor(
  modules: CabinetModule[],
  moduleId: string,
  direction: 'left' | 'right',
  wallWidthCm: number,
  sideWallWidthCm = 220,
  roomDoors: RoomDoor[] = [],
  roomWindows: RoomWindow[] = []
): CabinetModule[] {
  const target = modules.find((m) => m.id === moduleId);
  if (!target || target.locked) return modules;

  const wall = getModuleWall(target);
  if (wall === 'island') return modules;
  const limitCm = getWallLengthCm(wall, wallWidthCm, sideWallWidthCm);

  const modBlockers = modules.filter(
    (m) =>
      m.id !== moduleId &&
      getModuleWall(m) === wall &&
      (sameRowAndWall(m, target) || m.zone === 'tall' || target.zone === 'tall')
  );
  const doorBlockers = roomDoors.filter((d) => d.wall === wall);
  const windowBlockers = roomWindows.filter(
    (w) =>
      w.wall === wall &&
      target.elevationCm + target.heightCm > w.sillHeightCm &&
      target.elevationCm < w.sillHeightCm + w.heightCm
  );

  let nextX = target.xCm;
  if (direction === 'left') {
    let bestLeftEdge = 0;
    for (const b of modBlockers) {
      const rightEdge = b.xCm + b.widthCm;
      if (rightEdge <= target.xCm + 0.5 && rightEdge > bestLeftEdge) {
        bestLeftEdge = rightEdge;
      }
    }
    for (const d of doorBlockers) {
      const rightEdge = d.xCm + d.widthCm;
      if (rightEdge <= target.xCm + 0.5 && rightEdge > bestLeftEdge) {
        bestLeftEdge = rightEdge;
      }
    }
    for (const w of windowBlockers) {
      const rightEdge = w.xCm + w.widthCm;
      if (rightEdge <= target.xCm + 0.5 && rightEdge > bestLeftEdge) {
        bestLeftEdge = rightEdge;
      }
    }
    nextX = bestLeftEdge;
  } else {
    let bestRightLimit = limitCm;
    const targetRight = target.xCm + target.widthCm;
    for (const b of modBlockers) {
      if (b.xCm >= targetRight - 0.5 && b.xCm < bestRightLimit) {
        bestRightLimit = b.xCm;
      }
    }
    for (const d of doorBlockers) {
      if (d.xCm >= targetRight - 0.5 && d.xCm < bestRightLimit) {
        bestRightLimit = d.xCm;
      }
    }
    for (const w of windowBlockers) {
      if (w.xCm >= targetRight - 0.5 && w.xCm < bestRightLimit) {
        bestRightLimit = w.xCm;
      }
    }
    nextX = Math.max(0, bestRightLimit - target.widthCm);
  }

  const res = resolveCollisionFreeX(
    modules,
    target,
    wallWidthCm,
    sideWallWidthCm,
    nextX,
    0,
    roomDoors,
    roomWindows
  );
  if (!res) return modules;
  return modules.map((m) => (m.id === moduleId ? { ...m, xCm: res.xCm } : m));
}

export function computeDraggedModuleX(
  modules: CabinetModule[],
  moduleId: string,
  rawXCm: number,
  wallLimitCm: number,
  snapThresholdCm = 6,
  roomWidthCm?: number,
  sideWallWidthCm?: number,
  roomDoors: RoomDoor[] = [],
  roomWindows: RoomWindow[] = []
): { xCm: number; snappedToCm: number | null } {
  const target = modules.find((m) => m.id === moduleId);
  if (!target) {
    return { xCm: Math.max(0, rawXCm), snappedToCm: null };
  }

  const targetWall = getModuleWall(target);
  const effectiveRoomW =
    roomWidthCm ??
    (targetWall === 'B' || targetWall === 'D'
      ? Math.max(wallLimitCm, ...modules.filter((m) => getModuleWall(m) === 'A' || getModuleWall(m) === 'C').map((m) => m.xCm + m.widthCm), 320)
      : wallLimitCm);
  const effectiveSideW =
    sideWallWidthCm ??
    (targetWall === 'B' || targetWall === 'D' ? wallLimitCm : 220);

  const res = resolveCollisionFreeX(
    modules,
    target,
    effectiveRoomW,
    effectiveSideW,
    rawXCm,
    snapThresholdCm,
    roomDoors,
    roomWindows
  );
  if (!res) {
    return { xCm: target.xCm, snappedToCm: null };
  }
  return res;
}

export interface FitRoomResult {
  ok: boolean;
  wallWidthCm: number;
  sideWallWidthCm: number;
  wallHeightCm: number;
  modules: CabinetModule[];
  doors: RoomDoor[];
  windows: RoomWindow[];
}

export function fitProjectToRoomBounds(params: {
  modules: CabinetModule[];
  doors: RoomDoor[];
  windows?: RoomWindow[];
  roomShape: RoomShape;
  wallWidthCm: number;
  sideWallWidthCm: number;
  wallHeightCm: number;
}): FitRoomResult {
  const inputWindows = params.windows ?? [];
  const activeWalls = new Set(getActiveWalls(params.roomShape));
  const perimeterSet = new Set<PerimeterWallId>(
    [...activeWalls].filter((w): w is PerimeterWallId => w !== 'island')
  );

  // Enforce ceiling clearance above tallest active module, door, or window
  let minRequiredHeight = 180;
  for (const m of params.modules) {
    if (!activeWalls.has(getModuleWall(m))) continue;
    minRequiredHeight = Math.max(minRequiredHeight, m.elevationCm + m.heightCm);
  }
  for (const d of params.doors) {
    if (!perimeterSet.has(d.wall)) continue;
    minRequiredHeight = Math.max(minRequiredHeight, d.heightCm);
  }
  for (const w of inputWindows) {
    if (!perimeterSet.has(w.wall)) continue;
    minRequiredHeight = Math.max(minRequiredHeight, w.sillHeightCm + w.heightCm);
  }
  const wallHeightCm = Math.max(params.wallHeightCm, minRequiredHeight);

  const placedDoors: RoomDoor[] = [];
  const placedWindows: RoomWindow[] = [];
  const placedMods: CabinetModule[] = [];
  const { wallWidthCm, sideWallWidthCm } = params;

  const activeMods = params.modules.filter((m) =>
    activeWalls.has(getModuleWall(m))
  );
  const activeDoors = params.doors.filter((d) => perimeterSet.has(d.wall));
  const activeWindows = inputWindows.filter((w) => perimeterSet.has(w.wall));

  const fail = (): FitRoomResult => ({
    ok: false,
    wallWidthCm,
    sideWallWidthCm,
    wallHeightCm,
    modules: params.modules,
    doors: params.doors,
    windows: inputWindows,
  });

  // Place perimeter doors first, shifting inward cleanly if wall shrunk
  for (const d of activeDoors) {
    const limit = getWallLengthCm(d.wall, wallWidthCm, sideWallWidthCm);
    const clampedX = Math.max(0, Math.min(limit - d.widthCm, d.xCm));
    const res = resolveCollisionFreeDoorX(
      [],
      placedDoors,
      d,
      wallWidthCm,
      sideWallWidthCm,
      clampedX,
      0,
      placedWindows
    );
    if (!res) return fail();
    placedDoors.push({ ...d, xCm: res.xCm });
  }

  // Place perimeter windows
  for (const w of activeWindows) {
    const limit = getWallLengthCm(w.wall, wallWidthCm, sideWallWidthCm);
    const clampedX = Math.max(0, Math.min(limit - w.widthCm, w.xCm));
    const res = resolveCollisionFreeWindowX(
      [],
      placedDoors,
      placedWindows,
      w,
      wallWidthCm,
      sideWallWidthCm,
      clampedX,
      0
    );
    if (!res) return fail();
    placedWindows.push({ ...w, xCm: res.xCm });
  }

  // Place perimeter modules cleanly, checking 3D collision against doors, windows & modules
  const perimeterMods = activeMods
    .filter((m) => getModuleWall(m) !== 'island')
    .sort((a, b) => a.xCm - b.xCm);
  for (const m of perimeterMods) {
    const wall = getModuleWall(m);
    const limit = getWallLengthCm(wall, wallWidthCm, sideWallWidthCm);
    const clampedX = Math.max(0, Math.min(limit - m.widthCm, m.xCm));
    const res = resolveCollisionFreeX(
      placedMods,
      m,
      wallWidthCm,
      sideWallWidthCm,
      clampedX,
      0,
      placedDoors,
      placedWindows
    );
    if (!res) return fail();
    placedMods.push({ ...m, xCm: res.xCm });
  }

  // Place islands inside the resized room without colliding with perimeter items
  for (const m of activeMods.filter((x) => getModuleWall(x) === 'island')) {
    const res = resolveCollisionFreeIslandPos(
      placedMods,
      m,
      wallWidthCm,
      sideWallWidthCm,
      m.xCm,
      m.zCm,
      placedDoors,
      placedWindows
    );
    if (!res) return fail();
    placedMods.push({ ...m, xCm: res.xCm, zCm: res.zCm });
  }

  const modById = new Map(placedMods.map((m) => [m.id, m]));
  const doorById = new Map(placedDoors.map((d) => [d.id, d]));
  const winById = new Map(placedWindows.map((w) => [w.id, w]));

  return {
    ok: true,
    wallWidthCm,
    sideWallWidthCm,
    wallHeightCm,
    modules: params.modules.map((m) => modById.get(m.id) ?? m),
    doors: params.doors.map((d) => doorById.get(d.id) ?? d),
    windows: inputWindows.map((w) => winById.get(w.id) ?? w),
  };
}
