import React, { useMemo, useState } from 'react';
import { Bike, Flag, Fuel, Gauge, Shield, Wrench } from 'lucide-react';
import { Badge } from '../components/ui/badge';
import { Pagination, usePagination } from '../components/ui/pagination';
import { useActiveVehicle } from '../store/MotoTrackContext';
import type { TimelineEvent } from '../types';
import { buildTimelineEvents, formatCurrency } from '../utils/calculations';

const TYPE_META: Record<
  TimelineEvent['type'],
  { label: string; icon: React.FC<{ className?: string }>; badge: 'default' | 'secondary' | 'success' | 'warning' }
> = {
  milestone: { label: 'Milestone', icon: Flag, badge: 'default' },
  fuel: { label: 'Fuel', icon: Fuel, badge: 'warning' },
  service: { label: 'Service', icon: Wrench, badge: 'success' },
  accessory: { label: 'Gear', icon: Shield, badge: 'secondary' },
  odometer: { label: 'Odometer', icon: Gauge, badge: 'secondary' },
  ride: { label: 'Ride', icon: Bike, badge: 'default' },
};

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
  const pagination = usePagination(visible, 12, `${activeVehicle.id}_${filter}`);

  return (
    <div className="w-full h-full min-h-0 flex flex-col gap-2.5 overflow-hidden">
      <div className="shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <span className="font-label text-label-sm text-primary uppercase tracking-wider font-medium">
            Chronological History · Since {activeVehicle.purchaseDate}
          </span>
          <h1 className="font-headline text-headline-lg font-bold text-on-surface">
            Ownership Timeline
          </h1>
        </div>
        <div className="flex flex-wrap gap-1">
          {(
            [
              { id: 'all', label: 'All' },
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
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                filter === btn.id
                  ? 'bg-primary-container text-white'
                  : 'bg-surface-container-high text-on-surface-variant border border-border hover:text-on-surface'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="rounded-lg bg-card border border-border p-6 text-center text-xs text-muted-foreground">
          No timeline events for this filter yet.
        </div>
      ) : (
        <section className="flex-1 min-h-0 overflow-y-auto overscroll-contain rounded-lg bg-card border border-border divide-y divide-border/70">
          {pagination.pageItems.map((e) => {
            const meta = TYPE_META[e.type] || TYPE_META.milestone;
            const Icon = meta.icon;
            return (
              <article
                key={e.id}
                className="px-3 py-2 flex items-center gap-2.5 hover:bg-surface-container-high/40 transition-colors"
              >
                <span className="w-7 h-7 rounded-md bg-surface-container-lowest border border-border flex items-center justify-center shrink-0 text-primary">
                  <Icon className="w-3.5 h-3.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-headline text-xs font-semibold text-on-surface truncate">
                        {e.title}
                      </span>
                      <Badge variant={meta.badge} className="hidden sm:inline-flex">
                        {meta.label}
                      </Badge>
                    </div>
                    <span className="font-mono text-xs font-semibold text-on-surface tabular-nums shrink-0">
                      {e.amount > 0 ? formatCurrency(e.amount, sym) : '—'}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                    <span className="font-mono text-primary/90">{e.date}</span> ·{' '}
                    <span className="font-mono">{e.odometer.toLocaleString()} {distUnit}</span>
                    {e.description ? ` · ${e.description}` : ''}
                  </p>
                </div>
              </article>
            );
          })}
        </section>
      )}

      <Pagination
        page={pagination.page}
        pageSize={pagination.pageSize}
        totalItems={pagination.totalItems}
        totalPages={pagination.totalPages}
        startIndex={pagination.startIndex}
        endIndex={pagination.endIndex}
        pageSizeOptions={[12, 24, 50]}
        onPageChange={pagination.setPage}
        onPageSizeChange={pagination.setPageSize}
        itemLabel="events"
        className="rounded-lg border border-border"
      />
    </div>
  );
};
