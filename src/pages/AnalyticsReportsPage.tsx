import React, { useMemo } from 'react';
import { toast } from 'sonner';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { FileDown, FileSpreadsheet, FileText, Fuel, Shield, Wrench } from 'lucide-react';
import { useActiveVehicle } from '../store/MotoTrackContext';
import { computeVehicleMetrics, downloadCSV, formatCurrency } from '../utils/calculations';
import { downloadExpenseReportPdf } from '../utils/pdfReport';
import { downloadTamilExpenseReportPdf } from '../utils/tamilPdfReport';

export const AnalyticsReportsPage: React.FC = () => {
  const {
    currentUser,
    activeVehicle,
    vehicleExpenses,
    vehicleFuelLogs,
    vehicleOdometerLogs,
    vehicleMaintenanceLogs,
    vehicleAccessories,
  } = useActiveVehicle();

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
    [activeVehicle, vehicleExpenses, vehicleFuelLogs, vehicleMaintenanceLogs, vehicleAccessories, vehicleOdometerLogs]
  );

  const monthsCount = Math.max(
    1,
    Math.ceil(
      (Date.now() - new Date(activeVehicle.purchaseDate || Date.now()).getTime()) /
        (1000 * 60 * 60 * 24 * 30)
    )
  );
  const monthlyAvg = metrics.operatingCost / monthsCount;

  const categoryChartData = useMemo(() => {
    const shortName = (raw: string) => {
      const cleaned = raw
        .replace('Accessories & Riding Gear', 'Accessories & Gear')
        .replace('Fuel / Petrol / Diesel', 'Fuel / Petrol')
        .replace('Registration / RTO / PUC', 'RTO / PUC')
        .replace('Parking / Toll / Washing / Fines', 'Parking & Tolls');
      return cleaned.length > 22 ? `${cleaned.slice(0, 20)}…` : cleaned;
    };
    const map = new Map<string, number>();
    for (const e of vehicleExpenses) {
      const cat = e.category || 'Other';
      map.set(cat, (map.get(cat) || 0) + Math.round(e.amount));
    }
    return Array.from(map.entries())
      .map(([name, amount]) => ({
        name: shortName(name),
        amount,
      }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 6);
  }, [vehicleExpenses]);

  const yearlyData = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of vehicleExpenses) {
      const yr = (e.date || '').slice(0, 4);
      if (!yr) continue;
      map.set(yr, (map.get(yr) || 0) + Math.round(e.amount));
    }
    return Array.from(map.entries())
      .map(([year, amount]) => ({ year, amount }))
      .sort((a, b) => b.year.localeCompare(a.year));
  }, [vehicleExpenses]);

  const exportAllExpenses = () => {
    downloadCSV(
      `MotoTrack_${activeVehicle.model}_Complete_Ownership.csv`,
      ['Title', 'Category', 'Date', `Odometer (${distUnit})`, 'Payment', `Amount (${currentUser.currencyCode})`],
      vehicleExpenses.map((e) => [e.title, e.category, e.date, e.odometer ?? '', e.paymentMethod, e.amount])
    );
  };

  const exportMonthlyExpenses = () => {
    const byMonth = new Map<string, { total: number; count: number; categories: Set<string> }>();
    for (const e of vehicleExpenses) {
      const ym = (e.date || '').slice(0, 7);
      if (!ym) continue;
      if (!byMonth.has(ym)) byMonth.set(ym, { total: 0, count: 0, categories: new Set() });
      const b = byMonth.get(ym)!;
      b.total += e.amount;
      b.count += 1;
      b.categories.add(e.category || 'Other');
    }
    const rows = Array.from(byMonth.entries())
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([ym, b]) => [
        ym,
        b.count,
        Array.from(b.categories).join(' | '),
        Math.round(b.total),
      ]);
    downloadCSV(
      `MotoTrack_${activeVehicle.model}_Monthly_Summary.csv`,
      ['Month', 'Transactions', 'Categories', `Total (${currentUser.currencyCode})`],
      rows
    );
  };

  const exportFuel = () => {
    downloadCSV(
      `MotoTrack_${activeVehicle.model}_Fuel_Report.csv`,
      ['Date', 'Station', `Odometer (${distUnit})`, 'Quantity', 'Rate', 'Full Cycle', 'Efficiency', 'Total'],
      metrics.fuelStats.rows.map((f) => [
        f.date,
        f.station,
        f.odometer,
        f.quantity,
        f.pricePerUnit,
        f.fullTank ? 'Yes' : 'Partial',
        f.efficiencyLabel,
        f.totalCost,
      ])
    );
  };

  const exportMaintenance = () => {
    downloadCSV(
      `MotoTrack_${activeVehicle.model}_Maintenance_Report.csv`,
      ['Service Type', 'Date', `Odometer (${distUnit})`, 'Service Center', 'Parts', 'Labour', 'Next Due', 'Total'],
      vehicleMaintenanceLogs.map((m) => [
        m.serviceType,
        m.date,
        m.odometer,
        m.serviceCenter,
        m.partsCost,
        m.labourCost,
        m.nextDueOdometer,
        m.partsCost + m.labourCost,
      ])
    );
  };

  const exportAccessories = () => {
    downloadCSV(
      `MotoTrack_${activeVehicle.model}_Accessories_Report.csv`,
      ['Name', 'Brand', 'Date', 'Shop', 'Warranty', `Cost (${currentUser.currencyCode})`],
      vehicleAccessories.map((a) => [a.name, a.brand, a.date, a.shop, a.warranty, a.cost])
    );
  };

  const exportFullPdf = () => {
    downloadExpenseReportPdf({
      vehicle: activeVehicle,
      expenses: vehicleExpenses,
      currencyCode: currentUser.currencyCode,
      distanceUnit: distUnit,
      filterLabel: 'All Categories',
      dateRangeLabel: 'All Dates',
    });
    toast.success('Category & Date-wise PDF downloaded');
  };

  const exportTamilPdf = async () => {
    const id = toast.loading('Generating Tamil PDF...');
    try {
      await downloadTamilExpenseReportPdf({
        vehicle: activeVehicle,
        expenses: vehicleExpenses,
        currencyCode: currentUser.currencyCode,
        distanceUnit: distUnit,
        filterLabel: 'அனைத்து வகைகளும்',
        dateRangeLabel: 'அனைத்து தேதிகளும்',
      });
      toast.success('தமிழ் PDF அறிக்கை பதிவிறக்கம் செய்யப்பட்டது', { id });
    } catch {
      toast.error('Failed to generate Tamil PDF', { id });
    }
  };

  const reports = [
    {
      title: 'தமிழ் செலவு அறிக்கை (Elder-Friendly PDF)',
      desc: 'பெரிய எழுத்துக்களில் பைக் விலை, வகை & தேதி வாரியான செலவு விவரம் (Tamil).',
      icon: FileDown,
      label: 'தமிழ் PDF',
      primary: true,
      action: exportTamilPdf,
    },
    {
      title: 'Category & Date-wise PDF Report',
      desc: 'Single PDF with bike price, category totals, date-wise breakdown, and full ledger.',
      icon: FileDown,
      label: 'Download PDF',
      action: exportFullPdf,
    },
    {
      title: 'Complete Ownership Report',
      desc: 'Full ledger from purchase, loan, fuel, service, and gear.',
      icon: FileSpreadsheet,
      label: 'Download CSV',
      action: exportAllExpenses,
    },
    {
      title: 'Monthly Expense Report',
      desc: 'Month-by-month spend comparison across all categories.',
      icon: FileText,
      label: 'Download CSV',
      action: exportMonthlyExpenses,
    },
    {
      title: isEV ? 'Charging & Range Report' : 'Fuel & Mileage Report',
      desc: 'Full-cycle efficiency, energy quantity, and cost per distance trends.',
      icon: Fuel,
      label: 'Download CSV',
      action: exportFuel,
    },
    {
      title: 'Maintenance History Report',
      desc: 'Complete service center log, parts, and labour history.',
      icon: Wrench,
      label: 'Download CSV',
      action: exportMaintenance,
    },
    {
      title: 'Accessories Purchase Report',
      desc: 'Itemized gear, mods, and warranty records.',
      icon: Shield,
      label: 'Download CSV',
      action: exportAccessories,
    },
  ];

  return (
    <>
      <div>
        <span className="font-label text-label-sm text-primary uppercase tracking-wider font-medium">
          Financial Intelligence &amp; Exports
        </span>
        <h1 className="font-headline text-headline-lg font-bold text-on-surface">
          Analytics &amp; Reports
        </h1>
      </div>

      {/* 8-card Financial Breakdown Grid */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
        <article className="mt-kpi-card mt-kpi-featured p-3">
          <span className="font-label text-label-sm text-outline">Total Ownership Cost</span>
          <h3 className="font-headline text-headline-md font-bold text-on-surface tabular-nums mt-1">
            {formatCurrency(metrics.totalOwnershipCost, sym)}
          </h3>
        </article>
        <article className="mt-kpi-card p-3">
          <span className="font-label text-label-sm text-outline">Purchase Price</span>
          <h3 className="font-headline text-headline-md font-bold text-on-surface tabular-nums mt-1">
            {formatCurrency(activeVehicle.purchasePrice, sym)}
          </h3>
        </article>
        <article className="mt-kpi-card p-3">
          <span className="font-label text-label-sm text-outline">Total EMI Paid</span>
          <h3 className="font-headline text-headline-md font-bold text-secondary tabular-nums mt-1">
            {formatCurrency(metrics.emiPaidTotal, sym)}
          </h3>
        </article>
        <article className="mt-kpi-card p-3">
          <span className="font-label text-label-sm text-outline">Loan Outstanding</span>
          <h3 className="font-headline text-headline-md font-bold text-on-surface tabular-nums mt-1">
            {formatCurrency(metrics.loanOutstanding, sym)}
          </h3>
        </article>
        <article className="mt-kpi-card p-3">
          <span className="font-label text-label-sm text-outline">Cost per {distUnit}</span>
          <h3 className="font-headline text-headline-md font-bold text-primary tabular-nums mt-1">
            {metrics.runningCostPerKm !== null
              ? `${sym}${metrics.runningCostPerKm.toFixed(2)} / ${distUnit}`
              : `${sym}0 / ${distUnit}`}
          </h3>
        </article>
        <article className="mt-kpi-card p-3">
          <span className="font-label text-label-sm text-outline">Monthly Avg Spend</span>
          <h3 className="font-headline text-headline-md font-bold text-on-surface tabular-nums mt-1">
            {formatCurrency(monthlyAvg, sym)} / mo
          </h3>
        </article>
        <article className="mt-kpi-card p-3">
          <span className="font-label text-label-sm text-outline">Operating Spend</span>
          <h3 className="font-headline text-headline-md font-bold text-on-surface tabular-nums mt-1">
            {formatCurrency(metrics.operatingCost, sym)}
          </h3>
        </article>
        <article className="mt-kpi-card p-3">
          <span className="font-label text-label-sm text-outline">Insurance &amp; Other</span>
          <h3 className="font-headline text-headline-md font-bold text-on-surface tabular-nums mt-1">
            {formatCurrency(metrics.otherOpsTotal, sym)}
          </h3>
        </article>
      </section>

      {/* Category & Yearly Analytics (Recharts) */}
      {(categoryChartData.length > 0 || yearlyData.length > 0) && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-stretch">
          <article className="lg:col-span-8 rounded-xl bg-card border border-border p-3 flex flex-col gap-2">
            <div>
              <h2 className="text-sm font-semibold text-on-surface">
                Category-wise Expense Totals
              </h2>
              <p className="text-[11px] text-muted-foreground">Top spending categories ({sym})</p>
            </div>
            <div className="w-full h-48 min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={categoryChartData}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 4, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" horizontal={false} />
                  <XAxis type="number" tick={{ fill: 'var(--rl-outline)', fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={136}
                    tick={{ fill: 'var(--rl-on-surface-variant)', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(val) => [formatCurrency(Number(val ?? 0), sym), 'Spent']}
                    wrapperClassName="mt-chart-tooltip"
                  />
                  <Bar dataKey="amount" fill="var(--rl-primary-container)" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </article>

          <article className="lg:col-span-4 rounded-xl bg-card border border-border p-3 flex flex-col gap-2">
            <div>
              <h2 className="text-sm font-semibold text-on-surface">Yearly Expense Summary</h2>
              <p className="text-[11px] text-muted-foreground">Annual operating spend</p>
            </div>
            <div className="flex flex-col gap-1.5 flex-1">
              {yearlyData.map((y) => (
                <div
                  key={y.year}
                  className="rounded-lg bg-surface-container-low border border-border px-3 py-2 flex items-center justify-between"
                >
                  <span className="font-mono text-xs font-semibold text-on-surface">{y.year}</span>
                  <span className="font-mono text-sm font-bold text-primary tabular-nums">
                    {formatCurrency(y.amount, sym)}
                  </span>
                </div>
              ))}
            </div>
          </article>
        </section>
      )}

      {/* Downloadable Reports (Featured Tamil Banner + 6 Balanced Cards) */}
      <section className="flex flex-col gap-2.5">
        <h2 className="font-headline text-headline-sm font-semibold text-on-surface">
          Downloadable Reports (CSV &amp; Print PDF)
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {reports.map((rpt) => {
            const Icon = rpt.icon;
            return (
              <article
                key={rpt.title}
                className={`mt-report-card p-3.5 flex ${
                  rpt.primary
                    ? 'md:col-span-2 lg:col-span-3 flex-col sm:flex-row sm:items-center justify-between gap-3 border-primary-container/40 bg-primary-container/5'
                    : 'flex-col justify-between gap-3'
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <span className={`mt-icon-chip ${rpt.primary ? '' : 'mt-icon-chip-secondary'}`}>
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-title-md font-semibold text-on-surface">{rpt.title}</h3>
                    <p className="text-body-sm text-on-surface-variant mt-0.5">{rpt.desc}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={rpt.action}
                  className={`inline-flex items-center justify-center gap-2 px-4 h-[36px] rounded-lg font-label text-xs font-semibold transition-all shrink-0 ${
                    rpt.primary
                      ? 'bg-primary-container text-white hover:opacity-90'
                      : 'bg-surface-container-high text-on-surface border border-input hover:border-primary/40 hover:text-primary'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${rpt.primary ? '' : 'text-primary'}`} />
                  {rpt.label}
                </button>
              </article>
            );
          })}
        </div>
      </section>
    </>
  );
};
