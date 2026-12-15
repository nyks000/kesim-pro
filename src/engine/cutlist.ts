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
    legs: 0,
    shelfPins: 0,
    countertopMeters: 0,
  };

  let codeSeq = 1;
  const nextCode = (prefix: string) => `${prefix}${codeSeq++}`;

  for (const mod of modules) {
    const W = Math.max(150, Math.round(mod.widthCm * 10));
    const H = Math.max(200, Math.round(mod.heightCm * 10));
    const D = Math.max(150, Math.round(mod.depthCm * 10));
    const innerW = Math.max(80, W - 2 * T);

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

    // 3. Raflar
    if (mod.shelfCount > 0) {
      parts.push({
        id: `${mod.id}_raf`,
        code: nextCode('G'),
        moduleId: mod.id,
        moduleLabel: mod.label,
        partName: 'İç Raf',
        materialGroup: 'govde',
        thicknessMm: T,
        widthMm: Math.max(60, innerW - 2),
        heightMm: Math.max(80, D - 25),
        qty: mod.shelfCount,
        edgeBand: { top: true, bottom: false, left: false, right: false },
        canRotate: true,
      });
      hardware.shelfPins += mod.shelfCount * 4;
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
    if (mod.drawerCount > 0) {
      const drawerAreaH =
        mod.doorCount > 0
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
      hardware.handles += mod.drawerCount;
    }

    // 6. Kapaklar
    if (mod.doorCount > 0) {
      const doorAreaH =
        mod.drawerCount > 0
          ? H - Math.round(H * Math.min(0.45, mod.drawerCount * 0.14))
          : H;
      const doorW = Math.max(
        100,
        Math.round((W - mod.doorCount * gap) / mod.doorCount)
      );
      const doorH = Math.max(140, doorAreaH - gap);

      parts.push({
        id: `${mod.id}_kapak`,
        code: nextCode('K'),
        moduleId: mod.id,
        moduleLabel: mod.label,
        partName: mod.doorCount > 1 ? 'Kapak (Çift)' : 'Kapak (Tek)',
        materialGroup: 'kapak',
        thicknessMm: T,
        widthMm: doorW,
        heightMm: doorH,
        qty: mod.doorCount,
        edgeBand: { top: true, bottom: true, left: true, right: true },
        canRotate: false,
      });

      const hingesPerDoor = doorH >= 1400 ? 4 : doorH >= 900 ? 3 : 2;
      hardware.hinges += mod.doorCount * hingesPerDoor;
      hardware.handles += mod.doorCount;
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

    // 8. Tezgah metresi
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
