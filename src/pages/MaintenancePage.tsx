import React, { useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  CheckCircle2,
  FileText,
  History,
  MessageCircle,
  Pencil,
  Plus,
  Power,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { AuditHistoryModal } from '../components/AuditHistoryModal';
import { ConfirmDialog } from '../components/ui/confirm-dialog';
import { Pagination, usePagination } from '../components/ui/pagination';
import { ManualExtractionLoader } from '../components/ManualExtractionLoader';
import { ManualReviewModal } from '../components/ManualReviewModal';
import { ServiceScheduleManager } from '../components/ServiceScheduleManager';
import { useActiveVehicle } from '../store/MotoTrackContext';
import type { MaintenanceRecord, ServiceScheduleItem } from '../types';
import { formatCurrency } from '../utils/calculations';
import {
  evaluateServiceSchedule,
  getDefaultScheduleForVehicle,
  validateServiceScheduleItem,
} from '../utils/maintenanceEngine';
import { buildMaintenanceWhatsAppMessage, openWhatsAppNotification } from '../utils/whatsapp';
import { VehicleHealthCard } from '../components/VehicleHealthCard';
import { computeVehicleHealth } from '../utils/vehicleHealth';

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
    updateMaintenanceLog,
    uploadAndProcessManual,
    approveExtractedSpecs,
    deleteVehicleDocument,
    deleteMaintenanceLog,
  } = useActiveVehicle();

  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<{ label: string; onConfirm: () => void } | null>(null);
  const [configOpen, setConfigOpen] = useState(false);
  const [historyFilter, setHistoryFilter] = useState<{ open: boolean; recordId?: string; title?: string }>({
    open: false,
  });
  const [reviewDocId, setReviewDocId] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Inline edit state for Service 1, 2, 3 cards
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftDesc, setDraftDesc] = useState('');
  const [draftMinKm, setDraftMinKm] = useState('');
  const [draftMaxKm, setDraftMaxKm] = useState('');
  const [draftMinDays, setDraftMinDays] = useState('');
  const [draftMaxDays, setDraftMaxDays] = useState('');
  const [draftKmOnly, setDraftKmOnly] = useState(false);
  const [draftCost, setDraftCost] = useState('');
  const [serviceError, setServiceError] = useState('');

  // Admin bulk service configuration state
  const [configDraft, setConfigDraft] = useState<ServiceScheduleItem[]>([]);
  const [configError, setConfigError] = useState('');

  // Inline edit state for individual Maintenance Logs
  const [editingLogId, setEditingLogId] = useState<string | null>(null);
  const [logDraft, setLogDraft] = useState<{
    serviceType: string;
    date: string;
    odometer: string;
    serviceCenter: string;
    partsCost: string;
  }>({ serviceType: '', date: '', odometer: '', serviceCenter: '', partsCost: '' });
  const [logError, setLogError] = useState('');

  const activeJobs = vehicleDocumentJobs.filter(
    (j) => j.status === 'Uploading' || j.status === 'Processing' || j.status === 'Extracting'
  );
  const reviewSpec = reviewDocId
    ? vehicleExtractedSpecs.find((s) => s.documentId === reviewDocId) || null
    : null;

  const sym = currentUser.currencySymbol;
  const distUnit = currentUser.distanceUnit;

  const baseSchedule = useMemo<ServiceScheduleItem[]>(() => {
    return activeVehicle.serviceSchedule && activeVehicle.serviceSchedule.length > 0
      ? activeVehicle.serviceSchedule
      : getDefaultScheduleForVehicle(activeVehicle.vehicleType);
  }, [activeVehicle.serviceSchedule, activeVehicle.vehicleType]);

  const evaluatedSchedule = useMemo(
    () => evaluateServiceSchedule(activeVehicle, vehicleMaintenanceLogs),
    [activeVehicle, vehicleMaintenanceLogs]
  );

  const healthItems = useMemo(
    () => computeVehicleHealth(activeVehicle, vehicleMaintenanceLogs),
    [activeVehicle, vehicleMaintenanceLogs]
  );
  const logPagination = usePagination(vehicleMaintenanceLogs, 10, activeVehicle.id);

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

  // Free Labour for first 3 services across all brands: Labour Charges = ₹0
  const additionalPartsCost = vehicleMaintenanceLogs.reduce(
    (sum, m) => sum + Math.max(0, (Number(m.oilCost) || 0) + (Number(m.partsCost) || 0) + (Number(m.otherMaterialCost) || 0)),
    0
  );
  const servicesSum = serviceCosts.reduce((sum, s) => sum + s.cost, 0);
  const totalCost = servicesSum + additionalPartsCost;

  const startEditService = (item: ServiceScheduleItem) => {
    setServiceError('');
    setEditingId(item.id);
    setDraftTitle(item.title);
    setDraftDesc(item.description || '');
    setDraftMinKm(String(item.minOdometer ?? 0));
    setDraftMaxKm(String(item.maxOdometer ?? 0));
    setDraftMinDays(item.minDays !== undefined ? String(item.minDays) : '');
    setDraftMaxDays(item.maxDays !== undefined ? String(item.maxDays) : '');
    setDraftKmOnly(Boolean(item.kmOnly));
    setDraftCost(item.cost !== undefined ? String(item.cost) : '0');
  };

  const cancelEditService = () => {
    setEditingId(null);
    setServiceError('');
  };

  const saveServiceEdit = (id: string) => {
    const minOdo = Number(draftMinKm);
    const maxOdo = Number(draftMaxKm);
    const minDaysVal = draftMinDays.trim() === '' ? undefined : Number(draftMinDays);
    const maxDaysVal = draftMaxDays.trim() === '' ? undefined : Number(draftMaxDays);
    const nextCost = Number(draftCost || 0);
    const check = validateServiceScheduleItem({
      title: draftTitle,
      minOdometer: minOdo,
      maxOdometer: maxOdo,
      minDays: minDaysVal,
      maxDays: maxDaysVal,
      kmOnly: draftKmOnly,
      cost: nextCost,
    });
    if (!check.ok) {
      setServiceError(check.error || 'Invalid service configuration.');
      return;
    }

    const updated = baseSchedule.map((item) =>
      item.id === id
        ? {
            ...item,
            title: draftTitle.trim(),
            description: draftDesc.trim(),
            minOdometer: minOdo,
            maxOdometer: maxOdo,
            minDays: minDaysVal,
            maxDays: maxDaysVal,
            kmOnly: draftKmOnly,
            cost: nextCost,
            isFreeService: true,
          }
        : item
    );
    updateVehicleSchedule(activeVehicle.id, updated);
    cancelEditService();
  };

  const toggleServiceEnabled = (id: string) => {
    const updated = baseSchedule.map((item) =>
      item.id === id ? { ...item, enabled: item.enabled === false } : item
    );
    updateVehicleSchedule(activeVehicle.id, updated);
  };

  const openBulkConfig = () => {
    setConfigError('');
    setConfigDraft(baseSchedule.slice(0, 3).map((s) => ({ ...s })));
    setConfigOpen((v) => !v);
  };

  const saveBulkConfig = () => {
    for (const s of configDraft) {
      const check = validateServiceScheduleItem(s);
      if (!check.ok) {
        setConfigError(`Service #${s.serviceNumber}: ${check.error}`);
        return;
      }
    }
    const remaining = baseSchedule.slice(3);
    const merged = [
      ...configDraft.map((s) => ({ ...s, isFreeService: true })),
      ...remaining,
    ];
    updateVehicleSchedule(activeVehicle.id, merged);
    setConfigOpen(false);
    setConfigError('');
  };

  const startEditLog = (r: MaintenanceRecord) => {
    setLogError('');
    setEditingLogId(r.id);
    setLogDraft({
      serviceType: r.serviceType,
      date: r.date,
      odometer: String(r.odometer),
      serviceCenter: r.serviceCenter,
      partsCost: String(r.partsCost),
    });
  };

  const saveLogEdit = (id: string) => {
    const odo = Number(logDraft.odometer);
    const parts = Number(logDraft.partsCost);
    if (!logDraft.serviceType.trim() || !logDraft.date) {
      setLogError('Service type and date are required.');
      return;
    }
    if (Number.isNaN(odo) || odo < 0 || Number.isNaN(parts) || parts < 0) {
      setLogError('Odometer and material cost must be 0 or greater.');
      return;
    }
    updateMaintenanceLog(id, {
      serviceType: logDraft.serviceType.trim(),
      date: logDraft.date,
      odometer: odo,
      serviceCenter: logDraft.serviceCenter.trim() || 'Service Center',
      partsCost: parts,
      labourCost: 0,
    });
    setEditingLogId(null);
    setLogError('');
  };

  const handleDeleteLog = (r: MaintenanceRecord) => {
    setConfirmDelete({
      label: `Delete service record "${r.serviceType}" (${r.date})?`,
      onConfirm: () => deleteMaintenanceLog(r.id),
    });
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
            Service &amp; Free Labour Management
          </h1>
        </div>
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={openBulkConfig}
            className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-surface-container-high text-on-surface border border-input font-label text-xs font-medium"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-primary shrink-0" />
            Service Config
          </button>
          <button
            type="button"
            onClick={() => setHistoryFilter({ open: true, title: 'All Activity & Edit History' })}
            className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-surface-container-high text-on-surface border border-input font-label text-xs font-medium"
          >
            <History className="w-3.5 h-3.5 text-secondary shrink-0" />
            Activity Logs
          </button>
          <button
            type="button"
            onClick={() => setScheduleOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-surface-container-high text-on-surface border border-input font-label text-xs font-medium"
          >
            <BookOpen className="w-3.5 h-3.5 text-primary shrink-0" />
            Import
          </button>
          <button
            type="button"
            onClick={onOpenAddMaintenance}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-primary-container text-white font-label text-xs font-semibold hover:opacity-90 transition-opacity"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            Log Service
          </button>
        </div>
      </div>

      {/* Separate Admin Service Configuration Section */}
      {configOpen && (
        <section className="rounded-xl bg-surface-container/90 border border-primary/40 p-3.5 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-headline text-title-md font-semibold text-on-surface">
                Service Configuration (1st, 2nd &amp; 3rd Services)
              </h2>
              <p className="text-[11px] text-on-surface-variant">
                Edit starting/ending KM, names, descriptions, and material costs. Labour is FREE ({sym}0) for all vehicle brands.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setConfigOpen(false)}
              aria-label="Close service config"
              className="p-1 rounded-lg text-outline hover:text-on-surface"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {configDraft.map((item, idx) => (
              <div
                key={item.id}
                className="rounded-xl bg-surface-container-lowest border border-outline-variant/50 p-3 flex flex-col gap-2"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-mono-sm text-primary font-semibold">
                    Service #{item.serviceNumber} · Labour: FREE
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setConfigDraft((prev) =>
                        prev.map((s, i) => (i === idx ? { ...s, enabled: s.enabled === false } : s))
                      )
                    }
                    className={`px-2 py-0.5 rounded text-[11px] font-medium ${
                      item.enabled !== false
                        ? 'bg-success/15 text-success'
                        : 'bg-surface-container-high text-outline'
                    }`}
                  >
                    {item.enabled !== false ? 'Enabled' : 'Disabled'}
                  </button>
                </div>

                <input
                  type="text"
                  value={item.title}
                  onChange={(e) =>
                    setConfigDraft((prev) =>
                      prev.map((s, i) => (i === idx ? { ...s, title: e.target.value } : s))
                    )
                  }
                  placeholder="Service name"
                  className="rounded-lg bg-surface-container border border-input px-2.5 py-1.5 text-xs text-on-surface"
                />
                <input
                  type="text"
                  value={item.description || ''}
                  onChange={(e) =>
                    setConfigDraft((prev) =>
                      prev.map((s, i) => (i === idx ? { ...s, description: e.target.value } : s))
                    )
                  }
                  placeholder="Description"
                  className="rounded-lg bg-surface-container border border-input px-2.5 py-1.5 text-xs text-on-surface"
                />
                <div className="grid grid-cols-3 gap-1.5">
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[10px] text-outline">Start KM</span>
                    <input
                      type="number"
                      min="0"
                      value={item.minOdometer ?? 0}
                      onChange={(e) =>
                        setConfigDraft((prev) =>
                          prev.map((s, i) =>
                            i === idx ? { ...s, minOdometer: Number(e.target.value) } : s
                          )
                        )
                      }
                      className="rounded-lg bg-surface-container border border-input px-2 py-1 font-mono text-xs text-on-surface"
                    />
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[10px] text-outline">End KM</span>
                    <input
                      type="number"
                      min="1"
                      value={item.maxOdometer ?? 0}
                      onChange={(e) =>
                        setConfigDraft((prev) =>
                          prev.map((s, i) =>
                            i === idx ? { ...s, maxOdometer: Number(e.target.value) } : s
                          )
                        )
                      }
                      className="rounded-lg bg-surface-container border border-input px-2 py-1 font-mono text-xs text-on-surface"
                    />
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[10px] text-outline">Cost ({sym})</span>
                    <input
                      type="number"
                      min="0"
                      value={item.cost ?? 0}
                      onChange={(e) =>
                        setConfigDraft((prev) =>
                          prev.map((s, i) =>
                            i === idx ? { ...s, cost: Number(e.target.value) } : s
                          )
                        )
                      }
                      className="rounded-lg bg-surface-container border border-input px-2 py-1 font-mono text-xs text-on-surface"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-1.5 items-end">
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[10px] text-outline">Start Days</span>
                    <input
                      type="number"
                      min="0"
                      disabled={Boolean(item.kmOnly)}
                      value={item.minDays ?? ''}
                      placeholder="30"
                      onChange={(e) =>
                        setConfigDraft((prev) =>
                          prev.map((s, i) =>
                            i === idx
                              ? { ...s, minDays: e.target.value === '' ? undefined : Number(e.target.value) }
                              : s
                          )
                        )
                      }
                      className="rounded-lg bg-surface-container border border-input px-2 py-1 font-mono text-xs text-on-surface disabled:opacity-45"
                    />
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[10px] text-outline">End Days</span>
                    <input
                      type="number"
                      min="0"
                      disabled={Boolean(item.kmOnly)}
                      value={item.maxDays ?? ''}
                      placeholder="45"
                      onChange={(e) =>
                        setConfigDraft((prev) =>
                          prev.map((s, i) =>
                            i === idx
                              ? { ...s, maxDays: e.target.value === '' ? undefined : Number(e.target.value) }
                              : s
                          )
                        )
                      }
                      className="rounded-lg bg-surface-container border border-input px-2 py-1 font-mono text-xs text-on-surface disabled:opacity-45"
                    />
                  </label>
                </div>
                <label className="inline-flex items-center gap-1.5 text-[11px] text-on-surface-variant cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(item.kmOnly)}
                    onChange={(e) =>
                      setConfigDraft((prev) =>
                        prev.map((s, i) => (i === idx ? { ...s, kmOnly: e.target.checked } : s))
                      )
                    }
                  />
                  Track by KM only (ignore days)
                </label>
              </div>
            ))}
          </div>

          {configError && (
            <p className="text-xs text-error bg-error-container/25 border border-error/40 rounded-lg px-3 py-1.5">
              {configError}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfigOpen(false)}
              className="px-3 py-1.5 rounded-lg bg-surface-container-high text-on-surface text-xs"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={saveBulkConfig}
              className="px-3.5 py-1.5 rounded-lg bg-primary-container text-on-primary text-xs font-semibold"
            >
              Save All Service Schedules
            </button>
          </div>
        </section>
      )}

      {/* Compact Service 1, 2, 3 Cards */}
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
              className={`mt-kpi-card p-3 flex flex-col justify-between gap-2 transition-opacity ${
                !isEnabled
                  ? 'opacity-55'
                  : ev.status === 'Completed'
                    ? 'mt-accent-top-success'
                    : ev.status === 'Overdue'
                      ? 'mt-accent-top-error'
                      : ev.status === 'Due'
                        ? 'mt-accent-top-warning'
                        : 'mt-accent-top-primary'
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
                      onClick={cancelEditService}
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
                    className="w-full rounded-lg bg-surface-container-lowest border border-input px-2.5 py-1 text-xs text-on-surface"
                  />
                  <textarea
                    rows={2}
                    value={draftDesc}
                    onChange={(e) => setDraftDesc(e.target.value)}
                    placeholder="Description / parts"
                    className="w-full rounded-lg bg-surface-container-lowest border border-input px-2.5 py-1 text-xs text-on-surface resize-none"
                  />
                  <div className="grid grid-cols-3 gap-1.5">
                    <label className="flex flex-col gap-0.5">
                      <span className="text-[10px] text-outline">Start KM</span>
                      <input
                        type="number"
                        min="0"
                        value={draftMinKm}
                        onChange={(e) => setDraftMinKm(e.target.value)}
                        className="rounded-lg bg-surface-container-lowest border border-input px-2 py-1 font-mono text-xs text-on-surface"
                      />
                    </label>
                    <label className="flex flex-col gap-0.5">
                      <span className="text-[10px] text-outline">End KM</span>
                      <input
                        type="number"
                        min="1"
                        value={draftMaxKm}
                        onChange={(e) => setDraftMaxKm(e.target.value)}
                        className="rounded-lg bg-surface-container-lowest border border-input px-2 py-1 font-mono text-xs text-on-surface"
                      />
                    </label>
                    <label className="flex flex-col gap-0.5">
                      <span className="text-[10px] text-outline">Cost ({sym})</span>
                      <input
                        type="number"
                        min="0"
                        value={draftCost}
                        onChange={(e) => setDraftCost(e.target.value)}
                        className="rounded-lg bg-surface-container-lowest border border-input px-2 py-1 font-mono text-xs text-on-surface"
                      />
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <label className="flex flex-col gap-0.5">
                      <span className="text-[10px] text-outline">Start Days</span>
                      <input
                        type="number"
                        min="0"
                        disabled={draftKmOnly}
                        value={draftMinDays}
                        placeholder="e.g. 30"
                        onChange={(e) => setDraftMinDays(e.target.value)}
                        className="rounded-lg bg-surface-container-lowest border border-input px-2 py-1 font-mono text-xs text-on-surface disabled:opacity-45"
                      />
                    </label>
                    <label className="flex flex-col gap-0.5">
                      <span className="text-[10px] text-outline">End Days</span>
                      <input
                        type="number"
                        min="0"
                        disabled={draftKmOnly}
                        value={draftMaxDays}
                        placeholder="e.g. 45"
                        onChange={(e) => setDraftMaxDays(e.target.value)}
                        className="rounded-lg bg-surface-container-lowest border border-input px-2 py-1 font-mono text-xs text-on-surface disabled:opacity-45"
                      />
                    </label>
                  </div>
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-on-surface-variant cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftKmOnly}
                      onChange={(e) => setDraftKmOnly(e.target.checked)}
                    />
                    Track by KM only (ignore days)
                  </label>
                  {serviceError && <p className="text-[11px] text-error">{serviceError}</p>}
                  <div className="flex justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={cancelEditService}
                      className="px-2.5 py-1 rounded-lg bg-surface-container-high text-on-surface text-xs"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => saveServiceEdit(ev.item.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary-container text-on-primary text-xs font-semibold"
                    >
                      <Check className="w-3 h-3" />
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
                          Labour: FREE
                        </span>
                      </div>
                      <h2 className="font-headline text-title-md font-semibold text-on-surface truncate mt-0.5">
                        {ev.item.title}
                      </h2>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${badgeClass}`}>
                        {isEnabled ? ev.status : 'Disabled'}
                      </span>
                      <button
                        type="button"
                        onClick={() => startEditService(ev.item)}
                        title="Edit service"
                        aria-label={`Edit Service ${ev.item.serviceNumber}`}
                        className="p-1 rounded-lg bg-surface-container-high text-on-surface-variant hover:text-primary"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setHistoryFilter({
                            open: true,
                            recordId: activeVehicle.id,
                            title: `History · Service #${ev.item.serviceNumber}`,
                          })
                        }
                        title="View history"
                        aria-label={`View history for Service ${ev.item.serviceNumber}`}
                        className="p-1 rounded-lg bg-surface-container-high text-on-surface-variant hover:text-secondary"
                      >
                        <History className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleServiceEnabled(ev.item.id)}
                        title={isEnabled ? 'Disable service' : 'Enable service'}
                        aria-label={isEnabled ? 'Disable service' : 'Enable service'}
                        className={`p-1 rounded-lg ${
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
                    <p className="text-[11px] text-on-surface-variant line-clamp-2 leading-snug">
                      {ev.item.description}
                    </p>
                  )}

                  <div className="flex flex-col gap-1 border-t border-outline-variant/30 pt-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-on-surface-variant font-mono truncate">
                        {ev.item.minOdometer !== undefined
                          ? `${ev.item.minOdometer.toLocaleString()}–${(ev.item.maxOdometer ?? ev.item.minOdometer).toLocaleString()} ${distUnit}`
                          : ''}
                        {' · '}
                        {ev.item.kmOnly
                          ? 'KM only'
                          : ev.item.minDays !== undefined
                            ? `${ev.item.minDays}–${ev.item.maxDays ?? ev.item.minDays} days`
                            : 'No day limit'}
                      </span>
                      <span className="font-mono font-semibold text-on-surface shrink-0">
                        {formatCurrency(serviceCost, sym)}
                      </span>
                    </div>
                    {isEnabled && ev.status !== 'Completed' && (
                      <span
                        className={`text-[10.5px] truncate ${
                          ev.status === 'Overdue'
                            ? 'text-error'
                            : ev.status === 'Due'
                              ? 'text-warning'
                              : 'text-outline'
                        }`}
                      >
                        {ev.triggerReason}
                      </span>
                    )}
                  </div>
                </>
              )}
            </article>
          );
        })}
      </section>

      {/* Clear Service-Wise Cost Breakdown */}
      <section className="rounded-xl bg-card border border-border p-3 flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-label text-label-sm font-semibold uppercase tracking-wider text-on-surface-variant">
            Service Cost Breakdown
          </span>
          <span className="px-2 py-0.5 rounded-full bg-success/15 text-success text-[11px] font-medium">
            Labour Charges: {formatCurrency(0, sym)} (Free for All Brands)
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
          {serviceCosts.map((s) => (
            <div
              key={s.id}
              className="rounded-lg bg-surface-container-lowest/80 border border-outline-variant/30 px-2.5 py-1.5"
            >
              <span className="text-outline block truncate text-[11px]">
                S{s.serviceNumber}: {s.title}
              </span>
              <span className="font-mono font-semibold text-on-surface">
                {s.enabled ? formatCurrency(s.cost, sym) : `${sym}0 (Off)`}
              </span>
            </div>
          ))}
          <div className="rounded-lg bg-surface-container-lowest/80 border border-outline-variant/30 px-2.5 py-1.5">
            <span className="text-outline block truncate text-[11px]">
              Parts / Oil ({vehicleMaintenanceLogs.length})
            </span>
            <span className="font-mono font-semibold text-on-surface">
              {formatCurrency(additionalPartsCost, sym)}
            </span>
          </div>
          <div className="rounded-lg bg-primary-container/15 border border-primary-container/50 px-2.5 py-1.5 col-span-2 sm:col-span-1">
            <span className="text-primary text-[11px] font-medium block">Final Total</span>
            <span className="font-headline text-headline-md font-bold text-primary tabular-nums">
              {formatCurrency(totalCost, sym)}
            </span>
          </div>
        </div>
      </section>

      {/* Component Health Tracking */}
      <VehicleHealthCard
        items={healthItems}
        distanceUnit={distUnit}
        onSelectComponent={() => onOpenAddMaintenance()}
      />

      {/* Editable Service & Material History */}
      <section className="rounded-xl bg-card border border-border overflow-hidden">
        {logError && (
          <div className="px-3 py-2 text-xs text-error bg-error-container/25 border-b border-error/40">
            {logError}
          </div>
        )}

        {/* Mobile Compact Card List */}
        <div className="sm:hidden divide-y divide-outline-variant/30">
          {vehicleMaintenanceLogs.length === 0 ? (
            <p className="py-5 text-center text-xs text-outline">No service logs yet.</p>
          ) : (
            logPagination.pageItems.map((r) => {
              const isEditing = editingLogId === r.id;
              const rowMaterialTotal =
                (r.oilCost || 0) + r.partsCost + (r.otherMaterialCost || 0);
              if (isEditing) {
                return (
                  <div key={r.id} className="p-3 bg-surface-container-lowest/70 flex flex-col gap-2">
                    <input
                      type="text"
                      value={logDraft.serviceType}
                      onChange={(e) => setLogDraft((p) => ({ ...p, serviceType: e.target.value }))}
                      placeholder="Service / material"
                      className="w-full rounded-lg bg-surface-container border border-input px-2.5 py-1.5 text-xs"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="date"
                        value={logDraft.date}
                        onChange={(e) => setLogDraft((p) => ({ ...p, date: e.target.value }))}
                        className="rounded-lg bg-surface-container border border-input px-2 py-1.5 font-mono text-xs"
                      />
                      <input
                        type="number"
                        min="0"
                        value={logDraft.odometer}
                        onChange={(e) => setLogDraft((p) => ({ ...p, odometer: e.target.value }))}
                        placeholder="Odometer"
                        className="rounded-lg bg-surface-container border border-input px-2 py-1.5 font-mono text-xs"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={logDraft.serviceCenter}
                        onChange={(e) => setLogDraft((p) => ({ ...p, serviceCenter: e.target.value }))}
                        placeholder="Service center"
                        className="rounded-lg bg-surface-container border border-input px-2 py-1.5 text-xs"
                      />
                      <input
                        type="number"
                        min="0"
                        value={logDraft.partsCost}
                        onChange={(e) => setLogDraft((p) => ({ ...p, partsCost: e.target.value }))}
                        placeholder="Cost"
                        className="rounded-lg bg-surface-container border border-input px-2 py-1.5 font-mono text-xs"
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingLogId(null)}
                        className="px-3 py-1 rounded-lg bg-surface-container-high text-xs text-on-surface"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => saveLogEdit(r.id)}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-primary-container text-on-primary text-xs font-semibold"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Save
                      </button>
                    </div>
                  </div>
                );
              }
              return (
                <div key={r.id} className="p-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-on-surface truncate">{r.serviceType}</p>
                    <p className="text-[11px] text-on-surface-variant font-mono truncate">
                      {r.date} · {r.odometer.toLocaleString()} {distUnit} · {r.serviceCenter}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <span className="font-mono text-xs font-semibold text-on-surface tabular-nums mr-1">
                      {formatCurrency(rowMaterialTotal, sym)}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        openWhatsAppNotification(
                          buildMaintenanceWhatsAppMessage(activeVehicle, r, sym, distUnit),
                          currentUser.whatsappNumber
                        )
                      }
                      title="Send service update on WhatsApp"
                      aria-label="Send service update on WhatsApp"
                      className="p-1.5 rounded-lg text-[#25D366] hover:bg-[#25D366]/15"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => startEditLog(r)}
                      aria-label="Edit service record"
                      className="p-1.5 rounded-lg text-outline hover:text-primary hover:bg-primary/10"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setHistoryFilter({
                          open: true,
                          recordId: r.id,
                          title: `History · ${r.serviceType}`,
                        })
                      }
                      aria-label="View record history"
                      className="p-1.5 rounded-lg text-outline hover:text-secondary hover:bg-secondary/10"
                    >
                      <History className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteLog(r)}
                      aria-label="Delete service record"
                      className="p-1.5 rounded-lg text-outline hover:text-error hover:bg-error-container/20"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden sm:block overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[580px]">
          <thead>
            <tr className="border-b border-border text-label-sm text-outline">
              <th className="py-2 px-3 font-medium">Service / Material</th>
              <th className="py-2 px-2.5 font-medium">Date</th>
              <th className="py-2 px-2.5 font-medium">Odometer</th>
              <th className="py-2 px-2.5 font-medium">Center</th>
              <th className="py-2 px-3 font-medium text-right">Material Cost</th>
              <th className="py-2 px-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant/30 text-body-sm">
            {vehicleMaintenanceLogs.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-5 text-center text-xs text-outline">
                  No service logs yet.
                </td>
              </tr>
            ) : (
              logPagination.pageItems.map((r) => {
                const isEditing = editingLogId === r.id;
                const rowMaterialTotal =
                  (r.oilCost || 0) + r.partsCost + (r.otherMaterialCost || 0);
                if (isEditing) {
                  return (
                    <tr key={r.id} className="bg-surface-container-lowest/70">
                      <td className="py-2 px-2">
                        <input
                          type="text"
                          value={logDraft.serviceType}
                          onChange={(e) => setLogDraft((p) => ({ ...p, serviceType: e.target.value }))}
                          className="w-full rounded bg-surface-container border border-input px-2 py-1 text-xs"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="date"
                          value={logDraft.date}
                          onChange={(e) => setLogDraft((p) => ({ ...p, date: e.target.value }))}
                          className="rounded bg-surface-container border border-input px-2 py-1 font-mono text-xs"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          min="0"
                          value={logDraft.odometer}
                          onChange={(e) => setLogDraft((p) => ({ ...p, odometer: e.target.value }))}
                          className="w-24 rounded bg-surface-container border border-input px-2 py-1 font-mono text-xs"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="text"
                          value={logDraft.serviceCenter}
                          onChange={(e) => setLogDraft((p) => ({ ...p, serviceCenter: e.target.value }))}
                          className="w-full rounded bg-surface-container border border-input px-2 py-1 text-xs"
                        />
                      </td>
                      <td className="py-2 px-2 text-right">
                        <input
                          type="number"
                          min="0"
                          value={logDraft.partsCost}
                          onChange={(e) => setLogDraft((p) => ({ ...p, partsCost: e.target.value }))}
                          className="w-24 rounded bg-surface-container border border-input px-2 py-1 font-mono text-xs text-right"
                        />
                      </td>
                      <td className="py-2 px-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => saveLogEdit(r.id)}
                          aria-label="Save service record"
                          className="p-1 rounded text-success hover:bg-success/15 mr-1"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingLogId(null)}
                          aria-label="Cancel edit"
                          className="p-1 rounded text-outline hover:text-on-surface"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                }

                return (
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
                      {formatCurrency(rowMaterialTotal, sym)}
                    </td>
                    <td className="py-2 px-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() =>
                          openWhatsAppNotification(
                            buildMaintenanceWhatsAppMessage(activeVehicle, r, sym, distUnit),
                            currentUser.whatsappNumber
                          )
                        }
                        title="Send service update on WhatsApp"
                        aria-label="Send service update on WhatsApp"
                        className="p-1 rounded-lg text-[#25D366] hover:bg-[#25D366]/15"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => startEditLog(r)}
                        aria-label="Edit service record"
                        className="p-1 rounded-lg text-outline hover:text-primary hover:bg-primary/10"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setHistoryFilter({
                            open: true,
                            recordId: r.id,
                            title: `History · ${r.serviceType}`,
                          })
                        }
                        aria-label="View record history"
                        className="p-1 rounded-lg text-outline hover:text-secondary hover:bg-secondary/10"
                      >
                        <History className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteLog(r)}
                        aria-label="Delete service record"
                        className="p-1 rounded-lg text-outline hover:text-error hover:bg-error-container/20"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
        </div>
        <Pagination
          page={logPagination.page}
          pageSize={logPagination.pageSize}
          totalItems={logPagination.totalItems}
          totalPages={logPagination.totalPages}
          startIndex={logPagination.startIndex}
          endIndex={logPagination.endIndex}
          pageSizeOptions={[10, 20, 50]}
          onPageChange={logPagination.setPage}
          onPageSizeChange={logPagination.setPageSize}
          itemLabel="records"
        />
      </section>

      {/* Compact Import Manuals Section */}
      <section className="rounded-xl bg-card border border-border p-3 flex flex-col gap-2.5">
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
                  className="p-2.5 rounded-lg bg-surface-container-lowest/80 border border-border flex items-center justify-between gap-2"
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
                      onClick={() =>
                        setConfirmDelete({
                          label: `Delete manual "${doc.fileName}"?`,
                          onConfirm: () => deleteVehicleDocument(doc.id),
                        })
                      }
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
      <AuditHistoryModal
        open={historyFilter.open}
        onClose={() => setHistoryFilter({ open: false })}
        filterRecordId={historyFilter.recordId}
        title={historyFilter.title}
      />
      <ConfirmDialog
        open={Boolean(confirmDelete)}
        description={confirmDelete?.label || ''}
        onConfirm={() => confirmDelete?.onConfirm()}
        onCancel={() => setConfirmDelete(null)}
      />
    </>
  );
};
