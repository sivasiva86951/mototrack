import React, { useMemo, useState } from 'react';
import { History, ShieldCheck, X } from 'lucide-react';
import { useActiveVehicle } from '../store/MotoTrackContext';
import type { AuditAction, AuditLogEntry, AuditRecordType } from '../types';

interface AuditHistoryModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  filterRecordId?: string;
  filterRecordType?: AuditRecordType;
}

const RECORD_TYPE_LABELS: Record<AuditRecordType, string> = {
  vehicle: 'Vehicle',
  service_config: 'Service Config',
  maintenance: 'Maintenance',
  fuel: 'Fuel',
  odometer: 'Odometer',
  expense: 'Expense',
  accessory: 'Accessory',
  reminder: 'Reminder',
};

function renderValueEntries(val: Record<string, unknown> | null): React.ReactNode {
  if (!val) return <span className="text-outline italic">None</span>;
  const entries = Object.entries(val).filter(([, v]) => v !== undefined);
  if (entries.length === 0) return <span className="text-outline italic">Empty</span>;
  return (
    <div className="flex flex-col gap-1">
      {entries.map(([k, v]) => (
        <div key={k} className="text-[11px] leading-snug break-words">
          <span className="text-outline font-medium">{k}: </span>
          <span className="font-mono text-on-surface">
            {typeof v === 'object' ? JSON.stringify(v) : String(v)}
          </span>
        </div>
      ))}
    </div>
  );
}

export const AuditHistoryModal: React.FC<AuditHistoryModalProps> = ({
  open,
  onClose,
  title = 'Activity & Edit History',
  filterRecordId,
  filterRecordType,
}) => {
  const { allAuditLogs, activeVehicles } = useActiveVehicle();

  const [vehicleFilter, setVehicleFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>(filterRecordType || 'all');
  const [actionFilter, setActionFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<string>('');

  const filtered = useMemo(() => {
    return allAuditLogs.filter((entry: AuditLogEntry) => {
      if (filterRecordId && entry.recordId !== filterRecordId) return false;
      if (!filterRecordId && vehicleFilter !== 'all' && entry.vehicleId !== vehicleFilter) return false;
      if (!filterRecordId && typeFilter !== 'all' && entry.recordType !== typeFilter) return false;
      if (actionFilter !== 'all' && entry.action !== (actionFilter as AuditAction)) return false;
      if (dateFilter && !entry.timestamp.startsWith(dateFilter)) return false;
      return true;
    });
  }, [allAuditLogs, filterRecordId, vehicleFilter, typeFilter, actionFilter, dateFilter]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-3 sm:p-4">
      <div className="w-full max-w-3xl max-h-[90vh] overflow-hidden rounded-2xl bg-surface-container border border-outline-variant/60 shadow-2xl flex flex-col">
        <header className="px-4 py-3 border-b border-outline-variant/40 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <History className="w-4 h-4 text-primary shrink-0" />
            <div className="min-w-0">
              <h2 className="font-headline text-title-md font-semibold text-on-surface truncate">
                {title}
              </h2>
              <p className="text-[11px] text-on-surface-variant flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-success" />
                Read-only immutable audit log ({filtered.length} entries)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close history"
            className="p-1.5 rounded-lg hover:bg-surface-container-high text-on-surface-variant"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {!filterRecordId && (
          <div className="px-4 py-2.5 bg-surface-container-lowest/60 border-b border-outline-variant/30 grid grid-cols-2 sm:grid-cols-4 gap-2">
            <select
              value={vehicleFilter}
              onChange={(e) => setVehicleFilter(e.target.value)}
              className="rounded-lg bg-surface-container border border-outline-variant/50 px-2.5 py-1.5 text-xs text-on-surface"
            >
              <option value="all">All Vehicles</option>
              {activeVehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.brand} {v.model}
                </option>
              ))}
            </select>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="rounded-lg bg-surface-container border border-outline-variant/50 px-2.5 py-1.5 text-xs text-on-surface"
            >
              <option value="all">All Types</option>
              {(Object.keys(RECORD_TYPE_LABELS) as AuditRecordType[]).map((t) => (
                <option key={t} value={t}>
                  {RECORD_TYPE_LABELS[t]}
                </option>
              ))}
            </select>

            <select
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              className="rounded-lg bg-surface-container border border-outline-variant/50 px-2.5 py-1.5 text-xs text-on-surface"
            >
              <option value="all">All Actions</option>
              <option value="Created">Created</option>
              <option value="Updated">Updated</option>
              <option value="Deleted">Deleted</option>
            </select>

            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="rounded-lg bg-surface-container border border-outline-variant/50 px-2.5 py-1.5 font-mono text-xs text-on-surface"
            />
          </div>
        )}

        <div className="p-4 overflow-y-auto flex-1 flex flex-col gap-2.5">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-xs text-outline">
              No audit history entries match this filter yet.
            </div>
          ) : (
            filtered.map((entry) => {
              const actionBadge =
                entry.action === 'Created'
                  ? 'bg-success/15 text-success'
                  : entry.action === 'Updated'
                    ? 'bg-primary-container/20 text-primary'
                    : 'bg-error-container/35 text-error';

              return (
                <article
                  key={entry.id}
                  className="rounded-xl bg-surface-container-lowest/80 border border-outline-variant/40 p-3 flex flex-col gap-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${actionBadge}`}>
                        {entry.action}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-surface-container-high text-on-surface-variant text-[11px]">
                        {RECORD_TYPE_LABELS[entry.recordType]}
                      </span>
                      <span className="font-semibold text-on-surface">{entry.recordLabel}</span>
                    </div>
                    <span className="font-mono text-[11px] text-outline">
                      {new Date(entry.timestamp).toLocaleString()}
                    </span>
                  </div>

                  <div className="text-[11px] text-on-surface-variant flex flex-wrap gap-x-3 gap-y-0.5">
                    <span>Vehicle: <strong className="text-on-surface">{entry.vehicleLabel}</strong></span>
                    <span>By: <strong className="text-on-surface">{entry.userName}</strong> ({entry.userEmail || 'local'})</span>
                    <span className="font-mono text-outline">ID: {entry.recordId}</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 border-t border-outline-variant/30">
                    <div className="rounded-lg bg-surface-container p-2 border border-outline-variant/30">
                      <span className="text-[10px] uppercase tracking-wider text-outline block mb-1">
                        Previous Value
                      </span>
                      {renderValueEntries(entry.previousValue)}
                    </div>
                    <div className="rounded-lg bg-surface-container p-2 border border-outline-variant/30">
                      <span className="text-[10px] uppercase tracking-wider text-primary block mb-1">
                        Updated Value
                      </span>
                      {renderValueEntries(entry.updatedValue)}
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
