import React, { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Bike, Camera, Car, Check, FileBadge, Leaf, Pencil, Plus, ShieldCheck, Trash2, X, Zap } from 'lucide-react';
import { ConfirmDialog } from '../components/ui/confirm-dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { useActiveVehicle } from '../store/MotoTrackContext';
import type { PageId } from '../types';
import { computeVehicleMetrics, formatCurrency } from '../utils/calculations';
import { compressImageFile } from '../utils/imageUtils';

interface MyBikePageProps {
  onNavigate: (page: PageId) => void;
  onOpenAddVehicle: () => void;
}

export const MyBikePage: React.FC<MyBikePageProps> = ({ onNavigate, onOpenAddVehicle }) => {
  const {
    currentUser,
    activeVehicles,
    archivedVehicles,
    activeVehicle,
    vehicleExpenses,
    vehicleFuelLogs,
    vehicleOdometerLogs,
    vehicleMaintenanceLogs,
    vehicleAccessories,
    setActiveVehicleId,
    updateVehicle,
    archiveVehicle,
    deleteVehicle,
  } = useActiveVehicle();

  const [editingDocs, setEditingDocs] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<{ label: string; onConfirm: () => void } | null>(null);
  const [rcValidUntil, setRcValidUntil] = useState(activeVehicle.rcValidUntil || '');
  const [tpProvider, setTpProvider] = useState(activeVehicle.tpInsuranceProvider || '');
  const [tpFrom, setTpFrom] = useState(activeVehicle.tpInsuranceFrom || '');
  const [tpExpiry, setTpExpiry] = useState(activeVehicle.tpInsuranceExpiry || '');
  const [odProvider, setOdProvider] = useState(
    activeVehicle.odInsuranceProvider || activeVehicle.insuranceProvider || ''
  );
  const [odFrom, setOdFrom] = useState(activeVehicle.odInsuranceFrom || '');
  const [odExpiry, setOdExpiry] = useState(
    activeVehicle.odInsuranceExpiry || activeVehicle.insuranceExpiry || ''
  );
  const [pucExpiry, setPucExpiry] = useState(activeVehicle.pucExpiry || '');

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

  const emiProgressPct =
    activeVehicle.emiTotalMonths > 0
      ? Math.min(100, Math.round((activeVehicle.emiPaidMonths / activeVehicle.emiTotalMonths) * 100))
      : 0;

  const VehiclePlaceholderIcon =
    activeVehicle.vehicleType === 'car' ? Car : activeVehicle.vehicleType === 'ev' ? Zap : Bike;

  const handleVehicleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !file.type.startsWith('image/')) return;
    const compressed = await compressImageFile(file);
    updateVehicle(activeVehicle.id, { imageUrl: compressed });
    toast.success('Vehicle photo updated');
  };

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="font-label text-label-sm text-primary uppercase tracking-wider font-medium">
            Garage Profile · {activeVehicles.length} Active {archivedVehicles.length > 0 ? `· ${archivedVehicles.length} Archived` : ''}
          </span>
          <h1 className="font-headline text-headline-lg font-bold text-on-surface">
            {activeVehicle.vehicleType === 'car' ? 'My Vehicle' : 'My Bike'}
          </h1>
        </div>
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-surface-container-high text-on-surface border border-input hover:bg-surface-container-highest font-label text-xs font-medium"
          >
            <Pencil className="w-3.5 h-3.5 text-primary shrink-0" />
            Edit Profile
          </button>
          <button
            type="button"
            onClick={onOpenAddVehicle}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-primary-container text-white font-label text-xs font-semibold hover:opacity-90 transition-opacity"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            Add Vehicle
          </button>
        </div>
      </div>

      {/* Multi-Vehicle Garage Selector */}
      {activeVehicles.length > 1 && (
        <section className="flex flex-wrap gap-3">
          {activeVehicles.map((v) => (
            <div
              key={v.id}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border transition-colors ${
                v.id === activeVehicle.id
                  ? 'bg-primary-container/15 border-primary-container/50 text-primary'
                  : 'bg-surface-container border-border text-on-surface-variant'
              }`}
            >
              <button
                type="button"
                onClick={() => setActiveVehicleId(v.id)}
                className="font-label text-label-sm font-medium"
              >
                {v.brand} {v.model} ({v.year})
              </button>
              <button
                type="button"
                onClick={() => archiveVehicle(v.id, true)}
                className="px-2 py-0.5 text-label-sm text-outline hover:text-warning"
              >
                Archive
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmDelete({
                    label: `Delete ${v.brand} ${v.model} and all its records?`,
                    onConfirm: () => deleteVehicle(v.id),
                  });
                }}
                aria-label={`Remove ${v.model}`}
                className="p-1 text-outline hover:text-error"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </section>
      )}

      {/* Hero Showcase */}
      <section className="rounded-xl bg-card border border-border overflow-hidden shadow-xs grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-5 relative h-44 sm:h-48 lg:h-auto lg:min-h-44 bg-surface-container-lowest flex items-center justify-center group">
          {activeVehicle.imageUrl ? (
            <>
              <img
                src={activeVehicle.imageUrl}
                alt={`${activeVehicle.year} ${activeVehicle.brand} ${activeVehicle.model}`}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-surface-container-lowest/80 via-transparent to-transparent" />
            </>
          ) : (
            <label className="flex flex-col items-center gap-1.5 text-outline p-4 cursor-pointer hover:text-primary transition-colors">
              <VehiclePlaceholderIcon className="w-14 h-14 text-primary/70" />
              <span className="text-[11px] font-medium inline-flex items-center gap-1">
                <Camera className="w-3.5 h-3.5" />
                Tap to upload vehicle photo
              </span>
              <input
                type="file"
                accept="image/*"
                onChange={handleVehicleImageUpload}
                className="hidden"
              />
            </label>
          )}
          <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
            <label
              title={activeVehicle.imageUrl ? 'Change vehicle photo' : 'Upload vehicle photo'}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-surface-container-lowest/90 text-on-surface border border-border text-[11px] font-medium cursor-pointer hover:text-primary shadow-sm"
            >
              <Camera className="w-3.5 h-3.5 text-primary" />
              <span>{activeVehicle.imageUrl ? 'Change' : 'Upload'}</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleVehicleImageUpload}
                className="hidden"
              />
            </label>
            {activeVehicle.imageUrl && (
              <button
                type="button"
                onClick={() => updateVehicle(activeVehicle.id, { imageUrl: undefined })}
                aria-label="Remove vehicle photo"
                title="Remove vehicle photo"
                className="p-1 rounded-md bg-surface-container-lowest/90 text-outline border border-border hover:text-error shadow-sm"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <div className="absolute bottom-2.5 left-2.5 flex items-center gap-1.5">
            <span className="px-2 py-0.5 rounded-md bg-surface-container-high/90 text-on-surface font-mono text-[11px] border border-border">
              {activeVehicle.registration}
            </span>
            <span className="px-2 py-0.5 rounded-md bg-surface-container-lowest/95 text-success border border-success/40 font-label text-[11px]">
              Active
            </span>
          </div>
        </div>

        <div className="lg:col-span-7 p-3.5 flex flex-col justify-center gap-3">
          <div>
            <span className="font-label text-[11px] text-secondary">{activeVehicle.category}</span>
            <h2 className="font-headline text-base font-bold text-on-surface">
              {activeVehicle.year} {activeVehicle.brand} {activeVehicle.model}
            </h2>
            <p className="text-xs text-muted-foreground">
              {activeVehicle.engineSpec || `${activeVehicle.fuelType} Powertrain`}
            </p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-2.5 border-t border-border">
            <div>
              <span className="font-label text-[11px] text-outline block">Current Odometer</span>
              <span className="font-mono text-xs font-semibold text-on-surface tabular-nums">
                {activeVehicle.odometer.toLocaleString()} {distUnit}
              </span>
            </div>
            <div>
              <span className="font-label text-[11px] text-outline block">Purchase Date</span>
              <span className="font-mono text-xs font-semibold text-on-surface">{activeVehicle.purchaseDate}</span>
            </div>
            <div>
              <span className="font-label text-[11px] text-outline block">Fuel / Energy</span>
              <span className="font-mono text-xs font-semibold text-on-surface">{activeVehicle.fuelType}</span>
            </div>
            <div>
              <span className="font-label text-[11px] text-outline block">Purchase Price</span>
              <span className="font-mono text-xs font-semibold text-on-surface tabular-nums">
                {formatCurrency(activeVehicle.purchasePrice, sym)}
              </span>
            </div>
            <div>
              <span className="font-label text-[11px] text-outline block">On-Road Cost</span>
              <span className="font-mono text-xs font-semibold text-on-surface tabular-nums">
                {formatCurrency(activeVehicle.onRoadPrice, sym)}
              </span>
            </div>
            <div>
              <span className="font-label text-[11px] text-outline block">Operating Spend</span>
              <span className="font-mono text-xs font-semibold text-primary tabular-nums">
                {formatCurrency(metrics.operatingCost, sym)}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Archived Vehicles Restore Section */}
      {archivedVehicles.length > 0 && (
        <section className="rounded-xl bg-card border border-border p-3 flex flex-col gap-2">
          <h2 className="font-headline text-xs font-semibold text-on-surface-variant uppercase tracking-wider">
            Archived Vehicles ({archivedVehicles.length})
          </h2>
          <div className="flex flex-wrap gap-2">
            {archivedVehicles.map((v) => (
              <div
                key={v.id}
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-surface-container-low border border-border text-xs"
              >
                <span className="font-medium text-on-surface">
                  {v.brand} {v.model} ({v.year})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    archiveVehicle(v.id, false);
                    toast.success(`Restored ${v.brand} ${v.model}`);
                  }}
                  className="px-2 py-0.5 rounded bg-primary-container/15 text-primary font-medium hover:bg-primary-container/25"
                >
                  Restore
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setConfirmDelete({
                      label: `Permanently delete archived ${v.brand} ${v.model} and all its records?`,
                      onConfirm: () => deleteVehicle(v.id),
                    })
                  }
                  aria-label={`Delete archived ${v.model}`}
                  className="p-1 text-outline hover:text-error"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Tabbed Vehicle Details (Financing & Compliance) */}
      <Tabs defaultValue="financing" className="w-full flex flex-col gap-2.5">
        <TabsList className="w-full sm:w-auto grid grid-cols-2 sm:flex h-auto p-1 gap-1">
          <TabsTrigger value="financing" className="w-full sm:w-auto py-1.5 text-xs">
            Financing &amp; EMI
          </TabsTrigger>
          <TabsTrigger value="documents" className="w-full sm:w-auto py-1.5 text-xs">
            Documents &amp; Insurance
          </TabsTrigger>
        </TabsList>

        <TabsContent value="financing" className="mt-0">
        <article className="rounded-xl bg-card border border-border p-3.5 flex flex-col justify-between gap-2.5">
          <header className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-headline text-sm font-semibold text-on-surface">
                Financing &amp; Loan Breakdown
              </h2>
              <p className="text-[11px] text-muted-foreground">
                Principal, down payment, and interest tracked separately.
              </p>
            </div>
            <span className="px-2 py-0.5 rounded-md bg-surface-container-high text-secondary font-mono text-[11px] border border-border shrink-0">
              {activeVehicle.emiTotalMonths > 0 ? `${activeVehicle.emiTotalMonths}-Mo EMI` : 'Owned Outright'}
            </span>
          </header>
          {activeVehicle.emiTotalMonths > 0 ||
          activeVehicle.loanPrincipal > 0 ||
          activeVehicle.downPayment > 0 ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className="p-2.5 rounded-lg bg-surface-container-low border border-border">
                  <span className="font-label text-[11px] text-outline block">Down Payment</span>
                  <span className="font-mono text-xs font-semibold text-on-surface tabular-nums">
                    {formatCurrency(activeVehicle.downPayment, sym)}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-surface-container-low border border-border">
                  <span className="font-label text-[11px] text-outline block">Loan Principal</span>
                  <span className="font-mono text-xs font-semibold text-on-surface tabular-nums">
                    {formatCurrency(activeVehicle.loanPrincipal, sym)}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-surface-container-low border border-border">
                  <span className="font-label text-[11px] text-outline block">
                    EMI Paid ({activeVehicle.emiPaidMonths}/{activeVehicle.emiTotalMonths})
                  </span>
                  <span className="font-mono text-xs font-semibold text-primary tabular-nums">
                    {formatCurrency(metrics.emiPaidTotal, sym)}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-surface-container-low border border-border">
                  <span className="font-label text-[11px] text-outline block">Loan Outstanding</span>
                  <span className="font-mono text-xs font-semibold text-on-surface tabular-nums">
                    {formatCurrency(metrics.loanOutstanding, sym)}
                  </span>
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-on-surface-variant">Loan Repayment Progress</span>
                  <span className="font-mono text-[11px] text-on-surface">
                    {emiProgressPct}% Paid · {formatCurrency(activeVehicle.emiMonthly, sym)}/mo
                  </span>
                </div>
                <progress
                  max={100}
                  value={emiProgressPct}
                  aria-label="Loan repayment progress"
                  className="mt-progress mt-progress-md"
                />
              </div>
            </>
          ) : (
            <div className="rounded-lg bg-surface-container-low border border-border p-3 flex items-center justify-between gap-2 text-xs">
              <span className="text-on-surface-variant">
                This vehicle is owned outright with no active loan or EMI.
              </span>
              <span className="font-mono font-semibold text-success shrink-0">Paid</span>
            </div>
          )}
        </article>
        </TabsContent>

        <TabsContent value="documents" className="mt-0">
        <article className="rounded-xl bg-card border border-border p-3.5 flex flex-col justify-between gap-3">
          <header className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-headline text-headline-sm font-semibold text-on-surface">
                Compliance &amp; Documents
              </h2>
              <p className="text-body-sm text-on-surface-variant">
                Registration, insurance, and emission validity
              </p>
            </div>
            {!editingDocs && (
              <button
                type="button"
                onClick={() => {
                  setRcValidUntil(activeVehicle.rcValidUntil || '');
                  setTpProvider(activeVehicle.tpInsuranceProvider || '');
                  setTpFrom(activeVehicle.tpInsuranceFrom || '');
                  setTpExpiry(activeVehicle.tpInsuranceExpiry || '');
                  setOdProvider(
                    activeVehicle.odInsuranceProvider || activeVehicle.insuranceProvider || ''
                  );
                  setOdFrom(activeVehicle.odInsuranceFrom || '');
                  setOdExpiry(
                    activeVehicle.odInsuranceExpiry || activeVehicle.insuranceExpiry || ''
                  );
                  setPucExpiry(activeVehicle.pucExpiry || '');
                  setEditingDocs(true);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-container-high text-on-surface border border-border text-xs font-medium hover:text-primary shrink-0"
              >
                <Pencil className="w-3.5 h-3.5" />
                Edit Docs
              </button>
            )}
          </header>

          {editingDocs ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const expiries = [odExpiry.trim(), tpExpiry.trim()].filter(Boolean).sort();
                updateVehicle(activeVehicle.id, {
                  rcValidUntil: rcValidUntil.trim(),
                  tpInsuranceProvider: tpProvider.trim(),
                  tpInsuranceFrom: tpFrom.trim(),
                  tpInsuranceExpiry: tpExpiry.trim(),
                  odInsuranceProvider: odProvider.trim(),
                  odInsuranceFrom: odFrom.trim(),
                  odInsuranceExpiry: odExpiry.trim(),
                  insuranceProvider: odProvider.trim() || tpProvider.trim(),
                  insuranceExpiry: expiries[0] || '',
                  pucExpiry: pucExpiry.trim(),
                });
                setEditingDocs(false);
                toast.success('Vehicle documents saved');
              }}
              className="flex flex-col gap-2.5"
            >
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-muted-foreground">RC Valid Until</span>
                <input
                  type="date"
                  value={rcValidUntil}
                  onChange={(e) => setRcValidUntil(e.target.value)}
                  className="rounded-lg bg-surface-container-lowest border border-input px-2.5 py-1.5 font-mono text-xs text-on-surface"
                />
              </label>

              {/* Own-Damage (OD) Insurance */}
              <div className="rounded-lg bg-surface-container-lowest/70 border border-border p-2.5 flex flex-col gap-2">
                <span className="text-[11px] font-semibold text-primary">
                  Own-Damage (OD) Insurance
                </span>
                <input
                  type="text"
                  value={odProvider}
                  onChange={(e) => setOdProvider(e.target.value)}
                  placeholder="OD Provider (e.g. Acko / HDFC Ergo)"
                  className="rounded-lg bg-surface-container border border-input px-2.5 py-1 text-xs text-on-surface"
                />
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[10px] text-muted-foreground">From</span>
                    <input
                      type="date"
                      value={odFrom}
                      onChange={(e) => setOdFrom(e.target.value)}
                      className="rounded-lg bg-surface-container border border-input px-2 py-1 font-mono text-xs text-on-surface"
                    />
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[10px] text-muted-foreground">To (Expiry)</span>
                    <input
                      type="date"
                      value={odExpiry}
                      onChange={(e) => setOdExpiry(e.target.value)}
                      className="rounded-lg bg-surface-container border border-input px-2 py-1 font-mono text-xs text-on-surface"
                    />
                  </label>
                </div>
              </div>

              {/* Third-Party (TP) Insurance */}
              <div className="rounded-lg bg-surface-container-lowest/70 border border-border p-2.5 flex flex-col gap-2">
                <span className="text-[11px] font-semibold text-secondary">
                  Third-Party (TP) Insurance
                </span>
                <input
                  type="text"
                  value={tpProvider}
                  onChange={(e) => setTpProvider(e.target.value)}
                  placeholder="TP Provider (e.g. Bajaj Allianz / ICICI)"
                  className="rounded-lg bg-surface-container border border-input px-2.5 py-1 text-xs text-on-surface"
                />
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[10px] text-muted-foreground">From</span>
                    <input
                      type="date"
                      value={tpFrom}
                      onChange={(e) => setTpFrom(e.target.value)}
                      className="rounded-lg bg-surface-container border border-input px-2 py-1 font-mono text-xs text-on-surface"
                    />
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[10px] text-muted-foreground">To (Expiry)</span>
                    <input
                      type="date"
                      value={tpExpiry}
                      onChange={(e) => setTpExpiry(e.target.value)}
                      className="rounded-lg bg-surface-container border border-input px-2 py-1 font-mono text-xs text-on-surface"
                    />
                  </label>
                </div>
              </div>

              {activeVehicle.fuelType !== 'Electric' && (
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] text-muted-foreground">PUC Expiry</span>
                  <input
                    type="date"
                    value={pucExpiry}
                    onChange={(e) => setPucExpiry(e.target.value)}
                    className="rounded-lg bg-surface-container-lowest border border-input px-2.5 py-1.5 font-mono text-xs text-on-surface"
                  />
                </label>
              )}
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setEditingDocs(false)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-surface-container-high text-xs"
                >
                  <X className="w-3.5 h-3.5" />
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-primary-container text-white text-xs font-medium"
                >
                  <Check className="w-3.5 h-3.5" />
                  Save Documents
                </button>
              </div>
            </form>
          ) : (
            <div className="flex flex-col gap-2">
              <div className="p-2.5 rounded-xl bg-surface-container-low border border-outline-variant/30 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileBadge className="w-4 h-4 text-secondary shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-on-surface">Registration (RC)</p>
                    <p className="font-mono text-[11px] text-outline truncate">
                      {activeVehicle.registration || 'Not set'}{' '}
                      {activeVehicle.rcValidUntil ? `· Valid ${activeVehicle.rcValidUntil}` : ''}
                    </p>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-success/15 text-success font-label text-[11px] shrink-0">
                  Verified
                </span>
              </div>

              <div className="p-2.5 rounded-xl bg-surface-container-low border border-outline-variant/30 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <ShieldCheck className="w-4 h-4 text-primary shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-on-surface">Own-Damage (OD) Insurance</p>
                    <p className="font-mono text-[11px] text-outline truncate">
                      {activeVehicle.odInsuranceProvider || activeVehicle.insuranceProvider || 'Not set'}
                      {activeVehicle.odInsuranceFrom ? ` · ${activeVehicle.odInsuranceFrom}` : ''}
                      {activeVehicle.odInsuranceExpiry || activeVehicle.insuranceExpiry
                        ? ` → ${activeVehicle.odInsuranceExpiry || activeVehicle.insuranceExpiry}`
                        : ''}
                    </p>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-primary-container/15 text-primary font-label text-[11px] shrink-0">
                  OD
                </span>
              </div>

              <div className="p-2.5 rounded-xl bg-surface-container-low border border-outline-variant/30 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <ShieldCheck className="w-4 h-4 text-secondary shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-on-surface">Third-Party (TP) Insurance</p>
                    <p className="font-mono text-[11px] text-outline truncate">
                      {activeVehicle.tpInsuranceProvider || 'Not set'}
                      {activeVehicle.tpInsuranceFrom ? ` · ${activeVehicle.tpInsuranceFrom}` : ''}
                      {activeVehicle.tpInsuranceExpiry
                        ? ` → ${activeVehicle.tpInsuranceExpiry}`
                        : ''}
                    </p>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-success/15 text-success font-label text-[11px] shrink-0">
                  TP
                </span>
              </div>

              {activeVehicle.fuelType !== 'Electric' && (
                <div className="p-2.5 rounded-xl bg-surface-container-low border border-warning/40 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Leaf className="w-4 h-4 text-warning shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-on-surface">PUC Certificate</p>
                      <p className="font-mono text-[11px] text-outline truncate">
                        {activeVehicle.pucExpiry ? `Exp ${activeVehicle.pucExpiry}` : 'Click Edit Docs to set'}
                      </p>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-warning/15 text-warning font-label text-[11px] shrink-0">
                    Tracked
                  </span>
                </div>
              )}
            </div>
          )}
        </article>
        </TabsContent>
      </Tabs>
      <ConfirmDialog
        open={Boolean(confirmDelete)}
        description={confirmDelete?.label || ''}
        onConfirm={() => confirmDelete?.onConfirm()}
        onCancel={() => setConfirmDelete(null)}
      />
    </>
  );
};
