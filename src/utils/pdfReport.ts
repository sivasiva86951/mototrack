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
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 14;
  const generatedOn = new Date().toISOString().slice(0, 10);

  // Sort chronologically (newest first for ledger, oldest/newest grouped cleanly)
  const sorted = [...expenses].sort((a, b) => b.date.localeCompare(a.date));
  const totalSpent = sorted.reduce((sum, e) => sum + Math.round(e.amount), 0);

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
      share: totalSpent > 0 ? Math.round((info.total / totalSpent) * 100) : 0,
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

  // Header Banner
  doc.setFillColor(20, 24, 33);
  doc.rect(0, 0, pageW, 28, 'F');
  doc.setFillColor(255, 90, 31);
  doc.rect(0, 27, pageW, 1.5, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('MotoTrack — Expense Report', margin, 12);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(205, 213, 225);
  const vehLine = `${vehicle.year} ${vehicle.brand} ${vehicle.model}${
    vehicle.registration ? `  |  ${vehicle.registration}` : ''
  }`;
  doc.text(vehLine, margin, 19);
  doc.text(`Generated: ${generatedOn}`, pageW - margin, 12, { align: 'right' });
  if (dateRangeLabel || filterLabel) {
    doc.text(
      [filterLabel, dateRangeLabel].filter(Boolean).join(' · '),
      pageW - margin,
      19,
      { align: 'right' }
    );
  }

  // Summary KPI Boxes
  const kpiY = 34;
  const kpiGap = 4;
  const kpiW = (pageW - margin * 2 - kpiGap * 3) / 4;
  const kpis = [
    { label: 'TOTAL SPENT', value: fmtPdfAmount(totalSpent, currencyCode), accent: true },
    { label: 'TRANSACTIONS', value: String(sorted.length) },
    { label: 'CATEGORIES', value: String(categoryRows.length) },
    { label: 'ACTIVE DATES', value: String(uniqueDates) },
  ];

  kpis.forEach((k, i) => {
    const x = margin + i * (kpiW + kpiGap);
    doc.setFillColor(k.accent ? 255 : 245, k.accent ? 243 : 247, k.accent ? 238 : 250);
    doc.setDrawColor(k.accent ? 255 : 220, k.accent ? 170 : 224, k.accent ? 140 : 230);
    doc.roundedRect(x, kpiY, kpiW, 16, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(100, 110, 125);
    doc.text(k.label, x + 3, kpiY + 5);

    doc.setFontSize(11);
    doc.setTextColor(k.accent ? 210 : 24, k.accent ? 65 : 28, k.accent ? 15 : 38);
    doc.text(k.value, x + 3, kpiY + 12.2);
  });

  // Section 1: Spend by Category
  let cursorY = kpiY + 23;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(20, 24, 33);
  doc.text('1. Spend by Category', margin, cursorY);

  autoTable(doc, {
    startY: cursorY + 2.5,
    margin: { left: margin, right: margin },
    head: [['Category', 'Entries', 'Total Amount', 'Share']],
    body:
      categoryRows.length > 0
        ? categoryRows.map((c) => [
            c.category,
            String(c.count),
            fmtPdfAmount(c.total, currencyCode),
            `${c.share}%`,
          ])
        : [['No expenses found for the selected filter', '-', '-', '-']],
    foot:
      categoryRows.length > 0
        ? [['Grand Total', String(sorted.length), fmtPdfAmount(totalSpent, currencyCode), '100%']]
        : undefined,
    theme: 'grid',
    headStyles: { fillColor: [24, 28, 38], textColor: 255, fontSize: 8.5, cellPadding: 2.5 },
    footStyles: {
      fillColor: [255, 243, 238],
      textColor: [180, 55, 10],
      fontStyle: 'bold',
      fontSize: 8.5,
      cellPadding: 2.5,
    },
    bodyStyles: { fontSize: 8.5, cellPadding: 2.2, textColor: [35, 40, 50] },
    columnStyles: {
      1: { halign: 'center', cellWidth: 22 },
      2: { halign: 'right', cellWidth: 36, fontStyle: 'bold' },
      3: { halign: 'right', cellWidth: 20 },
    },
  });

  // Section 2: Date-wise & Category Breakdown
  const afterCatY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? cursorY + 30;
  cursorY = afterCatY + 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(20, 24, 33);
  doc.text('2. Date-wise & Category Breakdown', margin, cursorY);

  autoTable(doc, {
    startY: cursorY + 2.5,
    margin: { left: margin, right: margin },
    head: [['Date', 'Category', 'Items', 'Total']],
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
    headStyles: { fillColor: [24, 28, 38], textColor: 255, fontSize: 8.5, cellPadding: 2.5 },
    bodyStyles: { fontSize: 8, cellPadding: 2.1, textColor: [35, 40, 50] },
    columnStyles: {
      0: { cellWidth: 24 },
      1: { cellWidth: 42 },
      3: { halign: 'right', cellWidth: 30, fontStyle: 'bold' },
    },
  });

  // Section 3: Complete Itemized Expense Ledger
  const afterDateY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? cursorY + 30;
  cursorY = afterDateY + 8;
  if (cursorY > doc.internal.pageSize.getHeight() - 35) {
    doc.addPage();
    cursorY = 16;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(20, 24, 33);
  doc.text('3. Itemized Expense Ledger', margin, cursorY);

  autoTable(doc, {
    startY: cursorY + 2.5,
    margin: { left: margin, right: margin },
    head: [['Date', 'Category', 'Description', `Odo (${distanceUnit})`, 'Payment', 'Amount']],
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
        ? [['', '', 'Total', '', '', fmtPdfAmount(totalSpent, currencyCode)]]
        : undefined,
    theme: 'grid',
    headStyles: { fillColor: [24, 28, 38], textColor: 255, fontSize: 8, cellPadding: 2.3 },
    footStyles: {
      fillColor: [255, 243, 238],
      textColor: [180, 55, 10],
      fontStyle: 'bold',
      fontSize: 8,
      cellPadding: 2.3,
    },
    bodyStyles: { fontSize: 7.8, cellPadding: 2, textColor: [35, 40, 50] },
    columnStyles: {
      0: { cellWidth: 22 },
      1: { cellWidth: 32 },
      3: { halign: 'right', cellWidth: 20 },
      4: { halign: 'center', cellWidth: 18 },
      5: { halign: 'right', cellWidth: 28, fontStyle: 'bold' },
    },
  });

  // Page footers
  const totalPages = doc.getNumberOfPages();
  const pageH = doc.internal.pageSize.getHeight();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(130, 140, 155);
    doc.text('MotoTrack · Vehicle Expense & Ownership Report', margin, pageH - 7);
    doc.text(`Page ${p} of ${totalPages}`, pageW - margin, pageH - 7, { align: 'right' });
  }

  const safeModel = vehicle.model.replace(/[^a-zA-Z0-9]+/g, '_');
  doc.save(`MotoTrack_${safeModel}_Expenses_${generatedOn}.pdf`);
}
