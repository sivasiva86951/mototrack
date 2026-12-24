import React, { useMemo } from 'react';
import { toast } from 'sonner';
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

  const exportAllExpenses = () => {
    downloadCSV(
      `MotoTrack_${activeVehicle.model}_Complete_Ownership.csv`,
      ['Title', 'Category', 'Date', `Odometer (${distUnit})`, 'Payment', `Amount (${currentUser.currencyCode})`],
      vehicleExpenses.map((e) => [e.title, e.category, e.date, e.odometer ?? '', e.paymentMethod, e.amount])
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
      action: exportAllExpenses,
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
        <article className="rounded-lg bg-card border border-border p-3">
          <span className="font-label text-label-sm text-outline">Total Ownership Cost</span>
          <h3 className="font-headline text-headline-md font-bold text-on-surface tabular-nums mt-1">
            {formatCurrency(metrics.totalOwnershipCost, sym)}
          </h3>
        </article>
        <article className="rounded-lg bg-card border border-border p-3">
          <span className="font-label text-label-sm text-outline">Purchase Price</span>
          <h3 className="font-headline text-headline-md font-bold text-on-surface tabular-nums mt-1">
            {formatCurrency(activeVehicle.purchasePrice, sym)}
          </h3>
        </article>
        <article className="rounded-lg bg-card border border-border p-3">
          <span className="font-label text-label-sm text-outline">Total EMI Paid</span>
          <h3 className="font-headline text-headline-md font-bold text-secondary tabular-nums mt-1">
            {formatCurrency(metrics.emiPaidTotal, sym)}
          </h3>
        </article>
        <article className="rounded-lg bg-card border border-border p-3">
          <span className="font-label text-label-sm text-outline">Loan Outstanding</span>
          <h3 className="font-headline text-headline-md font-bold text-on-surface tabular-nums mt-1">
            {formatCurrency(metrics.loanOutstanding, sym)}
          </h3>
        </article>
        <article className="rounded-lg bg-card border border-border p-3">
          <span className="font-label text-label-sm text-outline">Cost per {distUnit}</span>
          <h3 className="font-headline text-headline-md font-bold text-primary tabular-nums mt-1">
            {metrics.runningCostPerKm !== null
              ? `${sym}${metrics.runningCostPerKm.toFixed(2)} / ${distUnit}`
              : `${sym}0 / ${distUnit}`}
          </h3>
        </article>
        <article className="rounded-lg bg-card border border-border p-3">
          <span className="font-label text-label-sm text-outline">Monthly Avg Spend</span>
          <h3 className="font-headline text-headline-md font-bold text-on-surface tabular-nums mt-1">
            {formatCurrency(monthlyAvg, sym)} / mo
          </h3>
        </article>
        <article className="rounded-lg bg-card border border-border p-3">
          <span className="font-label text-label-sm text-outline">Operating Spend</span>
          <h3 className="font-headline text-headline-md font-bold text-on-surface tabular-nums mt-1">
            {formatCurrency(metrics.operatingCost, sym)}
          </h3>
        </article>
        <article className="rounded-lg bg-card border border-border p-3">
          <span className="font-label text-label-sm text-outline">Insurance &amp; Other</span>
          <h3 className="font-headline text-headline-md font-bold text-on-surface tabular-nums mt-1">
            {formatCurrency(metrics.otherOpsTotal, sym)}
          </h3>
        </article>
      </section>

      {/* Downloadable Reports (6 Report Types) */}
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
                className="rounded-lg bg-card border border-border p-3 flex flex-col justify-between gap-2.5"
              >
                <div>
                  <h3 className="text-title-md font-semibold text-on-surface">{rpt.title}</h3>
                  <p className="text-body-sm text-on-surface-variant mt-1">{rpt.desc}</p>
                </div>
                <button
                  type="button"
                  onClick={rpt.action}
                  className={`inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl font-label text-label-sm font-medium ${
                    rpt.primary
                      ? 'bg-primary-container text-white hover:opacity-90 transition-opacity'
                      : 'bg-surface-container-high text-on-surface border border-input'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${rpt.primary ? '' : 'text-primary'}`} />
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
