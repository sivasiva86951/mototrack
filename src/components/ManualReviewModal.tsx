import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { Check, FileText, Pencil, X } from 'lucide-react';
import type { ExtractedSpecField, ExtractedVehicleSpecs, ServiceScheduleItem } from '../types';

interface ManualReviewModalProps {
  spec: ExtractedVehicleSpecs;
  onApprove: (fields: ExtractedSpecField[], scheduleDrafts: ServiceScheduleItem[]) => void;
  onClose: () => void;
}

const SECTIONS: ExtractedSpecField['section'][] = [
  'Vehicle Specifications',
  'Engine & Fluid Information',
  'Service Schedule',
  'Maintenance Checklist',
  'Replacement Intervals',
  'Tyre & Battery Information',
];

export const ManualReviewModal: React.FC<ManualReviewModalProps> = ({
  spec,
  onApprove,
  onClose,
}) => {
  const [fields, setFields] = useState<ExtractedSpecField[]>(() => [...spec.fields]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editVal, setEditVal] = useState('');

  const pageKeys = useMemo(() => {
    const keys = new Set<string>();
    if (spec.pageSnapshots) Object.keys(spec.pageSnapshots).forEach((k) => keys.add(k));
    fields.forEach((f) => keys.add(f.sourcePage));
    return Array.from(keys);
  }, [spec.pageSnapshots, fields]);

  const [selectedPage, setSelectedPage] = useState<string>(pageKeys[0] || 'Page 1');
  const [activeSnippet, setActiveSnippet] = useState<string>(fields[0]?.extractedText || '');

  const updateFieldStatus = (id: string, status: ExtractedSpecField['status']) => {
    setFields((prev) => prev.map((f) => (f.id === id ? { ...f, status } : f)));
  };

  const saveEdit = (id: string) => {
    setFields((prev) =>
      prev.map((f) =>
        f.id === id ? { ...f, value: editVal, status: 'edited', validationStatus: 'verified' } : f
      )
    );
    setEditingId(null);
  };

  const handleApproveAll = () => {
    const approved = fields.map((f) =>
      f.status === 'pending' ? { ...f, status: 'approved' as const } : f
    );
    // Keep only non-rejected service schedule items
    const rejectedTitles = new Set(
      approved.filter((f) => f.status === 'rejected').map((f) => f.label)
    );
    const filteredSched = spec.scheduleDrafts.filter(
      (s) => !rejectedTitles.has(`${s.title} (#${s.serviceNumber})`)
    );
    onApprove(approved, filteredSched);
  };

  const snapshotUrl = spec.pageSnapshots?.[selectedPage];

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18 }}
        className="fixed inset-0 bg-scrim/75 backdrop-blur-xs"
      />
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 10, scale: 0.97 }}
        transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
        className="relative z-10 w-full max-w-6xl rounded-2xl bg-surface-container-high text-on-surface border border-outline-variant/60 shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col"
      >
        <header className="shrink-0 flex items-start justify-between gap-4 p-4 sm:p-5 border-b border-outline-variant/40">
          <div>
            <h2 className="font-headline text-headline-sm font-semibold text-on-surface">
              Review Your Vehicle Specifications
            </h2>
            <p className="text-xs text-on-surface-variant mt-0.5">
              Compare Original Manual pages against Extracted Data. Only approved values become active.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="w-8 h-8 rounded-lg bg-surface-container-highest text-on-surface-variant hover:text-on-surface flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* Two-Column Verification Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-outline-variant/40">
          {/* LEFT: ORIGINAL MANUAL */}
          <div className="lg:col-span-5 p-4 flex flex-col gap-3 bg-surface-container-low">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-primary uppercase tracking-wider">
                Original Manual
              </span>
              {pageKeys.length > 0 && (
                <select
                  value={selectedPage}
                  onChange={(e) => setSelectedPage(e.target.value)}
                  className="rounded-lg bg-surface-container-lowest border border-outline-variant/60 px-2.5 py-1 text-xs font-mono text-on-surface"
                >
                  {pageKeys.map((pk) => (
                    <option key={pk} value={pk}>
                      {pk}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {snapshotUrl ? (
              <div className="rounded-xl overflow-hidden border border-outline-variant/40 bg-white">
                <img
                  src={snapshotUrl}
                  alt={`Original manual ${selectedPage}`}
                  className="w-full h-auto object-contain max-h-[420px]"
                />
              </div>
            ) : (
              <div className="rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-6 text-center flex flex-col items-center gap-2 text-outline">
                <FileText className="w-8 h-8 text-primary/60" />
                <span className="text-xs">
                  Page image snapshot unavailable for {selectedPage}. See extracted source text below.
                </span>
              </div>
            )}

            {activeSnippet && (
              <div className="rounded-xl bg-surface-container-lowest border border-primary-container/30 p-3">
                <span className="text-[11px] text-primary font-semibold uppercase tracking-wider block mb-1">
                  Source Text ({selectedPage})
                </span>
                <p className="font-mono text-xs text-on-surface-variant break-words">
                  {activeSnippet}
                </p>
              </div>
            )}
          </div>

          {/* RIGHT: EXTRACTED DATA */}
          <div className="lg:col-span-7 p-4 flex flex-col gap-4 overflow-y-auto max-h-[68vh]">
            <span className="text-xs font-semibold text-secondary uppercase tracking-wider">
              Extracted Data ({fields.length} items)
            </span>

            {fields.length === 0 ? (
              <p className="text-sm text-outline py-6 text-center">
                No structured specification fields were detected. You can add intervals in Maintenance.
              </p>
            ) : (
              SECTIONS.map((sec) => {
                const group = fields.filter((f) => f.section === sec);
                if (group.length === 0) return null;
                return (
                  <section key={sec} className="flex flex-col gap-2">
                    <h3 className="text-xs font-semibold text-primary uppercase tracking-wider">
                      {sec}
                    </h3>
                    {group.map((f) => (
                      <div
                        key={f.id}
                        onClick={() => {
                          setSelectedPage(f.sourcePage);
                          setActiveSnippet(f.extractedText);
                        }}
                        className={`p-3 rounded-xl border flex flex-col gap-1.5 cursor-pointer transition-colors ${
                          f.status === 'rejected'
                            ? 'bg-surface-container-lowest/40 border-outline-variant/20 opacity-50'
                            : 'bg-surface-container-lowest border-outline-variant/50 hover:border-primary/50'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs text-outline">{f.label}</div>
                            {editingId === f.id ? (
                              <div
                                className="flex items-center gap-2 mt-1"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <input
                                  type="text"
                                  value={editVal}
                                  onChange={(e) => setEditVal(e.target.value)}
                                  className="rounded-lg bg-surface-container border border-primary px-2.5 py-1 text-xs text-on-surface"
                                />
                                <button
                                  type="button"
                                  onClick={() => saveEdit(f.id)}
                                  className="px-2.5 py-1 rounded-lg bg-primary-container text-on-primary text-xs font-medium"
                                >
                                  Save
                                </button>
                              </div>
                            ) : (
                              <div className="text-sm font-semibold text-on-surface">
                                {f.value} {f.unit || ''}
                              </div>
                            )}
                          </div>

                          <div
                            className="flex items-center gap-1 shrink-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <span className="px-2 py-0.5 rounded-full bg-surface-container-high text-[10px] font-mono text-secondary">
                              {f.confidence}% · {f.validationStatus || 'verified'}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(f.id);
                                setEditVal(f.value);
                              }}
                              aria-label="Edit value"
                              className="p-1 rounded-lg text-outline hover:text-primary"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => updateFieldStatus(f.id, 'approved')}
                              aria-label="Approve value"
                              className={`p-1 rounded-lg ${
                                f.status === 'approved' || f.status === 'edited'
                                  ? 'text-success bg-success/15'
                                  : 'text-outline hover:text-success'
                              }`}
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => updateFieldStatus(f.id, 'rejected')}
                              aria-label="Reject value"
                              className="p-1 rounded-lg text-outline hover:text-error"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="text-[11px] text-outline flex items-center justify-between gap-2">
                          <span className="truncate">
                            Source: {f.sourceDocument}, {f.sourcePage}
                          </span>
                          <span className="capitalize">{f.status}</span>
                        </div>
                      </div>
                    ))}
                  </section>
                );
              })
            )}
          </div>
        </div>

        <footer className="flex items-center justify-end gap-2.5 px-5 py-3.5 bg-surface-container border-t border-outline-variant/40">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-surface-container-high text-on-surface border border-outline-variant/60 text-sm"
          >
            Close
          </button>
          <button
            type="button"
            onClick={handleApproveAll}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary-container text-on-primary text-sm font-semibold"
          >
            <Check className="w-4 h-4" />
            Approve &amp; Activate
          </button>
        </footer>
      </motion.div>
    </div>,
    document.body
  );
};
