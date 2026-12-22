import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { ExpenseRecord, VehicleProfile } from '../types';

export interface ExpensePdfOptions {
  vehicle: VehicleProfile;
  expenses: ExpenseRecord[];
  currencyCode?: string;
  distanceUnit?: string;
  filterLabel?: string;
  dateRangeLabel?: string;
}

function fmtPdfAmount(amount: number, currencyCode = 'INR'): string {
  const prefix = currencyCode === 'INR' ? 'Rs. ' : `${currencyCode} `;
  const locale = currencyCode === 'INR' ? 'en-IN' : 'en-US';
  return `${prefix}${Math.round(amount).toLocaleString(locale)}`;
}

export function downloadExpenseReportPdf({
  vehicle,
  expenses,
  currencyCode = 'INR',
  distanceUnit = 'km',
  filterLabel,
  dateRangeLabel,
}: ExpensePdfOptions): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth(); // 210mm
  const pageH = doc.internal.pageSize.getHeight(); // 297mm
  const margin = 12;
  const contentW = pageW - margin * 2; // 186mm exact
  const generatedOn = new Date().toISOString().slice(0, 10);

  const sorted = [...expenses].sort((a, b) => b.date.localeCompare(a.date));
  const operatingSpent = sorted.reduce((sum, e) => sum + Math.round(e.amount), 0);
  const purchasePrice = Math.round(vehicle.purchasePrice || 0);
  const onRoadPrice = Math.round(vehicle.onRoadPrice || purchasePrice);
  const bikeBaseCost = purchasePrice > 0 ? purchasePrice : onRoadPrice;
  const totalOwnership = bikeBaseCost + operatingSpent;

  // Category aggregation
  const catMap = new Map<string, { count: number; total: number }>();
  for (const e of sorted) {
    const key = e.category || 'Other';
    const cur = catMap.get(key) || { count: 0, total: 0 };
    cur.count += 1;
    cur.total += Math.round(e.amount);
    catMap.set(key, cur);
  }
  const categoryRows = Array.from(catMap.entries())
    .map(([category, info]) => ({
      category,
      count: info.count,
      total: info.total,
      share: operatingSpent > 0 ? Math.round((info.total / operatingSpent) * 100) : 0,
    }))
    .sort((a, b) => b.total - a.total);

  // Date + Category aggregation
  const dateCatMap = new Map<
    string,
    { date: string; category: string; total: number; items: string[] }
  >();
  for (const e of sorted) {
    const key = `${e.date}||${e.category || 'Other'}`;
    const cur = dateCatMap.get(key) || {
      date: e.date,
      category: e.category || 'Other',
      total: 0,
      items: [],
    };
    cur.total += Math.round(e.amount);
    if (e.title) cur.items.push(e.title);
    dateCatMap.set(key, cur);
  }
  const dateCatRows = Array.from(dateCatMap.values()).sort(
    (a, b) => b.date.localeCompare(a.date) || b.total - a.total
  );

  const uniqueDates = new Set(sorted.map((e) => e.date)).size;

  // ── Top Brand Header Banner ──────────────────────────────────────────────
  doc.setFillColor(17, 24, 39);
  doc.rect(0, 0, pageW, 31, 'F');
  doc.setFillColor(255, 90, 31);
  doc.rect(0, 30, pageW, 1.5, 'F');

  doc.setTextColor(255, 90, 31);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('MOTOTRACK  ·  VEHICLE OWNERSHIP & EXPENSE STATEMENT', margin, 9);

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(`${vehicle.year} ${vehicle.brand} ${vehicle.model}`, margin, 17);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225);
  const specLine = [
    vehicle.registration ? `Reg: ${vehicle.registration}` : null,
    `Fuel: ${vehicle.fuelType}`,
    `Odometer: ${vehicle.odometer.toLocaleString('en-IN')} ${distanceUnit}`,
    vehicle.purchaseDate ? `Purchased: ${vehicle.purchaseDate}` : null,
  ]
    .filter(Boolean)
    .join('   |   ');
  doc.text(specLine, margin, 24);

  // Right-aligned report meta
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(255, 255, 255);
  doc.text(`Date: ${generatedOn}`, pageW - margin, 12, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(203, 213, 225);
  if (filterLabel) doc.text(`Filter: ${filterLabel}`, pageW - margin, 17.5, { align: 'right' });
  if (dateRangeLabel) doc.text(`Range: ${dateRangeLabel}`, pageW - margin, 23, { align: 'right' });

  // ── Executive Financial Summary Cards (4 exact columns across 186mm) ─────
  const kpiY = 37;
  const kpiGap = 4;
  const kpiW = (contentW - kpiGap * 3) / 4; // 43.5mm each
  const kpis = [
    {
      label: 'BIKE / PURCHASE PRICE',
      value: bikeBaseCost > 0 ? fmtPdfAmount(bikeBaseCost, currencyCode) : 'Not set',
      sub: onRoadPrice > 0 && onRoadPrice !== bikeBaseCost ? `On-Road: ${fmtPdfAmount(onRoadPrice, currencyCode)}` : 'Asset cost',
      accent: false,
    },
    {
      label: 'OPERATING EXPENSES',
      value: fmtPdfAmount(operatingSpent, currencyCode),
      sub: `${sorted.length} entries · ${categoryRows.length} categories`,
      accent: false,
    },
    {
      label: 'TOTAL OWNERSHIP COST',
      value: fmtPdfAmount(totalOwnership, currencyCode),
      sub: 'Bike Price + Expenses',
      accent: true,
    },
    {
      label: 'ACTIVE DATES / RECORDS',
      value: `${uniqueDates} Days`,
      sub: `${sorted.length} total transactions`,
      accent: false,
    },
  ];

  kpis.forEach((k, i) => {
    const x = margin + i * (kpiW + kpiGap);
    if (k.accent) {
      doc.setFillColor(255, 244, 239);
      doc.setDrawColor(255, 130, 82);
    } else {
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
    }
    doc.setLineWidth(0.3);
    doc.roundedRect(x, kpiY, kpiW, 19, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.2);
    doc.setTextColor(k.accent ? 194 : 100, k.accent ? 65 : 116, k.accent ? 12 : 139);
    doc.text(k.label, x + 3, kpiY + 5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(k.accent ? 210 : 15, k.accent ? 60 : 23, k.accent ? 10 : 42);
    doc.text(k.value, x + 3, kpiY + 11.8);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(100, 116, 139);
    doc.text(k.sub, x + 3, kpiY + 16.3);
  });

  // ── Optional Vehicle Cost & Loan Summary Strip ───────────────────────────
  let cursorY = kpiY + 25;
  if (bikeBaseCost > 0 || vehicle.loanPrincipal > 0 || vehicle.downPayment > 0) {
    doc.setFillColor(241, 245, 249);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(margin, cursorY, contentW, 8.5, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(51, 65, 85);
    const finParts = [
      bikeBaseCost > 0 ? `Purchase Price: ${fmtPdfAmount(bikeBaseCost, currencyCode)}` : null,
      onRoadPrice > 0 ? `On-Road: ${fmtPdfAmount(onRoadPrice, currencyCode)}` : null,
      vehicle.downPayment > 0 ? `Down Payment: ${fmtPdfAmount(vehicle.downPayment, currencyCode)}` : null,
      vehicle.loanPrincipal > 0 ? `Loan: ${fmtPdfAmount(vehicle.loanPrincipal, currencyCode)}` : null,
      vehicle.emiMonthly > 0 ? `EMI: ${fmtPdfAmount(vehicle.emiMonthly, currencyCode)}/mo` : 'Owned Outright',
    ].filter(Boolean);
    doc.text(finParts.join('     ·     '), pageW / 2, cursorY + 5.5, { align: 'center' });
    cursorY += 14.5;
  }

  // Helper for crisp section titles
  const drawSectionTitle = (num: string, title: string, y: number) => {
    doc.setFillColor(255, 90, 31);
    doc.rect(margin, y - 3.3, 2.2, 4.2, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(17, 24, 39);
    doc.text(`${num}.  ${title}`, margin + 4, y);
  };

  // ── Section 1: Ownership & Category Summary (186mm exact) ────────────────
  drawSectionTitle('1', 'Spend Summary by Category', cursorY);

  const ownershipRows = [
    ...(bikeBaseCost > 0
      ? [
          [
            `Vehicle Purchase Price (${vehicle.brand} ${vehicle.model})`,
            '1',
            fmtPdfAmount(bikeBaseCost, currencyCode),
            'Asset',
          ],
        ]
      : []),
    ...categoryRows.map((c) => [
      c.category,
      String(c.count),
      fmtPdfAmount(c.total, currencyCode),
      `${c.share}%`,
    ]),
  ];

  autoTable(doc, {
    startY: cursorY + 2.5,
    margin: { left: margin, right: margin },
    tableWidth: contentW,
    head: [
      [
        { content: 'Category / Cost Head', styles: { halign: 'left' } },
        { content: 'Entries', styles: { halign: 'center' } },
        { content: 'Total Amount', styles: { halign: 'right' } },
        { content: 'Op. Share', styles: { halign: 'right' } },
      ],
    ],
    body:
      ownershipRows.length > 0
        ? ownershipRows
        : [['No expenses found for the selected filter', '-', '-', '-']],
    foot: [
      [
        { content: 'Operating Expenses Subtotal', styles: { halign: 'left' } },
        { content: String(sorted.length), styles: { halign: 'center' } },
        { content: fmtPdfAmount(operatingSpent, currencyCode), styles: { halign: 'right' } },
        { content: '100%', styles: { halign: 'right' } },
      ],
      [
        { content: 'Total Ownership Cost (Bike + Expenses)', styles: { halign: 'left', fillColor: [255, 244, 239], textColor: [194, 65, 12] } },
        { content: '', styles: { fillColor: [255, 244, 239] } },
        { content: fmtPdfAmount(totalOwnership, currencyCode), styles: { halign: 'right', fillColor: [255, 244, 239], textColor: [194, 65, 12] } },
        { content: '', styles: { fillColor: [255, 244, 239] } },
      ],
    ],
    theme: 'grid',
    headStyles: { fillColor: [17, 24, 39], textColor: 255, fontSize: 8.2, cellPadding: 2.6, fontStyle: 'bold' },
    footStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
      fontSize: 8.2,
      cellPadding: 2.6,
    },
    bodyStyles: { fontSize: 8.2, cellPadding: 2.3, textColor: [30, 41, 59], lineColor: [226, 232, 240], lineWidth: 0.2 },
    columnStyles: {
      0: { cellWidth: 102, halign: 'left' },
      1: { cellWidth: 22, halign: 'center' },
      2: { cellWidth: 38, halign: 'right', fontStyle: 'bold' },
      3: { cellWidth: 24, halign: 'right' },
    },
  });

  // ── Section 2: Date-wise & Category Breakdown (186mm exact) ──────────────
  const afterCatY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? cursorY + 30;
  cursorY = afterCatY + 9;
  if (cursorY > pageH - 42) {
    doc.addPage();
    cursorY = 16;
  }
  drawSectionTitle('2', 'Date-wise & Category Breakdown', cursorY);

  autoTable(doc, {
    startY: cursorY + 2.5,
    margin: { left: margin, right: margin },
    tableWidth: contentW,
    head: [
      [
        { content: 'Date', styles: { halign: 'left' } },
        { content: 'Category', styles: { halign: 'left' } },
        { content: 'Items / Details', styles: { halign: 'left' } },
        { content: 'Amount', styles: { halign: 'right' } },
      ],
    ],
    body:
      dateCatRows.length > 0
        ? dateCatRows.map((d) => [
            d.date,
            d.category,
            d.items.join(', '),
            fmtPdfAmount(d.total, currencyCode),
          ])
        : [['-', '-', 'No date-wise records available', '-']],
    theme: 'striped',
    headStyles: { fillColor: [17, 24, 39], textColor: 255, fontSize: 8.2, cellPadding: 2.5, fontStyle: 'bold' },
    bodyStyles: { fontSize: 8, cellPadding: 2.2, textColor: [30, 41, 59] },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { cellWidth: 24, halign: 'left' },
      1: { cellWidth: 44, halign: 'left' },
      2: { cellWidth: 86, halign: 'left' },
      3: { cellWidth: 32, halign: 'right', fontStyle: 'bold' },
    },
  });

  // ── Section 3: Complete Itemized Expense Ledger (186mm exact) ────────────
  const afterDateY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? cursorY + 30;
  cursorY = afterDateY + 9;
  // Keep Section 3 together cleanly on a new page if remaining space is tight
  if (cursorY > pageH - 75 && sorted.length > 3) {
    doc.addPage();
    cursorY = 16;
  } else if (cursorY > pageH - 42) {
    doc.addPage();
    cursorY = 16;
  }
  drawSectionTitle('3', 'Itemized Expense Ledger', cursorY);

  autoTable(doc, {
    startY: cursorY + 2.5,
    margin: { left: margin, right: margin },
    tableWidth: contentW,
    showFoot: 'lastPage',
    head: [
      [
        { content: 'Date', styles: { halign: 'left' } },
        { content: 'Category', styles: { halign: 'left' } },
        { content: 'Description', styles: { halign: 'left' } },
        { content: `Odo (${distanceUnit})`, styles: { halign: 'right' } },
        { content: 'Payment', styles: { halign: 'center' } },
        { content: 'Amount', styles: { halign: 'right' } },
      ],
    ],
    body:
      sorted.length > 0
        ? sorted.map((e) => [
            e.date,
            e.category,
            e.title,
            e.odometer !== undefined && e.odometer !== null
              ? e.odometer.toLocaleString('en-IN')
              : '-',
            e.paymentMethod || '-',
            fmtPdfAmount(e.amount, currencyCode),
          ])
        : [['-', '-', 'No expenses logged', '-', '-', '-']],
    foot:
      sorted.length > 0
        ? [
            [
              { content: 'Total Operating Expenses', colSpan: 5, styles: { halign: 'right' } },
              { content: fmtPdfAmount(operatingSpent, currencyCode), styles: { halign: 'right' } },
            ],
          ]
        : undefined,
    theme: 'grid',
    headStyles: { fillColor: [17, 24, 39], textColor: 255, fontSize: 7.8, cellPadding: 2.3, fontStyle: 'bold' },
    footStyles: {
      fillColor: [255, 244, 239],
      textColor: [194, 65, 12],
      fontStyle: 'bold',
      fontSize: 8.2,
      cellPadding: 2.5,
    },
    bodyStyles: { fontSize: 7.7, cellPadding: 2.1, textColor: [30, 41, 59], lineColor: [226, 232, 240], lineWidth: 0.2 },
    columnStyles: {
      0: { cellWidth: 22, halign: 'left' },
      1: { cellWidth: 34, halign: 'left' },
      2: { cellWidth: 62, halign: 'left' },
      3: { cellWidth: 20, halign: 'right' },
      4: { cellWidth: 18, halign: 'center' },
      5: { cellWidth: 30, halign: 'right', fontStyle: 'bold' },
    },
  });

  // ── Consistent Page Footers ──────────────────────────────────────────────
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.25);
    doc.line(margin, pageH - 11, pageW - margin, pageH - 11);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `MotoTrack  ·  ${vehicle.year} ${vehicle.brand} ${vehicle.model} Ownership Statement`,
      margin,
      pageH - 6.8
    );
    doc.text(`Page ${p} of ${totalPages}`, pageW - margin, pageH - 6.8, { align: 'right' });
  }

  const safeModel = vehicle.model.replace(/[^a-zA-Z0-9]+/g, '_');
  doc.save(`MotoTrack_${safeModel}_Ownership_Report_${generatedOn}.pdf`);
}
