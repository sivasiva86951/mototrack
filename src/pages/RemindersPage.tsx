import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellRing,
  CalendarClock,
  CheckCircle2,
  FileCheck2,
  History,
  MessageCircle,
  Pencil,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Wrench,
} from 'lucide-react';
import { AuditHistoryModal } from '../components/AuditHistoryModal';
import { ConfirmDialog } from '../components/ui/confirm-dialog';
import { Pagination, usePagination } from '../components/ui/pagination';
import { ModalWrapper } from '../components/QuickModals';
import { useActiveVehicle } from '../store/MotoTrackContext';
import type { PageId, ReminderItem } from '../types';
import { buildVehicleReminders } from '../utils/calculations';
import {
  buildAllRemindersWhatsAppMessage,
  buildReminderWhatsAppMessage,
  openWhatsAppNotification,
} from '../utils/whatsapp';

interface RemindersPageProps {
  onNavigate: (page: PageId) => void;
}

type ReminderFilter = 'all' | 'action' | 'upcoming' | 'service' | 'compliance' | 'custom' | 'completed';
type ReminderKind = 'service' | 'insurance' | 'puc' | 'custom';

function isCustomReminder(r: ReminderItem): boolean {
  return (
    r.id.startsWith('rem_') &&
    !r.id.startsWith('rem_sched_') &&
    !r.id.startsWith('rem_svc_') &&
    !r.id.startsWith('rem_oil_') &&
    !r.id.startsWith('rem_puc_') &&
    !r.id.startsWith('rem_ins_')
  );
}

function getReminderKind(r: ReminderItem): ReminderKind {
  if (r.id.startsWith('rem_ins_')) return 'insurance';
  if (r.id.startsWith('rem_puc_')) return 'puc';
  if (isCustomReminder(r)) return 'custom';
  return 'service';
}

function isOverdueReminder(r: ReminderItem): boolean {
  return !r.completed && /overdue|expired/i.test(r.detail);
}

function isActionNeeded(r: ReminderItem): boolean {
  return !r.completed && (isOverdueReminder(r) || r.status === 'Due Soon');
}

function getKindMeta(kind: ReminderKind) {
  switch (kind) {
    case 'insurance':
      return {
        label: 'Insurance',
        icon: ShieldCheck,
        chipClass: 'bg-secondary/12 text-secondary border-secondary/25',
        pillClass: 'bg-secondary/10 text-secondary',
      };
    case 'puc':
      return {
        label: 'PUC',
        icon: FileCheck2,
        chipClass: 'bg-success/12 text-success border-success/25',
        pillClass: 'bg-success/10 text-success',
      };
    case 'custom':
      return {
        label: 'Custom',
        icon: BellRing,
        chipClass: 'bg-primary/12 text-primary border-primary/25',
        pillClass: 'bg-primary/10 text-primary',
      };
    default:
      return {
        label: 'Service',
        icon: Wrench,
        chipClass: 'bg-warning/12 text-warning border-warning/25',
        pillClass: 'bg-warning/10 text-warning',
      };
  }
}

