import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Check, History, MessageCircle, Pencil, Plus, Trash2, X } from 'lucide-react';
import { AuditHistoryModal } from '../components/AuditHistoryModal';
import { ConfirmDialog } from '../components/ui/confirm-dialog';
import { Pagination, usePagination } from '../components/ui/pagination';
import { useActiveVehicle } from '../store/MotoTrackContext';
import { computeFuelStats, formatCurrency } from '../utils/calculations';
import { buildFuelWhatsAppMessage, openWhatsAppNotification } from '../utils/whatsapp';

interface FuelMileagePageProps {
  onOpenAddFuel: () => void;
}

export const FuelMileagePage: React.FC<FuelMileagePageProps> = ({ onOpenAddFuel }) => {
  const { currentUser, activeVehicle, vehicleFuelLogs, updateFuelLog, deleteFuelLog } =
    useActiveVehicle();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{ label: string; onConfirm: () => void } | null>(null);
  const [draft, setDraft] = useState({
    date: '',
    station: '',
    odometer: '',
    quantity: '',
    pricePerUnit: '',
    fullTank: true,
  });
  const [historyFilter, setHistoryFilter] = useState<{ open: boolean; recordId?: string; title?: string }>({
    open: false,
  });
  const [chartMetric, setChartMetric] = useState<'spent' | 'efficiency'>('spent');
  const sym = currentUser.currencySymbol;
  const distUnit = currentUser.distanceUnit;
  const isEV = activeVehicle.fuelType === 'Electric';
  const qtyUnit = isEV ? 'kWh' : 'L';
  const effUnit = isEV ? `${distUnit}/kWh` : `${distUnit}/l`;

  const stats = useMemo(
    () => computeFuelStats(vehicleFuelLogs, isEV, distUnit),
    [vehicleFuelLogs, isEV, distUnit]
  );
  const pagination = usePagination(stats.rows, 10, activeVehicle.id);

  const lastRefill = stats.rows[0];
  const currentMonthStr = new Date().toISOString().slice(0, 7);
  const monthSpent = stats.rows
    .filter((r) => r.date.startsWith(currentMonthStr))
    .reduce((s, r) => s + r.totalCost, 0);
  const costPerKm =
    stats.avgEfficiency !== null && stats.avgEfficiency > 0 && stats.avgPricePerUnit !== null
      ? stats.avgPricePerUnit / stats.avgEfficiency
      : null;

  const trendData = useMemo(
    () =>
      [...stats.rows]
        .reverse()
        .slice(-12)
        .map((r) => ({
          date: r.date.slice(5),
          spent: Math.round(r.totalCost),
          qty: Number(r.quantity.toFixed(1)),
          efficiency: r.computedEfficiency ?? 0,
        })),
    [stats.rows]
  );

  return (
    <>
      <div className="shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="font-label text-label-sm text-primary uppercase tracking-wider font-medium">
            {isEV ? 'Full-Charge-to-Full-Charge Telemetry' : 'Full-Tank-to-Full-Tank Telemetry'}
          </span>
          <h1 className="font-headline text-headline-lg font-bold text-on-surface">
            {isEV ? 'Charging & Range' : 'Fuel & Mileage'}
          </h1>
        </div>
        <button
          type="button"
          onClick={onOpenAddFuel}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-container text-white font-label text-label-lg font-medium hover:opacity-90 transition-opacity"
        >
          <Plus className="w-4 h-4" />
          {isEV ? 'Log Charging Session' : 'Log Fuel Refill'}
        </button>
      </div>

      {/* 6 KPI Cards */}
      <section className="shrink-0 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-3">
        <article className="rounded-lg bg-card border border-border p-2.5 sm:p-3">
          <span className="font-label text-[10px] sm:text-label-sm text-on-surface-variant block truncate">
            {isEV ? 'Total Charging Spent' : 'Total Fuel Spent'}
          </span>
          <h3 className="font-headline text-sm sm:text-headline-md font-bold text-primary tabular-nums mt-0.5">
            {formatCurrency(stats.totalSpent, sym)}
          </h3>
          <p className="text-[10px] sm:text-body-sm text-outline mt-0.5 truncate">
            {stats.totalQuantity.toFixed(1)} {qtyUnit} · {formatCurrency(monthSpent, sym)} this mo
          </p>
        </article>
        <article className="rounded-lg bg-card border border-border p-2.5 sm:p-3">
          <span className="font-label text-[10px] sm:text-label-sm text-on-surface-variant block truncate">
            {isEV ? 'Avg Efficiency' : 'Average Mileage'}
          </span>
          <h3 className="font-headline text-sm sm:text-headline-md font-bold text-primary tabular-nums mt-0.5">
            {stats.avgEfficiency !== null ? `${stats.avgEfficiency.toFixed(1)} ${effUnit}` : '—'}
          </h3>
          <p className="text-[10px] sm:text-body-sm text-outline mt-0.5 truncate">
            {stats.avgEfficiency !== null
              ? stats.isEstimated
                ? 'Estimated (partial)'
                : 'Full-cycle average'
              : 'Needs 2 refills'}
          </p>
        </article>
        <article className="rounded-lg bg-card border border-border p-2.5 sm:p-3">
          <span className="font-label text-[10px] sm:text-label-sm text-on-surface-variant block truncate">
            Best Recorded
          </span>
          <h3 className="font-headline text-sm sm:text-headline-md font-bold text-success tabular-nums mt-0.5">
            {stats.bestEfficiency !== null ? `${stats.bestEfficiency.toFixed(1)} ${effUnit}` : '—'}
          </h3>
          <p className="text-[10px] sm:text-body-sm text-outline mt-0.5 truncate">
            {stats.bestEfficiency !== null ? 'Peak efficiency' : 'Insufficient data'}
          </p>
        </article>
        <article className="rounded-lg bg-card border border-border p-2.5 sm:p-3">
          <span className="font-label text-[10px] sm:text-label-sm text-on-surface-variant block truncate">
            Lowest Recorded
          </span>
          <h3 className="font-headline text-sm sm:text-headline-md font-bold text-warning tabular-nums mt-0.5">
            {stats.lowestEfficiency !== null ? `${stats.lowestEfficiency.toFixed(1)} ${effUnit}` : '—'}
          </h3>
          <p className="text-[10px] sm:text-body-sm text-outline mt-0.5 truncate">
            {stats.lowestEfficiency !== null ? 'Heavy traffic / load' : 'Insufficient data'}
          </p>
        </article>
        <article className="rounded-lg bg-card border border-border p-2.5 sm:p-3">
          <span className="font-label text-[10px] sm:text-label-sm text-on-surface-variant block truncate">
            Cost / {distUnit}
          </span>
          <h3 className="font-headline text-sm sm:text-headline-md font-bold text-on-surface tabular-nums mt-0.5">
            {costPerKm !== null ? `${sym}${costPerKm.toFixed(2)}/${distUnit}` : `${sym}0/${distUnit}`}
          </h3>
          <p className="text-[10px] sm:text-body-sm text-outline mt-0.5 truncate">
            {stats.avgPricePerUnit !== null ? `Avg ${sym}${stats.avgPricePerUnit.toFixed(2)}/${qtyUnit}` : `${sym}0/${qtyUnit}`}
          </p>
        </article>
        <article className="rounded-lg bg-card border border-border p-2.5 sm:p-3">
          <span className="font-label text-[10px] sm:text-label-sm text-on-surface-variant block truncate">
            Last Session
          </span>
          <h3 className="font-headline text-sm sm:text-headline-md font-bold text-on-surface tabular-nums mt-0.5">
            {lastRefill
              ? formatCurrency(lastRefill.totalCost, sym)
              : `${sym}0`}
          </h3>
          <p className="text-[10px] sm:text-body-sm text-outline mt-0.5 truncate">
            {lastRefill ? `${lastRefill.quantity.toFixed(1)} ${qtyUnit} · ${lastRefill.date}` : 'Log first refill'}
          </p>
        </article>
      </section>

      {/* Fuel Spend & Mileage Trend Chart (Recharts) */}
      {trendData.length >= 2 && (
        <section className="shrink-0 rounded-xl bg-card border border-border p-2.5 sm:p-3 flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-on-surface">
                {chartMetric === 'spent'
                  ? isEV
                    ? 'Charging Spend Trend'
                    : 'Fuel Spend Trend'
                  : isEV
                    ? 'Range Efficiency Trend'
                    : 'Mileage Performance Trend'}
              </h2>
              <p className="text-[11px] text-muted-foreground">
                Recent {trendData.length} sessions (
                {chartMetric === 'spent' ? sym : effUnit})
              </p>
            </div>
            <div className="flex items-center gap-1 p-0.5 rounded-lg bg-surface-container-lowest border border-border">
              <button
                type="button"
                onClick={() => setChartMetric('spent')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                  chartMetric === 'spent'
                    ? 'bg-primary-container text-white'
                    : 'text-outline hover:text-on-surface'
                }`}
              >
                Spend ({sym})
              </button>
              <button
                type="button"
                onClick={() => setChartMetric('efficiency')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                  chartMetric === 'efficiency'
                    ? 'bg-primary-container text-white'
                    : 'text-outline hover:text-on-surface'
                }`}
              >
                Mileage ({effUnit})
              </button>
            </div>
          </div>
          <div className="w-full h-36 sm:h-40 min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData} margin={{ top: 6, right: 8, left: -14, bottom: 0 }}>
                <defs>
                  <linearGradient id="fuelSpendGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="5%"
                      stopColor={chartMetric === 'spent' ? '#ff5a1f' : '#4ade80'}
                      stopOpacity={0.35}
                    />
                    <stop
                      offset="95%"
                      stopColor={chartMetric === 'spent' ? '#ff5a1f' : '#4ade80'}
                      stopOpacity={0.0}
                    />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" vertical={false} />
                <XAxis dataKey="date" tick={{ fill: '#94a3b8', fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 10 }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(val) =>
                    chartMetric === 'spent'
                      ? [formatCurrency(Number(val ?? 0), sym), isEV ? 'Charging' : 'Fuel']
                      : [`${Number(val ?? 0).toFixed(1)} ${effUnit}`, 'Mileage']
                  }
                  wrapperClassName="mt-chart-tooltip"
                />
                <Area
                  type="monotone"
                  dataKey={chartMetric === 'spent' ? 'spent' : 'efficiency'}
                  stroke={chartMetric === 'spent' ? '#ff5a1f' : '#4ade80'}
                  strokeWidth={2}
                  fill="url(#fuelSpendGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {/* Mobile Card View (< sm) */}
      <section className="sm:hidden flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col gap-2 pr-0.5">
        {stats.rows.length === 0 ? (
          <div className="rounded-xl border border-border bg-card p-3 text-center text-xs text-muted-foreground">
            No {isEV ? 'charging' : 'fuel'} records yet.
          </div>
        ) : (
          pagination.pageItems.map((l) =>
            editingId === l.id ? (
              <article
                key={l.id}
                className="rounded-xl border border-primary/50 bg-card p-3 flex flex-col gap-2"
              >
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    value={draft.date}
                    onChange={(e) => setDraft((p) => ({ ...p, date: e.target.value }))}
                    className="rounded-lg bg-surface-container-lowest border border-input px-2 py-1 font-mono text-xs"
                  />
                  <input
                    type="text"
                    value={draft.station}
                    onChange={(e) => setDraft((p) => ({ ...p, station: e.target.value }))}
                    placeholder="Station"
                    className="rounded-lg bg-surface-container-lowest border border-input px-2 py-1 text-xs"
                  />
                  <input
                    type="number"
                    min="0"
                    value={draft.odometer}
                    onChange={(e) => setDraft((p) => ({ ...p, odometer: e.target.value }))}
                    placeholder="Odometer"
                    className="rounded-lg bg-surface-container-lowest border border-input px-2 py-1 font-mono text-xs"
                  />
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={draft.quantity}
                    onChange={(e) => setDraft((p) => ({ ...p, quantity: e.target.value }))}
                    placeholder={qtyUnit}
                    className="rounded-lg bg-surface-container-lowest border border-input px-2 py-1 font-mono text-xs"
                  />
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={draft.pricePerUnit}
                    onChange={(e) => setDraft((p) => ({ ...p, pricePerUnit: e.target.value }))}
                    placeholder={`Rate/${qtyUnit}`}
                    className="rounded-lg bg-surface-container-lowest border border-input px-2 py-1 font-mono text-xs"
                  />
                  <label className="inline-flex items-center gap-1.5 text-xs px-2">
                    <input
                      type="checkbox"
                      checked={draft.fullTank}
                      onChange={(e) => setDraft((p) => ({ ...p, fullTank: e.target.checked }))}
                    />
                    Full Tank
                  </label>
                </div>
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
                      const q = Number(draft.quantity);
                      const r = Number(draft.pricePerUnit);
                      const o = Number(draft.odometer);
                      if (!draft.date || !draft.station.trim() || q <= 0 || r <= 0 || o < 0) return;
                      updateFuelLog(l.id, {
                        date: draft.date,
                        station: draft.station.trim(),
                        odometer: o,
                        quantity: q,
                        pricePerUnit: r,
                        totalAmount: Math.round(q * r),
                        fullTank: draft.fullTank,
                      });
                      setEditingId(null);
                    }}
                    className="px-3 py-1 rounded-lg bg-primary-container text-white text-xs font-medium"
                  >
                    Save
                  </button>
                </div>
              </article>
            ) : (
              <article
                key={l.id}
                className="rounded-xl border border-border bg-card p-3 flex flex-col gap-2"
              >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-xs text-on-surface truncate">{l.station}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                        l.fullTank ? 'bg-success/15 text-success' : 'bg-warning/15 text-warning'
                      }`}
                    >
                      {l.fullTank ? 'Full' : 'Partial'}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {l.date} · {l.odometer.toLocaleString()} {distUnit}
                  </span>
                </div>
                <span className="font-mono text-sm font-bold text-primary shrink-0">
                  {formatCurrency(l.totalCost, sym)}
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px] border-t border-border/60 pt-1.5">
                <span className="font-mono text-muted-foreground">
                  {l.quantity.toFixed(1)} {qtyUnit} @ {sym}{l.pricePerUnit.toFixed(2)} ·{' '}
                  <span className={l.computedEfficiency ? 'text-primary' : ''}>{l.efficiencyLabel}</span>
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      openWhatsAppNotification(
                        buildFuelWhatsAppMessage(activeVehicle, l, sym, distUnit),
                        currentUser.whatsappNumber
                      )
                    }
                    title="Send fuel update on WhatsApp"
                    aria-label="Send fuel update on WhatsApp"
                    className="p-1 rounded text-[#25D366] hover:bg-[#25D366]/15"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(l.id);
                      setDraft({
                        date: l.date,
                        station: l.station,
                        odometer: String(l.odometer),
                        quantity: String(l.quantity),
                        pricePerUnit: String(l.pricePerUnit),
                        fullTank: l.fullTank,
                      });
                    }}
                    aria-label="Edit fuel log"
                    className="p-1 rounded text-muted-foreground hover:text-primary"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setHistoryFilter({
                        open: true,
                        recordId: l.id,
                        title: `History · ${l.station} (${l.date})`,
                      })
                    }
                    aria-label="View fuel log history"
                    className="p-1 rounded text-muted-foreground hover:text-secondary"
                  >
                    <History className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmDelete({
                        label: `Delete fuel log "${l.station}" (${l.date})?`,
                        onConfirm: () => deleteFuelLog(l.id),
                      });
                    }}
                    aria-label="Delete fuel log"
                    className="p-1 rounded text-muted-foreground hover:text-error"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              </article>
            )
          )
        )}
      </section>

      {/* Fuel Log Table (Desktop/Tablet >= sm) */}
      <section className="hidden sm:flex flex-col flex-1 min-h-0 rounded-xl bg-card border border-border overflow-hidden">
        <div className="flex-1 min-h-0 overflow-auto overscroll-contain">
        <table className="w-full text-left border-collapse min-w-[640px]">
          <thead className="sticky top-0 z-10 bg-surface-container-high shadow-xs">
            <tr className="border-b border-border text-label-sm text-outline">
              <th className="py-2 px-5 font-medium">Date</th>
              <th className="py-2 px-4 font-medium">Station</th>
              <th className="py-2 px-4 font-medium">Odometer</th>
              <th className="py-2 px-4 font-medium">Quantity</th>
              <th className="py-2 px-4 font-medium">Rate</th>
              <th className="py-2 px-4 font-medium">Type</th>
              <th className="py-2 px-4 font-medium">Efficiency</th>
              <th className="py-2 px-5 font-medium text-right">Total</th>
              <th className="py-2 px-4 font-medium text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant/30 text-body-sm">
            {stats.rows.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-8 text-center text-outline">
                  No {isEV ? 'charging' : 'fuel'} records yet.
                </td>
              </tr>
            ) : (
              pagination.pageItems.map((l) => {
                if (editingId === l.id) {
                  return (
                    <tr key={l.id} className="bg-surface-container-lowest/70">
                      <td className="py-2 px-2">
                        <input
                          type="date"
                          value={draft.date}
                          onChange={(e) => setDraft((p) => ({ ...p, date: e.target.value }))}
                          className="rounded bg-surface-container border border-input px-2 py-1 font-mono text-xs"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="text"
                          value={draft.station}
                          onChange={(e) => setDraft((p) => ({ ...p, station: e.target.value }))}
                          className="w-28 rounded bg-surface-container border border-input px-2 py-1 text-xs"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          min="0"
                          value={draft.odometer}
                          onChange={(e) => setDraft((p) => ({ ...p, odometer: e.target.value }))}
                          className="w-20 rounded bg-surface-container border border-input px-2 py-1 font-mono text-xs"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          min="0.01"
                          step="0.01"
                          value={draft.quantity}
                          onChange={(e) => setDraft((p) => ({ ...p, quantity: e.target.value }))}
                          className="w-16 rounded bg-surface-container border border-input px-2 py-1 font-mono text-xs"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          min="0.01"
                          step="0.01"
                          value={draft.pricePerUnit}
                          onChange={(e) => setDraft((p) => ({ ...p, pricePerUnit: e.target.value }))}
                          className="w-20 rounded bg-surface-container border border-input px-2 py-1 font-mono text-xs"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <label className="inline-flex items-center gap-1 text-xs cursor-pointer">
                          <input
                            type="checkbox"
                            checked={draft.fullTank}
                            onChange={(e) => setDraft((p) => ({ ...p, fullTank: e.target.checked }))}
                          />
                          Full
                        </label>
                      </td>
                      <td className="py-2 px-2 text-xs text-outline">—</td>
                      <td className="py-2 px-2 font-mono text-xs text-right">
                        {formatCurrency(
                          Math.round((Number(draft.quantity) || 0) * (Number(draft.pricePerUnit) || 0)),
                          sym
                        )}
                      </td>
                      <td className="py-2 px-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            const q = Number(draft.quantity);
                            const r = Number(draft.pricePerUnit);
                            const o = Number(draft.odometer);
                            if (!draft.date || !draft.station.trim() || q <= 0 || r <= 0 || o < 0) return;
                            updateFuelLog(l.id, {
                              date: draft.date,
                              station: draft.station.trim(),
                              odometer: o,
                              quantity: q,
                              pricePerUnit: r,
                              totalAmount: Math.round(q * r),
                              fullTank: draft.fullTank,
                            });
                            setEditingId(null);
                          }}
                          aria-label="Save fuel log"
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
                  <tr key={l.id} className="hover:bg-surface-container-high/50">
                    <td className="py-2.5 px-3 font-mono text-mono-sm text-on-surface-variant">{l.date}</td>
                    <td className="py-2.5 px-3 text-on-surface font-medium">{l.station}</td>
                    <td className="py-2.5 px-3 font-mono text-mono-sm text-on-surface-variant tabular-nums">
                      {l.odometer.toLocaleString()} {distUnit}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-mono-sm text-on-surface tabular-nums">
                      {l.quantity.toFixed(1)} {qtyUnit}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-mono-sm text-on-surface-variant tabular-nums">
                      {sym}{l.pricePerUnit.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-label-sm ${
                          l.fullTank ? 'bg-success/15 text-success' : 'bg-warning/15 text-warning'
                        }`}
                      >
                        {l.fullTank ? (isEV ? 'Full Charge' : 'Full Tank') : 'Partial'}
                      </span>
                    </td>
                    <td
                      className={`py-2.5 px-3 font-mono text-mono-sm ${
                        l.computedEfficiency ? 'text-primary' : 'text-outline'
                      }`}
                    >
                      {l.efficiencyLabel}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-mono-md text-on-surface text-right tabular-nums">
                      {formatCurrency(l.totalCost, sym)}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() =>
                          openWhatsAppNotification(
                            buildFuelWhatsAppMessage(activeVehicle, l, sym, distUnit),
                            currentUser.whatsappNumber
                          )
                        }
                        title="Send fuel update on WhatsApp"
                        aria-label="Send fuel update on WhatsApp"
                        className="p-1 rounded-lg text-[#25D366] hover:bg-[#25D366]/15"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(l.id);
                          setDraft({
                            date: l.date,
                            station: l.station,
                            odometer: String(l.odometer),
                            quantity: String(l.quantity),
                            pricePerUnit: String(l.pricePerUnit),
                            fullTank: l.fullTank,
                          });
                        }}
                        aria-label="Edit fuel log"
                        className="p-1 rounded-lg text-outline hover:text-primary hover:bg-primary/10"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setHistoryFilter({
                            open: true,
                            recordId: l.id,
                            title: `History · ${l.station} (${l.date})`,
                          })
                        }
                        aria-label="View fuel log history"
                        className="p-1 rounded-lg text-outline hover:text-secondary hover:bg-secondary/10"
                      >
                        <History className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDelete({
                            label: `Delete fuel log "${l.station}" (${l.date})?`,
                            onConfirm: () => deleteFuelLog(l.id),
                          });
                        }}
                        aria-label="Delete fuel log"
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
        itemLabel={isEV ? 'sessions' : 'refills'}
        className="rounded-lg border border-border"
      />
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
