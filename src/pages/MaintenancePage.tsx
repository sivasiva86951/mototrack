import React, { useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  CheckCircle2,
  FileText,
  Pencil,
  Plus,
  Power,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ManualExtractionLoader } from '../components/ManualExtractionLoader';
import { ManualReviewModal } from '../components/ManualReviewModal';
import { ServiceScheduleManager } from '../components/ServiceScheduleManager';
import { useActiveVehicle } from '../store/MotoTrackContext';
import type { ServiceScheduleItem } from '../types';
import { formatCurrency } from '../utils/calculations';
import { evaluateServiceSchedule, getDefaultScheduleForVehicle } from '../utils/maintenanceEngine';

interface MaintenancePageProps {
  onOpenAddMaintenance: () => void;
}

export const MaintenancePage: React.FC<MaintenancePageProps> = ({ onOpenAddMaintenance }) => {
  const {
    currentUser,
    activeVehicle,
    vehicleMaintenanceLogs,
    vehicleDocuments,
    vehicleDocumentJobs,
    vehicleExtractedSpecs,
    updateVehicleSchedule,
    uploadAndProcessManual,
    approveExtractedSpecs,
    deleteVehicleDocument,
    deleteMaintenanceLog,
  } = useActiveVehicle();

  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [reviewDocId, setReviewDocId] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Inline edit state for Service 1, 2, 3
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftDesc, setDraftDesc] = useState('');
  const [draftCost, setDraftCost] = useState('');

  const activeJobs = vehicleDocumentJobs.filter(
    (j) => j.status === 'Uploading' || j.status === 'Processing' || j.status === 'Extracting'
  );
  const reviewSpec = reviewDocId
    ? vehicleExtractedSpecs.find((s) => s.documentId === reviewDocId) || null
    : null;

  const sym = currentUser.currencySymbol;
  const distUnit = currentUser.distanceUnit;

  const baseSchedule = useMemo<ServiceScheduleItem[]>(() => {
    const existing =
      activeVehicle.serviceSchedule && activeVehicle.serviceSchedule.length > 0
        ? activeVehicle.serviceSchedule
        : getDefaultScheduleForVehicle(activeVehicle.vehicleType);
    return existing;
  }, [activeVehicle.serviceSchedule, activeVehicle.vehicleType]);

  const evaluatedSchedule = useMemo(
    () => evaluateServiceSchedule(activeVehicle, vehicleMaintenanceLogs),
    [activeVehicle, vehicleMaintenanceLogs]
  );

  const topThreeServices = evaluatedSchedule.slice(0, 3);

  const serviceCosts = topThreeServices.map((ev) => {
    const enabled = ev.item.enabled !== false;
    const cost = enabled ? Math.max(0, Number(ev.item.cost) || 0) : 0;
    return {
      id: ev.item.id,
      serviceNumber: ev.item.serviceNumber,
      title: ev.item.title,
      enabled,
      cost,
    };
  });

  // All three services are Free Services: Labour Charges = ₹0 always.
  const additionalPartsCost = vehicleMaintenanceLogs.reduce(
    (sum, m) => sum + Math.max(0, Number(m.partsCost) || 0),
    0
  );
  const servicesSum = serviceCosts.reduce((sum, s) => sum + s.cost, 0);
  const totalCost = servicesSum + additionalPartsCost;

  const startEdit = (item: ServiceScheduleItem) => {
    setEditingId(item.id);
    setDraftTitle(item.title);
    setDraftDesc(item.description || '');
    setDraftCost(item.cost !== undefined ? String(item.cost) : '0');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setDraftTitle('');
    setDraftDesc('');
    setDraftCost('');
  };

  const saveServiceEdit = (id: string) => {
    const nextCost = Math.max(0, Number(draftCost) || 0);
    const updated = baseSchedule.map((item) =>
      item.id === id
        ? {
            ...item,
            title: draftTitle.trim() || item.title,
            description: draftDesc.trim(),
            cost: nextCost,
            isFreeService: true,
          }
        : item
    );
    updateVehicleSchedule(activeVehicle.id, updated);
    cancelEdit();
  };

  const toggleServiceEnabled = (id: string) => {
    const updated = baseSchedule.map((item) =>
      item.id === id
        ? {
            ...item,
            enabled: item.enabled === false ? true : false,
          }
        : item
    );
    updateVehicleSchedule(activeVehicle.id, updated);
  };

  const handleManualUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError('');
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      setUploadError('Please upload a PDF owner manual.');
      return;
    }
    try {
      await uploadAndProcessManual(file, {
        title: `${activeVehicle.brand} ${activeVehicle.model} Manual`,
        documentType: 'Owner Manual',
        manufacturer: activeVehicle.brand,
        model: activeVehicle.model,
        variant: activeVehicle.variant,
        year: activeVehicle.year,
      });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to process PDF manual.');
    }
  };

  return (
    <>
      {/* Compact Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="min-w-0">
          <span className="font-label text-label-sm text-primary uppercase tracking-wider font-medium block truncate">
            {activeVehicle.brand} {activeVehicle.model} · {activeVehicle.odometer.toLocaleString()} {distUnit}
          </span>
          <h1 className="font-headline text-headline-lg font-bold text-on-surface">
            Maintenance &amp; Free Services
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setScheduleOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-container-high text-on-surface border border-outline-variant/60 font-label text-label-sm font-medium"
          >
            <BookOpen className="w-3.5 h-3.5 text-primary" />
            Schedule
          </button>
          <button
            type="button"
            onClick={onOpenAddMaintenance}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary-container text-on-primary font-label text-label-sm font-semibold"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Parts / Log
          </button>
        </div>
      </div>

      {/* Editable Free Service 1, 2, 3 Cards */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-2.5 sm:gap-3">
        {topThreeServices.map((ev) => {
          const isEnabled = ev.item.enabled !== false;
          const isEditing = editingId === ev.item.id;
          const serviceCost = isEnabled ? Math.max(0, Number(ev.item.cost) || 0) : 0;

          const badgeClass = !isEnabled
            ? 'bg-surface-container-high text-outline'
            : ev.status === 'Completed'
              ? 'bg-success/15 text-success'
              : ev.status === 'Overdue'
                ? 'bg-error-container/40 text-error'
                : ev.status === 'Due'
                  ? 'bg-warning/20 text-warning'
                  : 'bg-primary-container/15 text-primary';

          return (
            <article
              key={ev.item.id}
              className={`rounded-xl bg-surface-container/80 border p-3 flex flex-col justify-between gap-2 transition-opacity ${
                !isEnabled
                  ? 'opacity-55 border-outline-variant/30'
                  : ev.status === 'Overdue' || ev.status === 'Due'
                    ? 'border-warning/60'
                    : 'border-outline-variant/40'
              }`}
            >
              {isEditing ? (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-mono-sm text-primary font-semibold">
                      Edit Service #{ev.item.serviceNumber}
                    </span>
                    <button
                      type="button"
                      onClick={cancelEdit}
                      aria-label="Cancel edit"
                      className="p-1 rounded-lg text-outline hover:text-on-surface"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    placeholder="Service name"
                    className="w-full rounded-lg bg-surface-container-lowest border border-outline-variant/60 px-2.5 py-1.5 text-xs text-on-surface"
                  />
                  <textarea
                    rows={2}
                    value={draftDesc}
                    onChange={(e) => setDraftDesc(e.target.value)}
                    placeholder="Description / parts included"
                    className="w-full rounded-lg bg-surface-container-lowest border border-outline-variant/60 px-2.5 py-1.5 text-xs text-on-surface resize-none"
                  />
                  <div className="flex items-center gap-2">
                    <label className="flex-1 flex flex-col gap-0.5">
                      <span className="text-[11px] text-on-surface-variant">
                        Material / Service Cost ({sym})
                      </span>
                      <input
                        type="number"
                        min="0"
                        value={draftCost}
                        onChange={(e) => setDraftCost(e.target.value)}
                        placeholder="0"
                        className="w-full rounded-lg bg-surface-container-lowest border border-outline-variant/60 px-2.5 py-1 font-mono text-xs text-on-surface"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => saveServiceEdit(ev.item.id)}
                      className="mt-4 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-primary-container text-on-primary text-xs font-semibold"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Save
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono text-mono-sm text-primary font-semibold">
                          Service #{ev.item.serviceNumber}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-success/15 text-success text-[10px] font-medium">
                          Free · {sym}0 Labour
                        </span>
                      </div>
                      <h2 className="font-headline text-title-md font-semibold text-on-surface truncate mt-0.5">
                        {ev.item.title}
                      </h2>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${badgeClass}`}>
                        {isEnabled ? ev.status : 'Disabled'}
                      </span>
                      <button
                        type="button"
                        onClick={() => startEdit(ev.item)}
                        title="Edit service"
                        aria-label={`Edit Service ${ev.item.serviceNumber}`}
                        className="p-1.5 rounded-lg bg-surface-container-high text-on-surface-variant hover:text-primary"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleServiceEnabled(ev.item.id)}
                        title={isEnabled ? 'Disable service' : 'Enable service'}
                        aria-label={isEnabled ? 'Disable service' : 'Enable service'}
                        className={`p-1.5 rounded-lg ${
                          isEnabled
                            ? 'bg-success/15 text-success'
                            : 'bg-surface-container-high text-outline'
                        }`}
                      >
                        <Power className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {ev.item.description && (
                    <p className="text-xs text-on-surface-variant line-clamp-2 leading-snug">
                      {ev.item.description}
                    </p>
                  )}

                  <div className="flex items-center justify-between gap-2 border-t border-outline-variant/30 pt-2 text-xs">
                    <span className="text-on-surface-variant font-mono truncate">
                      {ev.item.minOdometer !== undefined
                        ? `${(ev.targetMinOdometer ?? ev.item.minOdometer).toLocaleString()}–${(ev.targetMaxOdometer ?? ev.item.maxOdometer ?? ev.item.minOdometer).toLocaleString()} ${distUnit}`
                        : ''}
                    </span>
                    <span className="font-mono font-semibold text-on-surface shrink-0">
                      {formatCurrency(serviceCost, sym)}
                    </span>
                  </div>
                </>
              )}
            </article>
          );
        })}
      </section>

      {/* Clear Service-Wise Cost Breakdown */}
      <section className="rounded-xl bg-surface-container/80 border border-outline-variant/40 p-3.5 flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-label text-label-sm font-semibold uppercase tracking-wider text-on-surface-variant">
            Service Cost Breakdown
          </span>
          <span className="px-2 py-0.5 rounded-full bg-success/15 text-success text-[11px] font-medium">
            Labour Charges: {formatCurrency(0, sym)} (Free Service)
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
          {serviceCosts.map((s) => (
            <div
              key={s.id}
              className="rounded-lg bg-surface-container-lowest/80 border border-outline-variant/30 px-2.5 py-2"
            >
              <span className="text-outline block truncate">
                S{s.serviceNumber}: {s.title}
              </span>
              <span className="font-mono font-semibold text-on-surface">
                {s.enabled ? formatCurrency(s.cost, sym) : `${sym}0 (Off)`}
              </span>
            </div>
          ))}
          <div className="rounded-lg bg-surface-container-lowest/80 border border-outline-variant/30 px-2.5 py-2">
            <span className="text-outline block truncate">
              Material / Parts ({vehicleMaintenanceLogs.length})
            </span>
            <span className="font-mono font-semibold text-on-surface">
              {formatCurrency(additionalPartsCost, sym)}
            </span>
          </div>
          <div className="rounded-lg bg-primary-container/15 border border-primary-container/50 px-2.5 py-2 col-span-2 sm:col-span-1">
            <span className="text-primary text-[11px] font-medium block">Final Total</span>
            <span className="font-headline text-headline-md font-bold text-primary tabular-nums">
              {formatCurrency(totalCost, sym)}
            </span>
          </div>
        </div>
      </section>

      {/* Compact Material & Service Logs */}
      <section className="rounded-xl bg-surface-container/80 border border-outline-variant/40 overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[520px]">
          <thead>
            <tr className="border-b border-outline-variant/40 text-label-sm text-outline">
              <th className="py-2 px-3 font-medium">Service / Material</th>
              <th className="py-2 px-2.5 font-medium">Date</th>
              <th className="py-2 px-2.5 font-medium">Odometer</th>
              <th className="py-2 px-2.5 font-medium">Center</th>
              <th className="py-2 px-3 font-medium text-right">Material Cost</th>
              <th className="py-2 px-3 font-medium text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant/30 text-body-sm">
            {vehicleMaintenanceLogs.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-5 text-center text-xs text-outline">
                  No additional material/parts logs yet.
                </td>
              </tr>
            ) : (
              vehicleMaintenanceLogs.map((r) => (
                <tr key={r.id} className="hover:bg-surface-container-high/50">
                  <td className="py-2 px-3 text-on-surface font-medium">{r.serviceType}</td>
                  <td className="py-2 px-2.5 font-mono text-mono-sm text-on-surface-variant">{r.date}</td>
                  <td className="py-2 px-2.5 font-mono text-mono-sm text-on-surface-variant tabular-nums">
                    {r.odometer.toLocaleString()} {distUnit}
                  </td>
                  <td className="py-2 px-2.5 text-on-surface-variant truncate max-w-[140px]">
                    {r.serviceCenter}
                  </td>
                  <td className="py-2 px-3 font-mono text-mono-md text-on-surface text-right tabular-nums">
                    {formatCurrency(r.partsCost, sym)}
                  </td>
                  <td className="py-2 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => deleteMaintenanceLog(r.id)}
                      aria-label="Delete service record"
                      className="p-1 rounded-lg text-outline hover:text-error hover:bg-error-container/20"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>

      {/* Compact Import Manuals Section */}
      <section className="rounded-xl bg-surface-container/80 border border-outline-variant/40 p-3.5 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-headline text-title-md font-semibold text-on-surface">
              Owner&apos;s Manual (PDF)
            </h2>
            <p className="text-xs text-on-surface-variant">
              Upload a PDF manual to extract service intervals.
            </p>
          </div>
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,application/pdf"
              onChange={handleManualUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary-container text-on-primary font-label text-label-sm font-semibold hover:brightness-110 transition-all"
            >
              <Upload className="w-3.5 h-3.5" />
              Import PDF
            </button>
          </div>
        </div>

        {uploadError && (
          <div className="p-2.5 rounded-lg bg-error-container/25 border border-error/40 text-xs text-error">
            {uploadError}
          </div>
        )}

        {activeJobs.map((job) => (
          <ManualExtractionLoader key={job.id} job={job} />
        ))}

        {vehicleDocuments.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {vehicleDocuments.map((doc) => {
              const job = vehicleDocumentJobs.find((j) => j.documentId === doc.id);
              const isReady = doc.status === 'Review Required' || doc.status === 'Approved';
              const isFailed = doc.status === 'Failed';
              return (
                <div
                  key={doc.id}
                  className="p-2.5 rounded-lg bg-surface-container-lowest/80 border border-outline-variant/40 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="w-4 h-4 text-primary shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-on-surface truncate">{doc.fileName}</p>
                      <p className="text-[11px] text-on-surface-variant">
                        {doc.uploadDate} ·{' '}
                        <span className={isFailed ? 'text-error' : isReady ? 'text-success' : 'text-primary'}>
                          {isReady ? 'Completed' : job?.stage || doc.status}
                        </span>
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {isReady && (
                      <button
                        type="button"
                        onClick={() => setReviewDocId(doc.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary-container/15 text-primary border border-primary-container/40 text-xs font-medium"
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        {doc.status === 'Approved' ? 'View' : 'Review'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => deleteVehicleDocument(doc.id)}
                      aria-label="Delete manual"
                      className="p-1 rounded-lg text-outline hover:text-error hover:bg-error-container/20"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {scheduleOpen && <ServiceScheduleManager onClose={() => setScheduleOpen(false)} />}
      {reviewSpec && (
        <ManualReviewModal
          spec={reviewSpec}
          onApprove={(fields, scheduleDrafts) => {
            approveExtractedSpecs(reviewSpec.id, fields, scheduleDrafts);
            setReviewDocId(null);
          }}
          onClose={() => setReviewDocId(null)}
        />
      )}
    </>
  );
};
