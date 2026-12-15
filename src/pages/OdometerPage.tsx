import React, { useMemo, useState } from 'react';
import { AlertTriangle, Camera, Check, Gauge, History, Pencil, Plus, Trash2, X } from 'lucide-react';
import { AuditHistoryModal } from '../components/AuditHistoryModal';
import { ConfirmDialog } from '../components/ui/confirm-dialog';
import { ModalWrapper } from '../components/QuickModals';
import { useActiveVehicle } from '../store/MotoTrackContext';
import { computeDistanceTravelled } from '../utils/calculations';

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
  const [editDraft, setEditDraft] = useState({ date: '', value: '', notes: '' });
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="font-label text-label-sm text-primary uppercase tracking-wider font-medium">
            Verified Meter Log · {activeVehicle.brand} {activeVehicle.model}
          </span>
          <h1 className="font-headline text-headline-lg font-bold text-on-surface">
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
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-container text-on-primary font-label text-label-lg font-medium"
        >
          <Plus className="w-4 h-4" />
          Update Odometer
        </button>
      </div>

      {/* Summary Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <article className="rounded-lg bg-card border border-border p-3">
          <span className="text-label-sm text-on-surface-variant">Current Odometer</span>
          <h3 className="font-headline text-headline-lg font-bold text-on-surface tabular-nums mt-1">
            {activeVehicle.odometer.toLocaleString()} {distUnit}
          </h3>
          <p className="text-body-sm text-outline mt-1">
            Initial: {activeVehicle.initialOdometer.toLocaleString()} {distUnit}
          </p>
        </article>
        <article className="rounded-lg bg-card border border-border p-3">
          <span className="text-label-sm text-on-surface-variant">Distance Travelled</span>
          <h3 className="font-headline text-headline-lg font-bold text-primary tabular-nums mt-1">
            {distanceTravelled !== null
              ? `${distanceTravelled.toLocaleString()} ${distUnit}`
              : `0 ${distUnit}`}
          </h3>
          <p className="text-body-sm text-outline mt-1">Calculated from chronological readings</p>
        </article>
        <article className="rounded-lg bg-card border border-border p-3">
          <span className="text-label-sm text-on-surface-variant">Verified Readings</span>
          <h3 className="font-headline text-headline-lg font-bold text-secondary tabular-nums mt-1">
            {sortedLogs.length}
          </h3>
          <p className="text-body-sm text-outline mt-1">Includes fuel &amp; service readings</p>
        </article>
      </section>

      {/* Odometer Table */}
      <section className="rounded-lg bg-card backdrop-blur-md border border-border overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[600px]">
          <thead>
            <tr className="border-b border-border text-label-sm text-outline">
              <th className="py-2 px-5 font-medium">Date</th>
              <th className="py-2 px-4 font-medium">Odometer Value</th>
              <th className="py-2 px-4 font-medium">Source</th>
              <th className="py-2.5 px-3 font-medium">Notes</th>
              <th className="py-2.5 px-3 font-medium text-right">Meter</th>
              <th className="py-2.5 px-3 font-medium text-right">Actions</th>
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
              sortedLogs.map((o) => {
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
                      <td className="py-2 px-2 text-xs text-outline capitalize">{o.source}</td>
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
                              notes: editDraft.notes.trim() || undefined,
                            });
                            if (res.ok) setEditingId(null);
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
      </section>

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

              <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/50 text-xs cursor-pointer self-start">
                <Camera className="w-4 h-4 text-primary" />
                {meterImage ? 'Meter Photo Attached' : 'Attach Meter Photo (Optional)'}
                <input type="file" accept="image/*" onChange={handleImage} className="hidden" />
              </label>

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
