import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Download, FileDown, History, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '../components/ui/confirm-dialog';
import { Pagination, usePagination } from '../components/ui/pagination';
import { ShadcnSelect } from '../components/ui/select';
import { AuditHistoryModal } from '../components/AuditHistoryModal';
import { AddExpenseModal } from '../components/QuickModals';
import { CATEGORY_CONFIGS } from '../config/expenseCategories';
import { useActiveVehicle } from '../store/MotoTrackContext';
import type { ExpenseRecord } from '../types';
import { computeVehicleMetrics, downloadCSV, formatCurrency, formatFuelQuantity } from '../utils/calculations';
import { downloadExpenseReportPdf } from '../utils/pdfReport';
import { downloadTamilExpenseReportPdf } from '../utils/tamilPdfReport';

interface ExpensesPageProps {
  globalSearch: string;
  onOpenAddExpense: () => void;
}

export const ExpensesPage: React.FC<ExpensesPageProps> = ({ globalSearch, onOpenAddExpense }) => {
  const {
    currentUser,
    activeVehicle,
    vehicleExpenses,
    vehicleFuelLogs,
    vehicleOdometerLogs,
    vehicleMaintenanceLogs,
    vehicleAccessories,
    deleteExpense,
  } = useActiveVehicle();

  const defaultRange = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    const anchor =
      activeVehicle.purchaseDate && /^\d{4}-\d{2}-\d{2}$/.test(activeVehicle.purchaseDate)
        ? activeVehicle.purchaseDate
        : today;
    const d = new Date(`${anchor}T00:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() - 3);
    return {
      from: d.toISOString().slice(0, 10),
      to: anchor > today ? anchor : today,
    };
  }, [activeVehicle.purchaseDate]);

  const [catFilter, setCatFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'date-desc' | 'amount-desc' | 'amount-asc'>('date-desc');
  const [localSearch, setLocalSearch] = useState('');
  const [fromDate, setFromDate] = useState(defaultRange.from);
  const [toDate, setToDate] = useState(defaultRange.to);

  useEffect(() => {
    setFromDate(defaultRange.from);
    setToDate(defaultRange.to);
  }, [activeVehicle.id, defaultRange.from, defaultRange.to]);
  const [editingExpense, setEditingExpense] = useState<ExpenseRecord | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{ label: string; onConfirm: () => void } | null>(null);
  const [historyFilter, setHistoryFilter] = useState<{ open: boolean; recordId?: string; title?: string }>({
    open: false,
  });

  const sym = currentUser.currencySymbol;
  const distUnit = currentUser.distanceUnit;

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

  const currentMonthStr = new Date().toISOString().slice(0, 7);
  const currentMonthTotal = useMemo(
    () =>
      vehicleExpenses
        .filter((e) => e.date.startsWith(currentMonthStr))
        .reduce((s, e) => s + e.amount, 0),
    [vehicleExpenses, currentMonthStr]
  );

  const resolvedExpenses = useMemo(() => {
    const qtyUnit = activeVehicle.fuelType === 'Electric' ? 'kWh' : 'L';
    return vehicleExpenses.map((r) => {
      if (r.categoryId !== 'fuel' && r.categoryId !== 'ev_charging') return r;
      const directFuelId = r.id.replace(/^exp_fuel_/, 'fuel_');
      const linked =
        vehicleFuelLogs.find((f) => f.id === directFuelId) ||
        vehicleFuelLogs.find(
          (f) =>
            f.date === r.date &&
            f.odometer === r.odometer &&
            Math.round(f.totalAmount ?? Math.round(f.quantity * f.pricePerUnit)) ===
              Math.round(r.amount)
        );
      if (!linked || !linked.station.trim()) return r;
      const syncedTitle = `${linked.station.trim()} (${formatFuelQuantity(linked.quantity)} ${qtyUnit})`;
      if (r.title === syncedTitle) return r;
      return {
        ...r,
        title: syncedTitle,
        metadata: {
          ...(r.metadata || {}),
          station: linked.station.trim(),
          quantity: linked.quantity,
          fullTank: linked.fullTank,
        },
      };
    });
  }, [vehicleExpenses, vehicleFuelLogs, activeVehicle.fuelType]);

  const filtered = useMemo(() => {
    const q = (localSearch || globalSearch).trim().toLowerCase();
    const list = resolvedExpenses.filter(
      (r) =>
        (catFilter === 'all' || r.category === catFilter || r.categoryId === catFilter) &&
        (!fromDate || r.date >= fromDate) &&
        (!toDate || r.date <= toDate) &&
        (!q || r.title.toLowerCase().includes(q) || r.category.toLowerCase().includes(q))
    );
    if (sortBy === 'amount-desc') list.sort((a, b) => b.amount - a.amount);
    else if (sortBy === 'amount-asc') list.sort((a, b) => a.amount - b.amount);
    else list.sort((a, b) => b.date.localeCompare(a.date));
    return list;
  }, [resolvedExpenses, catFilter, sortBy, localSearch, globalSearch, fromDate, toDate]);

  const filteredTotal = useMemo(() => filtered.reduce((s, r) => s + r.amount, 0), [filtered]);
  const filteredAvg = filtered.length > 0 ? filteredTotal / filtered.length : 0;
  const pagination = usePagination(
    filtered,
    10,
    `${activeVehicle.id}_${catFilter}_${sortBy}_${localSearch}_${globalSearch}_${fromDate}_${toDate}`
  );
  const hasCustomFilter =
    catFilter !== 'all' ||
    Boolean(localSearch.trim()) ||
    fromDate !== defaultRange.from ||
    toDate !== defaultRange.to;

  const resetFilters = () => {
    setCatFilter('all');
    setLocalSearch('');
    setFromDate(defaultRange.from);
    setToDate(defaultRange.to);
    setSortBy('date-desc');
  };

  const handleExportCsv = () => {
    downloadCSV(
      `MotoTrack_${activeVehicle.model.replace(/\s+/g, '_')}_Expenses.csv`,
      ['Title', 'Category', 'Date', `Odometer (${distUnit})`, 'Payment', `Amount (${currentUser.currencyCode})`],
      filtered.map((r) => [r.title, r.category, r.date, r.odometer ?? '', r.paymentMethod, r.amount])
    );
    toast.success(`Exported ${filtered.length} expenses to CSV`);
  };

  const handleExportPdf = () => {
    downloadExpenseReportPdf({
      vehicle: activeVehicle,
      expenses: filtered,
      currencyCode: currentUser.currencyCode,
      distanceUnit: distUnit,
      filterLabel: catFilter === 'all' ? 'All Categories' : catFilter,
      dateRangeLabel: fromDate || toDate ? `${fromDate || 'Start'} to ${toDate || 'Now'}` : 'All Dates',
    });
    toast.success('Expense PDF report downloaded');
  };

  const handleExportTamilPdf = async () => {
    const id = toast.loading('Generating Tamil PDF...');
    try {
      await downloadTamilExpenseReportPdf({
        vehicle: activeVehicle,
        expenses: filtered,
        currencyCode: currentUser.currencyCode,
        distanceUnit: distUnit,
        filterLabel: catFilter === 'all' ? 'அனைத்து வகைகளும்' : catFilter,
        dateRangeLabel: fromDate || toDate ? `${fromDate || 'Start'} to ${toDate || 'Now'}` : 'அனைத்து தேதிகளும்',
      });
      toast.success('தமிழ் PDF அறிக்கை பதிவிறக்கம் செய்யப்பட்டது', { id });
    } catch {
      toast.error('Failed to generate Tamil PDF', { id });
    }
  };

  return (
    <>
      <div className="shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="font-label text-label-sm text-primary uppercase tracking-wider font-medium">
            Complete Ledger · {CATEGORY_CONFIGS.length} Categories
          </span>
          <h1 className="font-headline text-headline-lg font-bold text-on-surface">Expenses</h1>
        </div>
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={handleExportTamilPdf}
            className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg bg-primary-container/15 text-primary border border-primary-container/40 hover:bg-primary-container/25 font-label text-xs font-medium"
          >
            <FileDown className="w-3.5 h-3.5 shrink-0" />
            தமிழ் PDF
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg bg-surface-container-high text-on-surface border border-input hover:bg-surface-container-highest font-label text-xs font-medium"
          >
            <FileDown className="w-3.5 h-3.5 text-primary shrink-0" />
            PDF
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg bg-surface-container-high text-on-surface border border-input hover:bg-surface-container-highest font-label text-xs font-medium"
          >
            <Download className="w-3.5 h-3.5 text-secondary shrink-0" />
            CSV
          </button>
          <button
            type="button"
            onClick={onOpenAddExpense}
            className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-lg bg-primary-container text-white hover:opacity-90 font-label text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            Add Expense
          </button>
        </div>
      </div>

      {/* Summary Row */}
      <section className="shrink-0 grid grid-cols-3 gap-2 sm:gap-3">
        <article className="mt-kpi-card mt-kpi-featured p-2.5 sm:p-3">
          <p className="font-label text-[10px] sm:text-label-sm text-on-surface-variant truncate">Total Spent (All)</p>
          <h3 className="font-headline text-sm sm:text-headline-md font-bold text-on-surface tabular-nums mt-0.5">
            {formatCurrency(metrics.operatingCost, sym)}
          </h3>
          <p className="text-[10px] sm:text-body-sm text-outline truncate">Excludes purchase &amp; EMI</p>
        </article>
        <article className="mt-kpi-card p-2.5 sm:p-3">
          <p className="font-label text-[10px] sm:text-label-sm text-on-surface-variant truncate">This Month</p>
          <h3 className="font-headline text-sm sm:text-headline-md font-bold text-primary tabular-nums mt-0.5">
            {formatCurrency(currentMonthTotal, sym)}
          </h3>
          <p className="text-[10px] sm:text-body-sm text-outline truncate">{currentMonthStr}</p>
        </article>
        <article className="mt-kpi-card p-2.5 sm:p-3">
          <p className="font-label text-[10px] sm:text-label-sm text-on-surface-variant truncate">Loan EMI Paid</p>
          <h3 className="font-headline text-sm sm:text-headline-md font-bold text-secondary tabular-nums mt-0.5">
            {formatCurrency(metrics.emiPaidTotal, sym)}
          </h3>
          <p className="text-[10px] sm:text-body-sm text-outline truncate">Tracked separately</p>
        </article>
      </section>

      {/* Filter & Sort Bar (Single-line on wide desktop, compact 2-col row on mobile) */}
      <section className="shrink-0 min-w-0 rounded-lg bg-card border border-border p-2 sm:p-2.5 flex flex-wrap xl:flex-nowrap items-center gap-1.5 sm:gap-2">
        <div className="relative flex items-center flex-1 min-w-[150px]">
          <Search className="w-3.5 h-3.5 text-outline absolute left-2.5 pointer-events-none" />
          <input
            type="search"
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            placeholder="Filter expenses..."
            className="w-full h-[34px] rounded-lg bg-surface-container-lowest border border-input pl-8 pr-2.5 text-xs text-on-surface"
          />
        </div>
        <div className="grid grid-cols-2 sm:flex items-center gap-1.5 sm:gap-2 w-full sm:w-auto shrink-0">
          <ShadcnSelect
            value={catFilter}
            onValueChange={setCatFilter}
            options={[
              { value: 'all', label: 'All Categories' },
              ...CATEGORY_CONFIGS.map((c) => ({ value: c.name, label: c.name })),
            ]}
            className="w-full sm:w-44 shrink-0"
          />
          <ShadcnSelect
            value={sortBy}
            onValueChange={(v) => setSortBy(v as 'date-desc' | 'amount-desc' | 'amount-asc')}
            options={[
              { value: 'date-desc', label: 'Newest First' },
              { value: 'amount-desc', label: 'Highest Amount' },
              { value: 'amount-asc', label: 'Lowest Amount' },
            ]}
            className="w-full sm:w-36 shrink-0"
          />
        </div>
        <div className="flex items-center gap-1.5 w-full sm:w-auto shrink-0">
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            aria-label="From date"
            className="h-[34px] flex-1 min-w-0 sm:w-[126px] sm:flex-none rounded-lg bg-surface-container-lowest border border-input px-2 font-mono text-xs text-on-surface"
          />
          <span className="text-xs text-outline shrink-0">–</span>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            aria-label="To date"
            className="h-[34px] flex-1 min-w-0 sm:w-[126px] sm:flex-none rounded-lg bg-surface-container-lowest border border-input px-2 font-mono text-xs text-on-surface"
          />
          <button
            type="button"
            onClick={() => {
              if (!fromDate && !toDate) {
                setFromDate(defaultRange.from);
                setToDate(defaultRange.to);
              } else {
                setFromDate('');
                setToDate('');
              }
            }}
            className="h-[34px] px-2 rounded-lg bg-surface-container-high border border-input text-[11px] font-medium text-on-surface-variant hover:text-primary shrink-0"
          >
            {!fromDate && !toDate ? '3M' : 'All'}
          </button>
        </div>
        <span className="hidden sm:inline font-mono text-[11px] text-outline whitespace-nowrap ml-auto">
          {filtered.length} Records
        </span>
      </section>

      {/* Dedicated Filtered Spend Card */}
      <section className="shrink-0 rounded-lg bg-primary-container/10 border border-primary-container/40 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col min-w-0">
          <span className="font-label text-[10px] sm:text-label-sm uppercase tracking-wider text-primary font-semibold">
            Filtered Total Amount
          </span>
          <span className="text-[11px] text-on-surface-variant truncate">
            {catFilter === 'all' ? 'All Categories' : catFilter}
            {fromDate || toDate ? ` · ${fromDate || 'Start'} to ${toDate || 'Now'}` : ''}
            {localSearch.trim() ? ` · "${localSearch.trim()}"` : ''}
          </span>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <div className="text-right">
            <div className="font-headline text-lg sm:text-headline-md font-bold text-primary tabular-nums leading-tight">
              {formatCurrency(filteredTotal, sym)}
            </div>
            <div className="text-[10px] sm:text-[11px] text-outline font-mono tabular-nums">
              {filtered.length} {filtered.length === 1 ? 'record' : 'records'} · Avg {formatCurrency(filteredAvg, sym)}
            </div>
          </div>
          {hasCustomFilter && (
            <button
              type="button"
              onClick={resetFilters}
              className="px-2.5 py-1 rounded-lg bg-surface-container-high border border-border text-[11px] text-on-surface hover:text-primary"
            >
              Reset
            </button>
          )}
        </div>
      </section>

      {/* Mobile Card View (< sm) */}
      <section className="sm:hidden flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col gap-2 pr-0.5">
        {filtered.length === 0 ? (
          <div className="rounded-xl border border-border bg-card p-3 text-center text-xs text-muted-foreground">
            No expenses match your filters.
          </div>
        ) : (
          pagination.pageItems.map((r) => (
            <article
              key={r.id}
              className="rounded-xl border border-border bg-card p-3 flex flex-col gap-1.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-xs text-on-surface truncate">{r.title}</p>
                  <p className="text-[11px] text-muted-foreground truncate">
                    {r.category} · {r.date}
                  </p>
                </div>
                <span className="font-mono text-sm font-bold text-primary shrink-0">
                  {formatCurrency(r.amount, sym)}
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px] border-t border-border/60 pt-1.5">
                <span className="text-muted-foreground font-mono">
                  {r.odometer !== undefined ? `${r.odometer.toLocaleString()} ${distUnit} · ` : ''}
                  {r.paymentMethod}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setEditingExpense(r)}
                    aria-label="Edit expense"
                    className="p-1 rounded text-muted-foreground hover:text-primary"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setHistoryFilter({
                        open: true,
                        recordId: r.id,
                        title: `History · ${r.title}`,
                      })
                    }
                    aria-label="View expense history"
                    className="p-1 rounded text-muted-foreground hover:text-secondary"
                  >
                    <History className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmDelete({
                        label: `Delete expense "${r.title}" (${r.date})?`,
                        onConfirm: () => deleteExpense(r.id),
                      });
                    }}
                    aria-label="Delete expense"
                    className="p-1 rounded text-muted-foreground hover:text-error"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))
        )}
      </section>

      {/* Expenses Table (Desktop/Tablet >= sm) */}
      <section className="hidden sm:flex flex-col flex-1 min-h-0 rounded-xl bg-card border border-border overflow-hidden">
        <div className="flex-1 min-h-0 overflow-auto overscroll-contain">
        <table className="w-full text-left border-collapse min-w-[640px]">
          <thead className="sticky top-0 z-10 bg-surface-container-high shadow-xs">
            <tr className="border-b border-border text-label-sm text-outline">
              <th className="py-2 px-4 font-medium">Expense</th>
              <th className="py-2 px-3 font-medium">Category</th>
              <th className="py-2 px-3 font-medium">Date</th>
              <th className="py-2 px-3 font-medium">Odometer</th>
              <th className="py-2 px-3 font-medium">Payment</th>
              <th className="py-2 px-4 font-medium text-right">Amount</th>
              <th className="py-2 px-4 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant/30 text-body-sm">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-outline">
                  No expense records yet. Click &ldquo;Add Expense&rdquo; to log your first entry.
                </td>
              </tr>
            ) : (
              pagination.pageItems.map((r) => (
                <tr key={r.id} className="hover:bg-surface-container-high/50 transition-colors">
                  <td className="py-2 px-4 text-on-surface font-medium">{r.title}</td>
                  <td className="py-2 px-3">
                    <span className="px-2.5 py-0.5 rounded-full bg-surface-container-high text-on-surface-variant text-label-sm">
                      {r.category}
                    </span>
                  </td>
                  <td className="py-2 px-3 font-mono text-mono-sm text-on-surface-variant">{r.date}</td>
                  <td className="py-2 px-3 font-mono text-mono-sm text-on-surface-variant tabular-nums">
                    {r.odometer !== undefined && r.odometer !== null
                      ? `${r.odometer.toLocaleString()} ${distUnit}`
                      : '—'}
                  </td>
                  <td className="py-2 px-3 text-on-surface-variant">{r.paymentMethod}</td>
                  <td className="py-2 px-4 font-mono text-mono-md text-on-surface text-right tabular-nums">
                    {formatCurrency(r.amount, sym)}
                  </td>
                  <td className="py-2 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setEditingExpense(r)}
                      aria-label="Edit expense"
                      className="p-1.5 rounded-lg text-outline hover:text-primary hover:bg-primary-container/15 mr-1"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setHistoryFilter({
                          open: true,
                          recordId: r.id,
                          title: `History · ${r.title}`,
                        })
                      }
                      aria-label="View expense history"
                      className="p-1.5 rounded-lg text-outline hover:text-secondary hover:bg-secondary/10 mr-1"
                    >
                      <History className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmDelete({
                          label: `Delete expense "${r.title}" (${r.date})?`,
                          onConfirm: () => deleteExpense(r.id),
                        });
                      }}
                      aria-label="Delete expense"
                      className="p-1.5 rounded-lg text-outline hover:text-error hover:bg-error-container/20"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))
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
        itemLabel="expenses"
        className="rounded-lg border border-border"
      />

      {editingExpense && (
        <AddExpenseModal
          initialExpense={editingExpense}
          onClose={() => setEditingExpense(null)}
        />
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
