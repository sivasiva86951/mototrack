import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Bike,
  Car,
  Fuel,
  Gauge,
  IndianRupee,
  Plus,
  Route,
  Shield,
  Sparkles,
  TrendingUp,
  Truck,
  Wrench,
  Zap,
} from 'lucide-react';
import { useActiveVehicle } from '../store/MotoTrackContext';
import type { PageId } from '../types';
import { computeVehicleMetrics, formatCurrency } from '../utils/calculations';
import { SmartCategoryThumbnail } from '../utils/categoryVisuals';

interface DashboardPageProps {
  searchQuery: string;
  onNavigate: (page: PageId) => void;
  onOpenQuickAdd: (type: 'expense' | 'fuel' | 'maintenance' | 'vehicle') => void;
}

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

  const hasAnyRecords =
    vehicleExpenses.length > 0 ||
    vehicleFuelLogs.length > 0 ||
    vehicleMaintenanceLogs.length > 0 ||
    vehicleAccessories.length > 0;

  const monthlyData = useMemo(() => {
    const map = new Map<string, { fuel: number; service: number; label: string }>();
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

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
      b.fuel += f.totalAmount ?? Math.round(f.quantity * f.pricePerUnit);
    });

    vehicleMaintenanceLogs.forEach((m) => {
      const b = addBucket(m.date);
      b.service += m.partsCost + m.labourCost;
    });

    const sorted = Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, v]) => v);

    const limit = activeRange === '7d' ? 2 : activeRange === '30d' ? 3 : activeRange === '6m' ? 6 : 12;
    return sorted.slice(-limit);
  }, [vehicleFuelLogs, vehicleMaintenanceLogs, activeRange]);

  const maxBar = Math.max(1, ...monthlyData.map((d) => d.fuel + d.service));

  const categoryBreakdown = useMemo(() => {
    const cats = [
      { label: 'Accessories', val: metrics.accTotal, color: 'var(--rl-secondary)' },
      { label: isEV ? 'Charging' : 'Fuel', val: metrics.energySpent, color: 'var(--rl-primary-container)' },
      { label: 'Maintenance', val: metrics.maintTotal, color: 'var(--rl-primary)' },
      { label: 'Other Expenses', val: metrics.otherOpsTotal, color: 'var(--rl-tertiary)' },
    ].filter((c) => c.val > 0);

    const total = cats.reduce((s, c) => s + c.val, 0);
    let degAcc = 0;
    const stops = cats.map((c) => {
      const deg = (c.val / (total || 1)) * 360;
      const str = `${c.color} ${degAcc.toFixed(1)}deg ${(degAcc + deg).toFixed(1)}deg`;
      degAcc += deg;
      return str;
    });
    return { cats, total, gradient: stops.join(', ') || 'var(--rl-surface-high) 0deg 360deg' };
  }, [metrics, isEV]);

  const recentFiltered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return vehicleExpenses
      .filter((e) => !q || e.title.toLowerCase().includes(q) || e.category.toLowerCase().includes(q))
      .slice(0, 8);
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
      {/* Top Hero Section */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-3 items-stretch">
        <div className="xl:col-span-7 rounded-lg bg-card backdrop-blur-md border border-border p-3.5 flex flex-col justify-between gap-3">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
            <div className="flex flex-col gap-1.5">
              <span className="text-label-sm text-primary uppercase tracking-wider font-medium">
                {activeVehicle.registration || activeVehicle.category} · Active Garage
              </span>
              <h1 className="font-headline text-headline-lg font-bold text-on-surface">
                Welcome back, {currentUser.name}
              </h1>
              <p className="text-body-md text-on-surface-variant max-w-prose">
                Live telemetry and ownership ledger for your {activeVehicle.year} {activeVehicle.brand}{' '}
                {activeVehicle.model}.
              </p>
            </div>
            <div className="rounded-xl bg-surface-container-lowest border border-outline-variant/50 px-4 py-2.5 flex flex-col items-start sm:items-end shrink-0">
              <span className="text-label-sm text-outline">Current Odometer</span>
              <div className="flex items-baseline gap-1.5">
                <span className="font-mono text-headline-md font-semibold text-on-surface tabular-nums">
                  {activeVehicle.odometer.toLocaleString()}
                </span>
                <span className="font-mono text-mono-sm text-primary">{distUnit}</span>
              </div>
            </div>
          </div>

          {/* Quick Add Action Row */}
          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-outline-variant/30">
            <button
              type="button"
              onClick={() => onOpenQuickAdd('expense')}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-primary-container text-on-primary font-label text-label-lg font-medium hover:opacity-90 active:scale-[0.98] transition-all"
            >
              <Plus className="w-4 h-4" />
              Add Expense
            </button>
            <button
              type="button"
              onClick={() => onOpenQuickAdd('fuel')}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-surface-container-high text-on-surface border border-input font-label text-label-lg hover:bg-surface-container-highest active:scale-[0.98] transition-all"
            >
              {isEV ? <Zap className="w-4 h-4 text-primary" /> : <Fuel className="w-4 h-4 text-primary" />}
              {isEV ? 'Add Charge' : 'Record Fuel'}
            </button>
            <button
              type="button"
              onClick={() => onOpenQuickAdd('maintenance')}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-surface-container-high text-on-surface border border-input font-label text-label-lg hover:bg-surface-container-highest active:scale-[0.98] transition-all"
            >
              <Wrench className="w-4 h-4 text-secondary" />
              Add Maintenance
            </button>
          </div>
        </div>

        {/* Right: Vehicle Profile Card */}
        <article className="xl:col-span-5 rounded-lg bg-card backdrop-blur-md border border-border overflow-hidden grid grid-cols-1 sm:grid-cols-12 items-stretch">
          <div className="sm:col-span-7 relative min-h-44 max-h-56 overflow-hidden bg-surface-container-lowest flex items-center justify-center">
            {activeVehicle.imageUrl ? (
              <>
                <img
                  src={activeVehicle.imageUrl}
                  alt={`${activeVehicle.year} ${activeVehicle.brand} ${activeVehicle.model}`}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-surface-container-lowest/85 via-transparent to-transparent sm:bg-gradient-to-r sm:from-transparent sm:to-surface-container/90" />
              </>
            ) : (
              <div className="flex flex-col items-center gap-2 text-outline p-3.5">
                <VehiclePlaceholderIcon className="w-16 h-16 text-primary/70" />
                <span className="text-label-sm">{activeVehicle.category}</span>
              </div>
            )}
          </div>
          <div className="sm:col-span-5 p-3 flex flex-col justify-between gap-3">
            <div className="flex flex-col gap-1">
              <span className="text-label-sm text-secondary">{activeVehicle.category}</span>
              <h2 className="font-headline text-headline-sm font-semibold text-on-surface">
                {activeVehicle.brand} {activeVehicle.model}
              </h2>
              <span className="font-mono text-mono-sm text-outline">
                {activeVehicle.registration || 'No reg. added'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-3 border-t border-outline-variant/30">
              <div>
                <span className="text-label-sm text-outline block">Year</span>
                <span className="font-mono text-mono-md text-on-surface">{activeVehicle.year}</span>
              </div>
              <div>
                <span className="text-label-sm text-outline block">Energy</span>
                <span className="font-mono text-mono-md text-on-surface">{activeVehicle.fuelType}</span>
              </div>
              <div>
                <span className="text-label-sm text-outline block">Purchased</span>
                <span className="font-mono text-mono-sm text-on-surface">{activeVehicle.purchaseDate}</span>
              </div>
              <div>
                <span className="text-label-sm text-outline block">Price</span>
                <span className="font-mono text-mono-sm text-on-surface tabular-nums">
                  {activeVehicle.purchasePrice > 0
                    ? formatCurrency(activeVehicle.purchasePrice, sym)
                    : 'Not added'}
                </span>
              </div>
            </div>
          </div>
        </article>
      </section>

      {/* 8 Dynamic KPI Cards (Zero Demo Data — Honest Empty States) */}
      <section aria-label="Key ownership statistics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 items-stretch">
        <article className="h-full rounded-lg bg-card backdrop-blur-md border border-border p-3 flex flex-col justify-between gap-3">
          <header className="flex items-center justify-between gap-2">
            <p className="text-label-sm text-on-surface-variant">Total Operating Expenses</p>
            <span className="w-8 h-8 rounded-lg bg-surface-container-high flex items-center justify-center text-primary">
              <IndianRupee className="w-4 h-4" />
            </span>
          </header>
          <div>
            <h3 className="font-headline text-headline-lg font-bold text-on-surface tabular-nums">
              {formatCurrency(metrics.operatingCost, sym)}
            </h3>
            <p className="text-body-sm text-on-surface-variant mt-1">
              {[
                `${metrics.totalTransactions} txns`,
                metrics.energySpent > 0 ? `Fuel ${formatCurrency(metrics.energySpent, sym)}` : null,
                metrics.accTotal > 0 ? `Acc ${formatCurrency(metrics.accTotal, sym)}` : null,
                metrics.maintTotal > 0 ? `Maint ${formatCurrency(metrics.maintTotal, sym)}` : null,
                metrics.otherOpsTotal > 0 ? `Other ${formatCurrency(metrics.otherOpsTotal, sym)}` : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
        </article>

        <article className="h-full rounded-lg bg-card backdrop-blur-md border border-border p-3 flex flex-col justify-between gap-3">
          <header className="flex items-center justify-between gap-2">
            <p className="text-label-sm text-on-surface-variant">
              {isEV ? 'Total Charging Spend' : 'Fuel Expenses'}
            </p>
            <span className="w-8 h-8 rounded-lg bg-surface-container-high flex items-center justify-center text-primary">
              {isEV ? <Zap className="w-4 h-4" /> : <Fuel className="w-4 h-4" />}
            </span>
          </header>
          <div>
            <h3 className="font-headline text-headline-lg font-bold text-on-surface tabular-nums">
              {formatCurrency(metrics.energySpent, sym)}
            </h3>
            <p className="text-body-sm text-secondary tabular-nums mt-1">
              {metrics.fuelStats.totalQuantity > 0
                ? `${metrics.fuelStats.totalQuantity.toFixed(1)} ${isEV ? 'kWh' : 'L'}`
                : 'Add your first record'}
            </p>
          </div>
        </article>

        <article className="h-full rounded-lg bg-card backdrop-blur-md border border-border p-3 flex flex-col justify-between gap-3">
          <header className="flex items-center justify-between gap-2">
            <p className="text-label-sm text-on-surface-variant">Maintenance Expenses</p>
            <span className="w-8 h-8 rounded-lg bg-surface-container-high flex items-center justify-center text-secondary">
              <Wrench className="w-4 h-4" />
            </span>
          </header>
          <div>
            <h3 className="font-headline text-headline-lg font-bold text-on-surface tabular-nums">
              {formatCurrency(metrics.maintTotal, sym)}
            </h3>
            <p className="text-body-sm text-on-surface-variant mt-1">
              {vehicleMaintenanceLogs.length} service records
            </p>
          </div>
        </article>

        <article className="h-full rounded-lg bg-card backdrop-blur-md border border-border p-3 flex flex-col justify-between gap-3">
          <header className="flex items-center justify-between gap-2">
            <p className="text-label-sm text-on-surface-variant">Accessories &amp; Other</p>
            <span className="w-8 h-8 rounded-lg bg-surface-container-high flex items-center justify-center text-secondary">
              <Shield className="w-4 h-4" />
            </span>
          </header>
          <div>
            <h3 className="font-headline text-headline-lg font-bold text-on-surface tabular-nums">
              {formatCurrency(metrics.accTotal + metrics.otherOpsTotal, sym)}
            </h3>
            <p className="text-body-sm text-on-surface-variant mt-1">
              Acc {formatCurrency(metrics.accTotal, sym)} · Other {formatCurrency(metrics.otherOpsTotal, sym)}
            </p>
          </div>
        </article>

        <article className="h-full rounded-lg bg-card backdrop-blur-md border border-border p-3 flex flex-col justify-between gap-3">
          <header className="flex items-center justify-between gap-2">
            <p className="text-label-sm text-on-surface-variant">Distance Travelled</p>
            <span className="w-8 h-8 rounded-lg bg-surface-container-high flex items-center justify-center text-secondary">
              <Route className="w-4 h-4" />
            </span>
          </header>
          <div>
            <h3 className="font-headline text-headline-md font-bold text-on-surface tabular-nums">
              {metrics.distanceTravelled !== null
                ? `${metrics.distanceTravelled.toLocaleString()} ${distUnit}`
                : `0 ${distUnit}`}
            </h3>
            <p className="text-body-sm text-on-surface-variant mt-1">
              {metrics.distanceTravelled !== null ? 'From verified odometer logs' : 'No distance logged yet'}
            </p>
          </div>
        </article>

        <article className="h-full rounded-lg bg-card backdrop-blur-md border border-border p-3 flex flex-col justify-between gap-3">
          <header className="flex items-center justify-between gap-2">
            <p className="text-label-sm text-on-surface-variant">
              {isEV ? 'Avg Efficiency' : 'Average Mileage'}
            </p>
            <span className="w-8 h-8 rounded-lg bg-surface-container-high flex items-center justify-center text-primary">
              <Gauge className="w-4 h-4" />
            </span>
          </header>
          <div>
            <h3 className="font-headline text-headline-md font-bold text-on-surface tabular-nums">
              {metrics.fuelStats.avgEfficiency !== null
                ? `${metrics.fuelStats.avgEfficiency.toFixed(1)} ${isEV ? `${distUnit}/kWh` : `${distUnit}/l`}`
                : `0 ${isEV ? `${distUnit}/kWh` : `${distUnit}/l`}`}
            </h3>
            <p className="text-body-sm text-on-surface-variant mt-1">
              {metrics.fuelStats.avgEfficiency !== null
                ? isEV ? 'Full-charge cycle' : 'Full-tank-to-full-tank'
                : 'No measured cycles yet'}
            </p>
          </div>
        </article>

        <article className="h-full rounded-lg bg-card backdrop-blur-md border border-border p-3 flex flex-col justify-between gap-3">
          <header className="flex items-center justify-between gap-2">
            <p className="text-label-sm text-on-surface-variant">
              {isEV ? 'Charging Cost / km' : `Fuel Cost / ${distUnit}`}
            </p>
            <span className="w-8 h-8 rounded-lg bg-surface-container-high flex items-center justify-center text-secondary">
              <TrendingUp className="w-4 h-4" />
            </span>
          </header>
          <div>
            <h3 className="font-headline text-headline-md font-bold text-on-surface tabular-nums">
              {metrics.fuelCostPerKm !== null
                ? `${sym}${metrics.fuelCostPerKm.toFixed(2)} / ${distUnit}`
                : `${sym}0 / ${distUnit}`}
            </h3>
            <p className="text-body-sm text-on-surface-variant mt-1">
              {metrics.fuelCostPerKm !== null ? 'Calculated from real logs' : 'No measured fuel cost yet'}
            </p>
          </div>
        </article>

        <article className="h-full rounded-lg bg-card backdrop-blur-md border border-border p-3 flex flex-col justify-between gap-3">
          <header className="flex items-center justify-between gap-2">
            <p className="text-label-sm text-on-surface-variant">
              {metrics.nextPendingService ? metrics.nextPendingService.item.title : 'Upcoming Service'}
            </p>
            <span className="px-2 py-0.5 rounded-full text-label-sm bg-primary-container/15 text-primary">
              {metrics.nextPendingService?.status || 'Scheduled'}
            </span>
          </header>
          <div className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="font-headline text-headline-md font-semibold text-on-surface tabular-nums">
                {metrics.nextPendingService?.targetMinOdometer !== null &&
                metrics.nextPendingService?.targetMinOdometer !== undefined
                  ? `${metrics.nextPendingService.targetMinOdometer.toLocaleString()}${
                      metrics.nextPendingService.targetMaxOdometer &&
                      metrics.nextPendingService.targetMaxOdometer !==
                        metrics.nextPendingService.targetMinOdometer
                        ? `–${metrics.nextPendingService.targetMaxOdometer.toLocaleString()}`
                        : ''
                    } ${distUnit}`
                  : `${metrics.serviceTargetOdo.toLocaleString()} ${distUnit}`}
              </h3>
              <span className="font-mono text-mono-sm text-warning whitespace-nowrap">
                {metrics.serviceRemaining.toLocaleString()} {distUnit} left
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-surface-container-lowest overflow-hidden">
              <div
                className="h-full rounded-full bg-primary-container transition-all duration-500"
                style={{ width: `${metrics.serviceProgressPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between gap-2 text-body-sm text-outline">
              {metrics.nextPendingService?.remainingDaysToMin !== null &&
              metrics.nextPendingService?.remainingDaysToMin !== undefined ? (
                <span>{metrics.nextPendingService.remainingDaysToMin} days to window</span>
              ) : (
                <span>Labour: {formatCurrency(0, sym)}</span>
              )}
              {metrics.nextPendingService?.item.cost ? (
                <span className="font-mono text-on-surface tabular-nums">
                  Est. {formatCurrency(metrics.nextPendingService.item.cost, sym)}
                </span>
              ) : null}
            </div>
          </div>
        </article>
      </section>

      {/* Empty State for Newly Registered Vehicle with Zero Records */}
      {!hasAnyRecords ? (
        <section className="rounded-3xl bg-card backdrop-blur-md border border-border p-8 sm:p-12 text-center flex flex-col items-center gap-2.5">
          <div className="w-16 h-16 rounded-lg bg-primary-container/15 border border-primary-container/30 text-primary flex items-center justify-center">
            <Sparkles className="w-8 h-8" />
          </div>
          <h2 className="font-headline text-headline-md font-bold text-on-surface">
            Your vehicle journey starts here.
          </h2>
          <p className="text-body-md text-on-surface-variant max-w-md">
            Start adding your fuel, maintenance and expenses to unlock your vehicle analytics.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onOpenQuickAdd('expense')}
              className="px-4 py-2.5 rounded-xl bg-primary-container text-on-primary font-label text-label-lg font-medium"
            >
              Add First Expense
            </button>
            <button
              type="button"
              onClick={() => onOpenQuickAdd('fuel')}
              className="px-4 py-2.5 rounded-xl bg-surface-container-high text-on-surface border border-input font-label text-label-lg"
            >
              {isEV ? 'Record Charge' : 'Record Fuel'}
            </button>
            <button
              type="button"
              onClick={() => onOpenQuickAdd('maintenance')}
              className="px-4 py-2.5 rounded-xl bg-surface-container-high text-on-surface border border-input font-label text-label-lg"
            >
              Add Maintenance
            </button>
            <button
              type="button"
              onClick={() => onNavigate('odometer')}
              className="px-4 py-2.5 rounded-xl bg-surface-container-high text-on-surface border border-input font-label text-label-lg"
            >
              Update Odometer
            </button>
          </div>
        </section>
      ) : (
        <>
          {/* Timeframe Filter Header */}
          <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
            <div>
              <h2 className="font-headline text-headline-md font-semibold text-on-surface">
                Telemetry &amp; Spend Analytics
              </h2>
              <p className="text-body-sm text-on-surface-variant">
                Calculated dynamically from your saved ledger records.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Timeframe filter">
              {(
                [
                  { id: '7d', label: '7 Days' },
                  { id: '30d', label: '30 Days' },
                  { id: '6m', label: '6 Months' },
                  { id: '1y', label: '1 Year' },
                  { id: 'all', label: 'All Time' },
                ] as const
              ).map((tf) => (
                <button
                  key={tf.id}
                  type="button"
                  onClick={() => setActiveRange(tf.id)}
                  className={`px-3.5 py-1.5 rounded-full text-label-sm font-medium transition-colors ${
                    activeRange === tf.id
                      ? 'bg-primary-container text-on-primary'
                      : 'bg-surface-container-high text-on-surface-variant border border-outline-variant/50 hover:text-on-surface'
                  }`}
                >
                  {tf.label}
                </button>
              ))}
            </div>
          </section>

          {/* Analytics Charts Grid */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
            <article className="lg:col-span-7 rounded-lg bg-card backdrop-blur-md border border-border p-3 flex flex-col justify-between gap-2.5">
              <header className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-title-md font-semibold text-on-surface">Monthly Expense Breakdown</h3>
                  <p className="text-body-sm text-on-surface-variant">
                    {isEV ? 'Charging' : 'Fuel'} &amp; service spend per month ({sym})
                  </p>
                </div>
              </header>
              <div className="w-full h-56 flex items-end justify-between gap-3 pt-4">
                {monthlyData.length === 0 ? (
                  <div className="w-full h-full flex items-center justify-center text-body-sm text-outline">
                    Not enough fuel or service data yet to render monthly breakdown.
                  </div>
                ) : (
                  monthlyData.map((d, idx) => {
                    const totalMonth = d.fuel + d.service;
                    const fH = d.fuel > 0 ? Math.max(10, Math.round((d.fuel / maxBar) * 130)) : 0;
                    const sH = d.service > 0 ? Math.max(8, Math.round((d.service / maxBar) * 130)) : 0;
                    return (
                      <div key={idx} className="flex-1 flex flex-col items-center gap-1 group">
                        <span className="font-mono text-[10px] text-on-surface-variant tabular-nums">
                          {formatCurrency(totalMonth, sym)}
                        </span>
                        <div className="w-full max-w-10 flex flex-col justify-end items-center gap-1 h-36">
                          {sH > 0 && (
                            <motion.div
                              initial={{ height: 0 }}
                              animate={{ height: sH }}
                              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                              className="w-full rounded-t-sm bg-secondary"
                              title={`Service: ${formatCurrency(d.service, sym)}`}
                            />
                          )}
                          {fH > 0 && (
                            <motion.div
                              initial={{ height: 0 }}
                              animate={{ height: fH }}
                              transition={{ duration: 0.4, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
                              className="w-full rounded-t-sm bg-primary-container"
                              title={`Fuel: ${formatCurrency(d.fuel, sym)}`}
                            />
                          )}
                        </div>
                        <span className="font-mono text-mono-sm text-outline">{d.label}</span>
                      </div>
                    );
                  })
                )}
              </div>
            </article>

            <article className="lg:col-span-5 rounded-lg bg-card backdrop-blur-md border border-border p-3 flex flex-col justify-between gap-2.5">
              <header className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-title-md font-semibold text-on-surface">Category-wise Spending</h3>
                  <p className="text-body-sm text-on-surface-variant">Operating distribution</p>
                </div>
                <span className="font-mono text-mono-sm text-primary">
                  {currentUser.currencyCode} {sym}
                </span>
              </header>
              {categoryBreakdown.total === 0 ? (
                <div className="py-12 text-center text-body-sm text-outline">
                  Not enough expense data to render category distribution.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 items-center gap-2.5">
                  <div className="flex items-center justify-center">
                    <div
                      className="relative w-36 h-36 rounded-full flex items-center justify-center"
                      style={{ background: `conic-gradient(${categoryBreakdown.gradient})` }}
                    >
                      <div className="w-24 h-24 rounded-full bg-surface-container flex flex-col items-center justify-center">
                        <span className="text-label-sm text-outline">Operating</span>
                        <span className="font-mono text-mono-md text-on-surface tabular-nums">
                          {formatCurrency(metrics.operatingCost, sym)}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col gap-2">
                    {categoryBreakdown.cats.map((c) => (
                      <div key={c.label} className="flex items-center justify-between gap-2 text-body-sm">
                        <span className="flex items-center gap-2 text-on-surface-variant min-w-0 truncate">
                          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: c.color }} />
                          {c.label}
                        </span>
                        <span className="font-mono text-mono-sm text-on-surface tabular-nums whitespace-nowrap">
                          {formatCurrency(c.val, sym)}{' '}
                          <span className="text-outline">
                            ({Math.round((c.val / categoryBreakdown.total) * 100)}%)
                          </span>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </article>
          </section>

          {/* Recent Ledger Activity */}
          <section className="rounded-lg bg-card backdrop-blur-md border border-border p-3 flex flex-col gap-2.5">
            <header className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-headline text-headline-sm font-semibold text-on-surface">
                  Recent Ledger Activity
                </h2>
                <p className="text-body-sm text-on-surface-variant">
                  Latest fuel, maintenance, and expense entries
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-surface-container-high text-on-surface-variant text-label-sm">
                {recentFiltered.length} Entries
              </span>
            </header>
            <div className="divide-y divide-outline-variant/30">
              {recentFiltered.map((r) => (
                <div key={r.id} className="py-2 flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <SmartCategoryThumbnail
                      imageUrl={r.receiptUrl}
                      categoryOrTitle={`${r.category} ${r.title}`}
                      alt={r.title}
                      className="w-9 h-9 rounded-lg shrink-0"
                      compact
                    />
                    <div className="flex flex-col min-w-0">
                      <span className="text-body-md text-on-surface font-medium truncate">{r.title}</span>
                      <span className="text-body-sm text-on-surface-variant">
                        {r.category} · {r.date}
                        {r.odometer !== undefined && (
                          <>
                            {' '}·{' '}
                            <span className="font-mono">
                              {r.odometer.toLocaleString()} {distUnit}
                            </span>
                          </>
                        )}
                      </span>
                    </div>
                  </div>
                  <span className="font-mono text-mono-md text-on-surface tabular-nums shrink-0">
                    {formatCurrency(r.amount, sym)}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </>
  );
};
