import React, { useState } from 'react';
import { CheckCircle2, History, MessageCircle, Pencil, Plus, SlidersHorizontal, Trash2 } from 'lucide-react';
import { AuditHistoryModal } from '../components/AuditHistoryModal';
import { ConfirmDialog } from '../components/ui/confirm-dialog';
import { Pagination, usePagination } from '../components/ui/pagination';
import { ModalWrapper } from '../components/QuickModals';
import { useActiveVehicle } from '../store/MotoTrackContext';
import type { PageId } from '../types';
import { buildVehicleReminders } from '../utils/calculations';
import {
  buildAllRemindersWhatsAppMessage,
  buildReminderWhatsAppMessage,
  openWhatsAppNotification,
} from '../utils/whatsapp';

interface RemindersPageProps {
  onNavigate: (page: PageId) => void;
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
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<{ label: string; onConfirm: () => void } | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [targetLabel, setTargetLabel] = useState('');
  const [detail, setDetail] = useState('');
  const [historyFilter, setHistoryFilter] = useState<{ open: boolean; recordId?: string; title?: string }>({
    open: false,
  });

  const reminders = buildVehicleReminders(
    activeVehicle,
    vehicleCustomReminders,
    vehicleMaintenanceLogs
  );
  const pagination = usePagination(reminders, 9, activeVehicle.id);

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

  return (
    <>
      <div className="shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div>
          <span className="font-label text-label-sm text-primary uppercase tracking-wider font-medium">
            Automated Cockpit Alerts
          </span>
          <h1 className="font-headline text-headline-lg font-bold text-on-surface">
            Service &amp; Compliance Reminders
          </h1>
        </div>
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              openWhatsAppNotification(
                buildAllRemindersWhatsAppMessage(activeVehicle, reminders, currentUser.distanceUnit),
                currentUser.whatsappNumber
              )
            }
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#25D366]/15 text-[#15803d] dark:text-[#25D366] border border-[#25D366]/40 font-label text-xs font-medium hover:bg-[#25D366]/25 transition-colors col-span-2 sm:col-span-1"
          >
            <MessageCircle className="w-3.5 h-3.5 shrink-0" />
            WhatsApp Summary
          </button>
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-surface-container-high text-on-surface border border-input font-label text-xs font-medium"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-primary shrink-0" />
            Intervals
          </button>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-primary-container text-white font-label text-xs font-semibold hover:opacity-90 transition-opacity"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            Add Reminder
          </button>
        </div>
      </div>

