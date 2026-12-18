import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ROOM_DOOR,
  DEFAULT_ROOM_WINDOW,
  MODULE_TEMPLATES,
  createInitialDemoProjects,
  instantiateTemplate,
} from '../../data/presets';
import type {
  CutPart,
  PlacedRect,
  RoomDoor,
  RoomWindow,
} from '../../types/furniture';
import {
  boxesOverlap3D,
  buildCabinet3DGeometry,
  computeDraggedModuleX,
  fitProjectToRoomBounds,
  getModuleWall,
  getModuleWorldAABB,
  resolveCollisionFreeDoorX,
  resolveCollisionFreeX,
  snapModuleToNeighbor,
  snapModulesInZone,
  updateModuleWithAutoSnap,
} from '../cabinet3d';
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
    expect(res.hardware.hinges).toBeGreaterThan(8);
    expect(res.hardware.drawerSlides).toBe(6); // 3 + 2 + 1
    expect(res.hardware.pistons).toBe(4); // m_ust_kalkar has 2 lift_up flaps -> 4 pistons
    expect(res.hardware.handles).toBeGreaterThan(10);
    expect(res.hardware.legs).toBe(5 * 4 + 3); // 4 floor (4 each) + 1 tall (4) + 1 curved (3) = 23
    expect(res.hardware.countertopMeters).toBeCloseTo(3.0, 2); // 60 + 80 + 80 + 45 + 35 = 300 cm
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

  it('buildCabinet3DGeometry respects doorGapMm, shelves, drawers, sink rails, and plinth', () => {
    const doubleDoorMod = kitchen.modules.find(
      (m) => m.doorCount === 2 && !m.isSink && m.doorStyle !== 'lift_up'
    )!;
    const geom3 = buildCabinet3DGeometry(doubleDoorMod, {
      ...kitchen.settings,
      doorGapMm: 3,
    });
    const geom8 = buildCabinet3DGeometry(doubleDoorMod, {
      ...kitchen.settings,
      doorGapMm: 8,
    });
    expect(geom3.doors.length).toBe(2);
    expect(geom3.doors[0].size[0]).toBeGreaterThan(geom8.doors[0].size[0]);
    expect(geom3.doors[0].size[0] - geom8.doors[0].size[0]).toBeCloseTo(0.005, 4);

    // Sink module uses 2 top rails instead of solid top panel
    const sinkMod = kitchen.modules.find((m) => m.isSink)!;
    const sinkGeom = buildCabinet3DGeometry(sinkMod, kitchen.settings);
    const railCount = sinkGeom.staticParts.filter((p) =>
      p.id.startsWith('top_rail_')
    ).length;
    expect(railCount).toBe(2);
    expect(sinkGeom.staticParts.some((p) => p.id === 'plinth')).toBe(true);

    // Drawer module builds front klapa + 4 interior box parts per drawer
    const drawerMod = kitchen.modules.find((m) => m.drawerCount === 3)!;
    const drawerGeom = buildCabinet3DGeometry(drawerMod, kitchen.settings);
    expect(drawerGeom.drawers.length).toBe(3);
    expect(drawerGeom.drawers[0].boxParts.length).toBe(4);
  });

  it('magnetic snap functions align cabinets flush without overlap and shift neighbors on resize', () => {
    // Spread modules apart with gaps and verify snapModulesInZone makes them flush
    const gapped = kitchen.modules.map((m, idx) => ({
      ...m,
      xCm: m.xCm + idx * 15,
    }));
    const snapped = snapModulesInZone(gapped, kitchen.wallWidthCm);
    const floorRow = snapped
      .filter((m) => m.zone !== 'wall')
      .sort((a, b) => a.xCm - b.xCm);
    let cursor = 0;
    for (const m of floorRow) {
      expect(m.xCm).toBe(cursor);
      cursor += m.widthCm;
    }

    // Resizing a floor cabinet with autoSnap shifts modules to its right by deltaW
    const secondFloor = floorRow[1];
    const thirdFloor = floorRow[2];
    const resized = updateModuleWithAutoSnap(
      snapped,
      secondFloor.id,
      { widthCm: secondFloor.widthCm + 20 },
      kitchen.wallWidthCm,
      true
    );
    const updatedThird = resized.find((m) => m.id === thirdFloor.id)!;
    expect(updatedThird.xCm).toBe(thirdFloor.xCm + 20);

    // snapModuleToNeighbor pulls a shifted module flush to its left neighbor
    const shiftedBack = resized.map((m) =>
      m.id === updatedThird.id ? { ...m, xCm: m.xCm + 25 } : m
    );
    const snappedLeft = snapModuleToNeighbor(
      shiftedBack,
      updatedThird.id,
      'left',
      kitchen.wallWidthCm
    );
    const finalThird = snappedLeft.find((m) => m.id === updatedThird.id)!;
    const finalSecond = snappedLeft.find((m) => m.id === secondFloor.id)!;
    expect(finalThird.xCm).toBe(finalSecond.xCm + finalSecond.widthCm);
  });

  it('standalone appliances produce zero wood cut parts while dishwashers keep countertop length', () => {
    const hoodTpl = MODULE_TEMPLATES.find((t) => t.id === 'm_davlumbaz')!;
    const fridgeTpl = MODULE_TEMPLATES.find((t) => t.id === 'm_buzdolabi')!;
    const dwTpl = MODULE_TEMPLATES.find((t) => t.id === 'm_bulasik')!;

    const appProject = {
      ...kitchen,
      modules: [
        instantiateTemplate(hoodTpl, 0, 'a1', 'A'),
        instantiateTemplate(fridgeTpl, 80, 'a2', 'A'),
        instantiateTemplate(dwTpl, 155, 'a3', 'A'),
      ],
    };
    const cut = generateCutlist(appProject);
    expect(cut.parts).toEqual([]);
    expect(cut.totalPieceCount).toBe(0);
    expect(cut.hardware.countertopMeters).toBeCloseTo(0.6, 2);
  });

  it('supports verticalDividers, lift_up piston doors, and curved end modules', () => {
    const customTpl = MODULE_TEMPLATES.find((t) => t.id === 'm_ozel_kasa')!;
    const liftTpl = MODULE_TEMPLATES.find((t) => t.id === 'm_ust_kalkar')!;
    const curvedTpl = MODULE_TEMPLATES.find((t) => t.id === 'm_kavis_alt')!;

    const customMod = instantiateTemplate(customTpl, 0, 'c1', 'A');
    const liftMod = instantiateTemplate(liftTpl, 80, 'c2', 'A');
    const curvedMod = instantiateTemplate(curvedTpl, 160, 'c3', 'A');

    const proj = {
      ...kitchen,
      modules: [customMod, liftMod, curvedMod],
    };
    const cut = generateCutlist(proj);
    expect(cut.parts.some((p) => p.partName === 'İç Dikey Bölme')).toBe(true);
    expect(cut.parts.some((p) => p.partName === 'Kalkar Kapak (Pistonlu)')).toBe(
      true
    );
    expect(cut.parts.some((p) => p.partName === 'Kavisli Oval Kapak')).toBe(
      true
    );
    expect(cut.hardware.pistons).toBe(4);

    const gCustom = buildCabinet3DGeometry(customMod, kitchen.settings);
    expect(gCustom.staticParts.some((p) => p.id === 'divider_0')).toBe(true);

    const gLift = buildCabinet3DGeometry(liftMod, kitchen.settings);
    expect(gLift.doors[0].openAxis).toBe('x');

    const gCurved = buildCabinet3DGeometry(curvedMod, kitchen.settings);
    expect(gCurved.isCurvedEnd).toBe(true);
  });

  it('supports independent L-room Wall A/B snapping and computeDraggedModuleX magnetic snap', () => {
    const lKitchen = demoProjects[1]; // L Köşe Mutfak — 320×220
    expect(lKitchen.roomShape).toBe('L');

    const snapped = snapModulesInZone(
      lKitchen.modules,
      lKitchen.wallWidthCm,
      lKitchen.sideWallWidthCm,
      'L'
    );
    const wallBFloor = snapped
      .filter((m) => getModuleWall(m) === 'B' && m.zone !== 'wall')
      .sort((a, b) => a.xCm - b.xCm);
    // Wall A has a corner cabinet touching 315..320cm, so Wall B clears 60cm corner
    expect(wallBFloor[0].xCm).toBe(60);

    // Dragging a module within 6cm of neighbor snaps flush
    const secondWallA = snapped.find((m) => m.id.includes('_l2'))!;
    const dragSnap = computeDraggedModuleX(
      snapped,
      secondWallA.id,
      78, // neighbor ends at 75cm, within 6cm threshold
      lKitchen.wallWidthCm,
      6
    );
    expect(dragSnap.xCm).toBe(75);
    expect(dragSnap.snappedToCm).toBe(75);
  });

  it('fason workshop costing computes cutting/banding labor, transport, and profit margin', () => {
    const cut = generateCutlist(kitchen);
    const plan = optimizeCuttingPlan(cut.parts, kitchen.settings);
    const cost = calculateProjectCost(kitchen, cut, plan);

    expect(cost.fasonSubtotal).toBeGreaterThan(0);
    expect(cost.profitAmount).toBeGreaterThan(0);
    expect(cost.categories.some((c) => c.key === 'fason')).toBe(true);
    expect(cost.categories.some((c) => c.key === 'kar')).toBe(true);
  });

  it('Ankastre Fırın Boy keeps oven niche completely open with no black static box or full-height blocker doors', () => {
    const ovenTall = kitchen.modules.find((m) =>
      m.templateId.includes('ankastre')
    )!;
    expect(ovenTall).toBeDefined();

    const geom = buildCabinet3DGeometry(ovenTall, kitchen.settings);
    expect(geom.ovenNiche).toBeDefined();
    expect(geom.ovenNiche!.heightM).toBeCloseTo(0.6, 2);
    expect(geom.staticParts.some((p) => p.id === 'appliance_oven')).toBe(false);

    const backPanel = geom.staticParts.find((p) => p.id === 'back_panel')!;
    expect(backPanel.explodeDir[2]).toBeGreaterThanOrEqual(-0.05);

    // Doors start strictly above the open oven niche (~1.32m), never covering it
    const nicheTopM = geom.ovenNiche!.centerY + geom.ovenNiche!.heightM / 2;
    for (const door of geom.doors) {
      const doorBottomM = door.pivotPos[1] - door.size[1] / 2;
      expect(doorBottomM).toBeGreaterThanOrEqual(nicheTopM - 0.01);
    }

    // Cutlist splits oven shelves and upper doors
    const cut = generateCutlist({ ...kitchen, modules: [ovenTall] });
    expect(cut.parts.some((p) => p.partName === 'Fırın Ara Tabla (Sabit)')).toBe(
      true
    );
    const doorPart = cut.parts.find((p) => p.materialGroup === 'kapak' && p.partName.startsWith('Kapak'));
    expect(doorPart).toBeDefined();
    expect(doorPart!.heightMm).toBeLessThan(900);
  });

  it('enforces zero 3D AABB overlap across 4-wall Oda room, island, drags, and full walls', () => {
    const odaProject = demoProjects.find((p) => p.roomShape === 'O')!;
    expect(odaProject).toBeDefined();
    const roomW = odaProject.wallWidthCm;
    const sideW = odaProject.sideWallWidthCm ?? 300;

    // No two modules overlap in 3D space inside the demo 4-wall + island room
    for (let i = 0; i < odaProject.modules.length; i++) {
      for (let j = i + 1; j < odaProject.modules.length; j++) {
        const a = getModuleWorldAABB(odaProject.modules[i], roomW, sideW);
        const b = getModuleWorldAABB(odaProject.modules[j], roomW, sideW);
        expect(boxesOverlap3D(a, b)).toBe(false);
      }
    }

    // Dragging Wall A #2 (x=60, w=60) right into #3 (x=120, w=80) cannot overlap
    const wallAMod2 = odaProject.modules.find((m) => m.id.includes('_o2'))!;
    const dragIntoNeighbor = computeDraggedModuleX(
      odaProject.modules,
      wallAMod2.id,
      140,
      roomW,
      6,
      roomW,
      sideW
    );
    const probedA = getModuleWorldAABB(
      { ...wallAMod2, xCm: dragIntoNeighbor.xCm },
      roomW,
      sideW
    );
    const neighbor3 = getModuleWorldAABB(
      odaProject.modules.find((m) => m.id.includes('_o3'))!,
      roomW,
      sideW
    );
    expect(boxesOverlap3D(probedA, neighbor3)).toBe(false);

    // Dragging Wall B dishwasher (x=60) into Wall A corner cabinet (0..60) is blocked at >=60
    const wallBMod = odaProject.modules.find((m) => m.id.includes('_o9'))!;
    const dragCorner = resolveCollisionFreeX(
      odaProject.modules,
      wallBMod,
      roomW,
      sideW,
      10,
      6
    );
    expect(dragCorner).not.toBeNull();
    expect(dragCorner!.xCm).toBeGreaterThanOrEqual(60);

    // Full wall rejects adding another 60cm floor cabinet on Wall A
    const extraTpl = MODULE_TEMPLATES.find((t) => t.id === 'm_alt_3c')!;
    const fullProbe = instantiateTemplate(extraTpl, 0, 'full', 'A');
    const fullAttempt = resolveCollisionFreeX(
      odaProject.modules,
      fullProbe,
      roomW,
      sideW,
      0,
      0
    );
    expect(fullAttempt).toBeNull();
  });

  it('prevents door-cabinet 3D collisions, keeps cutlist untouched, and safely bounds room shrinking', () => {
    const modTpl = MODULE_TEMPLATES.find((t) => t.id === 'm_alt_3c')!;
    const wallDoor: RoomDoor = {
      id: 'd_test',
      ...DEFAULT_ROOM_DOOR,
      wall: 'A',
      xCm: 0,
      widthCm: 90,
      heightCm: 210,
      swing: 'in_left',
    };

    // Trying to place a 60cm cabinet inside the 0..90cm doorway shifts it past 90cm
    const modProbe = instantiateTemplate(modTpl, 0, 'door_mod', 'A');
    const modPlacement = resolveCollisionFreeX(
      [],
      modProbe,
      260,
      220,
      20,
      6,
      [wallDoor]
    );
    expect(modPlacement).not.toBeNull();
    expect(modPlacement!.xCm).toBeGreaterThanOrEqual(90);

    // Full wall packed with cabinets rejects placing a 90cm door on Wall A
    const odaProject = demoProjects.find((p) => p.roomShape === 'O')!;
    const fullWallDoor = resolveCollisionFreeDoorX(
      odaProject.modules,
      odaProject.doors ?? [],
      wallDoor,
      odaProject.wallWidthCm,
      odaProject.sideWallWidthCm ?? 300,
      0,
      0
    );
    expect(fullWallDoor).toBeNull();

    // Doors are architectural (not included in wood cutlist)
    const cutWithoutDoor = generateCutlist({ ...kitchen, doors: [] });
    const cutWithDoor = generateCutlist({ ...kitchen, doors: [wallDoor] });
    expect(cutWithDoor.totalPieceCount).toBe(cutWithoutDoor.totalPieceCount);

    // Shrinking room width with slack shifts edge items safely inward; packed width returns ok=false
    const roomMod1 = instantiateTemplate(modTpl, 0, 'rm1', 'A');
    const roomMod2 = instantiateTemplate(modTpl, 220, 'rm2', 'A'); // at 220..280
    const shrinkFit = fitProjectToRoomBounds({
      modules: [roomMod1, roomMod2],
      doors: [],
      roomShape: 'I',
      wallWidthCm: 240,
      sideWallWidthCm: 220,
      wallHeightCm: 260,
    });
    expect(shrinkFit.ok).toBe(true);
    expect(shrinkFit.modules[1].xCm + shrinkFit.modules[1].widthCm).toBeLessThanOrEqual(240);
    expect(
      boxesOverlap3D(
        getModuleWorldAABB(shrinkFit.modules[0], 240, 220),
        getModuleWorldAABB(shrinkFit.modules[1], 240, 220)
      )
    ).toBe(false);

    // Shrinking below minimum combined width (120cm) fails safely
    const overShrink = fitProjectToRoomBounds({
      modules: [roomMod1, roomMod2],
      doors: [],
      roomShape: 'I',
      wallWidthCm: 100,
      sideWallWidthCm: 220,
      wallHeightCm: 260,
    });
    expect(overShrink.ok).toBe(false);
  });

  it('allows floor cabinets under a RoomWindow while blocking upper/tall overlaps and skipping cutlist', () => {
    const floorTpl = MODULE_TEMPLATES.find((t) => t.id === 'm_alt_2k')!;
    const wallTpl = MODULE_TEMPLATES.find((t) => t.id === 'm_ust_2k')!;
    const tallTpl = MODULE_TEMPLATES.find((t) => t.id === 'm_boy')!;

    const win: RoomWindow = {
      id: 'w_test',
      ...DEFAULT_ROOM_WINDOW,
      wall: 'A',
      xCm: 0,
      widthCm: 120,
      heightCm: 110,
      sillHeightCm: 95,
    };

    // Floor cabinet (elevation 10 + height 72 = 82cm < 95cm sill) fits cleanly at x=0 under window
    const floorProbe = instantiateTemplate(floorTpl, 0, 'wf', 'A');
    const floorRes = resolveCollisionFreeX(
      [],
      floorProbe,
      300,
      220,
      0,
      0,
      [],
      [win]
    );
    expect(floorRes).not.toBeNull();
    expect(floorRes!.xCm).toBe(0);

    // Wall cabinet (elevation 142..218) overlaps window (95..205), so it shifts past x >= 120
    const wallProbe = instantiateTemplate(wallTpl, 0, 'ww', 'A');
    const wallRes = resolveCollisionFreeX(
      [],
      wallProbe,
      300,
      220,
      10,
      0,
      [],
      [win]
    );
    expect(wallRes).not.toBeNull();
    expect(wallRes!.xCm).toBeGreaterThanOrEqual(120);

    // Tall cabinet (10..218) also shifts past x >= 120
    const tallProbe = instantiateTemplate(tallTpl, 0, 'wt', 'A');
    const tallRes = resolveCollisionFreeX(
      [],
      tallProbe,
      300,
      220,
      0,
      0,
      [],
      [win]
    );
    expect(tallRes).not.toBeNull();
    expect(tallRes!.xCm).toBeGreaterThanOrEqual(120);

    // Windows are architectural and do not alter wood cutlist
    const cutBase = generateCutlist({ ...kitchen, windows: [] });
    const cutWithWin = generateCutlist({ ...kitchen, windows: [win] });
    expect(cutWithWin.totalPieceCount).toBe(cutBase.totalPieceCount);
  });

  it('supports handleless cabinets and custom handle orientation/position in 3D and cutlist', () => {
    const floorTpl = MODULE_TEMPLATES.find((t) => t.id === 'm_alt_2k')!;
    const handlelessMod = {
      ...instantiateTemplate(floorTpl, 0, 'hl', 'A'),
      handleStyle: 'handleless' as const,
    };

    const gHandleless = buildCabinet3DGeometry(handlelessMod, kitchen.settings);
    expect(gHandleless.doors.length).toBe(2);
    expect(gHandleless.doors[0].handleSize).toEqual([0, 0, 0]);

    const cutHandleless = generateCutlist({
      ...kitchen,
      modules: [handlelessMod],
    });
    expect(cutHandleless.hardware.handles).toBe(0);

    const customHandleMod = {
      ...instantiateTemplate(floorTpl, 0, 'ch', 'A'),
      handleStyle: 'bar_modern' as const,
      handleOrientation: 'horizontal' as const,
      handlePosition: 'middle' as const,
    };
    const gCustom = buildCabinet3DGeometry(customHandleMod, kitchen.settings);
    expect(gCustom.doors[0].handleSize[0]).toBeGreaterThan(
      gCustom.doors[0].handleSize[1]
    );
    expect(gCustom.doors[0].handleOffset[1]).toBe(0);
  });

  it('preserves locked module position during snapModulesInZone and neighbor resize', () => {
    const tpl = MODULE_TEMPLATES.find((t) => t.id === 'm_alt_1k')!;
    const leftMod = instantiateTemplate(tpl, 0, 'lk1', 'A'); // 0..45
    const lockedMod = {
      ...instantiateTemplate(tpl, 120, 'lk2', 'A'), // 120..165 locked at 120
      locked: true,
    };

    const snapped = snapModulesInZone([leftMod, lockedMod], 300);
    const lockedAfterSnap = snapped.find((m) => m.id === lockedMod.id)!;
    expect(lockedAfterSnap.xCm).toBe(120);

    const resized = updateModuleWithAutoSnap(
      snapped,
      leftMod.id,
      { widthCm: 65 },
      300,
      true
    );
    const lockedAfterResize = resized.find((m) => m.id === lockedMod.id)!;
    expect(lockedAfterResize.xCm).toBe(120);
  });

  it('calculates m² kapak cost modes (Membran/Akrilik/Lake) and custom minifix/shelfPin prices', () => {
    const cut = generateCutlist(kitchen);
    const plan = optimizeCuttingPlan(cut.parts, kitchen.settings);

    const baseCost = calculateProjectCost(kitchen, cut, plan);

    const lakeProj = {
      ...kitchen,
      pricing: {
        ...kitchen.pricing,
        kapakCostMode: 'm2_lake' as const,
        kapakM2Price: 3600,
        minifixPrice: 25,
        shelfPinPrice: 10,
      },
    };
    const lakeCost = calculateProjectCost(lakeProj, cut, plan);
    const fasonCat = lakeCost.categories.find((c) => c.key === 'fason')!;
    const ahsapCat = lakeCost.categories.find((c) => c.key === 'ahsap')!;
    const nonKapakSheets =
      plan.byMaterial.govde.sheetCount + plan.byMaterial.arkalik.sheetCount;

    expect(fasonCat.detail).toContain(`${nonKapakSheets} plaka kesim`);
    expect(ahsapCat.detail).toContain('Lake m²');
    expect(lakeCost.grandTotal).not.toBe(baseCost.grandTotal);
  });
});
