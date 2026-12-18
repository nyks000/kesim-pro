import { CATEGORY_MAP } from '../data/presets';
import type {
  CutPart,
  CutlistResult,
  EdgeBanding,
  HardwareSummary,
  Project,
} from '../types/furniture';

function edgeBandPerimeterMm(
  widthMm: number,
  heightMm: number,
  edge: EdgeBanding
): number {
  let len = 0;
  if (edge.top) len += widthMm;
  if (edge.bottom) len += widthMm;
  if (edge.left) len += heightMm;
  if (edge.right) len += heightMm;
  return len;
}

export function generateCutlist(project: Project): CutlistResult {
  const { settings, modules, category } = project;
  const T = Math.max(8, settings.boardThicknessMm);
  const BT = Math.max(3, settings.backThicknessMm);
  const gap = Math.max(1, settings.doorGapMm);
  const plinthMm = Math.max(0, settings.plinthHeightCm * 10);

  const parts: CutPart[] = [];
  const hardware: HardwareSummary = {
    hinges: 0,
    drawerSlides: 0,
    handles: 0,
    pistons: 0,
    legs: 0,
    shelfPins: 0,
    minifixSets: 0,
    countertopMeters: 0,
  };

  let codeSeq = 1;
  const nextCode = (prefix: string) => `${prefix}${codeSeq++}`;

  for (const mod of modules) {
    // Non-cutlist standalone 3D appliances (hood, fridge, dishwasher)
    if (mod.standaloneAppliance) {
      if (
        mod.standaloneAppliance === 'dishwasher' &&
        CATEGORY_MAP[category].hasCountertop
      ) {
        hardware.countertopMeters += mod.widthCm / 100;
      }
      continue;
    }

    const W = Math.max(150, Math.round(mod.widthCm * 10));
    const H = Math.max(200, Math.round(mod.heightCm * 10));
    const D = Math.max(150, Math.round(mod.depthCm * 10));
    const innerW = Math.max(80, W - 2 * T);
    const divCount = Math.max(0, Math.min(2, mod.verticalDividers ?? 0));
    const doorStyle = mod.doorStyle ?? 'standard';
    const effectiveDoorCount = doorStyle === 'open' ? 0 : mod.doorCount;

    // Special CNC quarter-circle curved end module
    if (mod.isCurvedEnd) {
      parts.push({
        id: `${mod.id}_yan_arka`,
        code: nextCode('G'),
        moduleId: mod.id,
        moduleLabel: mod.label,
        partName: 'Yan Dikme (Kavisli Arka)',
        materialGroup: 'govde',
        thicknessMm: T,
        widthMm: D,
        heightMm: H,
        qty: 1,
        edgeBand: { top: true, bottom: true, left: true, right: false },
        canRotate: true,
      });

      parts.push({
        id: `${mod.id}_kavis_tabla`,
        code: nextCode('G'),
        moduleId: mod.id,
        moduleLabel: mod.label,
        partName: 'Kavisli Alt/Üst Tabla (CNC)',
        materialGroup: 'govde',
        thicknessMm: T,
        widthMm: W,
        heightMm: D,
        qty: 2,
        edgeBand: { top: true, bottom: false, left: false, right: true },
        canRotate: true,
      });

      if (mod.shelfCount > 0) {
        parts.push({
          id: `${mod.id}_kavis_raf`,
          code: nextCode('G'),
          moduleId: mod.id,
          moduleLabel: mod.label,
          partName: 'Kavisli İç Raf (CNC)',
          materialGroup: 'govde',
          thicknessMm: T,
          widthMm: Math.max(80, W - T),
          heightMm: Math.max(80, D - 20),
          qty: mod.shelfCount,
          edgeBand: { top: true, bottom: false, left: false, right: true },
          canRotate: true,
        });
        hardware.shelfPins += mod.shelfCount * 4;
      }

      if (effectiveDoorCount > 0) {
        const arcLen = Math.round(Math.PI * 0.5 * W);
        parts.push({
          id: `${mod.id}_kavis_kapak`,
          code: nextCode('K'),
          moduleId: mod.id,
          moduleLabel: mod.label,
          partName: 'Kavisli Oval Kapak',
          materialGroup: 'kapak',
          thicknessMm: T,
          widthMm: Math.max(150, arcLen),
          heightMm: Math.max(140, H - gap),
          qty: 1,
          edgeBand: { top: true, bottom: true, left: true, right: true },
          canRotate: false,
        });
        const hingesPerDoor = H >= 1400 ? 4 : H >= 900 ? 3 : 2;
        hardware.hinges += hingesPerDoor;
        if (mod.handleStyle !== 'handleless') {
          hardware.handles += 1;
        }
      }

      if (mod.zone === 'floor' || mod.zone === 'tall') {
        hardware.legs += 3;
      }
      hardware.minifixSets += 6;
      if (CATEGORY_MAP[category].hasCountertop && mod.zone === 'floor') {
        hardware.countertopMeters += mod.widthCm / 100;
      }
      continue;
    }

    // 1. Yan dikmeler (2 adet)
    parts.push({
      id: `${mod.id}_yan`,
      code: nextCode('G'),
      moduleId: mod.id,
      moduleLabel: mod.label,
      partName: 'Yan Dikme',
      materialGroup: 'govde',
      thicknessMm: T,
      widthMm: D,
      heightMm: H,
      qty: 2,
      edgeBand: { top: true, bottom: true, left: true, right: false },
      canRotate: true,
    });

    // 2. Alt & Üst tabla
    const isTallOvenNiche =
      Boolean(mod.isAppliance) &&
      H >= 1200 &&
      (mod.drawerCount > 0 ||
        mod.templateId.includes('ankastre') ||
        mod.label.toLowerCase().includes('fırın'));

    if (mod.isSink) {
      parts.push({
        id: `${mod.id}_alt`,
        code: nextCode('G'),
        moduleId: mod.id,
        moduleLabel: mod.label,
        partName: 'Alt Tabla',
        materialGroup: 'govde',
        thicknessMm: T,
        widthMm: innerW,
        heightMm: D,
        qty: 1,
        edgeBand: { top: true, bottom: false, left: false, right: false },
        canRotate: true,
      });
      parts.push({
        id: `${mod.id}_kayit`,
        code: nextCode('G'),
        moduleId: mod.id,
        moduleLabel: mod.label,
        partName: 'Üst Kayıt (Evye)',
        materialGroup: 'govde',
        thicknessMm: T,
        widthMm: innerW,
        heightMm: 100,
        qty: 2,
        edgeBand: { top: true, bottom: true, left: false, right: false },
        canRotate: true,
      });
    } else {
      parts.push({
        id: `${mod.id}_tabla`,
        code: nextCode('G'),
        moduleId: mod.id,
        moduleLabel: mod.label,
        partName: 'Alt / Üst Tabla',
        materialGroup: 'govde',
        thicknessMm: T,
        widthMm: innerW,
        heightMm: D,
        qty: 2,
        edgeBand: { top: true, bottom: false, left: false, right: false },
        canRotate: true,
      });
    }

    // 2b. İç Dikey Bölmeler (Özel Modül)
    if (divCount > 0) {
      parts.push({
        id: `${mod.id}_dikme`,
        code: nextCode('G'),
        moduleId: mod.id,
        moduleLabel: mod.label,
        partName: 'İç Dikey Bölme',
        materialGroup: 'govde',
        thicknessMm: T,
        widthMm: Math.max(80, D - 20),
        heightMm: Math.max(100, H - 2 * T),
        qty: divCount,
        edgeBand: { top: true, bottom: false, left: false, right: false },
        canRotate: true,
      });
    }

    // 2c. Ankastre Fırın Boy Nişi Sabit Ara Tablaları (720mm ve 1320mm hizası)
    if (isTallOvenNiche) {
      parts.push({
        id: `${mod.id}_firin_tabla`,
        code: nextCode('G'),
        moduleId: mod.id,
        moduleLabel: mod.label,
        partName: 'Fırın Ara Tabla (Sabit)',
        materialGroup: 'govde',
        thicknessMm: T,
        widthMm: innerW,
        heightMm: D,
        qty: 2,
        edgeBand: { top: true, bottom: false, left: false, right: false },
        canRotate: true,
      });
    }

    // 3. Raflar (dikey bölme varsa bölme gözlerine göre ayrılır)
    if (mod.shelfCount > 0) {
      const compartments = divCount + 1;
      const shelfW = Math.max(
        60,
        Math.round((innerW - divCount * T) / compartments) - 2
      );
      parts.push({
        id: `${mod.id}_raf`,
        code: nextCode('G'),
        moduleId: mod.id,
        moduleLabel: mod.label,
        partName: divCount > 0 ? 'Bölme İçi Raf' : 'İç Raf',
        materialGroup: 'govde',
        thicknessMm: T,
        widthMm: shelfW,
        heightMm: Math.max(80, D - 25),
        qty: mod.shelfCount * compartments,
        edgeBand: { top: true, bottom: false, left: false, right: false },
        canRotate: true,
      });
      hardware.shelfPins += mod.shelfCount * compartments * 4;
    }

    // 4. Arkalık (8mm MDF-Lam)
    parts.push({
      id: `${mod.id}_arkalik`,
      code: nextCode('A'),
      moduleId: mod.id,
      moduleLabel: mod.label,
      partName: 'Arkalık',
      materialGroup: 'arkalik',
      thicknessMm: BT,
      widthMm: Math.max(80, W - 14),
      heightMm: Math.max(80, H - 14),
      qty: 1,
      edgeBand: { top: false, bottom: false, left: false, right: false },
      canRotate: true,
    });

    // 5. Çekmeceler
    const bottomZoneMm = isTallOvenNiche ? Math.min(720, Math.round(H * 0.36)) : 0;
    const nicheHeightMm = isTallOvenNiche
      ? Math.min(600, Math.max(420, H - bottomZoneMm - 300))
      : 0;
    const upperDoorStartMm = bottomZoneMm + nicheHeightMm;

    if (mod.drawerCount > 0) {
      const drawerAreaH = isTallOvenNiche
        ? bottomZoneMm
        : effectiveDoorCount > 0
          ? Math.round(H * Math.min(0.45, mod.drawerCount * 0.14))
          : H;
      const klapaH = Math.max(
        90,
        Math.round((drawerAreaH - mod.drawerCount * gap) / mod.drawerCount)
      );
      const klapaW = Math.max(120, W - gap);

      parts.push({
        id: `${mod.id}_klapa`,
        code: nextCode('K'),
        moduleId: mod.id,
        moduleLabel: mod.label,
        partName: 'Çekmece Klapası',
        materialGroup: 'kapak',
        thicknessMm: T,
        widthMm: klapaW,
        heightMm: klapaH,
        qty: mod.drawerCount,
        edgeBand: { top: true, bottom: true, left: true, right: true },
        canRotate: false,
      });

      const boxSideH = Math.max(70, Math.min(180, klapaH - 35));
      const boxDepth = Math.max(200, D - 60);
      const boxInnerW = Math.max(80, innerW - 26 - 2 * T);

      parts.push({
        id: `${mod.id}_cek_yan`,
        code: nextCode('G'),
        moduleId: mod.id,
        moduleLabel: mod.label,
        partName: 'Çekmece Kasası Yan',
        materialGroup: 'govde',
        thicknessMm: T,
        widthMm: boxDepth,
        heightMm: boxSideH,
        qty: mod.drawerCount * 2,
        edgeBand: { top: true, bottom: false, left: false, right: false },
        canRotate: true,
      });

      parts.push({
        id: `${mod.id}_cek_onarka`,
        code: nextCode('G'),
        moduleId: mod.id,
        moduleLabel: mod.label,
        partName: 'Çekmece Ön/Arka',
        materialGroup: 'govde',
        thicknessMm: T,
        widthMm: boxInnerW,
        heightMm: boxSideH,
        qty: mod.drawerCount * 2,
        edgeBand: { top: true, bottom: false, left: false, right: false },
        canRotate: true,
      });

      parts.push({
        id: `${mod.id}_cek_taban`,
        code: nextCode('A'),
        moduleId: mod.id,
        moduleLabel: mod.label,
        partName: 'Çekmece Tabanı',
        materialGroup: 'arkalik',
        thicknessMm: BT,
        widthMm: Math.max(80, innerW - 26),
        heightMm: boxDepth,
        qty: mod.drawerCount,
        edgeBand: { top: false, bottom: false, left: false, right: false },
        canRotate: true,
      });

      hardware.drawerSlides += mod.drawerCount;
      if (mod.handleStyle !== 'handleless') {
        hardware.handles += mod.drawerCount;
      }
    }

    // 6. Kapaklar
    if (effectiveDoorCount > 0) {
      const doorAreaH = isTallOvenNiche
        ? Math.max(200, H - upperDoorStartMm)
        : mod.drawerCount > 0
          ? H - Math.round(H * Math.min(0.45, mod.drawerCount * 0.14))
          : H;

      if (doorStyle === 'lift_up') {
        const flapW = Math.max(120, W - gap);
        const flapH = Math.max(
          120,
          Math.round((doorAreaH - effectiveDoorCount * gap) / effectiveDoorCount)
        );
        parts.push({
          id: `${mod.id}_kapak`,
          code: nextCode('K'),
          moduleId: mod.id,
          moduleLabel: mod.label,
          partName: 'Kalkar Kapak (Pistonlu)',
          materialGroup: 'kapak',
          thicknessMm: T,
          widthMm: flapW,
          heightMm: flapH,
          qty: effectiveDoorCount,
          edgeBand: { top: true, bottom: true, left: true, right: true },
          canRotate: false,
        });
        hardware.hinges += effectiveDoorCount * 2;
        hardware.pistons += effectiveDoorCount * 2;
        if (mod.handleStyle !== 'handleless') {
          hardware.handles += effectiveDoorCount;
        }
      } else {
        const doorW = Math.max(
          100,
          Math.round((W - effectiveDoorCount * gap) / effectiveDoorCount)
        );
        const doorH = Math.max(140, doorAreaH - gap);

        parts.push({
          id: `${mod.id}_kapak`,
          code: nextCode('K'),
          moduleId: mod.id,
          moduleLabel: mod.label,
          partName: effectiveDoorCount > 1 ? 'Kapak (Çift)' : 'Kapak (Tek)',
          materialGroup: 'kapak',
          thicknessMm: T,
          widthMm: doorW,
          heightMm: doorH,
          qty: effectiveDoorCount,
          edgeBand: { top: true, bottom: true, left: true, right: true },
          canRotate: false,
        });

        const hingesPerDoor = doorH >= 1400 ? 4 : doorH >= 900 ? 3 : 2;
        hardware.hinges += effectiveDoorCount * hingesPerDoor;
        if (mod.handleStyle !== 'handleless') {
          hardware.handles += effectiveDoorCount;
        }
      }
    }

    // 7. Baza & Ayak (alt ve boy modüller)
    if (mod.zone === 'floor' || mod.zone === 'tall') {
      hardware.legs += 4;
      if (plinthMm >= 50) {
        parts.push({
          id: `${mod.id}_baza`,
          code: nextCode('G'),
          moduleId: mod.id,
          moduleLabel: mod.label,
          partName: 'Baza Bandı',
          materialGroup: 'govde',
          thicknessMm: T,
          widthMm: W,
          heightMm: plinthMm,
          qty: 1,
          edgeBand: { top: true, bottom: true, left: false, right: false },
          canRotate: true,
        });
      }
    }

    // 8. Minifiks & Tezgah metresi
    hardware.minifixSets += 8 + divCount * 4;
    if (CATEGORY_MAP[category].hasCountertop && mod.zone === 'floor') {
      hardware.countertopMeters += mod.widthCm / 100;
    }
  }

  let totalAreaMm2 = 0;
  let totalEdgeBandMm = 0;
  let totalPieceCount = 0;

  for (const part of parts) {
    totalAreaMm2 += part.widthMm * part.heightMm * part.qty;
    totalEdgeBandMm +=
      edgeBandPerimeterMm(part.widthMm, part.heightMm, part.edgeBand) * part.qty;
    totalPieceCount += part.qty;
  }

  return {
    parts,
    hardware,
    totalAreaM2: Number((totalAreaMm2 / 1_000_000).toFixed(2)),
    totalEdgeBandM: Number((totalEdgeBandMm / 1000).toFixed(1)),
    totalPieceCount,
  };
}