export const RemindersPage: React.FC<RemindersPageProps> = ({ onNavigate }) => {
  const {
    currentUser,
    activeVehicle,
    vehicleMaintenanceLogs,
    vehicleCustomReminders,
    addReminder,
    updateReminder,
    deleteReminder,
    toggleReminderComplete,
  } = useActiveVehicle();
  const [filter, setFilter] = useState<ReminderFilter>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<{ label: string; onConfirm: () => void } | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [targetLabel, setTargetLabel] = useState('');
  const [detail, setDetail] = useState('');
  const [historyFilter, setHistoryFilter] = useState<{ open: boolean; recordId?: string; title?: string }>({
    open: false,
  });

  const reminders = useMemo(
    () => buildVehicleReminders(activeVehicle, vehicleCustomReminders, vehicleMaintenanceLogs),
    [activeVehicle, vehicleCustomReminders, vehicleMaintenanceLogs]
  );

  const counts = useMemo(() => {
    let active = 0;
    let action = 0;
    let upcoming = 0;
    let completed = 0;
    let service = 0;
    let compliance = 0;
    let custom = 0;
    for (const r of reminders) {
      const kind = getReminderKind(r);
      if (kind === 'service') service += 1;
      else if (kind === 'insurance' || kind === 'puc') compliance += 1;
      else custom += 1;

      if (r.completed || r.status === 'Completed') {
        completed += 1;
      } else {
        active += 1;
        if (isActionNeeded(r)) action += 1;
        else upcoming += 1;
      }
    }
    return { total: reminders.length, active, action, upcoming, completed, service, compliance, custom };
  }, [reminders]);

  const filteredReminders = useMemo(() => {
    const list = reminders.filter((r) => {
      const kind = getReminderKind(r);
      switch (filter) {
        case 'action':
          return isActionNeeded(r);
        case 'upcoming':
          return !r.completed && r.status !== 'Completed' && !isActionNeeded(r);
        case 'service':
          return kind === 'service';
        case 'compliance':
          return kind === 'insurance' || kind === 'puc';
        case 'custom':
          return kind === 'custom';
        case 'completed':
          return Boolean(r.completed || r.status === 'Completed');
        default:
          return true;
      }
    });
    return [...list].sort((a, b) => {
      const rank = (r: ReminderItem) =>
        r.completed || r.status === 'Completed'
          ? 3
          : isOverdueReminder(r)
            ? 0
            : r.status === 'Due Soon'
              ? 1
              : 2;
      return rank(a) - rank(b);
    });
  }, [reminders, filter]);

  const pagination = usePagination(filteredReminders, 8, `${activeVehicle.id}_${filter}`);

  const openCreateModal = () => {
    setEditingId(null);
    setTitle('');
    setTargetLabel('');
    setDetail('');
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (editingId) {
      updateReminder(editingId, {
        title: title.trim(),
        targetLabel: targetLabel.trim() || 'Custom Target',
        detail: detail.trim() || 'Custom vehicle reminder',
      });
    } else {
      addReminder({
        title: title.trim(),
        targetLabel: targetLabel.trim() || 'Custom Target',
        progressPct: 50,
        status: 'Upcoming',
        detail: detail.trim() || 'Custom vehicle reminder',
        completed: false,
      });
    }
    setEditingId(null);
    setTitle('');
    setTargetLabel('');
    setDetail('');
    setModalOpen(false);
  };

  const filterTabs: Array<{ id: ReminderFilter; label: string; count: number }> = [
    { id: 'all', label: 'All', count: counts.total },
    { id: 'action', label: 'Action Needed', count: counts.action },
    { id: 'service', label: 'Service', count: counts.service },
    { id: 'compliance', label: 'Compliance', count: counts.compliance },
    { id: 'custom', label: 'Custom', count: counts.custom },
    { id: 'completed', label: 'Completed', count: counts.completed },
  ];

  return (
    <>
      {/* Compact Header */}
      <div className="shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="min-w-0">
          <span className="font-label text-label-sm text-primary uppercase tracking-wider font-medium block">
            Automated Alerts · {activeVehicle.brand} {activeVehicle.model}
          </span>
          <h1 className="font-headline text-headline-lg font-bold text-on-surface truncate">
            Service &amp; Compliance Reminders
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() =>
              openWhatsAppNotification(
                buildAllRemindersWhatsAppMessage(activeVehicle, reminders, currentUser.distanceUnit),
                currentUser.whatsappNumber
              )
            }
            className="inline-flex items-center justify-center gap-1.5 px-3 h-[34px] rounded-lg bg-[#25D366]/12 text-[#15803d] dark:text-[#25D366] border border-[#25D366]/35 font-label text-xs font-medium hover:bg-[#25D366]/20 transition-colors cursor-pointer"
          >
            <MessageCircle className="w-3.5 h-3.5 shrink-0" />
            <span>WhatsApp Summary</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="inline-flex items-center justify-center gap-1.5 px-3 h-[34px] rounded-lg bg-surface-container-high text-on-surface border border-border font-label text-xs font-medium hover:border-primary/40 transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-primary shrink-0" />
            <span>Intervals</span>
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-1.5 px-3 h-[34px] rounded-lg bg-primary-container text-white font-label text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span>Add Reminder</span>
          </button>
        </div>
      </div>

      {/* KPI Strip (click any tile to filter) */}
      <section className="shrink-0 grid grid-cols-2 lg:grid-cols-4 gap-2">
        <button
          type="button"
          onClick={() => setFilter('all')}
          className={`mt-kpi-card p-2.5 text-left flex items-center gap-2.5 cursor-pointer transition-colors ${
            filter === 'all' ? 'border-primary/50 bg-primary/5' : ''
          }`}
        >
          <div className="mt-icon-chip w-8 h-8 rounded-lg shrink-0 flex items-center justify-center">
            <Bell className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <span className="text-[10px] font-medium text-on-surface-variant block truncate">
              Active Alerts
            </span>
            <p className="font-headline text-base font-bold text-on-surface tabular-nums leading-tight">
              {counts.active}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setFilter('action')}
          className={`mt-kpi-card p-2.5 text-left flex items-center gap-2.5 cursor-pointer transition-colors ${
            filter === 'action' ? 'border-warning/60 bg-warning/5' : ''
          }`}
        >
          <div
            className={`w-8 h-8 rounded-lg shrink-0 flex items-center justify-center ${
              counts.action > 0
                ? 'mt-icon-chip mt-icon-chip-warning'
                : 'mt-icon-chip mt-icon-chip-success'
            }`}
          >
            {counts.action > 0 ? (
              <AlertTriangle className="w-4 h-4" />
            ) : (
              <CheckCircle2 className="w-4 h-4" />
            )}
          </div>
          <div className="min-w-0">
            <span className="text-[10px] font-medium text-on-surface-variant block truncate">
              Action Needed
            </span>
            <p
              className={`font-headline text-base font-bold tabular-nums leading-tight ${
                counts.action > 0 ? 'text-warning' : 'text-success'
              }`}
            >
              {counts.action > 0 ? counts.action : 'Clear'}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setFilter('upcoming')}
          className={`mt-kpi-card p-2.5 text-left flex items-center gap-2.5 cursor-pointer transition-colors ${
            filter === 'upcoming' ? 'border-secondary/60 bg-secondary/5' : ''
          }`}
        >
          <div className="mt-icon-chip mt-icon-chip-secondary w-8 h-8 rounded-lg shrink-0 flex items-center justify-center">
            <CalendarClock className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <span className="text-[10px] font-medium text-on-surface-variant block truncate">
              Upcoming
            </span>
            <p className="font-headline text-base font-bold text-secondary tabular-nums leading-tight">
              {counts.upcoming}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setFilter('completed')}
          className={`mt-kpi-card p-2.5 text-left flex items-center gap-2.5 cursor-pointer transition-colors ${
            filter === 'completed' ? 'border-success/60 bg-success/5' : ''
          }`}
        >
          <div className="mt-icon-chip mt-icon-chip-success w-8 h-8 rounded-lg shrink-0 flex items-center justify-center">
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <span className="text-[10px] font-medium text-on-surface-variant block truncate">
              Completed
            </span>
            <p className="font-headline text-base font-bold text-success tabular-nums leading-tight">
              {counts.completed}
            </p>
          </div>
        </button>
      </section>

      {/* Filter Pills */}
      <div className="shrink-0 flex items-center gap-1.5 overflow-x-auto pb-0.5">
        {filterTabs.map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`inline-flex items-center gap-1.5 px-2.5 h-[30px] rounded-lg border text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active
                  ? 'bg-primary-container text-white border-primary-container'
                  : 'bg-card text-on-surface-variant border-border hover:text-on-surface hover:border-primary/40'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-md text-[10px] leading-none font-mono tabular-nums ${
                  active
                    ? 'bg-white/20 text-white'
                    : tab.id === 'action' && tab.count > 0
                      ? 'bg-warning/15 text-warning'
                      : 'bg-surface-container-high text-outline'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Modern Balanced 2-Column Reminder Cards */}
      <section className="flex-1 min-h-0 overflow-y-auto overscroll-contain pr-0.5">
        {pagination.pageItems.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-card/60 p-8 flex flex-col items-center justify-center text-center gap-2">
            <div className="w-10 h-10 rounded-xl bg-surface-container-high text-outline flex items-center justify-center">
              <Bell className="w-5 h-5" />
            </div>
            <h2 className="font-headline text-sm font-semibold text-on-surface">
              No reminders in this view
            </h2>
            <p className="text-xs text-outline max-w-xs">
              Add a custom alert for tyre pressure, chain clean, battery check, or renewal tasks.
            </p>
            <div className="flex items-center gap-2 mt-1">
              {filter !== 'all' && (
                <button
                  type="button"
                  onClick={() => setFilter('all')}
                  className="px-3 h-[32px] rounded-lg border border-border bg-surface-container-high text-xs font-medium text-on-surface cursor-pointer"
                >
                  Show All
                </button>
              )}
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-1 px-3 h-[32px] rounded-lg bg-primary-container text-white text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Reminder
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 items-stretch content-start">
            {pagination.pageItems.map((r) => {
              const isCustom = isCustomReminder(r);
              const kind = getReminderKind(r);
              const kindMeta = getKindMeta(kind);
              const KindIcon = kindMeta.icon;
              const isDone = Boolean(r.completed || r.status === 'Completed');
              const isOver = isOverdueReminder(r);
              const pct = isDone ? 100 : Math.min(100, Math.max(0, r.progressPct));

              const cardTone = isDone
                ? 'mt-rem-card-success'
                : isOver
                  ? 'mt-rem-card-error'
                  : r.status === 'Due Soon'
                    ? 'mt-rem-card-warning'
                    : 'mt-rem-card-secondary';

              const badgeTone = isDone
                ? 'bg-success/15 text-success'
                : isOver
                  ? 'bg-error-container/45 text-error'
                  : r.status === 'Due Soon'
                    ? 'bg-warning/15 text-warning'
                    : 'bg-secondary/12 text-secondary';

              const dotTone = isDone
                ? 'bg-success'
                : isOver
                  ? 'bg-error'
                  : r.status === 'Due Soon'
                    ? 'bg-warning'
                    : 'bg-secondary';

              const progressTone = isDone
                ? 'mt-progress-success'
                : isOver
                  ? 'mt-progress-error'
                  : r.status === 'Due Soon'
                    ? 'mt-progress-warning'
                    : 'mt-progress-secondary';

              return (
                <article
                  key={r.id}
                  className={`mt-rem-card ${cardTone} p-3 pl-3.5 flex flex-col justify-between gap-2.5`}
                >
                  {/* Top Row: Icon + Title/Meta + Status Pill & % */}
                  <header className="flex items-start justify-between gap-2.5 min-w-0">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${kindMeta.chipClass}`}
                      >
                        <KindIcon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h2
                            className={`font-headline text-[13px] font-semibold text-on-surface leading-snug ${
                              isDone ? 'line-through opacity-60' : ''
                            }`}
                          >
                            {r.title}
                          </h2>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9.5px] font-medium leading-none uppercase tracking-wide shrink-0 ${kindMeta.pillClass}`}
                          >
                            {kindMeta.label}
                          </span>
                        </div>
                        <p className="font-mono text-[11px] text-outline mt-1 truncate">
                          {r.targetLabel}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold leading-tight whitespace-nowrap ${badgeTone}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${dotTone}`} />
                        {isDone ? 'Completed' : isOver ? 'Overdue' : r.status}
                      </span>
                      <span className="font-mono text-[11px] font-semibold text-on-surface-variant tabular-nums">
                        {pct}%
                      </span>
                    </div>
                  </header>

                  {/* Slim Semantic Progress Track */}
                  <progress
                    max={100}
                    value={pct}
                    aria-label={`${r.title} progress`}
                    className={`mt-progress ${progressTone}`}
                  />

                  {/* Bottom Meta & Action Footer */}
                  <footer className="flex items-center justify-between gap-2 pt-2 border-t border-border/55 min-w-0">
                    <p
                      className={`text-[11px] truncate min-w-0 ${
                        isOver
                          ? 'text-error font-medium'
                          : r.status === 'Due Soon' && !isDone
                            ? 'text-warning font-medium'
                            : 'text-on-surface-variant'
                      }`}
                      title={r.detail}
                    >
                      {r.detail}
                    </p>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          openWhatsAppNotification(
                            buildReminderWhatsAppMessage(activeVehicle, r, currentUser.distanceUnit),
                            currentUser.whatsappNumber
                          )
                        }
                        title="Send reminder on WhatsApp"
                        aria-label={`Send ${r.title} on WhatsApp`}
                        className="inline-flex items-center gap-1 px-2 h-[26px] rounded-md bg-[#25D366]/12 text-[#15803d] dark:text-[#25D366] border border-[#25D366]/25 text-[10.5px] font-medium hover:bg-[#25D366]/20 transition-colors cursor-pointer"
                      >
                        <MessageCircle className="w-3 h-3" />
                        <span className="hidden sm:inline">Send</span>
                      </button>
                      {isCustom && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(r.id);
                              setTitle(r.title);
                              setTargetLabel(r.targetLabel);
                              setDetail(r.detail);
                              setModalOpen(true);
                            }}
                            title="Edit reminder"
                            aria-label="Edit reminder"
                            className="w-[26px] h-[26px] inline-flex items-center justify-center rounded-md bg-surface-container-high border border-border/60 text-on-surface-variant hover:text-primary hover:border-primary/40 transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setHistoryFilter({
                                open: true,
                                recordId: r.id,
                                title: `History · ${r.title}`,
                              })
                            }
                            title="View history"
                            aria-label="View reminder history"
                            className="w-[26px] h-[26px] inline-flex items-center justify-center rounded-md bg-surface-container-high border border-border/60 text-on-surface-variant hover:text-secondary hover:border-secondary/40 transition-colors cursor-pointer"
                          >
                            <History className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleReminderComplete(r.id)}
                            title={isDone ? 'Mark incomplete' : 'Mark completed'}
                            aria-label="Toggle completed"
                            className={`w-[26px] h-[26px] inline-flex items-center justify-center rounded-md border transition-colors cursor-pointer ${
                              isDone
                                ? 'bg-success/15 border-success/30 text-success'
                                : 'bg-surface-container-high border-border/60 text-on-surface-variant hover:text-success hover:border-success/40'
                            }`}
                          >
                            <CheckCircle2 className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmDelete({
                                label: `Delete reminder "${r.title}"?`,
                                onConfirm: () => deleteReminder(r.id),
                              });
                            }}
                            title="Delete reminder"
                            aria-label="Delete reminder"
                            className="w-[26px] h-[26px] inline-flex items-center justify-center rounded-md bg-surface-container-high border border-border/60 text-outline hover:text-error hover:border-error/40 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </>
                      )}
                    </div>
                  </footer>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <Pagination
        page={pagination.page}
        pageSize={pagination.pageSize}
        totalItems={pagination.totalItems}
        totalPages={pagination.totalPages}
        startIndex={pagination.startIndex}
        endIndex={pagination.endIndex}
        pageSizeOptions={[6, 8, 12, 24]}
        onPageChange={pagination.setPage}
        onPageSizeChange={pagination.setPageSize}
        itemLabel="reminders"
        className="rounded-lg border border-border"
      />

      {modalOpen && (
        <ModalWrapper
          title={editingId ? 'Edit Custom Reminder' : 'Add Custom Reminder'}
          subtitle="Track tyre checks, chain maintenance, renewals, or personal alerts."
          onClose={() => {
            setEditingId(null);
            setModalOpen(false);
          }}
        >
          <form onSubmit={handleSubmit} className="flex flex-col">
            <div className="p-3 sm:p-4 flex flex-col gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-medium text-on-surface-variant">Reminder Title</span>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Tyre Pressure & Alignment Check"
                  className="w-full h-[34px] rounded-lg bg-surface-container-lowest border border-input px-3 text-xs text-on-surface"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-medium text-on-surface-variant">
                  Target Date / Odometer
                </span>
                <input
                  type="text"
                  value={targetLabel}
                  onChange={(e) => setTargetLabel(e.target.value)}
                  placeholder="e.g. Target: 6,000 km or 15 Jan 2027"
                  className="w-full h-[34px] rounded-lg bg-surface-container-lowest border border-input px-3 text-xs text-on-surface"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-medium text-on-surface-variant">Notes</span>
                <input
                  type="text"
                  value={detail}
                  onChange={(e) => setDetail(e.target.value)}
                  placeholder="Optional details"
                  className="w-full h-[34px] rounded-lg bg-surface-container-lowest border border-input px-3 text-xs text-on-surface"
                />
              </label>
            </div>
            <footer className="flex items-center justify-end gap-2 px-4 py-3 bg-surface-container border-t border-border">
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setModalOpen(false);
                }}
                className="px-3.5 h-[34px] rounded-lg bg-surface-container-high text-on-surface border border-border font-label text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3.5 h-[34px] rounded-lg bg-primary-container text-white font-label text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer"
              >
                {editingId ? 'Update Reminder' : 'Save Reminder'}
              </button>
            </footer>
          </form>
        </ModalWrapper>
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
