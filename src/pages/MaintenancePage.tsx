import React, { useMemo, useRef, useState } from 'react';
import { BookOpen, CalendarClock, CheckCircle2, FileText, Gauge, Plus, Trash2, Upload } from 'lucide-react';
import { ManualExtractionLoader } from '../components/ManualExtractionLoader';
import { ManualReviewModal } from '../components/ManualReviewModal';
import { ServiceScheduleManager } from '../components/ServiceScheduleManager';
import { useActiveVehicle } from '../store/MotoTrackContext';
import { formatCurrency } from '../utils/calculations';
import { evaluateServiceSchedule } from '../utils/maintenanceEngine';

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
    uploadAndProcessManual,
    approveExtractedSpecs,
    deleteVehicleDocument,
    deleteMaintenanceLog,
  } = useActiveVehicle();
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [reviewDocId, setReviewDocId] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeJobs = vehicleDocumentJobs.filter(
    (j) => j.status === 'Uploading' || j.status === 'Processing' || j.status === 'Extracting'
  );
  const reviewSpec = reviewDocId
    ? vehicleExtractedSpecs.find((s) => s.documentId === reviewDocId) || null
    : null;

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

  const sym = currentUser.currencySymbol;
  const distUnit = currentUser.distanceUnit;

  const evaluatedSchedule = useMemo(
    () => evaluateServiceSchedule(activeVehicle, vehicleMaintenanceLogs),
    [activeVehicle, vehicleMaintenanceLogs]
  );

  const totalParts = vehicleMaintenanceLogs.reduce((s, m) => s + m.partsCost, 0);
  const totalLabour = vehicleMaintenanceLogs.reduce((s, m) => s + m.labourCost, 0);

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="font-label text-label-sm text-primary uppercase tracking-wider font-medium">
            {activeVehicle.brand} {activeVehicle.model} ({activeVehicle.year}) · Current Odometer:{' '}
            {activeVehicle.odometer.toLocaleString()} {distUnit}
          </span>
          <h1 className="font-headline text-headline-lg font-bold text-on-surface">
            Maintenance &amp; Service Schedule
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setScheduleOpen(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-surface-container-high text-on-surface border border-outline-variant/60 font-label text-label-sm font-medium"
          >
            <BookOpen className="w-4 h-4 text-primary" />
            Manage / Import Schedule
          </button>
          <button
            type="button"
            onClick={onOpenAddMaintenance}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary-container text-on-primary font-label text-label-sm font-semibold"
          >
            <Plus className="w-4 h-4" />
            Log Service Record
          </button>
        </div>
      </div>

      {/* Vehicle-Specific Service Timeline */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {evaluatedSchedule.slice(0, 3).map((ev) => {
          const badgeClass =
            ev.status === 'Completed'
              ? 'bg-success/15 text-success'
              : ev.status === 'Overdue'
                ? 'bg-error-container/40 text-error'
                : ev.status === 'Due'
                  ? 'bg-warning/20 text-warning'
                  : ev.status === 'Approaching'
                    ? 'bg-primary-container/20 text-primary'
                    : 'bg-surface-container-high text-on-surface-variant';

          return (
            <article
              key={ev.item.id}
              className={`rounded-2xl bg-surface-container/80 border p-4 flex flex-col justify-between gap-3 ${
                ev.status === 'Overdue' || ev.status === 'Due'
                  ? 'border-warning/60'
                  : 'border-outline-variant/40'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-mono-sm text-primary">
                    Service #{ev.item.serviceNumber}
                  </span>
                  <h2 className="font-headline text-title-md font-semibold text-on-surface">
                    {ev.item.title}
                  </h2>
                </div>
                <span className={`px-2.5 py-0.5 rounded-full text-label-sm font-medium ${badgeClass}`}>
                  {ev.status}
                </span>
              </div>

              <div className="flex flex-col gap-1.5 text-xs text-on-surface-variant">
                {ev.item.minOdometer !== undefined && (
                  <div className="flex items-center gap-1.5">
                    <Gauge className="w-3.5 h-3.5 text-primary shrink-0" />
                    <span>
                      Distance window:{' '}
                      <strong className="font-mono text-on-surface">
                        {ev.targetMinOdometer !== null
                          ? `${ev.targetMinOdometer.toLocaleString()}–${(ev.targetMaxOdometer ?? ev.targetMinOdometer).toLocaleString()} ${distUnit}`
                          : `${ev.item.minOdometer.toLocaleString()}–${(ev.item.maxOdometer ?? ev.item.minOdometer).toLocaleString()} ${distUnit}`}
                      </strong>
                    </span>
                  </div>
                )}

                {ev.item.minDays !== undefined && (
                  <div className="flex items-center gap-1.5">
                    <CalendarClock className="w-3.5 h-3.5 text-secondary shrink-0" />
                    <span>
                      Time window:{' '}
                      <strong className="font-mono text-on-surface">
                        {ev.item.minDays === ev.item.maxDays || !ev.item.maxDays
                          ? `${ev.item.minDays} days`
                          : `${ev.item.minDays}–${ev.item.maxDays} days`}
                      </strong>{' '}
                      ({ev.item.anchorType === 'purchase' ? 'from purchase' : 'from prev service'})
                    </span>
                  </div>
                )}

                {ev.status !== 'Completed' && ev.remainingKmToMin !== null && (
                  <p className="font-mono text-on-surface pt-1">
                    Remaining: <span className="text-primary">{ev.remainingKmToMin.toLocaleString()} {distUnit}</span>
                    {ev.remainingDaysToMin !== null && (
                      <> · <span className="text-secondary">{ev.remainingDaysToMin} days</span></>
                    )}
                  </p>
                )}

                {ev.item.requiredParts && ev.item.requiredParts.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {ev.item.requiredParts.slice(0, 3).map((p) => (
                      <span
                        key={p}
                        className="px-2 py-0.5 rounded-md bg-surface-container-high text-[11px] text-on-surface-variant"
                      >
                        {p}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <p className="text-xs text-outline border-t border-outline-variant/30 pt-2">
                {ev.triggerReason}
              </p>
            </article>
          );
        })}
      </section>

      {/* Total Service Spend Summary */}
      <section className="rounded-2xl bg-surface-container/80 border border-outline-variant/40 p-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="font-label text-label-sm text-on-surface-variant">
            Total Service Spend ({vehicleMaintenanceLogs.length} Records)
          </span>
          <h3 className="font-headline text-headline-md font-bold text-on-surface tabular-nums">
            {formatCurrency(totalParts + totalLabour, sym)}
          </h3>
        </div>
        <div className="flex items-center gap-6 text-sm">
          <div>
            <span className="text-xs text-outline block">Spare Parts</span>
            <span className="font-mono font-semibold text-on-surface">
              {formatCurrency(totalParts, sym)}
            </span>
          </div>
          <div>
            <span className="text-xs text-outline block">Labour</span>
            <span className="font-mono font-semibold text-on-surface">
              {formatCurrency(totalLabour, sym)}
            </span>
          </div>
        </div>
      </section>

      {/* Service History Table */}
      <section className="rounded-2xl bg-surface-container/80 border border-outline-variant/40 overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[640px]">
          <thead>
            <tr className="border-b border-outline-variant/40 text-label-sm text-outline">
              <th className="py-3 px-4 font-medium">Service Type</th>
              <th className="py-3 px-3 font-medium">Date</th>
              <th className="py-3 px-3 font-medium">Odometer</th>
              <th className="py-3 px-3 font-medium">Service Center</th>
              <th className="py-3 px-3 font-medium">Parts / Labour</th>
              <th className="py-3 px-4 font-medium text-right">Total</th>
              <th className="py-3 px-4 font-medium text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant/30 text-body-sm">
            {vehicleMaintenanceLogs.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-outline">
                  No maintenance logs yet. Click &ldquo;Log Service Record&rdquo; when you complete a service.
                </td>
              </tr>
            ) : (
              vehicleMaintenanceLogs.map((r) => (
                <tr key={r.id} className="hover:bg-surface-container-high/50">
                  <td className="py-3 px-4 text-on-surface font-medium">{r.serviceType}</td>
                  <td className="py-3 px-3 font-mono text-mono-sm text-on-surface-variant">{r.date}</td>
                  <td className="py-3 px-3 font-mono text-mono-sm text-on-surface-variant tabular-nums">
                    {r.odometer.toLocaleString()} {distUnit}
                  </td>
                  <td className="py-3 px-3 text-on-surface-variant">{r.serviceCenter}</td>
                  <td className="py-3 px-3 font-mono text-mono-sm text-on-surface-variant">
                    {formatCurrency(r.partsCost, sym)} / {formatCurrency(r.labourCost, sym)}
                  </td>
                  <td className="py-3 px-4 font-mono text-mono-md text-on-surface text-right tabular-nums">
                    {formatCurrency(r.partsCost + r.labourCost, sym)}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => deleteMaintenanceLog(r.id)}
                      aria-label="Delete service record"
                      className="p-1.5 rounded-lg text-outline hover:text-error hover:bg-error-container/20"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>

      {/* Import Manuals Section */}
      <section className="rounded-2xl bg-surface-container/80 border border-outline-variant/40 p-5 flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="font-label text-label-sm text-primary uppercase tracking-wider font-medium">
              Owner&apos;s Manual PDF Extraction
            </span>
            <h2 className="font-headline text-title-lg font-semibold text-on-surface">
              Import Manuals
            </h2>
            <p className="text-xs text-on-surface-variant mt-0.5">
              Upload your vehicle&apos;s official PDF manual to extract and verify maintenance schedules.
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
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary-container text-on-primary font-label text-label-sm font-semibold hover:brightness-110 transition-all"
            >
              <Upload className="w-4 h-4" />
              Import Manual (PDF)
            </button>
          </div>
        </div>

        {uploadError && (
          <div className="p-3 rounded-xl bg-error-container/25 border border-error/40 text-xs text-error">
            {uploadError}
          </div>
        )}

        {activeJobs.map((job) => (
          <ManualExtractionLoader key={job.id} job={job} />
        ))}

        {vehicleDocuments.length === 0 && activeJobs.length === 0 ? (
          <div className="p-5 rounded-xl bg-surface-container-lowest/60 border border-outline-variant/30 text-center text-xs text-on-surface-variant">
            No manuals imported for {activeVehicle.brand} {activeVehicle.model} yet. Upload a PDF manual to begin.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {vehicleDocuments.map((doc) => {
              const job = vehicleDocumentJobs.find((j) => j.documentId === doc.id);
              const isReady = doc.status === 'Review Required' || doc.status === 'Approved';
              const isFailed = doc.status === 'Failed';
              return (
                <div
                  key={doc.id}
                  className="p-4 rounded-xl bg-surface-container-lowest/80 border border-outline-variant/40 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-primary-container/15 text-primary flex items-center justify-center shrink-0">
                      <FileText className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-on-surface truncate">{doc.fileName}</p>
                      <p className="text-[11px] text-on-surface-variant">
                        {doc.uploadDate} ·{' '}
                        <span className={isFailed ? 'text-error' : isReady ? 'text-success' : 'text-primary'}>
                          {isReady ? 'Completed' : job?.stage || doc.status}
                        </span>
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {isReady && (
                      <button
                        type="button"
                        onClick={() => setReviewDocId(doc.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-primary-container/15 text-primary border border-primary-container/40 text-xs font-medium hover:bg-primary-container/25"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {doc.status === 'Approved' ? 'View' : 'Review'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => deleteVehicleDocument(doc.id)}
                      aria-label="Delete manual"
                      className="p-1.5 rounded-lg text-outline hover:text-error hover:bg-error-container/20"
                    >
                      <Trash2 className="w-4 h-4" />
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