      <section className="flex-1 min-h-0 overflow-y-auto overscroll-contain grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 items-start content-start pr-0.5">
        {pagination.pageItems.map((r) => {
          const isCustom =
            r.id.startsWith('rem_') &&
            !r.id.startsWith('rem_sched_') &&
            !r.id.startsWith('rem_svc_') &&
            !r.id.startsWith('rem_oil_') &&
            !r.id.startsWith('rem_puc_') &&
            !r.id.startsWith('rem_ins_');
          const isOver = !r.completed && /overdue|expired/i.test(r.detail);
          return (
            <article
              key={r.id}
              className={`mt-kpi-card p-3 flex flex-col justify-between gap-3 ${
                r.completed || r.status === 'Completed'
                  ? 'mt-accent-top-success'
                  : isOver
                    ? 'mt-accent-top-error'
                    : r.status === 'Due Soon'
                      ? 'mt-accent-top-warning'
                      : 'mt-accent-top-primary'
              }`}
            >
              <header className="flex items-start justify-between gap-2">
                <div>
                  <h2 className={`text-title-md font-semibold text-on-surface ${r.completed ? 'line-through opacity-60' : ''}`}>
                    {r.title}
                  </h2>
                  <p className="text-body-sm text-outline mt-0.5">{r.targetLabel}</p>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-label-sm shrink-0 ${
                    r.completed || r.status === 'Completed'
                      ? 'bg-success/15 text-success'
                      : isOver
                        ? 'bg-error-container/40 text-error'
                        : r.status === 'Due Soon'
                          ? 'bg-warning/15 text-warning'
                          : 'bg-primary-container/20 text-primary'
                  }`}
                >
                  {r.completed ? 'Completed' : isOver ? 'Overdue' : r.status}
                </span>
              </header>
              <progress
                max={100}
                value={r.completed ? 100 : r.progressPct}
                aria-label={`${r.title} progress`}
                className={`mt-progress mt-progress-md ${
                  r.completed
                    ? 'mt-progress-success'
                    : isOver
                      ? 'mt-progress-error'
                      : r.status === 'Due Soon'
                        ? 'mt-progress-warning'
                        : ''
                }`}
              />
              <div className="flex items-center justify-between gap-2">
                <p className="text-body-sm text-on-surface-variant">{r.detail}</p>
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
                    className="p-1.5 rounded-lg bg-[#25D366]/15 text-[#15803d] dark:text-[#25D366] hover:bg-[#25D366]/25 transition-colors"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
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
                      aria-label="Edit reminder"
                      className="p-1.5 rounded-lg bg-surface-container-high text-on-surface-variant hover:text-primary"
                    >
                      <Pencil className="w-3.5 h-3.5" />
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
                      aria-label="View reminder history"
                      className="p-1.5 rounded-lg bg-surface-container-high text-on-surface-variant hover:text-secondary"
                    >
                      <History className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleReminderComplete(r.id)}
                      aria-label="Toggle completed"
                      className="p-1.5 rounded-lg bg-surface-container-high text-primary hover:bg-surface-container-highest"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmDelete({
                          label: `Delete reminder "${r.title}"?`,
                          onConfirm: () => deleteReminder(r.id),
                        });
                      }}
                      aria-label="Delete reminder"
                      className="p-1.5 rounded-lg bg-surface-container-high text-outline hover:text-error"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
                </div>
              </div>
            </article>
          );
        })}
      </section>

      <Pagination
        page={pagination.page}
        pageSize={pagination.pageSize}
        totalItems={pagination.totalItems}
        totalPages={pagination.totalPages}
        startIndex={pagination.startIndex}
        endIndex={pagination.endIndex}
        pageSizeOptions={[6, 9, 18]}
        onPageChange={pagination.setPage}
        onPageSizeChange={pagination.setPageSize}
        itemLabel="reminders"
        className="rounded-lg border border-border"
      />

      {modalOpen && (
        <ModalWrapper
          title={editingId ? 'Edit Custom Reminder' : 'Add Custom Reminder'}
          onClose={() => {
            setEditingId(null);
            setModalOpen(false);
          }}
        >
          <form onSubmit={handleSubmit} className="flex flex-col">
            <div className="p-3 sm:p-3.5 flex flex-col gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="text-label-sm text-on-surface-variant">Reminder Title</span>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Tyre Pressure & Alignment Check"
                  className="w-full rounded-xl bg-surface-container-lowest border border-input px-3.5 py-2 text-body-md text-on-surface"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-label-sm text-on-surface-variant">Target Date / Odometer</span>
                <input
                  type="text"
                  value={targetLabel}
                  onChange={(e) => setTargetLabel(e.target.value)}
                  placeholder="e.g. Target: 6,000 km or 15 Jan 2027"
                  className="w-full rounded-xl bg-surface-container-lowest border border-input px-3.5 py-2 text-body-md text-on-surface"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-label-sm text-on-surface-variant">Notes</span>
                <input
                  type="text"
                  value={detail}
                  onChange={(e) => setDetail(e.target.value)}
                  placeholder="Optional details"
                  className="w-full rounded-xl bg-surface-container-lowest border border-input px-3.5 py-2 text-body-md text-on-surface"
                />
              </label>
            </div>
            <footer className="flex items-center justify-end gap-3 px-6 py-4 bg-surface-container border-t border-border">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-surface-container-high text-on-surface border border-input font-label text-label-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-primary-container text-white font-label text-label-lg font-medium hover:opacity-90 transition-opacity"
              >
                Save Reminder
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
