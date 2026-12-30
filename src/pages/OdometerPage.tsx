import React, { useMemo, useState } from 'react';
import { AlertTriangle, Camera, Check, Gauge, History, Pencil, Plus, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { AuditHistoryModal } from '../components/AuditHistoryModal';
import { ConfirmDialog } from '../components/ui/confirm-dialog';
import { Pagination, usePagination } from '../components/ui/pagination';
import { ShadcnSelect } from '../components/ui/select';
import { ModalWrapper } from '../components/QuickModals';
import { useActiveVehicle } from '../store/MotoTrackContext';
import type { OdometerRecord } from '../types';
import { computeDistanceTravelled } from '../utils/calculations';

const ODOMETER_SOURCE_OPTIONS: Array<{ value: OdometerRecord['source']; label: string }> = [
  { value: 'initial', label: 'Initial' },
  { value: 'fuel', label: 'Fuel' },
  { value: 'manual', label: 'Manual' },
  { value: 'maintenance', label: 'Maintenance' },
  { value: 'correction', label: 'Correction' },
];

export const OdometerPage: React.FC = () => {
  const {
    currentUser,
    activeVehicle,
    vehicleOdometerLogs,
    addOdometerReading,
    updateOdometerReading,
    deleteOdometerReading,
  } = useActiveVehicle();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{ label: string; onConfirm: () => void } | null>(null);
  const [editDraft, setEditDraft] = useState<{
    date: string;
    value: string;
    source: OdometerRecord['source'];
    notes: string;
  }>({ date: '', value: '', source: 'manual', notes: '' });
  const [historyFilter, setHistoryFilter] = useState<{ open: boolean; recordId?: string; title?: string }>({
    open: false,
  });

  const [modalOpen, setModalOpen] = useState(false);
  const [value, setValue] = useState(String(activeVehicle.odometer));
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [meterImage, setMeterImage] = useState('');
  const [isCorrection, setIsCorrection] = useState(false);
  const [error, setError] = useState('');

  const distUnit = currentUser.distanceUnit;
  const distanceTravelled = useMemo(
    () => computeDistanceTravelled(activeVehicle, vehicleOdometerLogs),
    [activeVehicle, vehicleOdometerLogs]
  );

  const sortedLogs = useMemo(
    () =>
      [...vehicleOdometerLogs].sort(
        (a, b) => b.date.localeCompare(a.date) || b.value - a.value
      ),
    [vehicleOdometerLogs]
  );
  const pagination = usePagination(sortedLogs, 10, activeVehicle.id);

  const handleImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setMeterImage(reader.result);
    };
    reader.readAsDataURL(f);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const num = Number(value);
    if (Number.isNaN(num) || num < 0) {
      setError('Enter a valid non-negative odometer reading.');
      return;
    }
    const res = addOdometerReading({
      date,
      value: num,
      source: isCorrection ? 'correction' : 'manual',
      notes: notes.trim() || undefined,
      meterImage: meterImage || undefined,
      isCorrection,
    });
    if (!res.ok) {
      setError(res.error || 'Invalid odometer reading.');
      return;
    }
    setNotes('');
    setMeterImage('');
    setIsCorrection(false);
    setModalOpen(false);
  };

  return (
    <>
      <div className="shrink-0 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <span className="hidden sm:block font-label text-label-sm text-primary uppercase tracking-wider font-medium">
            Verified Meter Log · {activeVehicle.brand} {activeVehicle.model}
          </span>
          <h1 className="font-headline text-headline-lg font-bold text-on-surface truncate">
            Odometer History
          </h1>
        </div>
        <button
          type="button"
          onClick={() => {
            setValue(String(activeVehicle.odometer));
            setError('');
            setModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 h-[34px] sm:h-[36px] rounded-lg bg-primary-container text-white hover:opacity-90 font-label text-xs font-semibold shrink-0"
        >
          <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          <span className="sm:hidden">Update</span>
          <span className="hidden sm:inline">Update Odometer</span>
        </button>
      </div>

      {/* Summary Cards */}
      <section className="shrink-0 grid grid-cols-3 gap-2 sm:gap-3">
        <article className="mt-kpi-card mt-kpi-featured p-2.5 sm:p-3">
          <span className="text-[10px] sm:text-label-sm text-on-surface-variant block truncate">Current Odo</span>
          <h3 className="font-headline text-sm sm:text-headline-lg font-bold text-on-surface tabular-nums mt-0.5">
            {activeVehicle.odometer.toLocaleString()} {distUnit}
          </h3>
          <p className="text-[10px] sm:text-body-sm text-outline mt-0.5 truncate">
            Init: {activeVehicle.initialOdometer.toLocaleString()} {distUnit}
          </p>
        </article>
        <article className="mt-kpi-card p-2.5 sm:p-3">
          <span className="text-[10px] sm:text-label-sm text-on-surface-variant block truncate">Travelled</span>
          <h3 className="font-headline text-sm sm:text-headline-lg font-bold text-primary tabular-nums mt-0.5">
            {distanceTravelled !== null
              ? `${distanceTravelled.toLocaleString()} ${distUnit}`
              : `0 ${distUnit}`}
          </h3>
          <p className="text-[10px] sm:text-body-sm text-outline mt-0.5 truncate">Verified distance</p>
        </article>
        <article className="mt-kpi-card p-2.5 sm:p-3">
          <span className="text-[10px] sm:text-label-sm text-on-surface-variant block truncate">Readings</span>
          <h3 className="font-headline text-sm sm:text-headline-lg font-bold text-secondary tabular-nums mt-0.5">
            {sortedLogs.length}
          </h3>
          <p className="text-[10px] sm:text-body-sm text-outline mt-0.5 truncate">Total entries</p>
        </article>
      </section>

      {/* Mobile Card List (< sm) */}
      <section className="sm:hidden flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col gap-2 pr-0.5">
        {sortedLogs.length === 0 ? (
          <div className="rounded-xl border border-border bg-card p-4 text-center text-xs text-outline">
            No odometer readings recorded yet.
          </div>
        ) : (
          pagination.pageItems.map((o) =>
            editingId === o.id ? (
              <article key={o.id} className="rounded-xl border border-primary/50 bg-card p-3 flex flex-col gap-2">
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    value={editDraft.date}
                    onChange={(e) => setEditDraft((p) => ({ ...p, date: e.target.value }))}
                    className="rounded-lg bg-surface-container-lowest border border-input px-2 py-1.5 font-mono text-xs"
                  />
                  <input
                    type="number"
                    min="0"
                    value={editDraft.value}
                    onChange={(e) => setEditDraft((p) => ({ ...p, value: e.target.value }))}
                    className="rounded-lg bg-surface-container-lowest border border-input px-2 py-1.5 font-mono text-xs"
                  />
                </div>
                <ShadcnSelect
                  value={editDraft.source}
                  onValueChange={(v) =>
                    setEditDraft((p) => ({ ...p, source: v as OdometerRecord['source'] }))
                  }
                  options={ODOMETER_SOURCE_OPTIONS}
                  className="h-[32px]"
                />
                <input
                  type="text"
                  value={editDraft.notes}
                  onChange={(e) => setEditDraft((p) => ({ ...p, notes: e.target.value }))}
                  placeholder="Notes"
                  className="rounded-lg bg-surface-container-lowest border border-input px-2.5 py-1.5 text-xs"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingId(null)}
                    className="px-2.5 py-1 rounded-lg bg-surface-container-high text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const res = updateOdometerReading(o.id, {
                        date: editDraft.date,
                        value: Number(editDraft.value),
                        source: editDraft.source,
                        notes: editDraft.notes.trim() || undefined,
                      });
                      if (res.ok) {
                        setEditingId(null);
                        toast.success('Odometer reading updated.');
                      } else {
                        toast.error(res.error || 'Could not update reading.');
                      }
                    }}
                    className="px-3 py-1 rounded-lg bg-primary-container text-white text-xs font-medium"
                  >
                    Save
                  </button>
                </div>
              </article>
            ) : (
              <article key={o.id} className="rounded-xl border border-border bg-card p-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-xs font-bold text-on-surface tabular-nums">
                      {o.value.toLocaleString()} {distUnit}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] capitalize ${
                        o.source === 'correction'
                          ? 'bg-warning/15 text-warning'
                          : 'bg-surface-container-high text-on-surface-variant'
                      }`}
                    >
                      {o.source}
                    </span>
                  </div>
                  <p className="text-[11px] text-outline font-mono truncate">
                    {o.date}{o.notes ? ` · ${o.notes}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(o.id);
                      setEditDraft({
                        date: o.date,
                        value: String(o.value),
                        source: o.source,
                        notes: o.notes || '',
                      });
                    }}
                    aria-label="Edit odometer reading"
                    className="p-1.5 rounded-lg text-outline hover:text-primary hover:bg-primary/10"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setHistoryFilter({
                        open: true,
                        recordId: o.id,
                        title: `History · ${o.value.toLocaleString()} ${distUnit}`,
                      })
                    }
                    aria-label="View odometer history"
                    className="p-1.5 rounded-lg text-outline hover:text-secondary hover:bg-secondary/10"
                  >
                    <History className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmDelete({
                        label: `Delete odometer reading ${o.value.toLocaleString()} ${distUnit} (${o.date})?`,
                        onConfirm: () => deleteOdometerReading(o.id),
                      })
                    }
                    aria-label="Delete odometer reading"
                    className="p-1.5 rounded-lg text-outline hover:text-error hover:bg-error-container/20"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>
            )
          )
        )}
      </section>

      {/* Odometer Table (Desktop/Tablet >= sm) */}
      <section className="hidden sm:flex flex-col flex-1 min-h-0 rounded-xl bg-card border border-border overflow-hidden">
        <div className="flex-1 min-h-0 overflow-auto overscroll-contain">
        <table className="w-full text-left border-collapse min-w-[600px]">
          <thead className="sticky top-0 z-10 bg-surface-container-high shadow-xs">
            <tr className="border-b border-border text-label-sm text-outline">
              <th className="py-2 px-3 font-medium">Date</th>
              <th className="py-2 px-3 font-medium">Odometer Value</th>
              <th className="py-2 px-3 font-medium">Source</th>
              <th className="py-2 px-3 font-medium">Notes</th>
              <th className="py-2 px-3 font-medium text-right">Meter</th>
              <th className="py-2 px-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant/30 text-body-sm">
            {sortedLogs.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-6 text-center text-outline">
                  No odometer readings recorded yet.
                </td>
              </tr>
            ) : (
              pagination.pageItems.map((o) => {
                if (editingId === o.id) {
                  return (
                    <tr key={o.id} className="bg-surface-container-lowest/70">
                      <td className="py-2 px-2">
                        <input
                          type="date"
                          value={editDraft.date}
                          onChange={(e) => setEditDraft((p) => ({ ...p, date: e.target.value }))}
                          className="rounded bg-surface-container border border-input px-2 py-1 font-mono text-xs"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          min="0"
                          value={editDraft.value}
                          onChange={(e) => setEditDraft((p) => ({ ...p, value: e.target.value }))}
                          className="w-24 rounded bg-surface-container border border-input px-2 py-1 font-mono text-xs"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <ShadcnSelect
                          value={editDraft.source}
                          onValueChange={(v) =>
                            setEditDraft((p) => ({ ...p, source: v as OdometerRecord['source'] }))
                          }
                          options={ODOMETER_SOURCE_OPTIONS}
                          className="h-[30px] w-[116px]"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="text"
                          value={editDraft.notes}
                          onChange={(e) => setEditDraft((p) => ({ ...p, notes: e.target.value }))}
                          className="w-full rounded bg-surface-container border border-input px-2 py-1 text-xs"
                        />
                      </td>
                      <td className="py-2 px-2 text-right text-outline">—</td>
                      <td className="py-2 px-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            const res = updateOdometerReading(o.id, {
                              date: editDraft.date,
                              value: Number(editDraft.value),
                              source: editDraft.source,
                              notes: editDraft.notes.trim() || undefined,
                            });
                            if (res.ok) {
                              setEditingId(null);
                              toast.success('Odometer reading updated.');
                            } else {
                              toast.error(res.error || 'Could not update reading.');
                            }
                          }}
                          aria-label="Save odometer reading"
                          className="p-1 rounded text-success hover:bg-success/15 mr-1"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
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
                  <tr key={o.id} className="hover:bg-surface-container-high/50">
                    <td className="py-2.5 px-3 font-mono text-mono-sm text-on-surface-variant">
                      {o.date}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-mono-md font-semibold text-on-surface tabular-nums">
                      {o.value.toLocaleString()} {distUnit}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-label-sm capitalize ${
                          o.source === 'correction'
                            ? 'bg-warning/15 text-warning'
                            : 'bg-surface-container-high text-on-surface-variant'
                        }`}
                      >
                        {o.source}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-on-surface-variant">{o.notes || '—'}</td>
                    <td className="py-2.5 px-3 text-right">
                      {o.meterImage ? (
                        <img
                          src={o.meterImage}
                          alt="Odometer meter"
                          className="w-10 h-7 object-cover rounded-md inline-block border border-border"
                        />
                      ) : (
                        <span className="text-outline">—</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(o.id);
                          setEditDraft({
                            date: o.date,
                            value: String(o.value),
                            source: o.source,
                            notes: o.notes || '',
                          });
                        }}
                        aria-label="Edit odometer reading"
                        className="p-1 rounded-lg text-outline hover:text-primary hover:bg-primary/10"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setHistoryFilter({
                            open: true,
                            recordId: o.id,
                            title: `History · ${o.value.toLocaleString()} ${distUnit}`,
                          })
                        }
                        aria-label="View odometer history"
                        className="p-1 rounded-lg text-outline hover:text-secondary hover:bg-secondary/10"
                      >
                        <History className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDelete({
                            label: `Delete odometer reading ${o.value.toLocaleString()} ${distUnit} (${o.date})?`,
                            onConfirm: () => deleteOdometerReading(o.id),
                          });
                        }}
                        aria-label="Delete odometer reading"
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
      </section>

      <Pagination
        page={pagination.page}
        pageSize={pagination.pageSize}
        totalItems={pagination.totalItems}
        totalPages={pagination.totalPages}
        startIndex={pagination.startIndex}
        endIndex={pagination.endIndex}
        pageSizeOptions={[10, 20, 50]}
        onPageChange={pagination.setPage}
        onPageSizeChange={pagination.setPageSize}
        itemLabel="readings"
        className="rounded-lg border border-border"
      />

      {modalOpen && (
        <ModalWrapper
          title="Update Odometer Reading"
          subtitle="Readings lower than the previous verified value require explicit correction confirmation."
          onClose={() => setModalOpen(false)}
        >
          <form onSubmit={handleSubmit} className="flex flex-col">
            <div className="p-3 sm:p-3.5 flex flex-col gap-4">
              {error && (
                <div className="p-3 rounded-xl bg-error-container/40 border border-error/40 text-xs text-error flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="text-label-sm text-on-surface-variant">
                    Reading ({distUnit}) *
                  </span>
                  <input
                    type="number"
                    required
                    min="0"
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    className="w-full rounded-xl bg-surface-container-lowest border border-input px-3.5 py-2 font-mono text-body-md text-on-surface"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-label-sm text-on-surface-variant">Date</span>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full rounded-xl bg-surface-container-lowest border border-input px-3.5 py-2 font-mono text-body-md text-on-surface"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1.5">
                <span className="text-label-sm text-on-surface-variant">Notes</span>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Monthly check / Trip start"
                  className="w-full rounded-xl bg-surface-container-lowest border border-input px-3.5 py-2 text-body-md text-on-surface"
                />
              </label>

              <div className="flex items-center gap-3 self-start">
                <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/50 text-xs cursor-pointer">
                  <Camera className="w-4 h-4 text-primary" />
                  {meterImage ? 'Meter Photo Attached' : 'Attach Meter Photo (Optional)'}
                  <input type="file" accept="image/*" onChange={handleImage} className="hidden" />
                </label>
                {meterImage && (
                  <button
                    type="button"
                    onClick={() => setMeterImage('')}
                    className="text-xs text-outline hover:text-error"
                  >
                    Remove
                  </button>
                )}
              </div>

              <label className="flex items-center gap-2.5 pt-1">
                <input
                  type="checkbox"
                  checked={isCorrection}
                  onChange={(e) => setIsCorrection(e.target.checked)}
                  className="rounded-sm bg-surface-container-lowest border-outline-variant text-primary-container"
                />
                <span className="text-xs text-on-surface-variant">
                  Authorized Odometer Correction / Meter Replacement (allows lower value)
                </span>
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
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary-container text-on-primary font-label text-label-lg font-medium"
              >
                <Gauge className="w-4 h-4" />
                Save Reading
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
