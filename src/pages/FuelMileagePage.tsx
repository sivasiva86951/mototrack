import React, { useMemo } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useActiveVehicle } from '../store/MotoTrackContext';
import { computeFuelStats, formatCurrency } from '../utils/calculations';

interface FuelMileagePageProps {
  onOpenAddFuel: () => void;
}

export const FuelMileagePage: React.FC<FuelMileagePageProps> = ({ onOpenAddFuel }) => {
  const { currentUser, activeVehicle, vehicleFuelLogs, deleteFuelLog } = useActiveVehicle();
  const sym = currentUser.currencySymbol;
  const distUnit = currentUser.distanceUnit;
  const isEV = activeVehicle.fuelType === 'Electric';
  const qtyUnit = isEV ? 'kWh' : 'L';
  const effUnit = isEV ? `${distUnit}/kWh` : `${distUnit}/l`;

  const stats = useMemo(
    () => computeFuelStats(vehicleFuelLogs, isEV, distUnit),
    [vehicleFuelLogs, isEV, distUnit]
  );

  const lastRefill = stats.rows[0];
  const costPerKm =
    stats.avgEfficiency !== null && stats.avgEfficiency > 0 && stats.avgPricePerUnit !== null
      ? stats.avgPricePerUnit / stats.avgEfficiency
      : null;

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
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
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-container text-surface-container-lowest font-label text-label-lg font-medium"
        >
          <Plus className="w-4 h-4" />
          {isEV ? 'Log Charging Session' : 'Log Fuel Refill'}
        </button>
      </div>

      {/* 5 KPI Cards */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        <article className="rounded-2xl bg-surface-container/80 border border-outline-variant/40 p-4">
          <span className="font-label text-label-sm text-on-surface-variant">
            {isEV ? 'Avg Efficiency' : 'Average Mileage'}
          </span>
          <h3 className="font-headline text-headline-md font-bold text-primary tabular-nums mt-1">
            {stats.avgEfficiency !== null ? `${stats.avgEfficiency.toFixed(1)} ${effUnit}` : `0 ${effUnit}`}
          </h3>
          <p className="text-body-sm text-outline mt-0.5">
            {stats.avgEfficiency !== null ? 'Full-cycle average' : 'No measured cycles yet'}
          </p>
        </article>
        <article className="rounded-2xl bg-surface-container/80 border border-outline-variant/40 p-4">
          <span className="font-label text-label-sm text-on-surface-variant">Best Recorded</span>
          <h3 className="font-headline text-headline-md font-bold text-success tabular-nums mt-1">
            {stats.bestEfficiency !== null ? `${stats.bestEfficiency.toFixed(1)} ${effUnit}` : `0 ${effUnit}`}
          </h3>
          <p className="text-body-sm text-outline mt-0.5">
            {stats.bestEfficiency !== null ? 'Peak efficiency' : 'No measured cycles yet'}
          </p>
        </article>
        <article className="rounded-2xl bg-surface-container/80 border border-outline-variant/40 p-4">
          <span className="font-label text-label-sm text-on-surface-variant">Lowest Recorded</span>
          <h3 className="font-headline text-headline-md font-bold text-warning tabular-nums mt-1">
            {stats.lowestEfficiency !== null ? `${stats.lowestEfficiency.toFixed(1)} ${effUnit}` : `0 ${effUnit}`}
          </h3>
          <p className="text-body-sm text-outline mt-0.5">
            {stats.lowestEfficiency !== null ? 'Heavy traffic / load' : 'No measured cycles yet'}
          </p>
        </article>
        <article className="rounded-2xl bg-surface-container/80 border border-outline-variant/40 p-4">
          <span className="font-label text-label-sm text-on-surface-variant">Energy Cost / {distUnit}</span>
          <h3 className="font-headline text-headline-md font-bold text-on-surface tabular-nums mt-1">
            {costPerKm !== null ? `${sym}${costPerKm.toFixed(2)}/${distUnit}` : `${sym}0/${distUnit}`}
          </h3>
          <p className="text-body-sm text-outline mt-0.5">
            {stats.avgPricePerUnit !== null ? `Avg ${sym}${stats.avgPricePerUnit.toFixed(2)}/${qtyUnit}` : `${sym}0/${qtyUnit}`}
          </p>
        </article>
        <article className="rounded-2xl bg-surface-container/80 border border-outline-variant/40 p-4 col-span-2 sm:col-span-1">
          <span className="font-label text-label-sm text-on-surface-variant">Last Session</span>
          <h3 className="font-headline text-headline-md font-bold text-on-surface tabular-nums mt-1">
            {lastRefill
              ? `${lastRefill.quantity.toFixed(1)} ${qtyUnit} · ${formatCurrency(lastRefill.totalCost, sym)}`
              : `0 ${qtyUnit}`}
          </h3>
          <p className="text-body-sm text-outline mt-0.5">
            {lastRefill ? `${lastRefill.date} · ${lastRefill.station}` : 'Log your first refill'}
          </p>
        </article>
      </section>

      {/* Fuel Log Table */}
      <section className="rounded-2xl bg-surface-container/80 backdrop-blur-md border border-outline-variant/40 overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[680px]">
          <thead>
            <tr className="border-b border-outline-variant/40 text-label-sm text-outline">
              <th className="py-3.5 px-5 font-medium">Date</th>
              <th className="py-3.5 px-4 font-medium">Station</th>
              <th className="py-3.5 px-4 font-medium">Odometer</th>
              <th className="py-3.5 px-4 font-medium">Quantity</th>
              <th className="py-3.5 px-4 font-medium">Rate</th>
              <th className="py-3.5 px-4 font-medium">Type</th>
              <th className="py-3.5 px-4 font-medium">Efficiency</th>
              <th className="py-3.5 px-5 font-medium text-right">Total</th>
              <th className="py-3.5 px-4 font-medium text-right">Action</th>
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
              stats.rows.map((l) => (
                <tr key={l.id} className="hover:bg-surface-container-high/50">
                  <td className="py-3.5 px-5 font-mono text-mono-sm text-on-surface-variant">{l.date}</td>
                  <td className="py-3.5 px-4 text-on-surface font-medium">{l.station}</td>
                  <td className="py-3.5 px-4 font-mono text-mono-sm text-on-surface-variant tabular-nums">
                    {l.odometer.toLocaleString()} {distUnit}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-mono-sm text-on-surface tabular-nums">
                    {l.quantity.toFixed(1)} {qtyUnit}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-mono-sm text-on-surface-variant tabular-nums">
                    {sym}{l.pricePerUnit.toFixed(2)}
                  </td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-label-sm ${
                        l.fullTank ? 'bg-success/15 text-success' : 'bg-warning/15 text-warning'
                      }`}
                    >
                      {l.fullTank ? (isEV ? 'Full Charge' : 'Full Tank') : 'Partial'}
                    </span>
                  </td>
                  <td
                    className={`py-3.5 px-4 font-mono text-mono-sm ${
                      l.computedEfficiency ? 'text-primary' : 'text-outline'
                    }`}
                  >
                    {l.efficiencyLabel}
                  </td>
                  <td className="py-3.5 px-5 font-mono text-mono-md text-on-surface text-right tabular-nums">
                    {formatCurrency(l.totalCost, sym)}
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => deleteFuelLog(l.id)}
                      aria-label="Delete fuel log"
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
      </section>
    </>
  );
};
