import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { CATEGORY_MAP } from '../data/presets';
import type {
  CostAnalysis,
  CutlistResult,
  OptimizationResult,
  Project,
} from '../types/furniture';
import { formatTRY } from './costing';

// Default built-in jsPDF Helvetica doesn't support Turkish İ/ş/ğ/ç/ö/ü glyphs cleanly,
// so we safely normalize Turkish letters to ASCII equivalents inside the PDF document
// to guarantee crisp, readable output on every Android/WebView device.
function pdfSafe(text: string): string {
  const map: Record<string, string> = {
    ç: 'c',
    Ç: 'C',
    ğ: 'g',
    Ğ: 'G',
    ı: 'i',
    İ: 'I',
    ö: 'o',
    Ö: 'O',
    ş: 's',
    Ş: 'S',
    ü: 'u',
    Ü: 'U',
    '₺': 'TL',
  };
  return text.replace(/[çÇğĞıİöÖşŞüÜ₺]/g, (ch) => map[ch] ?? ch);
}

export function buildCutlistCsv(project: Project, cutlist: CutlistResult): string {
  const header = [
    'Kod',
    'Modül',
    'Parça',
    'Malzeme',
    'Kalınlık (mm)',
    'En (mm)',
    'Boy (mm)',
    'Adet',
    'Bant (Ü/A/So/Sa)',
  ].join(';');

  const rows = cutlist.parts.map((p) => {
    const band = [
      p.edgeBand.top ? 'Ü' : '-',
      p.edgeBand.bottom ? 'A' : '-',
      p.edgeBand.left ? 'So' : '-',
      p.edgeBand.right ? 'Sa' : '-',
    ].join('/');
    return [
      p.code,
      p.moduleLabel,
      p.partName,
      p.materialGroup.toUpperCase(),
      p.thicknessMm,
      p.widthMm,
      p.heightMm,
      p.qty,
      band,
    ].join(';');
  });

  return `\uFEFF# ${project.name} (${project.wallWidthCm}x${project.wallHeightCm} cm)\n${header}\n${rows.join('\n')}`;
}

export function downloadTextFile(
  filename: string,
  content: string,
  mimeType: string
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function formatWhatsAppSummary(
  project: Project,
  cutlist: CutlistResult,
  plan: OptimizationResult,
  cost: CostAnalysis
): string {
  const cat = CATEGORY_MAP[project.category].label;
  const lines = [
    `*KesimPro Proje Özeti*`,
    `Proje: ${project.name} (${cat})`,
    project.customerName ? `Müşteri: ${project.customerName}` : '',
    `Duvar: ${project.wallWidthCm} × ${project.wallHeightCm} cm | Modül: ${project.modules.length} adet`,
    ``,
    `*Üretim & Kesim*`,
    `• Toplam Parça: ${cutlist.totalPieceCount} adet (${cutlist.totalAreaM2} m²)`,
    `• Kenar Bandı: ${cutlist.totalEdgeBandM} m`,
    `• Levha (${project.settings.boardWidthMm}×${project.settings.boardHeightMm}): ${plan.totalSheets} plaka (Verim: %${plan.overallEfficiencyPct})`,
    `  - Gövde: ${plan.byMaterial.govde.sheetCount} | Kapak: ${plan.byMaterial.kapak.sheetCount} | Arkalık: ${plan.byMaterial.arkalik.sheetCount}`,
    ``,
    `*Maliyet Analizi*`,
    ...cost.categories.map(
      (c) => `• ${c.label}: ${formatTRY(c.amount)} (%${c.percent})`
    ),
    `*TOPLAM: ${formatTRY(cost.grandTotal)}* (${formatTRY(cost.pricePerLinearMeter)} / mtül)`,
  ];

  return lines.filter((l, idx) => l !== '' || idx > 0).join('\n');
}

export async function exportProjectPdf(
  project: Project,
  cutlist: CutlistResult,
  plan: OptimizationResult,
  cost: CostAnalysis
): Promise<'shared' | 'downloaded'> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const catLabel = CATEGORY_MAP[project.category].label;

  // Header band
  doc.setFillColor(26, 25, 23);
  doc.rect(0, 0, 210, 30, 'F');
  doc.setTextColor(212, 163, 89);
  doc.setFontSize(18);
  doc.text('KesimPro', 14, 14);
  doc.setTextColor(243, 241, 236);
  doc.setFontSize(10);
  doc.text(
    pdfSafe(`${project.name} | ${catLabel} | ${project.wallWidthCm}x${project.wallHeightCm} cm`),
    14,
    22
  );
  if (project.customerName) {
    doc.text(pdfSafe(`Musteri: ${project.customerName}`), 140, 14);
  }
  doc.text(
    pdfSafe(`Tarih: ${new Date().toLocaleDateString('tr-TR')}`),
    140,
    22
  );

  // Summary section
  doc.setTextColor(30, 30, 30);
  doc.setFontSize(12);
  doc.text(pdfSafe('1. Maliyet & Levha Ozeti'), 14, 40);

  autoTable(doc, {
    startY: 44,
    head: [[pdfSafe('Kalem'), pdfSafe('Detay'), pdfSafe('Oran'), pdfSafe('Tutar')]],
    body: [
      ...cost.categories.map((c) => [
        pdfSafe(c.label),
        pdfSafe(c.detail),
        `%${c.percent}`,
        pdfSafe(formatTRY(c.amount)),
      ]),
      [
        pdfSafe('GENEL TOPLAM'),
        pdfSafe(`${cost.linearMeters} mtul (${formatTRY(cost.pricePerLinearMeter)}/mtul)`),
        '100%',
        pdfSafe(formatTRY(cost.grandTotal)),
      ],
    ],
    theme: 'grid',
    headStyles: { fillColor: [26, 25, 23], textColor: [212, 163, 89] },
    styles: { fontSize: 8.5, cellPadding: 2.5 },
  });

  const afterCostY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY ?? 110;

  doc.setFontSize(12);
  doc.text(
    pdfSafe(
      `2. Kesim Listesi (${cutlist.totalPieceCount} Parca | ${plan.totalSheets} Levha | Verim %${plan.overallEfficiencyPct})`
    ),
    14,
    afterCostY + 10
  );

  autoTable(doc, {
    startY: afterCostY + 14,
    head: [
      [
        'Kod',
        pdfSafe('Modul'),
        pdfSafe('Parca'),
        'Malz.',
        'En (mm)',
        'Boy (mm)',
        'Adet',
      ],
    ],
    body: cutlist.parts.map((p) => [
      p.code,
      pdfSafe(p.moduleLabel),
      pdfSafe(p.partName),
      p.materialGroup.toUpperCase(),
      String(p.widthMm),
      String(p.heightMm),
      String(p.qty),
    ]),
    theme: 'striped',
    headStyles: { fillColor: [26, 25, 23], textColor: [212, 163, 89] },
    styles: { fontSize: 8, cellPadding: 2 },
  });

  const safeSlug = project.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/gi, '-')
    .replace(/^-|-$/g, '');
  const filename = `${safeSlug || 'kesimpro-rapor'}.pdf`;

  const blob = doc.output('blob');
  const file = new File([blob], filename, { type: 'application/pdf' });

  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({
        title: project.name,
        text: `${project.name} — Kesim Listesi & Maliyet Raporu`,
        files: [file],
      });
      return 'shared';
    } catch {
      // Fall back to direct download if share dialog is cancelled or blocked
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return 'downloaded';
}
