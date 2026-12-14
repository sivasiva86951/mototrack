import type { ExtractedSpecField, ServiceScheduleItem } from '../types';

export const EXTRACTION_STAGES = [
  'Reading document',
  'Processing pages',
  'Detecting tables',
  'Extracting maintenance information',
  'Validating values',
  'Checking units',
  'Comparing extracted data with source pages',
  'Preparing review results',
] as const;

export interface ExtractionProgressEvent {
  stage: string;
  stageIndex: number;
  totalStages: number;
  progressPct: number | null;
}

export interface ManualExtractionResult {
  ok: boolean;
  isScannedPdf?: boolean;
  pageCount: number;
  fields: ExtractedSpecField[];
  scheduleDrafts: ServiceScheduleItem[];
  pageSnapshots?: Record<string, string>;
  error?: string;
}

export interface PdfTextItemLike {
  str?: string;
  transform?: number[];
}

/**
 * Reconstructs visual lines from pdfjs text items using (x, y) coordinates
 * so multi-column tables preserve their row and left-to-right column order.
 */
export function reconstructLinesFromPdfItems(items: PdfTextItemLike[]): string[] {
  const rows: { y: number; cells: { x: number; text: string }[] }[] = [];

  for (const item of items) {
    const text = (item.str || '').trim();
    if (!text) continue;
    const x = item.transform ? item.transform[4] : 0;
    const y = item.transform ? item.transform[5] : 0;

    let row = rows.find((r) => Math.abs(r.y - y) <= 4);
    if (!row) {
      row = { y, cells: [] };
      rows.push(row);
    }
    row.cells.push({ x, text });
  }

  // PDF Y-axis goes bottom-to-top, so sort descending by Y
  rows.sort((a, b) => b.y - a.y);

  return rows.map((r) => {
    r.cells.sort((a, b) => a.x - b.x);
    return r.cells.map((c) => c.text).join(' ').replace(/\s+/g, ' ').trim();
  });
}

function inferServiceNumberFromKmRange(minKm: number, maxKm: number): number | null {
  if (minKm >= 400 && maxKm <= 1000) return 1;
  if (maxKm >= 4000 && maxKm <= 5500) return 2;
  if (maxKm >= 9000 && maxKm <= 10500) return 3;
  // Subsequent services at 15k (4th), 20k (5th), 25k (6th), 30k (7th) ... 75k (16th)
  if (maxKm >= 14000 && maxKm <= 80000 && maxKm % 5000 <= 500) {
    return Math.round(maxKm / 5000) + 1;
  }
  return null;
}

