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
import { toast } from 'sonner';
import { AuditHistoryModal } from '../components/AuditHistoryModal';
import { ModalWrapper } from '../components/QuickModals';
import { ConfirmDialog } from '../components/ui/confirm-dialog';
import { Pagination, usePagination } from '../components/ui/pagination';
import { ShadcnSelect } from '../components/ui/select';
import {
  composeStationName,
  getDefaultStationBrand,
  getStationBrands,
  parseStationName,
} from '../config/fuelStations';
import { useActiveVehicle } from '../store/MotoTrackContext';
import { computeFuelStats, formatCurrency, formatFuelQuantity } from '../utils/calculations';
import { buildFuelWhatsAppMessage, openWhatsAppNotification } from '../utils/whatsapp';

interface FuelMileagePageProps {
  onOpenAddFuel: () => void;
}

export const FuelMileagePage: React.FC<FuelMileagePageProps> = ({ onOpenAddFuel }) => {
  const { currentUser, activeVehicle, vehicleFuelLogs, updateFuelLog, deleteFuelLog } =
    useActiveVehicle();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{ label: string; onConfirm: () => void } | null>(null);
  const isEV = activeVehicle.fuelType === 'Electric';
  const stationBrands = getStationBrands(isEV);
  const [draft, setDraft] = useState({
    date: '',
    stationBrand: getDefaultStationBrand(isEV),
    stationLocation: '',
    odometer: '',
    quantity: '',
    pricePerUnit: '',
    fullTank: true,
  });
  const [historyFilter, setHistoryFilter] = useState<{ open: boolean; recordId?: string; title?: string }>({
    open: false,
  });
  const [chartMetric, setChartMetric] = useState<'spent' | 'efficiency'>('spent');
  const [mobileView, setMobileView] = useState<'logs' | 'analytics'>('logs');
  const [mobileEditId, setMobileEditId] = useState<string | null>(null);
  const [mobileEditError, setMobileEditError] = useState('');
  const sym = currentUser.currencySymbol;
  const distUnit = currentUser.distanceUnit;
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
          qty: Number(formatFuelQuantity(r.quantity)),
          efficiency: r.computedEfficiency ?? 0,
        })),
    [stats.rows]
  );

  return (
    <>
      <div className="shrink-0 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <span className="hidden sm:block font-label text-label-sm text-primary uppercase tracking-wider font-medium">
            {isEV ? 'Full-Charge-to-Full-Charge Telemetry' : 'Full-Tank-to-Full-Tank Telemetry'}
          </span>
          <h1 className="font-headline text-headline-lg font-bold text-on-surface leading-tight truncate">
            {isEV ? 'Charging & Range' : 'Fuel & Mileage'}
          </h1>
        </div>
        <button
          type="button"
          onClick={onOpenAddFuel}
          className="inline-flex items-center gap-1.5 px-3 sm:px-4 h-[34px] sm:h-[38px] rounded-lg sm:rounded-xl bg-primary-container text-white font-label text-xs sm:text-label-lg font-semibold hover:opacity-90 transition-opacity shrink-0"
        >
          <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          <span className="sm:hidden">{isEV ? 'Add Charge' : 'Add Fuel'}</span>
          <span className="hidden sm:inline">{isEV ? 'Log Charging Session' : 'Log Fuel Refill'}</span>
        </button>
      </div>

      {/* Mobile Compact Summary + View Switcher (< sm) — leaves full screen height for fuel logs */}
      <div className="sm:hidden shrink-0 flex flex-col gap-2">
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-lg bg-card border border-border px-2.5 py-2 flex items-center justify-between gap-1.5 min-w-0">
            <div className="min-w-0">
              <span className="text-[10px] text-on-surface-variant block truncate">
                {isEV ? 'Total Charging' : 'Total Fuel'}
              </span>
              <span className="font-headline text-sm font-bold text-primary tabular-nums block leading-tight">
                {formatCurrency(stats.totalSpent, sym)}
              </span>
            </div>
            <span className="font-mono text-[10px] text-outline tabular-nums shrink-0">
              {formatFuelQuantity(stats.totalQuantity)} {qtyUnit}
            </span>
          </div>
          <div className="rounded-lg bg-card border border-border px-2.5 py-2 flex items-center justify-between gap-1.5 min-w-0">
            <div className="min-w-0">
              <span className="text-[10px] text-on-surface-variant block truncate">
                {isEV ? 'Avg Efficiency' : 'Avg Mileage'}
              </span>
              <span className="font-headline text-sm font-bold text-on-surface tabular-nums block leading-tight">
                {stats.avgEfficiency !== null ? `${stats.avgEfficiency.toFixed(1)} ${effUnit}` : '—'}
              </span>
            </div>
            <span className="font-mono text-[10px] text-outline tabular-nums shrink-0">
              {stats.rows.length} {stats.rows.length === 1 ? 'log' : 'logs'}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-surface-container-low border border-border">
          <button
            type="button"
            onClick={() => setMobileView('logs')}
            className={`h-[30px] rounded-md text-xs font-semibold transition-colors ${
              mobileView === 'logs'
                ? 'bg-primary-container text-white shadow-xs'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            {isEV ? `Sessions (${stats.rows.length})` : `Fuel Logs (${stats.rows.length})`}
          </button>
          <button
            type="button"
            onClick={() => setMobileView('analytics')}
            className={`h-[30px] rounded-md text-xs font-semibold transition-colors ${
              mobileView === 'analytics'
                ? 'bg-primary-container text-white shadow-xs'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            Stats &amp; Chart
          </button>
        </div>
      </div>

      {/* 6 KPI Cards (always visible on desktop/tablet; shown under Stats & Chart on mobile) */}
      <section
        className={`${
          mobileView === 'analytics' ? 'grid' : 'hidden sm:grid'
        } shrink-0 grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-3`}
      >
        <article className="mt-kpi-card mt-kpi-featured p-2.5 sm:p-3">
          <span className="font-label text-[10px] sm:text-label-sm text-on-surface-variant block truncate">
            {isEV ? 'Total Charging Spent' : 'Total Fuel Spent'}
          </span>
          <h3 className="font-headline text-sm sm:text-headline-md font-bold text-primary tabular-nums mt-0.5">
            {formatCurrency(stats.totalSpent, sym)}
          </h3>
          <p className="text-[10px] sm:text-body-sm text-outline mt-0.5 truncate">
            {formatFuelQuantity(stats.totalQuantity)} {qtyUnit} · {formatCurrency(monthSpent, sym)} this mo
          </p>
        </article>
        <article className="mt-kpi-card p-2.5 sm:p-3">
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
        <article className="mt-kpi-card p-2.5 sm:p-3">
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
        <article className="mt-kpi-card p-2.5 sm:p-3">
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
        <article className="mt-kpi-card p-2.5 sm:p-3">
          <span className="font-label text-[10px] sm:text-label-sm text-on-surface-variant block truncate">
            Cost / {distUnit}
          </span>
          <h3 className="font-headline text-sm sm:text-headline-md font-bold text-on-surface tabular-nums mt-0.5">
            {costPerKm !== null ? `${sym}${costPerKm.toFixed(2)}/${distUnit}` : '—'}
          </h3>
          <p className="text-[10px] sm:text-body-sm text-outline mt-0.5 truncate">
            {stats.avgPricePerUnit !== null ? `Avg ${sym}${stats.avgPricePerUnit.toFixed(2)}/${qtyUnit}` : 'Needs 2 refills'}
          </p>
        </article>
        <article className="mt-kpi-card p-2.5 sm:p-3">
          <span className="font-label text-[10px] sm:text-label-sm text-on-surface-variant block truncate">
            Last Session
          </span>
          <h3 className="font-headline text-sm sm:text-headline-md font-bold text-on-surface tabular-nums mt-0.5">
            {lastRefill
              ? formatCurrency(lastRefill.totalCost, sym)
              : `${sym}0`}
          </h3>
          <p className="text-[10px] sm:text-body-sm text-outline mt-0.5 truncate">
            {lastRefill ? `${formatFuelQuantity(lastRefill.quantity)} ${qtyUnit} · ${lastRefill.date}` : 'Log first refill'}
          </p>
        </article>
      </section>

      {/* Fuel Spend & Mileage Trend Chart (Recharts) */}
      {trendData.length >= 2 && (
        <section
          className={`${
            mobileView === 'analytics' ? 'flex' : 'hidden sm:flex'
          } shrink-0 rounded-xl bg-card border border-border p-2.5 sm:p-3 flex-col gap-1.5`}
        >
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
                      stopColor={chartMetric === 'spent' ? 'var(--rl-primary-container)' : 'var(--mt-success)'}
                      stopOpacity={0.32}
                    />
                    <stop
                      offset="95%"
                      stopColor={chartMetric === 'spent' ? 'var(--rl-primary-container)' : 'var(--mt-success)'}
                      stopOpacity={0.0}
                    />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" vertical={false} />
                <XAxis dataKey="date" tick={{ fill: 'var(--rl-outline)', fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: 'var(--rl-outline)', fontSize: 10 }} axisLine={false} tickLine={false} />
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
                  stroke={chartMetric === 'spent' ? 'var(--rl-primary-container)' : 'var(--mt-success)'}
                  strokeWidth={2}
                  fill="url(#fuelSpendGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {/* Mobile Empty Hint under Analytics tab */}
      {mobileView === 'analytics' && trendData.length < 2 && (
        <div className="sm:hidden rounded-xl border border-border bg-card p-4 text-center text-xs text-muted-foreground">
          Add at least 2 {isEV ? 'charging sessions' : 'fuel refills'} to unlock spend and mileage trend charts.
        </div>
      )}

      {/* Mobile Card View (< sm, shown on Logs tab with full viewport height!) */}
      <section
        className={`${
          mobileView === 'logs' ? 'flex sm:hidden' : 'hidden'
        } flex-1 min-h-0 overflow-y-auto overscroll-contain flex-col gap-2 pr-0.5`}
      >
        {stats.rows.length === 0 ? (
          <div className="rounded-xl border border-border bg-card p-5 text-center flex flex-col items-center gap-2">
            <p className="text-xs font-medium text-on-surface">
              No {isEV ? 'charging' : 'fuel'} records yet.
            </p>
            <button
              type="button"
              onClick={onOpenAddFuel}
              className="px-3.5 h-[34px] rounded-lg bg-primary-container text-white text-xs font-semibold"
            >
              {isEV ? 'Log First Charge' : 'Log First Refill'}
            </button>
          </div>
        ) : (
          pagination.pageItems.map((l) => (
            <article
              key={l.id}
              className="rounded-xl border border-border bg-card p-2.5 flex flex-col gap-1.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-headline font-semibold text-xs text-on-surface truncate">
                      {l.station}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9.5px] font-semibold shrink-0 ${
                        l.fullTank ? 'bg-success/15 text-success' : 'bg-warning/15 text-warning'
                      }`}
                    >
                      {l.fullTank ? 'Full' : 'Partial'}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[10.5px] text-muted-foreground tabular-nums mt-0.5">
                    <span>{l.date}</span>
                    <span>·</span>
                    <span>{l.odometer.toLocaleString()} {distUnit}</span>
                    <span>·</span>
                    <span>{formatFuelQuantity(l.quantity)} {qtyUnit} @ {sym}{l.pricePerUnit.toFixed(2)}</span>
                  </div>
                </div>
                <span className="font-headline text-sm font-bold text-primary tabular-nums shrink-0">
                  {formatCurrency(l.totalCost, sym)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-1.5">
                <span
                  className={`text-[10.5px] font-mono tabular-nums truncate ${
                    l.computedEfficiency ? 'text-success font-semibold' : 'text-outline'
                  }`}
                >
                  {l.efficiencyLabel}
                </span>
                <div className="flex items-center gap-1 shrink-0">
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
                    className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-[#25D366]/10 text-[#15803d] dark:text-[#25D366]"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const parsed = parseStationName(l.station, isEV);
                      setMobileEditError('');
                      setMobileEditId(l.id);
                      setDraft({
                        date: l.date,
                        stationBrand: parsed.brand,
                        stationLocation: parsed.location,
                        odometer: String(l.odometer),
                        quantity: String(l.quantity),
                        pricePerUnit: String(l.pricePerUnit),
                        fullTank: l.fullTank,
                      });
                    }}
                    aria-label="Edit fuel log"
                    className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-surface-container-high text-on-surface-variant hover:text-primary"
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
                    className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-surface-container-high text-on-surface-variant hover:text-secondary"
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
                    className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-red-50 dark:bg-error-container/25 text-red-600 dark:text-error"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))
        )}
      </section>

      {/* Fuel Log Table (Desktop/Tablet >= sm) */}
      <section className="hidden sm:flex flex-col flex-1 min-h-0 rounded-xl bg-card border border-border overflow-hidden">
        <div className="flex-1 min-h-0 overflow-auto overscroll-contain">
        <table className="w-full text-left border-collapse min-w-[640px]">
          <thead className="sticky top-0 z-10 bg-surface-container-high shadow-xs">
            <tr className="border-b border-border text-label-sm text-outline">
              <th className="py-2 px-3 font-medium">Date</th>
              <th className="py-2 px-3 font-medium">Station</th>
              <th className="py-2 px-3 font-medium">Odometer</th>
              <th className="py-2 px-3 font-medium">Quantity</th>
              <th className="py-2 px-3 font-medium">Rate</th>
              <th className="py-2 px-3 font-medium">Type</th>
              <th className="py-2 px-3 font-medium">Efficiency</th>
              <th className="py-2 px-3 font-medium text-right">Total</th>
              <th className="py-2 px-3 font-medium text-right">Action</th>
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
                        <div className="flex flex-col gap-1 min-w-[150px]">
                          <ShadcnSelect
                            value={draft.stationBrand}
                            onValueChange={(v) => setDraft((p) => ({ ...p, stationBrand: v }))}
                            options={stationBrands}
                            className="h-[28px] text-[11px]"
                          />
                          <input
                            type="text"
                            required
                            value={draft.stationLocation}
                            onChange={(e) =>
                              setDraft((p) => ({ ...p, stationLocation: e.target.value }))
                            }
                            placeholder="Location *"
                            className="w-full rounded bg-surface-container border border-input px-2 py-0.5 text-[11px]"
                          />
                        </div>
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
                            if (!draft.stationLocation.trim()) {
                              toast.error('Location is required.');
                              return;
                            }
                            if (!draft.date || Number.isNaN(q) || q <= 0 || Number.isNaN(r) || r <= 0 || Number.isNaN(o) || o < 0) {
                              toast.error('Enter valid date, odometer (≥ 0), quantity (> 0), and rate (> 0).');
                              return;
                            }
                            updateFuelLog(l.id, {
                              date: draft.date,
                              station: composeStationName(draft.stationBrand, draft.stationLocation),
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
                      {formatFuelQuantity(l.quantity)} {qtyUnit}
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
                          const parsed = parseStationName(l.station, isEV);
                          setEditingId(l.id);
                          setDraft({
                            date: l.date,
                            stationBrand: parsed.brand,
                            stationLocation: parsed.location,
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
        className={`rounded-lg border border-border ${
          mobileView === 'analytics' ? 'hidden sm:flex' : ''
        }`}
      />

      {/* Mobile-Friendly Fuel Edit Modal (avoids soft-keyboard squishing inline cards) */}
      {mobileEditId && (
        <ModalWrapper
          title={isEV ? 'Edit Charging Session' : 'Edit Fuel Refill'}
          subtitle="Updates both Fuel & Mileage and Expenses automatically."
          onClose={() => {
            setMobileEditId(null);
            setMobileEditError('');
          }}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const q = Number(draft.quantity);
              const r = Number(draft.pricePerUnit);
              const o = Number(draft.odometer);
              if (!draft.date || !draft.stationLocation.trim()) {
                setMobileEditError('Date and station location are required.');
                return;
              }
              if (Number.isNaN(q) || q <= 0 || Number.isNaN(r) || r <= 0 || Number.isNaN(o) || o < 0) {
                setMobileEditError('Enter valid positive numbers for quantity, rate, and odometer.');
                return;
              }
              updateFuelLog(mobileEditId, {
                date: draft.date,
                station: composeStationName(draft.stationBrand, draft.stationLocation),
                odometer: o,
                quantity: q,
                pricePerUnit: r,
                totalAmount: Math.round(q * r),
                fullTank: draft.fullTank,
              });
              setMobileEditId(null);
              setMobileEditError('');
            }}
            className="flex flex-col"
          >
            <div className="p-3.5 flex flex-col gap-3">
              {mobileEditError && (
                <p className="rounded-lg bg-red-50 dark:bg-error-container/30 border border-red-200 dark:border-error/40 px-2.5 py-1.5 text-xs text-red-600 dark:text-error">
                  {mobileEditError}
                </p>
              )}
              <div className="grid grid-cols-1 gap-2.5">
                <div className="flex flex-col gap-1">
                  <span className="text-xs font-medium text-on-surface-variant">
                    {isEV ? 'Charging Network' : 'Petroleum Station'} *
                  </span>
                  <ShadcnSelect
                    value={draft.stationBrand}
                    onValueChange={(v) => setDraft((p) => ({ ...p, stationBrand: v }))}
                    options={stationBrands}
                  />
                </div>
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-medium text-on-surface-variant">Location *</span>
                  <input
                    type="text"
                    required
                    value={draft.stationLocation}
                    onChange={(e) => setDraft((p) => ({ ...p, stationLocation: e.target.value }))}
                    placeholder={isEV ? 'e.g. T Nagar, Chennai' : 'e.g. Vadalur / Nesapakkam'}
                    className="h-[38px] rounded-lg bg-surface-container-lowest border border-input px-3 text-xs text-on-surface"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-medium text-on-surface-variant">Date *</span>
                  <input
                    type="date"
                    required
                    value={draft.date}
                    onChange={(e) => setDraft((p) => ({ ...p, date: e.target.value }))}
                    className="h-[38px] rounded-lg bg-surface-container-lowest border border-input px-2.5 font-mono text-xs text-on-surface"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-medium text-on-surface-variant">
                    Odometer ({distUnit}) *
                  </span>
                  <input
                    type="number"
                    required
                    min="0"
                    value={draft.odometer}
                    onChange={(e) => setDraft((p) => ({ ...p, odometer: e.target.value }))}
                    className="h-[38px] rounded-lg bg-surface-container-lowest border border-input px-2.5 font-mono text-xs text-on-surface"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-medium text-on-surface-variant">
                    Quantity ({qtyUnit}) *
                  </span>
                  <input
                    type="number"
                    required
                    min="0.01"
                    step="0.01"
                    value={draft.quantity}
                    onChange={(e) => setDraft((p) => ({ ...p, quantity: e.target.value }))}
                    className="h-[38px] rounded-lg bg-surface-container-lowest border border-input px-2.5 font-mono text-xs text-on-surface"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-medium text-on-surface-variant">
                    Rate ({sym}/{qtyUnit}) *
                  </span>
                  <input
                    type="number"
                    required
                    min="0.01"
                    step="0.01"
                    value={draft.pricePerUnit}
                    onChange={(e) => setDraft((p) => ({ ...p, pricePerUnit: e.target.value }))}
                    className="h-[38px] rounded-lg bg-surface-container-lowest border border-input px-2.5 font-mono text-xs text-on-surface"
                  />
                </label>
              </div>
              <div className="flex items-center justify-between gap-2 rounded-lg bg-surface-container-low border border-border px-3 py-2">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-on-surface cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.fullTank}
                    onChange={(e) => setDraft((p) => ({ ...p, fullTank: e.target.checked }))}
                  />
                  {isEV ? 'Full Charge' : 'Full Tank Refill'}
                </label>
                <span className="font-mono text-xs font-bold text-primary tabular-nums">
                  Total:{' '}
                  {formatCurrency(
                    Math.round((Number(draft.quantity) || 0) * (Number(draft.pricePerUnit) || 0)),
                    sym
                  )}
                </span>
              </div>
            </div>
            <footer className="flex items-center justify-end gap-2 px-3.5 py-2.5 border-t border-border bg-surface-container">
              <button
                type="button"
                onClick={() => {
                  setMobileEditId(null);
                  setMobileEditError('');
                }}
                className="h-[36px] px-4 rounded-lg bg-surface-container-high border border-border text-xs font-medium text-on-surface"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-[36px] px-4 rounded-lg bg-primary-container text-white text-xs font-semibold"
              >
                Save Changes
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
