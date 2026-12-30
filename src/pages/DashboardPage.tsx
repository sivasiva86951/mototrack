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
  Activity,
  BellRing,
  Bike,
  Car,
  ChevronRight,
  FileCheck2,
  Fuel,
  Gauge,
  IndianRupee,
  Plus,
  Shield,
  ShieldCheck,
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

function formatShortDate(iso: string): string {
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const m = months[Number(parts[1]) - 1];
  if (!m) return iso;
  return `${Number(parts[2])} ${m} ${parts[0]}`;
}

function getShortCategory(category: string): string {
  const lower = (category || '').toLowerCase();
  if (lower.includes('fuel') || lower.includes('petrol') || lower.includes('diesel')) return 'Fuel';
  if (lower.includes('ev') || lower.includes('charg')) return 'Charging';
  if (lower.includes('accessor') || lower.includes('gear')) return 'Accessories';
  if (lower.includes('maint') || lower.includes('service')) return 'Service';
  if (lower.includes('insur')) return 'Insurance';
  if (lower.includes('reg') || lower.includes('rto') || lower.includes('puc')) return 'Registration';
  return category.split('/')[0]?.trim() || category;
}

function getDashboardReminderKind(id: string): {
  icon: React.FC<{ className?: string }>;
  chipClass: string;
} {
  if (id.startsWith('rem_ins_')) {
    return { icon: ShieldCheck, chipClass: 'bg-secondary/12 text-secondary border-secondary/25' };
  }
  if (id.startsWith('rem_puc_')) {
    return { icon: FileCheck2, chipClass: 'bg-success/12 text-success border-success/25' };
  }
  if (id.startsWith('rem_sched_') || id.startsWith('rem_svc_') || id.startsWith('rem_oil_')) {
    return { icon: Wrench, chipClass: 'bg-warning/12 text-warning border-warning/25' };
  }
  return { icon: BellRing, chipClass: 'bg-primary/12 text-primary border-primary/25' };
}

interface ChartTooltipPayloadItem {
  name?: string;
  value?: number;
  color?: string;
}

