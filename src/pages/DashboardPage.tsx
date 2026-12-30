import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BellRing,
  Bike,
  Car,
  ChevronRight,
  Fuel,
  Gauge,
  IndianRupee,
  Plus,
  Shield,
  Sparkles,
  Truck,
  Wallet,
  Wrench,
  Zap,
} from 'lucide-react';
import { useActiveVehicle } from '../store/MotoTrackContext';
import type { PageId } from '../types';
import {
  buildVehicleReminders,
  computeVehicleMetrics,
  formatCurrency,
  formatFuelQuantity,
} from '../utils/calculations';
import { SmartCategoryThumbnail } from '../utils/categoryVisuals';
import { VehicleHealthCard } from '../components/VehicleHealthCard';
import { computeVehicleHealth } from '../utils/vehicleHealth';

interface DashboardPageProps {
  searchQuery: string;
  onNavigate: (page: PageId) => void;
  onOpenQuickAdd: (type: 'expense' | 'fuel' | 'maintenance' | 'vehicle') => void;
}

const CHART_COLORS = {
  accessories: '#60a5fa',
  fuel: '#ff5a1f',
  maintenance: '#f59e0b',
  other: '#10b981',
};

export const DashboardPage: React.FC<DashboardPageProps> = ({
  searchQuery,
  onNavigate,
  onOpenQuickAdd,
}) => {
  const {
    currentUser,
    activeVehicle,
    vehicleExpenses,
    vehicleFuelLogs,
    vehicleOdometerLogs,
    vehicleMaintenanceLogs,
    vehicleAccessories,
    vehicleCustomReminders,
  } = useActiveVehicle();

  const [activeRange, setActiveRange] = useState<'7d' | '30d' | '6m' | '1y' | 'all'>('6m');
  const sym = currentUser.currencySymbol;
  const distUnit = currentUser.distanceUnit;
  const isEV = activeVehicle.fuelType === 'Electric';

  const metrics = useMemo(
    () =>
      computeVehicleMetrics(
        activeVehicle,
        vehicleExpenses,
        vehicleFuelLogs,
        vehicleMaintenanceLogs,
        vehicleAccessories,
        vehicleOdometerLogs
      ),
    [
      activeVehicle,
      vehicleExpenses,
      vehicleFuelLogs,
      vehicleMaintenanceLogs,
      vehicleAccessories,
      vehicleOdometerLogs,
    ]
  );

  const reminders = useMemo(
    () =>
      buildVehicleReminders(
        activeVehicle,
        vehicleCustomReminders,
        vehicleMaintenanceLogs
      )
        .filter((r) => !r.completed)
        .slice(0, 5),
    [activeVehicle, vehicleCustomReminders, vehicleMaintenanceLogs]
  );

  const healthItems = useMemo(
    () => computeVehicleHealth(activeVehicle, vehicleMaintenanceLogs),
    [activeVehicle, vehicleMaintenanceLogs]
  );

  const hasAnyRecords =
    vehicleExpenses.length > 0 ||
    vehicleFuelLogs.length > 0 ||
    vehicleMaintenanceLogs.length > 0 ||
    vehicleAccessories.length > 0;

  const monthlyData = useMemo(() => {
    const map = new Map<string, { fuel: number; service: number; label: string }>();
    const monthNames = [
      'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
    ];

    const addBucket = (dateStr: string) => {
      const ym = dateStr.slice(0, 7);
      if (!map.has(ym)) {
        const mIdx = Math.max(0, Math.min(11, Number(dateStr.slice(5, 7)) - 1));
        map.set(ym, { fuel: 0, service: 0, label: monthNames[mIdx] || ym });
      }
      return map.get(ym)!;
    };

    vehicleFuelLogs.forEach((f) => {
      const b = addBucket(f.date);
      b.fuel += Math.round(f.totalAmount ?? f.quantity * f.pricePerUnit);
    });

    vehicleMaintenanceLogs.forEach((m) => {
      const b = addBucket(m.date);
      b.service += Math.round(m.partsCost + m.labourCost);
    });

    const sorted = Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([ym, v]) => ({ ym, ...v, total: v.fuel + v.service }));

    if (activeRange === 'all') return sorted;
    const cutoff = new Date();
    if (activeRange === '7d') cutoff.setUTCDate(cutoff.getUTCDate() - 7);
    else if (activeRange === '30d') cutoff.setUTCDate(cutoff.getUTCDate() - 30);
    else if (activeRange === '6m') cutoff.setUTCMonth(cutoff.getUTCMonth() - 6);
    else if (activeRange === '1y') cutoff.setUTCFullYear(cutoff.getUTCFullYear() - 1);
    const cutoffYm = cutoff.toISOString().slice(0, 7);
    return sorted.filter((entry) => entry.ym >= cutoffYm);
  }, [vehicleFuelLogs, vehicleMaintenanceLogs, activeRange]);

  const categoryData = useMemo(() => {
    const items = [
      { key: 'accessories', name: 'Accessories', value: metrics.accTotal, color: CHART_COLORS.accessories },
      { key: 'fuel', name: isEV ? 'Charging' : 'Fuel', value: metrics.energySpent, color: CHART_COLORS.fuel },
      { key: 'maintenance', name: 'Maintenance', value: metrics.maintTotal, color: CHART_COLORS.maintenance },
      { key: 'other', name: 'Other', value: metrics.otherOpsTotal, color: CHART_COLORS.other },
    ].filter((c) => c.value > 0);
    const total = items.reduce((s, c) => s + c.value, 0);
    return { items, total };
  }, [metrics, isEV]);

  const recentFiltered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return vehicleExpenses
      .filter((e) => !q || e.title.toLowerCase().includes(q) || e.category.toLowerCase().includes(q))
      .slice(0, 6);
  }, [vehicleExpenses, searchQuery]);

  const VehiclePlaceholderIcon =
    activeVehicle.vehicleType === 'car' || activeVehicle.vehicleType === 'suv'
      ? Car
      : activeVehicle.vehicleType === 'commercial' || activeVehicle.vehicleType === 'truck'
        ? Truck
        : activeVehicle.vehicleType === 'ev'
          ? Zap
          : Bike;

  return (
    <>
      {/* Compact Header & Vehicle Overview */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-2.5 sm:gap-3 items-stretch">
        <div className="xl:col-span-7 rounded-xl bg-card border border-border p-3 sm:p-3.5 flex flex-col justify-between gap-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-medium text-primary uppercase tracking-wider">
                  {activeVehicle.registration || activeVehicle.category}
                </span>
                <span className="px-1.5 py-0.5 rounded-md bg-success/15 text-success text-[10px] font-medium">
                  Active
                </span>
              </div>
              <h1 className="font-headline text-lg sm:text-xl font-bold text-on-surface truncate">
                Welcome back, {currentUser.name}
              </h1>
              <p className="text-xs text-muted-foreground truncate">
                {activeVehicle.year} {activeVehicle.brand} {activeVehicle.model} · Purchased{' '}
                {activeVehicle.purchaseDate}
              </p>
            </div>
            <div className="rounded-lg bg-surface-container-lowest border border-border px-3 py-1.5 flex sm:flex-col items-baseline sm:items-end justify-between gap-1 shrink-0">
              <span className="text-[10px] text-outline uppercase tracking-wide">Odometer</span>
              <div className="flex items-baseline gap-1">
                <span className="font-mono text-base font-bold text-on-surface tabular-nums">
                  {activeVehicle.odometer.toLocaleString()}
                </span>
                <span className="font-mono text-[11px] text-primary">{distUnit}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/70">
            <button
              type="button"
              onClick={() => onOpenQuickAdd('expense')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary-container text-on-primary text-xs font-semibold hover:opacity-90 active:scale-[0.98] transition-all"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Expense
            </button>
            <button
              type="button"
              onClick={() => onOpenQuickAdd('fuel')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container-high text-on-surface border border-input text-xs font-medium hover:bg-surface-container-highest transition-colors"
            >
              {isEV ? <Zap className="w-3.5 h-3.5 text-primary" /> : <Fuel className="w-3.5 h-3.5 text-primary" />}
              {isEV ? 'Add Charge' : 'Record Fuel'}
            </button>
            <button
              type="button"
              onClick={() => onOpenQuickAdd('maintenance')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container-high text-on-surface border border-input text-xs font-medium hover:bg-surface-container-highest transition-colors"
            >
              <Wrench className="w-3.5 h-3.5 text-secondary" />
              Add Service
            </button>
          </div>
        </div>

        {/* Compact Vehicle Overview Card */}
        <article
          onClick={() => onNavigate('my-bike')}
          className="xl:col-span-5 rounded-xl bg-card border border-border overflow-hidden grid grid-cols-12 items-stretch cursor-pointer hover:border-primary/40 transition-colors"
        >
          <div className="col-span-5 relative min-h-[116px] max-h-[140px] bg-surface-container-lowest flex items-center justify-center overflow-hidden">
            {activeVehicle.imageUrl ? (
              <img
                src={activeVehicle.imageUrl}
                alt={`${activeVehicle.year} ${activeVehicle.brand} ${activeVehicle.model}`}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="flex flex-col items-center gap-1 text-outline p-2">
                <VehiclePlaceholderIcon className="w-10 h-10 text-primary/70" />
                <span className="text-[10px]">Upload photo</span>
              </div>
            )}
          </div>
          <div className="col-span-7 p-2.5 sm:p-3 flex flex-col justify-between gap-1.5 min-w-0">
            <div className="min-w-0">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] text-secondary font-medium truncate">
                  {activeVehicle.category}
                </span>
                <ChevronRight className="w-3.5 h-3.5 text-outline shrink-0" />
              </div>
              <h2 className="font-headline text-sm font-bold text-on-surface truncate">
                {activeVehicle.brand} {activeVehicle.model}
              </h2>
              <span className="font-mono text-[10px] text-outline">
                {activeVehicle.registration || 'No reg. added'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 pt-1.5 border-t border-border/70 text-[11px]">
              <div>
                <span className="text-[10px] text-outline block">Distance</span>
                <span className="font-mono font-semibold text-on-surface tabular-nums">
                  {(metrics.distanceTravelled ?? 0).toLocaleString()} {distUnit}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-outline block">Purchase</span>
                <span className="font-mono font-semibold text-on-surface tabular-nums">
                  {activeVehicle.purchasePrice > 0
                    ? formatCurrency(activeVehicle.purchasePrice, sym)
                    : 'Not set'}
                </span>
              </div>
            </div>
          </div>
        </article>
      </section>

      {/* 6 Compact KPI Cards (Reconciled in Rupees) */}
      <section aria-label="Key ownership statistics" className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-2 sm:gap-2.5">
        <article className="mt-kpi-card mt-kpi-featured p-3 flex flex-col justify-between gap-1.5">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-medium text-muted-foreground truncate">Ownership Cost</span>
            <span className="mt-icon-chip">
              <Wallet className="w-3.5 h-3.5" />
            </span>
          </div>
          <div>
            <p className="font-headline text-base sm:text-lg font-bold text-on-surface tabular-nums">
              {formatCurrency(metrics.totalOwnershipCost, sym)}
            </p>
            <p className="text-[10px] text-outline truncate">
              Price + Operating
            </p>
          </div>
        </article>

        <article
          onClick={() => onNavigate('expenses')}
          className="mt-kpi-card p-3 flex flex-col justify-between gap-1.5 cursor-pointer"
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-medium text-muted-foreground truncate">Operating Spend</span>
            <span className="mt-icon-chip">
              <IndianRupee className="w-3.5 h-3.5" />
            </span>
          </div>
          <div>
            <p className="font-headline text-base sm:text-lg font-bold text-primary tabular-nums">
              {formatCurrency(metrics.operatingCost, sym)}
            </p>
            <p className="text-[10px] text-outline truncate">
              {metrics.totalTransactions} txns
            </p>
          </div>
        </article>

        <article
          onClick={() => onNavigate('fuel')}
          className="mt-kpi-card p-3 flex flex-col justify-between gap-1.5 cursor-pointer"
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-medium text-muted-foreground truncate">
              {isEV ? 'Charging Spend' : 'Fuel Expenses'}
            </span>
            <span className="mt-icon-chip mt-icon-chip-warning">
              {isEV ? (
                <Zap className="w-3.5 h-3.5" />
              ) : (
                <Fuel className="w-3.5 h-3.5" />
              )}
            </span>
          </div>
          <div>
            <p className="font-headline text-base sm:text-lg font-bold text-on-surface tabular-nums">
              {formatCurrency(metrics.energySpent, sym)}
            </p>
            <p className="text-[10px] text-outline truncate">
              {formatFuelQuantity(metrics.fuelStats.totalQuantity)} {isEV ? 'kWh' : 'L'} logged
            </p>
          </div>
        </article>

        <article
          onClick={() => onNavigate('accessories')}
          className="mt-kpi-card p-3 flex flex-col justify-between gap-1.5 cursor-pointer"
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-medium text-muted-foreground truncate">Gear &amp; Other</span>
            <span className="mt-icon-chip mt-icon-chip-secondary">
              <Shield className="w-3.5 h-3.5" />
            </span>
          </div>
          <div>
            <p className="font-headline text-base sm:text-lg font-bold text-on-surface tabular-nums">
              {formatCurrency(metrics.accTotal + metrics.otherOpsTotal, sym)}
            </p>
            <p className="text-[10px] text-outline truncate">
              Acc {formatCurrency(metrics.accTotal, sym)} · Oth {formatCurrency(metrics.otherOpsTotal, sym)}
            </p>
          </div>
        </article>

        <article
          onClick={() => onNavigate('fuel')}
          className="mt-kpi-card p-3 flex flex-col justify-between gap-1.5 cursor-pointer"
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-medium text-muted-foreground truncate">Avg Mileage</span>
            <span className="mt-icon-chip mt-icon-chip-success">
              <Gauge className="w-3.5 h-3.5" />
            </span>
          </div>
          <div>
            <p className="font-headline text-base sm:text-lg font-bold text-on-surface tabular-nums">
              {metrics.fuelStats.avgEfficiency !== null
                ? `${metrics.fuelStats.avgEfficiency.toFixed(1)} ${isEV ? `${distUnit}/kWh` : `${distUnit}/l`}`
                : '—'}
            </p>
            <p className="text-[10px] text-outline truncate">
              {metrics.fuelStats.avgEfficiency !== null && metrics.fuelCostPerKm !== null
                ? `${sym}${metrics.fuelCostPerKm.toFixed(2)}/${distUnit}`
                : 'Needs 2nd refill'}
            </p>
          </div>
        </article>

        <article
          onClick={() => onNavigate('maintenance')}
          className="mt-kpi-card p-3 flex flex-col justify-between gap-1.5 cursor-pointer"
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-medium text-muted-foreground truncate">Next Service</span>
            <span className="mt-icon-chip mt-icon-chip-warning">
              <Wrench className="w-3.5 h-3.5" />
            </span>
          </div>
          <div>
            <p className="font-headline text-base sm:text-lg font-bold text-on-surface tabular-nums">
              {metrics.serviceRemaining.toLocaleString()} {distUnit}
            </p>
            <progress
              max={100}
              value={metrics.serviceProgressPct}
              aria-label="Next service progress"
              className="mt-progress mt-1"
            />
          </div>
        </article>
      </section>

      {/* Vehicle Health Overview (Interactive) */}
      <VehicleHealthCard
        items={healthItems}
        distanceUnit={distUnit}
        compact
        onSelectComponent={() => onNavigate('maintenance')}
        onViewAll={() => onNavigate('maintenance')}
      />

      {!hasAnyRecords ? (
        <section className="rounded-xl bg-card border border-border p-6 text-center flex flex-col items-center gap-2">
          <div className="w-11 h-11 rounded-lg bg-primary-container/15 border border-primary-container/30 text-primary flex items-center justify-center">
            <Sparkles className="w-5 h-5" />
          </div>
          <h2 className="font-headline text-base font-bold text-on-surface">
            Your vehicle journey starts here
          </h2>
          <p className="text-xs text-muted-foreground max-w-md">
            Log your fuel, maintenance, accessories, or expenses to unlock live charts and insights.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => onOpenQuickAdd('expense')}
              className="px-3 py-1.5 rounded-lg bg-primary-container text-on-primary text-xs font-semibold"
            >
              Add First Expense
            </button>
            <button
              type="button"
              onClick={() => onOpenQuickAdd('fuel')}
              className="px-3 py-1.5 rounded-lg bg-surface-container-high border border-input text-xs"
            >
              {isEV ? 'Record Charge' : 'Record Fuel'}
            </button>
          </div>
        </section>
      ) : (
        <>
          {/* Interactive Recharts Analytics Row */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 sm:gap-3 items-stretch">
            <article className="lg:col-span-7 rounded-xl bg-card border border-border p-3 flex flex-col gap-2">
              <header className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-on-surface">Monthly Vehicle Expenses</h2>
                  <p className="text-[11px] text-muted-foreground">
                    {isEV ? 'Charging' : 'Fuel'} &amp; maintenance spend ({sym})
                  </p>
                </div>
                <div className="flex items-center gap-1" role="group" aria-label="Timeframe filter">
                  {(['30d', '6m', '1y', 'all'] as const).map((tf) => (
                    <button
                      key={tf}
                      type="button"
                      onClick={() => setActiveRange(tf)}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-medium transition-colors uppercase ${
                        activeRange === tf
                          ? 'bg-primary-container text-on-primary'
                          : 'bg-surface-container-high text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {tf}
                    </button>
                  ))}
                </div>
              </header>

              <div className="w-full h-52 min-w-0">
                {monthlyData.length === 0 ? (
                  <div className="w-full h-full flex items-center justify-center text-xs text-outline">
                    Add fuel or service records to render monthly trends.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={monthlyData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" vertical={false} />
                      <XAxis dataKey="label" tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill: '#94a3b8', fontSize: 10 }} axisLine={false} tickLine={false} />
                      <Tooltip
                        formatter={(val) => [formatCurrency(Number(val ?? 0), sym), '']}
                        wrapperClassName="mt-chart-tooltip"
                      />
                      <Bar dataKey="fuel" name={isEV ? 'Charging' : 'Fuel'} stackId="a" fill={CHART_COLORS.fuel} radius={[0, 0, 3, 3]} />
                      <Bar dataKey="service" name="Maintenance" stackId="a" fill={CHART_COLORS.maintenance} radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </article>

            <article className="lg:col-span-5 rounded-xl bg-card border border-border p-3 flex flex-col gap-2">
              <header className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-on-surface">Category-wise Spending</h2>
                  <p className="text-[11px] text-muted-foreground">Exact Rupee breakdown</p>
                </div>
                <span className="font-mono text-xs font-semibold text-primary tabular-nums">
                  {formatCurrency(categoryData.total, sym)}
                </span>
              </header>

              {categoryData.total === 0 ? (
                <div className="py-10 text-center text-xs text-outline">
                  No category spending data yet.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 items-center gap-2 flex-1">
                  <div className="w-full h-40 min-w-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={categoryData.items}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={42}
                          outerRadius={64}
                          paddingAngle={2}
                          stroke="none"
                        >
                          {categoryData.items.map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(val) => [formatCurrency(Number(val ?? 0), sym), '']}
                          wrapperClassName="mt-chart-tooltip"
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {categoryData.items.map((c) => (
                      <div key={c.name} className="flex items-center justify-between gap-2 text-xs">
                        <span className="flex items-center gap-1.5 text-on-surface-variant truncate">
                          <span data-series={c.key} className="mt-legend-dot" />
                          {c.name}
                        </span>
                        <span className="font-mono text-[11px] text-on-surface tabular-nums whitespace-nowrap">
                          {formatCurrency(c.value, sym)}{' '}
                          <span className="text-outline">
                            ({Math.round((c.value / categoryData.total) * 100)}%)
                          </span>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </article>
          </section>

          {/* Recent Activities & Upcoming Reminders */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 sm:gap-3 items-stretch">
            <article className="lg:col-span-7 rounded-xl bg-card border border-border p-3 flex flex-col gap-2">
              <header className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-on-surface">Recent Activities</h2>
                <button
                  type="button"
                  onClick={() => onNavigate('expenses')}
                  className="text-[11px] text-primary hover:underline font-medium"
                >
                  View all →
                </button>
              </header>
              <div className="divide-y divide-border/60">
                {recentFiltered.length === 0 ? (
                  <p className="py-4 text-center text-xs text-outline">No matching activities.</p>
                ) : (
                  recentFiltered.map((r) => (
                    <div key={r.id} className="py-1.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <SmartCategoryThumbnail
                          imageUrl={r.receiptUrl}
                          categoryOrTitle={`${r.category} ${r.title}`}
                          alt={r.title}
                          className="w-8 h-8 rounded-md shrink-0"
                          compact
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-on-surface truncate">{r.title}</p>
                          <p className="text-[10px] text-outline truncate">
                            {r.category} · {r.date}
                            {r.odometer !== undefined ? ` · ${r.odometer.toLocaleString()} ${distUnit}` : ''}
                          </p>
                        </div>
                      </div>
                      <span className="font-mono text-xs font-semibold text-on-surface tabular-nums shrink-0">
                        {formatCurrency(r.amount, sym)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </article>

            <article className="lg:col-span-5 rounded-xl bg-card border border-border p-3 flex flex-col gap-2">
              <header className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-on-surface inline-flex items-center gap-1.5">
                  <BellRing className="w-3.5 h-3.5 text-warning" />
                  Upcoming Reminders
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('reminders')}
                  className="text-[11px] text-primary hover:underline font-medium"
                >
                  Manage →
                </button>
              </header>
              <div className="flex flex-col gap-1.5">
                {reminders.length === 0 ? (
                  <p className="py-4 text-center text-xs text-outline">All reminders up to date.</p>
                ) : (
                  reminders.map((r) => {
                    const isOver = /overdue|expired/i.test(r.detail);
                    return (
                      <div
                        key={r.id}
                        onClick={() => onNavigate('reminders')}
                        className="p-2 rounded-lg bg-surface-container-low border border-border/70 flex items-center justify-between gap-2 cursor-pointer hover:border-primary/40 transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-on-surface truncate">{r.title}</p>
                          <p className="text-[10px] text-outline truncate">{r.detail}</p>
                        </div>
                        <span
                          className={`px-1.5 py-0.5 rounded-md text-[10px] font-medium shrink-0 ${
                            isOver
                              ? 'bg-error-container/40 text-error'
                              : r.status === 'Due Soon'
                                ? 'bg-warning/15 text-warning'
                                : 'bg-surface-container-high text-secondary'
                          }`}
                        >
                          {isOver ? 'Overdue' : r.status}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            </article>
          </section>
        </>
      )}
    </>
  );
};
