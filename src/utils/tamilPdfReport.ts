import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import type { ExpenseRecord, VehicleProfile } from '../types';

export interface TamilPdfOptions {
  vehicle: VehicleProfile;
  expenses: ExpenseRecord[];
  currencyCode?: string;
  distanceUnit?: string;
  filterLabel?: string;
  dateRangeLabel?: string;
}

const CATEGORY_TA: Record<string, string> = {
  'Fuel / Petrol / Diesel': 'எரிபொருள் (பெட்ரோல் / டீசல்)',
  'EV Charging': 'மின்சார சார்ஜிங்',
  'Servicing & Maintenance': 'சர்வீஸ் மற்றும் பராமரிப்பு',
  'Engine Oil & Fluids': 'இன்ஜின் ஆயில்',
  'Spare Parts & Repairs': 'உதிரி பாகங்கள் & பழுது',
  'Accessories & Riding Gear': 'பாகங்கள் & பாதுகாப்பு உபகரணங்கள்',
  Helmet: 'தலைக்கவசம் (ஹெல்மெட்)',
  Insurance: 'காப்பீடு (இன்சூரன்ஸ்)',
  'Registration / RTO / PUC': 'பதிவு (RC) / RTO / PUC',
  'Parking, Toll & Fines': 'பார்க்கிங், டோல் & அபராதம்',
  'Loan EMI': 'கடன் தவணை (EMI)',
  'Tyres & Battery': 'டயர் & பேட்டரி',
  'Washing & Detailing': 'வாகன கழுவல் & பாலிஷ்',
  Other: 'மற்ற செலவுகள்',
};

const PAYMENT_TA: Record<string, string> = {
  UPI: 'UPI',
  Cash: 'ரொக்கம்',
  Card: 'கார்டு',
  'Bank Transfer': 'வங்கி',
};

function toTamilCategory(cat: string): string {
  if (CATEGORY_TA[cat]) return CATEGORY_TA[cat];
  const lower = cat.toLowerCase();
  if (lower.includes('fuel') || lower.includes('petrol') || lower.includes('diesel')) {
    return 'எரிபொருள் (பெட்ரோல்)';
  }
  if (lower.includes('accessor') || lower.includes('gear') || lower.includes('helmet')) {
    return 'பாகங்கள் & உபகரணங்கள்';
  }
  if (lower.includes('service') || lower.includes('maint') || lower.includes('repair')) {
    return 'சர்வீஸ் & பராமரிப்பு';
  }
  if (lower.includes('insur')) return 'காப்பீடு (இன்சூரன்ஸ்)';
  if (lower.includes('rto') || lower.includes('rc') || lower.includes('puc')) {
    return 'பதிவு (RC) / RTO / PUC';
  }
  if (lower.includes('emi') || lower.includes('loan')) return 'கடன் தவணை (EMI)';
  return cat;
}

function fmtINR(amount: number, currencyCode = 'INR'): string {
  const sym = currencyCode === 'INR' ? '₹' : `${currencyCode} `;
  const locale = currencyCode === 'INR' ? 'en-IN' : 'en-US';
  return `${sym}${Math.round(amount).toLocaleString(locale)}`;
}