const ChartTooltipCard: React.FC<{
  active?: boolean;
  payload?: ChartTooltipPayloadItem[];
  label?: string;
  sym: string;
}> = ({ active, payload, label, sym }) => {
  if (!active || !payload || payload.length === 0) return null;
  const visible = payload.filter((p) => Number(p.value || 0) > 0);
  if (visible.length === 0) return null;
  return (
    <div className="mt-chart-popover flex flex-col gap-1">
      {label && <p className="font-semibold text-on-surface text-[11px]">{label}</p>}
      {visible.map((entry, idx) => (
        <div key={idx} className="flex items-center justify-between gap-3">
          <span className="text-on-surface-variant text-[10.5px]">{entry.name}</span>
          <span className="font-mono font-semibold text-on-surface tabular-nums text-[11px]">
            {formatCurrency(Number(entry.value ?? 0), sym)}
          </span>
        </div>
      ))}
    </div>
  );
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
            <article className="lg:col-span-7 rounded-xl bg-card border border-border p-3.5 flex flex-col gap-3">
              <header className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="font-headline text-sm font-semibold text-on-surface">
                      Monthly Vehicle Expenses
                    </h2>
                    <span className="px-2 py-0.5 rounded-full bg-primary/12 text-primary font-mono text-[10px] font-semibold tabular-nums">
                      {formatCurrency(
                        monthlyData.reduce((s, d) => s + d.total, 0),
                        sym
                      )}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 mt-1 text-[10.5px] text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      <span data-series="fuel" className="mt-legend-dot" />
                      {isEV ? 'Charging' : 'Fuel'}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span data-series="maintenance" className="mt-legend-dot" />
                      Maintenance
                    </span>
                  </div>
                </div>
                <div
                  className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-surface-container-low border border-border"
                  role="group"
                  aria-label="Timeframe filter"
                >
                  {(['30d', '6m', '1y', 'all'] as const).map((tf) => (
                    <button
                      key={tf}
                      type="button"
                      onClick={() => setActiveRange(tf)}
                      className={`px-2.5 py-1 rounded-md text-[10px] font-semibold transition-colors uppercase cursor-pointer ${
                        activeRange === tf
                          ? 'bg-primary-container text-on-primary shadow-xs'
                          : 'text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {tf}
                    </button>
                  ))}
                </div>
              </header>

              <div className="w-full h-56 min-w-0">
                {monthlyData.length === 0 ? (
                  <div className="w-full h-full flex items-center justify-center rounded-lg border border-dashed border-border text-xs text-outline">
                    Add fuel or service records to render monthly trends.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={monthlyData}
                      barCategoryGap="32%"
                      margin={{ top: 10, right: 12, left: -4, bottom: 2 }}
                    >
                      <defs>
                        <linearGradient id="mtFuelBarGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#ff7a45" stopOpacity={1} />
                          <stop offset="100%" stopColor="#ff5a1f" stopOpacity={0.82} />
                        </linearGradient>
                        <linearGradient id="mtMaintBarGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#fbbf24" stopOpacity={1} />
                          <stop offset="100%" stopColor="#f59e0b" stopOpacity={0.85} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" vertical={false} />
                      <XAxis
                        dataKey="label"
                        tick={{ fill: '#94a3b8', fontSize: 11, fontWeight: 500 }}
                        axisLine={false}
                        tickLine={false}
                        dy={6}
                      />
                      <YAxis
                        tick={{ fill: '#94a3b8', fontSize: 10 }}
                        axisLine={false}
                        tickLine={false}
                        width={46}
                        tickFormatter={(val: number) =>
                          val >= 1000
                            ? `${sym}${(val / 1000).toFixed(val % 1000 === 0 ? 0 : 1)}k`
                            : `${sym}${val}`
                        }
                      />
                      <Tooltip
                        cursor={{ fill: 'rgba(148,163,184,0.08)', radius: 8 }}
                        wrapperClassName="mt-chart-tooltip"
                        content={<ChartTooltipCard sym={sym} />}
                      />
                      <Bar
                        dataKey="fuel"
                        name={isEV ? 'Charging' : 'Fuel'}
                        stackId="a"
                        fill="url(#mtFuelBarGrad)"
                        maxBarSize={44}
                        radius={[6, 6, 0, 0]}
                      />
                      <Bar
                        dataKey="service"
                        name="Maintenance"
                        stackId="a"
                        fill="url(#mtMaintBarGrad)"
                        maxBarSize={44}
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </article>

            <article className="lg:col-span-5 rounded-xl bg-card border border-border p-3.5 flex flex-col gap-3">
              <header className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-headline text-sm font-semibold text-on-surface">
                    Category-wise Spending
                  </h2>
                  <p className="text-[11px] text-muted-foreground mt-0.5">Exact Rupee breakdown</p>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-surface-container-high border border-border font-mono text-xs font-bold text-primary tabular-nums">
                  {formatCurrency(categoryData.total, sym)}
                </span>
              </header>

              {categoryData.total === 0 ? (
                <div className="flex-1 min-h-[180px] flex items-center justify-center rounded-lg border border-dashed border-border text-xs text-outline">
                  No category spending data yet.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-3 flex-1">
                  <div className="sm:col-span-5 relative w-full h-44 min-w-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={categoryData.items}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={50}
                          outerRadius={68}
                          paddingAngle={3}
                          cornerRadius={4}
                          stroke="none"
                        >
                          {categoryData.items.map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          wrapperClassName="mt-chart-tooltip"
                          content={<ChartTooltipCard sym={sym} />}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-2">
                      <span className="text-[9.5px] uppercase tracking-wider text-outline font-medium">
                        Total
                      </span>
                      <span className="font-headline text-sm font-bold text-on-surface tabular-nums leading-tight">
                        {formatCurrency(categoryData.total, sym)}
                      </span>
                    </div>
                  </div>
                  <div className="sm:col-span-7 flex flex-col gap-2.5">
                    {categoryData.items.map((c) => {
                      const pct = Math.round((c.value / categoryData.total) * 100);
                      const barClass =
                        c.key === 'accessories'
                          ? 'mt-progress-accessories'
                          : c.key === 'fuel'
                            ? 'mt-progress-fuel'
                            : c.key === 'maintenance'
                              ? 'mt-progress-warning'
                              : 'mt-progress-success';
                      return (
                        <div key={c.name} className="flex flex-col gap-1">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="flex items-center gap-1.5 font-medium text-on-surface truncate">
                              <span data-series={c.key} className="mt-legend-dot" />
                              {c.name}
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="font-mono text-[11px] font-semibold text-on-surface tabular-nums">
                                {formatCurrency(c.value, sym)}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-surface-container-high font-mono text-[9.5px] font-semibold text-outline tabular-nums leading-none">
                                {pct}%
                              </span>
                            </div>
                          </div>
                          <progress
                            max={100}
                            value={Math.max(2, pct)}
                            aria-label={`${c.name} share`}
                            className={`mt-progress mt-progress-xs ${barClass}`}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </article>
          </section>

          {/* Recent Activities & Upcoming Reminders */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 sm:gap-3 items-stretch">
            <article className="lg:col-span-7 rounded-xl bg-card border border-border p-3.5 flex flex-col gap-2.5">
              <header className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="mt-icon-chip w-7 h-7 rounded-lg shrink-0 flex items-center justify-center">
                    <Activity className="w-3.5 h-3.5" />
                  </div>
                  <h2 className="font-headline text-sm font-semibold text-on-surface truncate">
                    Recent Activities
                  </h2>
                  <span className="px-1.5 py-0.5 rounded-md bg-surface-container-high text-outline font-mono text-[10px] font-medium tabular-nums">
                    {recentFiltered.length}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('expenses')}
                  className="inline-flex items-center gap-0.5 text-[11px] text-primary hover:underline font-medium cursor-pointer shrink-0"
                >
                  View all
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </header>

              <div className="flex flex-col gap-1">
                {recentFiltered.length === 0 ? (
                  <p className="py-6 text-center text-xs text-outline rounded-lg border border-dashed border-border">
                    No matching activities.
                  </p>
                ) : (
                  recentFiltered.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => onNavigate('expenses')}
                      className="group w-full text-left px-2 py-2 rounded-lg border border-transparent hover:border-border/70 hover:bg-surface-container-low/90 flex items-center justify-between gap-2.5 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <SmartCategoryThumbnail
                          imageUrl={r.receiptUrl}
                          categoryOrTitle={`${r.category} ${r.title}`}
                          alt={r.title}
                          className="w-9 h-9 rounded-lg shrink-0"
                          compact
                        />
                        <div className="min-w-0">
                          <p className="text-[12.5px] font-semibold text-on-surface truncate leading-snug group-hover:text-primary transition-colors">
                            {r.title}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[10px] text-outline">
                            <span className="px-1.5 py-0.5 rounded bg-surface-container-high text-on-surface-variant font-medium leading-none">
                              {getShortCategory(r.category)}
                            </span>
                            <span className="font-mono tabular-nums">{formatShortDate(r.date)}</span>
                            {r.odometer !== undefined && (
                              <span className="font-mono tabular-nums text-on-surface-variant">
                                · {r.odometer.toLocaleString()} {distUnit}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="font-mono text-[13px] font-bold text-on-surface tabular-nums">
                          {formatCurrency(r.amount, sym)}
                        </span>
                        <ChevronRight className="w-3.5 h-3.5 text-outline opacity-0 group-hover:opacity-100 transition-opacity hidden sm:block" />
                      </div>
                    </button>
                  ))
                )}
              </div>
            </article>

            <article className="lg:col-span-5 rounded-xl bg-card border border-border p-3.5 flex flex-col gap-2.5">
              <header className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="mt-icon-chip mt-icon-chip-warning w-7 h-7 rounded-lg shrink-0 flex items-center justify-center">
                    <BellRing className="w-3.5 h-3.5" />
                  </div>
                  <h2 className="font-headline text-sm font-semibold text-on-surface truncate">
                    Upcoming Reminders
                  </h2>
                  <span className="px-1.5 py-0.5 rounded-md bg-surface-container-high text-outline font-mono text-[10px] font-medium tabular-nums">
                    {reminders.length}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('reminders')}
                  className="inline-flex items-center gap-0.5 text-[11px] text-primary hover:underline font-medium cursor-pointer shrink-0"
                >
                  Manage
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </header>

              <div className="flex flex-col gap-2 flex-1">
                {reminders.length === 0 ? (
                  <p className="py-6 text-center text-xs text-outline rounded-lg border border-dashed border-border">
                    All reminders up to date.
                  </p>
                ) : (
                  reminders.map((r) => {
                    const isOver = /overdue|expired/i.test(r.detail);
                    const pct = Math.min(100, Math.max(0, r.progressPct));
                    const meta = getDashboardReminderKind(r.id);
                    const Icon = meta.icon;
                    const cardTone = isOver
                      ? 'mt-rem-card-error'
                      : r.status === 'Due Soon'
                        ? 'mt-rem-card-warning'
                        : 'mt-rem-card-secondary';
                    const badgeTone = isOver
                      ? 'bg-error-container/45 text-error'
                      : r.status === 'Due Soon'
                        ? 'bg-warning/15 text-warning'
                        : 'bg-secondary/12 text-secondary';
                    const dotTone = isOver
                      ? 'bg-error'
                      : r.status === 'Due Soon'
                        ? 'bg-warning'
                        : 'bg-secondary';
                    const barTone = isOver
                      ? 'mt-progress-error'
                      : r.status === 'Due Soon'
                        ? 'mt-progress-warning'
                        : 'mt-progress-secondary';
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => onNavigate('reminders')}
                        className={`mt-rem-card ${cardTone} w-full text-left p-2.5 pl-3 flex flex-col gap-1.5 cursor-pointer`}
                      >
                        <div className="flex items-start justify-between gap-2 min-w-0">
                          <div className="flex items-center gap-2 min-w-0">
                            <div
                              className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 ${meta.chipClass}`}
                            >
                              <Icon className="w-3.5 h-3.5" />
                            </div>
                            <div className="min-w-0">
                              <p className="font-headline text-xs font-semibold text-on-surface truncate leading-tight">
                                {r.title}
                              </p>
                              <p
                                className={`text-[10px] truncate mt-0.5 ${
                                  isOver
                                    ? 'text-error font-medium'
                                    : r.status === 'Due Soon'
                                      ? 'text-warning font-medium'
                                      : 'text-outline'
                                }`}
                              >
                                {r.detail}
                              </p>
                            </div>
                          </div>
                          <div className="flex flex-col items-end gap-0.5 shrink-0">
                            <span
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9.5px] font-semibold leading-none whitespace-nowrap ${badgeTone}`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${dotTone}`} />
                              {isOver ? 'Overdue' : r.status}
                            </span>
                            <span className="font-mono text-[9.5px] text-outline tabular-nums">
                              {pct}%
                            </span>
                          </div>
                        </div>
                        <progress
                          max={100}
                          value={pct}
                          aria-label={`${r.title} progress`}
                          className={`mt-progress mt-progress-xs ${barTone}`}
                        />
                      </button>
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
