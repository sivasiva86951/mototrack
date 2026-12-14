import React, { useMemo, useState } from 'react';
import { useActiveVehicle } from '../store/AutoTrackContext';
import { buildTimelineEvents, formatCurrency } from '../utils/calculations';

export const TimelinePage: React.FC = () => {
  const {
    currentUser,
    activeVehicle,
    vehicleFuelLogs,
    vehicleOdometerLogs,
    vehicleMaintenanceLogs,
    vehicleAccessories,
    vehicleCustomEvents,
  } = useActiveVehicle();

  const [filter, setFilter] = useState<'all' | 'milestone' | 'service' | 'ride' | 'fuel' | 'accessory'>('all');
  const sym = currentUser.currencySymbol;
  const distUnit = currentUser.distanceUnit;

  const events = useMemo(
    () =>
      buildTimelineEvents(
        activeVehicle,
        vehicleFuelLogs,
        vehicleMaintenanceLogs,
        vehicleAccessories,
        vehicleCustomEvents,
        vehicleOdometerLogs
      ),
    [activeVehicle, vehicleFuelLogs, vehicleMaintenanceLogs, vehicleAccessories, vehicleCustomEvents, vehicleOdometerLogs]
  );

  const visible = events.filter((e) => filter === 'all' || e.type === filter);

  return (
    <div className="w-full flex flex-col gap-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="font-label text-label-sm text-primary uppercase tracking-wider font-medium">
            Chronological History · Since {activeVehicle.purchaseDate}
          </span>
          <h1 className="font-headline text-headline-lg font-bold text-on-surface">Ownership Timeline</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'all', label: 'All Events' },
              { id: 'milestone', label: 'Milestones' },
              { id: 'service', label: 'Service' },
              { id: 'accessory', label: 'Gear' },
              { id: 'fuel', label: activeVehicle.fuelType === 'Electric' ? 'Charging' : 'Fuel' },
            ] as const
          ).map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => setFilter(btn.id)}
              className={`px-3.5 py-1.5 rounded-full text-label-sm font-medium transition-colors ${
                filter === btn.id
                  ? 'bg-primary-container text-surface-container-lowest'
                  : 'bg-surface-container-high text-on-surface-variant border border-outline-variant/50'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="rounded-2xl bg-surface-container/80 border border-outline-variant/40 p-8 text-center text-outline">
          No timeline events for this filter yet.
        </div>
      ) : (
        <section className="relative pl-6 border-l border-outline-variant/60 flex flex-col gap-5">
          {visible.map((e) => (
            <article
              key={e.id}
              className="relative rounded-2xl bg-surface-container/80 backdrop-blur-md border border-outline-variant/40 p-5 flex flex-col gap-2"
            >
              <span
                aria-hidden="true"
                className="absolute -left-[31px] top-6 w-3.5 h-3.5 rounded-full bg-primary-container border-2 border-surface"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-mono-sm text-primary">
                  {e.date} · {e.odometer.toLocaleString()} {distUnit}
                </span>
                <span className="font-mono text-mono-md text-on-surface tabular-nums">
                  {formatCurrency(e.amount, sym)}
                </span>
              </div>
              <h2 className="font-headline text-title-md font-semibold text-on-surface">{e.title}</h2>
              <p className="text-body-sm text-on-surface-variant">{e.description}</p>
            </article>
          ))}
        </section>
      )}
    </div>
  );
};