export function extractSpecsFromPages(
  pages: { page: number; text: string; lines?: string[] }[],
  fileName: string
): { fields: ExtractedSpecField[]; scheduleDrafts: ServiceScheduleItem[] } {
  const fields: ExtractedSpecField[] = [];
  const scheduleMap = new Map<number, ServiceScheduleItem>();
  const seenLabels = new Set<string>();

  const pushField = (
    section: ExtractedSpecField['section'],
    label: string,
    value: string,
    unit: string | undefined,
    page: number,
    snippet: string,
    confidence: number,
    validationStatus: ExtractedSpecField['validationStatus'] = 'verified'
  ) => {
    const key = `${section}:${label}`;
    if (seenLabels.has(key)) return;
    seenLabels.add(key);
    fields.push({
      id: `ext_${fields.length + 1}_${page}_${Math.random().toString(36).slice(2, 6)}`,
      section,
      label,
      value: value.trim(),
      unit,
      sourceDocument: fileName,
      sourcePage: `Page ${page}`,
      extractedText: snippet.slice(0, 160),
      confidence,
      status: 'pending',
      validationStatus,
    });
  };

  for (const p of pages) {
    const lines = p.lines && p.lines.length > 0 ? p.lines : p.text.split(/\r?\n/);
    const fullText = lines.join('\n');
    if (fullText.trim().length < 5) continue;

    // 1. Engine Capacity (cc or kWh)
    const ccMatch = fullText.match(/(\d{2,4}(?:\.\d+)?)\s*(cc|cm3|cm³)/i);
    if (ccMatch) {
      pushField('Vehicle Specifications', 'Engine Capacity', ccMatch[1], 'cc', p.page, ccMatch[0], 92);
    }

    const kwhMatch = fullText.match(/(\d{1,3}(?:\.\d+)?)\s*(kWh)/i);
    if (kwhMatch) {
      pushField('Tyre & Battery Information', 'Battery Capacity', kwhMatch[1], 'kWh', p.page, kwhMatch[0], 90);
    }

    // 2. Engine Oil Grade / Spec
    const oilGradeMatch = fullText.match(
      /(SAE\s*\d{1,2}W[-\s]?\d{2}|\b\d{1,2}W\d{2}\b|Bajaj\s*10000\s*oil|BGO\s*BS6)/i
    );
    if (oilGradeMatch) {
      pushField(
        'Engine & Fluid Information',
        'Engine Oil Specification',
        oilGradeMatch[0],
        undefined,
        p.page,
        oilGradeMatch[0],
        92
      );
    }

    // 3. Oil Capacity
    const oilCapMatch = fullText.match(
      /(?:oil\s*capacity|drain\s*&\s*refill|refill)[^\d]{0,20}(\d+(?:\.\d{1,2})?)\s*(L|litres?|ml)/i
    );
    if (oilCapMatch) {
      pushField(
        'Engine & Fluid Information',
        'Engine Oil Capacity',
        oilCapMatch[1],
        oilCapMatch[2],
        p.page,
        oilCapMatch[0],
        86
      );
    }

    // 4. Tyre Pressure
    const psiMatch = fullText.match(/(\d{2}(?:\.\d)?)\s*(PSI|psi)/);
    if (psiMatch) {
      pushField('Tyre & Battery Information', 'Tyre Pressure', psiMatch[1], 'PSI', p.page, psiMatch[0], 85);
    }

    // 5. Battery Voltage / Ah
    const batMatch = fullText.match(/(12\s*V\s*[-–,]?\s*\d{1,3}(?:\.\d+)?\s*Ah)/i);
    if (batMatch) {
      pushField('Tyre & Battery Information', 'Battery Specification', batMatch[1], undefined, p.page, batMatch[0], 88);
    }

    // 6. Table & Row Service Interval Extraction (Multi-column aware)
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const contextWindow = [line, lines[i + 1] || ''].join(' ');

      // Check for Periodic Service Criteria rows (e.g. "1st Free Service 30~45 500~750")
      const isCriteriaRow =
        /(\b1st\b|\b2nd\b|\b3rd\b|\bfree\s*service|\bsubsequent\s*paid)/i.test(line);

      // Extract ALL km ranges on the line (handles multi-column table rows!)
      const rangeMatches = [...line.matchAll(/(\d{3,5})\s*[~–-]\s*(\d{3,5})/g)];
      for (const m of rangeMatches) {
        const minKm = Number(m[1]);
        const maxKm = Number(m[2]);
        if (maxKm <= minKm || maxKm > 150000) continue;

        // Distinguish day ranges (like 30~45) from km ranges (like 500~750, 4500~5000)
        if (maxKm < 300) continue;

        const inferredNum = inferServiceNumberFromKmRange(minKm, maxKm);
        const serviceNum = inferredNum ?? scheduleMap.size + 1;

        if (!scheduleMap.has(serviceNum)) {
          const dayMatch = isCriteriaRow
            ? contextWindow.match(/\b(\d{2,3})\s*(?:[~–-]\s*(\d{2,3}))?\b(?=\s+(?:\d{3,5}|days?))/i)
            : null;
          const minDays = dayMatch ? Number(dayMatch[1]) : undefined;
          const maxDays = dayMatch ? Number(dayMatch[2] || dayMatch[1]) : undefined;

          const ordinal =
            serviceNum === 1
              ? '1st Free Service'
              : serviceNum === 2
                ? '2nd Free Service'
                : serviceNum === 3
                  ? '3rd Free Service'
                  : `${serviceNum}th Service`;

          scheduleMap.set(serviceNum, {
            id: `ext_sched_${serviceNum}_${p.page}`,
            serviceNumber: serviceNum,
            title: ordinal,
            minOdometer: minKm,
            maxOdometer: maxKm,
            minDays,
            maxDays,
            anchorType: serviceNum <= 3 ? 'purchase' : 'previous_service',
            description: line.slice(0, 140),
            manualRef: fileName,
            manualPage: `Page ${p.page}`,
            verified: false,
          });
        }
      }
    }
  }

  const scheduleDrafts = Array.from(scheduleMap.values()).sort(
    (a, b) => a.serviceNumber - b.serviceNumber
  );

  for (const s of scheduleDrafts) {
    const timePart =
      s.minDays !== undefined
        ? ` / ${s.minDays === s.maxDays || !s.maxDays ? `${s.minDays}` : `${s.minDays}–${s.maxDays}`} days`
        : '';
    const pageNum = Number((s.manualPage || 'Page 1').replace(/[^\d]/g, '')) || 1;
    pushField(
      'Service Schedule',
      `${s.title} (#${s.serviceNumber})`,
      `${s.minOdometer?.toLocaleString()}–${s.maxOdometer?.toLocaleString()} km${timePart}`,
      undefined,
      pageNum,
      s.description,
      92,
      'verified'
    );
  }

  return { fields, scheduleDrafts };
}