function escHtml(text: string): string {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function downloadTamilExpenseReportPdf({
  vehicle,
  expenses,
  currencyCode = 'INR',
  distanceUnit = 'km',
  filterLabel,
  dateRangeLabel,
}: TamilPdfOptions): Promise<void> {
  // Ensure Tamil webfont is ready before capturing
  if (document.fonts?.load) {
    try {
      await Promise.all([
        document.fonts.load('400 18px "Noto Sans Tamil"'),
        document.fonts.load('700 22px "Noto Sans Tamil"'),
      ]);
    } catch {
      // Fallback to system Tamil font if offline
    }
  }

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
    const key = toTamilCategory(e.category || 'Other');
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
    const catTa = toTamilCategory(e.category || 'Other');
    const key = `${e.date}||${catTa}`;
    const cur = dateCatMap.get(key) || { date: e.date, category: catTa, total: 0, items: [] };
    cur.total += Math.round(e.amount);
    if (e.title) cur.items.push(e.title);
    dateCatMap.set(key, cur);
  }
  const dateCatRows = Array.from(dateCatMap.values()).sort(
    (a, b) => b.date.localeCompare(a.date) || b.total - a.total
  );

  // Offscreen elder-friendly HTML container (A4 width ratio ~ 840px)
  const container = document.createElement('div');
  container.style.position = 'fixed';
  container.style.left = '-10000px';
  container.style.top = '0';
  container.style.width = '840px';
  container.style.background = '#ffffff';
  container.style.color = '#111827';
  container.style.fontFamily = '"Noto Sans Tamil", "Latha", "Nirmala UI", sans-serif';
  container.style.padding = '28px 30px';
  container.style.boxSizing = 'border-box';
  container.style.lineHeight = '1.5';

  const catTableBody = [
    ...(bikeBaseCost > 0
      ? `<tr>
          <td style="padding:12px 10px;border:1px solid #cbd5e1;font-size:17px;font-weight:700;">வாகன கொள்முதல் விலை (${escHtml(vehicle.brand)} ${escHtml(vehicle.model)})</td>
          <td style="padding:12px 10px;border:1px solid #cbd5e1;font-size:17px;text-align:center;">1</td>
          <td style="padding:12px 10px;border:1px solid #cbd5e1;font-size:18px;font-weight:700;text-align:right;white-space:nowrap;">${fmtINR(bikeBaseCost, currencyCode)}</td>
          <td style="padding:12px 10px;border:1px solid #cbd5e1;font-size:16px;text-align:right;">சொத்து</td>
        </tr>`
      : ''),
    ...categoryRows.map(
      (c) => `<tr>
        <td style="padding:11px 10px;border:1px solid #cbd5e1;font-size:16px;">${escHtml(c.category)}</td>
        <td style="padding:11px 10px;border:1px solid #cbd5e1;font-size:16px;text-align:center;">${c.count}</td>
        <td style="padding:11px 10px;border:1px solid #cbd5e1;font-size:17px;font-weight:700;text-align:right;white-space:nowrap;">${fmtINR(c.total, currencyCode)}</td>
        <td style="padding:11px 10px;border:1px solid #cbd5e1;font-size:16px;text-align:right;">${c.share}%</td>
      </tr>`
    ),
  ].join('');

  const dateTableBody = dateCatRows
    .map(
      (d, idx) => `<tr style="background:${idx % 2 === 1 ? '#f8fafc' : '#ffffff'};">
        <td style="padding:10px;border:1px solid #cbd5e1;font-size:16px;white-space:nowrap;">${escHtml(d.date)}</td>
        <td style="padding:10px;border:1px solid #cbd5e1;font-size:16px;">${escHtml(d.category)}</td>
        <td style="padding:10px;border:1px solid #cbd5e1;font-size:15px;color:#334155;">${escHtml(d.items.join(', '))}</td>
        <td style="padding:10px;border:1px solid #cbd5e1;font-size:17px;font-weight:700;text-align:right;white-space:nowrap;">${fmtINR(d.total, currencyCode)}</td>
      </tr>`
    )
    .join('');

  const ledgerBody = sorted
    .map(
      (e, idx) => `<tr style="background:${idx % 2 === 1 ? '#f8fafc' : '#ffffff'};">
        <td style="padding:10px 8px;border:1px solid #cbd5e1;font-size:15px;white-space:nowrap;">${escHtml(e.date)}</td>
        <td style="padding:10px 8px;border:1px solid #cbd5e1;font-size:15px;">${escHtml(toTamilCategory(e.category))}</td>
        <td style="padding:10px 8px;border:1px solid #cbd5e1;font-size:15px;">${escHtml(e.title)}</td>
        <td style="padding:10px 8px;border:1px solid #cbd5e1;font-size:15px;text-align:center;">${escHtml(PAYMENT_TA[e.paymentMethod] || e.paymentMethod || '-')}</td>
        <td style="padding:10px 8px;border:1px solid #cbd5e1;font-size:16px;font-weight:700;text-align:right;white-space:nowrap;">${fmtINR(e.amount, currencyCode)}</td>
      </tr>`
    )
    .join('');

  container.innerHTML = `
    <div style="background:#111827;color:#ffffff;padding:22px 24px;border-radius:10px;border-bottom:5px solid #ff5a1f;margin-bottom:20px;">
      <div style="font-size:14px;font-weight:700;color:#ff8657;margin-bottom:4px;">மோட்டோட்ராக் (MotoTrack) · வாகன செலவு அறிக்கை</div>
      <div style="font-size:26px;font-weight:700;margin-bottom:6px;">${escHtml(String(vehicle.year))} ${escHtml(vehicle.brand)} ${escHtml(vehicle.model)}</div>
      <div style="font-size:16px;color:#e2e8f0;">
        ${vehicle.registration ? `பதிவு எண்: <b>${escHtml(vehicle.registration)}</b>  ·  ` : ''}
        ஓடோமீட்டர்: <b>${vehicle.odometer.toLocaleString('en-IN')} ${escHtml(distanceUnit)}</b>  ·  
        அறிக்கை தேதி: <b>${generatedOn}</b>
      </div>
      ${
        filterLabel || dateRangeLabel
          ? `<div style="font-size:14px;color:#cbd5e1;margin-top:4px;">${escHtml(
              [filterLabel ? `வகை: ${filterLabel}` : '', dateRangeLabel ? `காலம்: ${dateRangeLabel}` : '']
                .filter(Boolean)
                .join('  ·  ')
            )}</div>`
          : ''
      }
    </div>

    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin-bottom:22px;">
      <div style="background:#f8fafc;border:2px solid #cbd5e1;border-radius:10px;padding:14px 16px;">
        <div style="font-size:15px;font-weight:600;color:#334155;margin-bottom:6px;">வாகன விலை (பைக் விலை)</div>
        <div style="font-size:26px;font-weight:700;color:#0f172a;">${bikeBaseCost > 0 ? fmtINR(bikeBaseCost, currencyCode) : 'இல்லை'}</div>
      </div>
      <div style="background:#f8fafc;border:2px solid #cbd5e1;border-radius:10px;padding:14px 16px;">
        <div style="font-size:15px;font-weight:600;color:#334155;margin-bottom:6px;">மொத்த செலவுகள்</div>
        <div style="font-size:26px;font-weight:700;color:#0f172a;">${fmtINR(operatingSpent, currencyCode)}</div>
        <div style="font-size:14px;color:#475569;">${sorted.length} பதிவுகள்</div>
      </div>
      <div style="background:#fff4ef;border:2px solid #ff5a1f;border-radius:10px;padding:14px 16px;">
        <div style="font-size:15px;font-weight:700;color:#c2410c;margin-bottom:6px;">மொத்த சொந்தமாக்கல் செலவு</div>
        <div style="font-size:26px;font-weight:700;color:#c2410c;">${fmtINR(totalOwnership, currencyCode)}</div>
        <div style="font-size:13px;color:#7c2d12;">பைக் விலை + செலவுகள்</div>
      </div>
    </div>

    <div style="margin-bottom:24px;">
      <div style="font-size:20px;font-weight:700;color:#111827;border-left:5px solid #ff5a1f;padding-left:10px;margin-bottom:10px;">
        1. வகை வாரியான செலவு சுருக்கம்
      </div>
      <table style="width:100%;border-collapse:collapse;">
        <thead>
          <tr style="background:#111827;color:#ffffff;">
            <th style="padding:11px 10px;border:1px solid #111827;font-size:16px;text-align:left;">செலவு வகை</th>
            <th style="padding:11px 10px;border:1px solid #111827;font-size:16px;text-align:center;width:90px;">எண்ணிக்கை</th>
            <th style="padding:11px 10px;border:1px solid #111827;font-size:16px;text-align:right;width:155px;">தொகை (₹)</th>
            <th style="padding:11px 10px;border:1px solid #111827;font-size:16px;text-align:right;width:95px;">சதவீதம்</th>
          </tr>
        </thead>
        <tbody>${catTableBody || `<tr><td colspan="4" style="padding:14px;text-align:center;border:1px solid #cbd5e1;font-size:16px;">செலவு பதிவுகள் இல்லை</td></tr>`}</tbody>
        <tfoot>
          <tr style="background:#f1f5f9;">
            <td style="padding:11px 10px;border:1px solid #cbd5e1;font-size:17px;font-weight:700;">இயக்கச் செலவுகள் மொத்தம்</td>
            <td style="padding:11px 10px;border:1px solid #cbd5e1;font-size:17px;font-weight:700;text-align:center;">${sorted.length}</td>
            <td style="padding:11px 10px;border:1px solid #cbd5e1;font-size:18px;font-weight:700;text-align:right;">${fmtINR(operatingSpent, currencyCode)}</td>
            <td style="padding:11px 10px;border:1px solid #cbd5e1;font-size:16px;font-weight:700;text-align:right;">100%</td>
          </tr>
          <tr style="background:#fff4ef;">
            <td colspan="2" style="padding:12px 10px;border:1px solid #ff8a5b;font-size:18px;font-weight:700;color:#c2410c;">மொத்த தொகை (பைக் விலை + செலவுகள்)</td>
            <td colspan="2" style="padding:12px 10px;border:1px solid #ff8a5b;font-size:20px;font-weight:700;color:#c2410c;text-align:right;">${fmtINR(totalOwnership, currencyCode)}</td>
          </tr>
        </tfoot>
      </table>
    </div>

    <div style="margin-bottom:24px;">
      <div style="font-size:20px;font-weight:700;color:#111827;border-left:5px solid #ff5a1f;padding-left:10px;margin-bottom:10px;">
        2. தேதி வாரியான செலவு விவரம்
      </div>
      <table style="width:100%;border-collapse:collapse;">
        <thead>
          <tr style="background:#111827;color:#ffffff;">
            <th style="padding:10px;border:1px solid #111827;font-size:15px;text-align:left;width:120px;">தேதி</th>
            <th style="padding:10px;border:1px solid #111827;font-size:15px;text-align:left;width:210px;">வகை</th>
            <th style="padding:10px;border:1px solid #111827;font-size:15px;text-align:left;">விவரம்</th>
            <th style="padding:10px;border:1px solid #111827;font-size:15px;text-align:right;width:135px;">தொகை (₹)</th>
          </tr>
        </thead>
        <tbody>${dateTableBody || `<tr><td colspan="4" style="padding:14px;text-align:center;border:1px solid #cbd5e1;font-size:16px;">தேதி வாரியான பதிவுகள் இல்லை</td></tr>`}</tbody>
      </table>
    </div>

    <div>
      <div style="font-size:20px;font-weight:700;color:#111827;border-left:5px solid #ff5a1f;padding-left:10px;margin-bottom:10px;">
        3. முழு செலவு பட்டியல்
      </div>
      <table style="width:100%;border-collapse:collapse;">
        <thead>
          <tr style="background:#111827;color:#ffffff;">
            <th style="padding:10px 8px;border:1px solid #111827;font-size:15px;text-align:left;width:115px;">தேதி</th>
            <th style="padding:10px 8px;border:1px solid #111827;font-size:15px;text-align:left;width:185px;">வகை</th>
            <th style="padding:10px 8px;border:1px solid #111827;font-size:15px;text-align:left;">பொருள் / காரணம்</th>
            <th style="padding:10px 8px;border:1px solid #111827;font-size:15px;text-align:center;width:95px;">கட்டணம்</th>
            <th style="padding:10px 8px;border:1px solid #111827;font-size:15px;text-align:right;width:130px;">தொகை (₹)</th>
          </tr>
        </thead>
        <tbody>${ledgerBody || `<tr><td colspan="5" style="padding:14px;text-align:center;border:1px solid #cbd5e1;font-size:16px;">பதிவுகள் இல்லை</td></tr>`}</tbody>
      </table>
    </div>
  `;

  document.body.appendChild(container);
  try {
    const canvas = await html2canvas(container, {
      scale: 2,
      backgroundColor: '#ffffff',
      useCORS: true,
    });

    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const imgW = pageW;
    const imgH = (canvas.height * imgW) / canvas.width;

    let heightLeft = imgH;
    let position = 0;

    pdf.addImage(imgData, 'PNG', 0, position, imgW, imgH);
    heightLeft -= pageH;

    while (heightLeft > 0) {
      position -= pageH;
      pdf.addPage();
      pdf.addImage(imgData, 'PNG', 0, position, imgW, imgH);
      heightLeft -= pageH;
    }

    const safeModel = vehicle.model.replace(/[^a-zA-Z0-9]+/g, '_');
    pdf.save(`MotoTrack_${safeModel}_Tamil_Report_${generatedOn}.pdf`);
  } finally {
    document.body.removeChild(container);
  }
}