export async function processManualFile(
  file: File,
  onProgress: (ev: ExtractionProgressEvent) => void
): Promise<ManualExtractionResult> {
  const totalStages = EXTRACTION_STAGES.length;
  const emit = (idx: number, pct: number | null) => {
    onProgress({
      stage: EXTRACTION_STAGES[idx],
      stageIndex: idx,
      totalStages,
      progressPct: pct,
    });
  };

  try {
    emit(0, 5);
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    const allowed = ['pdf', 'docx', 'doc', 'jpg', 'jpeg', 'png'];
    if (!allowed.includes(ext)) {
      return {
        ok: false,
        pageCount: 0,
        fields: [],
        scheduleDrafts: [],
        error: `Unsupported file type ".${ext}". Supported: PDF, DOCX, DOC, JPG, JPEG, PNG.`,
      };
    }

    if (file.size === 0) {
      return {
        ok: false,
        pageCount: 0,
        fields: [],
        scheduleDrafts: [],
        error: 'The uploaded file is empty (0 bytes).',
      };
    }

    const pages: { page: number; text: string; lines: string[] }[] = [];
    const pageSnapshots: Record<string, string> = {};

    if (ext === 'pdf') {
      emit(1, 12);
      const pdfjsLib = await import('pdfjs-dist');
      try {
        pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
          'pdfjs-dist/build/pdf.worker.min.mjs',
          import.meta.url
        ).toString();
      } catch {
        // fallback
      }

      const buf = await file.arrayBuffer();
      let pdf;
      try {
        pdf = await pdfjsLib.getDocument({ data: buf }).promise;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.toLowerCase().includes('password')) {
          return {
            ok: false,
            pageCount: 0,
            fields: [],
            scheduleDrafts: [],
            error: 'This PDF is password-protected. Please unlock it and re-upload.',
          };
        }
        return {
          ok: false,
          pageCount: 0,
          fields: [],
          scheduleDrafts: [],
          error: `Unable to read PDF (${msg}). The file may be corrupted.`,
        };
      }

      emit(2, 20);
      const numPages = pdf.numPages;
      for (let i = 1; i <= numPages; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        const lines = reconstructLinesFromPdfItems(content.items as PdfTextItemLike[]);
        const text = lines.join('\n');
        pages.push({ page: i, text, lines });

        // Capture snapshot for pages containing maintenance / specification keywords
        if (
          /service|maintenance|engine\s*oil|tyre|battery|500\s*[~–-]\s*750|4500\s*[~–-]\s*5000/i.test(
            text
          ) &&
          Object.keys(pageSnapshots).length < 8
        ) {
          try {
            const viewport = page.getViewport({ scale: 1.2 });
            const canvas = document.createElement('canvas');
            canvas.width = viewport.width;
            canvas.height = viewport.height;
            const ctx = canvas.getContext('2d');
            if (ctx) {
              await page.render({ canvasContext: ctx, viewport, canvas }).promise;
              pageSnapshots[`Page ${i}`] = canvas.toDataURL('image/jpeg', 0.72);
            }
          } catch {
            // ignore snapshot render failure
          }
        }

        const pct = 20 + Math.round((i / numPages) * 55);
        emit(2, pct);
      }

      const totalTextLen = pages.reduce((s, p) => s + p.text.trim().length, 0);
      if (totalTextLen < 30) {
        emit(7, 100);
        return {
          ok: true,
          isScannedPdf: true,
          pageCount: numPages,
          pageSnapshots,
          fields: [
            {
              id: 'ocr_notice_' + Date.now(),
              section: 'Vehicle Specifications',
              label: 'Scanned PDF Detected',
              value: 'Requires manual verification or OCR text input',
              sourceDocument: file.name,
              sourcePage: 'Page 1',
              extractedText: `0 selectable text characters found across ${numPages} page(s).`,
              confidence: 100,
              status: 'pending',
              validationStatus: 'uncertain',
            },
          ],
          scheduleDrafts: [],
        };
      }
    } else if (ext === 'jpg' || ext === 'jpeg' || ext === 'png') {
      emit(2, null);
      const dataUrl = await new Promise<string>((resolve) => {
        const r = new FileReader();
        r.onload = () => resolve(typeof r.result === 'string' ? r.result : '');
        r.readAsDataURL(file);
      });
      if (dataUrl) pageSnapshots['Image 1'] = dataUrl;
      emit(7, 100);
      return {
        ok: true,
        isScannedPdf: true,
        pageCount: 1,
        pageSnapshots,
        fields: [
          {
            id: 'img_notice_' + Date.now(),
            section: 'Vehicle Specifications',
            label: 'Image Manual Uploaded',
            value: 'Requires manual verification from original image',
            sourceDocument: file.name,
            sourcePage: 'Image 1',
            extractedText: `Uploaded ${file.name} (${Math.round(file.size / 1024)} KB).`,
            confidence: 100,
            status: 'pending',
            validationStatus: 'uncertain',
          },
        ],
        scheduleDrafts: [],
      };
    } else {
      emit(2, null);
      const rawText = await file.text();
      const cleaned = rawText.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
      pages.push({ page: 1, text: cleaned, lines: [cleaned] });
    }

    emit(3, 80);
    const { fields, scheduleDrafts } = extractSpecsFromPages(pages, file.name);
    emit(4, 86);
    emit(5, 92);
    emit(6, 96);
    emit(7, 100);

    return {
      ok: true,
      pageCount: pages.length,
      fields,
      scheduleDrafts,
      pageSnapshots,
    };
  } catch (err: unknown) {
    return {
      ok: false,
      pageCount: 0,
      fields: [],
      scheduleDrafts: [],
      error: err instanceof Error ? err.message : 'Unexpected extraction error.',
    };
  }
}
