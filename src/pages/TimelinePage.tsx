import React, { useMemo, useState } from 'react';
import { ArrowDownUp } from 'lucide-react';
import { Pagination, usePagination } from '../components/ui/pagination';
import { useActiveVehicle } from '../store/MotoTrackContext';
import type { TimelineEvent } from '../types';
import { buildTimelineEvents, formatCurrency } from '../utils/calculations';

const TYPE_LABEL: Record<TimelineEvent['type'], string> = {
  milestone: 'Milestone',
  fuel: 'Fuel',
  service: 'Service',
  accessory: 'Gear',
  odometer: 'Odometer',
  ride: 'Ride',
};

function formatShortDate(iso: string): string {
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${Number(parts[1])}.${Number(parts[2])}`;
}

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
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const sym = currentUser.currencySymbol;
  const distUnit = currentUser.distanceUnit;

  const events = useMemo(() => {
    const raw = buildTimelineEvents(
      activeVehicle,
      vehicleFuelLogs,
      vehicleMaintenanceLogs,
      vehicleAccessories,
      vehicleCustomEvents,
      vehicleOdometerLogs
    );
    return [...raw].sort((a, b) => {
      const cmp = a.date.localeCompare(b.date) || a.odometer - b.odometer;
      return sortOrder === 'asc' ? cmp : -cmp;
    });
  }, [
    activeVehicle,
    vehicleFuelLogs,
    vehicleMaintenanceLogs,
    vehicleAccessories,
    vehicleCustomEvents,
    vehicleOdometerLogs,
    sortOrder,
  ]);

  const visible = events.filter((e) => filter === 'all' || e.type === filter);
  const pagination = usePagination(visible, 12, `${activeVehicle.id}_${filter}_${sortOrder}`);

  // Group paginated events into rows of 4 for the serpentine S-curve layout
  const snakeRows = useMemo(() => {
    const rows: Array<{
      rowIdx: number;
      isOdd: boolean;
      items: TimelineEvent[];
    }> = [];
    const chunkSize = 4;
    for (let i = 0; i < pagination.pageItems.length; i += chunkSize) {
      const rowIdx = Math.floor(i / chunkSize);
      rows.push({
        rowIdx,
        isOdd: rowIdx % 2 === 1,
        items: pagination.pageItems.slice(i, i + chunkSize),
      });
    }
    return rows;
  }, [pagination.pageItems]);

  return (
    <div className="w-full h-full min-h-0 flex flex-col gap-2.5 overflow-hidden">
      <div className="shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <span className="font-label text-label-sm text-primary uppercase tracking-wider font-medium">
            Chronological Journey · Since {activeVehicle.purchaseDate}
          </span>
          <h1 className="font-headline text-headline-lg font-bold text-on-surface">
            Ownership Timeline
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-1">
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
          <button
            type="button"
            onClick={() => setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-surface-container-high text-on-surface-variant border border-border hover:text-on-surface cursor-pointer"
            title="Toggle timeline order"
          >
            <ArrowDownUp className="w-3 h-3" />
            {sortOrder === 'asc' ? 'Oldest → Latest' : 'Latest → Oldest'}
          </button>
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="flex-1 rounded-lg bg-card border border-border p-6 text-center text-xs text-muted-foreground flex items-center justify-center">
          No timeline events for this filter yet.
        </div>
      ) : (
        <section className="flex-1 min-h-0 overflow-y-auto overscroll-contain rounded-xl bg-card border border-border px-3 py-5 sm:px-5 md:pt-8 md:pb-6">
          {/* Desktop & Tablet Serpentine Roadmap (>= md) */}
          <div className="hidden md:flex flex-col gap-9">
            {snakeRows.map((row, rIdx) => {
              const hasNextRow = rIdx < snakeRows.length - 1;
              const hasPrevRow = rIdx > 0;
              // Build 4 visual column slots:
              // Even rows (L → R): [0, 1, 2, 3]
              // Odd rows  (R → L): reverse visually and right-align trailing items
              const slots: Array<{ event: TimelineEvent | null; seqIdx: number }> = row.isOdd
                ? [
                    ...Array.from({ length: 4 - row.items.length }, () => ({
                      event: null,
                      seqIdx: -1,
                    })),
                    ...[...row.items].reverse().map((ev, revIdx) => ({
                      event: ev,
                      seqIdx: row.items.length - 1 - revIdx,
                    })),
                  ]
                : [
                    ...row.items.map((ev, idx) => ({ event: ev, seqIdx: idx })),
                    ...Array.from({ length: 4 - row.items.length }, () => ({
                      event: null,
                      seqIdx: -1,
                    })),
                  ];

              return (
                <div key={row.rowIdx} className="mt-snake-row">
                  {/* Curved U-turn connector from end of this row down to start of next row */}
                  {hasNextRow && !row.isOdd && (
                    <span aria-hidden="true" className="mt-snake-uturn-right" />
                  )}
                  {hasNextRow && row.isOdd && (
                    <span aria-hidden="true" className="mt-snake-uturn-left" />
                  )}

                  <div className="grid grid-cols-4 gap-4 items-stretch">
                    {slots.map((slot, colIdx) => {
                      if (!slot.event) {
                        return <div key={`empty_${row.rowIdx}_${colIdx}`} />;
                      }
                      const ev = slot.event;
                      const isLastInRow = slot.seqIdx === row.items.length - 1;
                      const isFirstInRow = slot.seqIdx === 0;
                      const showRightLink = !row.isOdd && !isLastInRow;
                      const showLeftLink = row.isOdd && !isLastInRow;
                      const showRightOutArm = !row.isOdd && isLastInRow && hasNextRow;
                      const showRightInArm = row.isOdd && isFirstInRow && hasPrevRow;
                      const showLeftOutArm = row.isOdd && isLastInRow && hasNextRow;
                      const showLeftInArm = !row.isOdd && isFirstInRow && hasPrevRow;

                      return (
                        <article
                          key={ev.id}
                          data-event-type={ev.type}
                          className="mt-snake-node relative flex flex-col items-center min-w-0"
                        >
                          {/* Horizontal arrow links between consecutive nodes */}
                          {showRightLink && (
                            <span aria-hidden="true" className="mt-snake-link-right" />
                          )}
                          {showLeftLink && (
                            <span aria-hidden="true" className="mt-snake-link-left" />
                          )}
                          {showRightOutArm && (
                            <span aria-hidden="true" className="mt-snake-arm-right" />
                          )}
                          {showRightInArm && (
                            <span aria-hidden="true" className="mt-snake-arm-right-in" />
                          )}
                          {showLeftOutArm && (
                            <span aria-hidden="true" className="mt-snake-arm-left" />
                          )}
                          {showLeftInArm && (
                            <span aria-hidden="true" className="mt-snake-arm-left-in" />
                          )}

                          {/* Node ring circle + short date label */}
                          <div className="relative flex items-center justify-center w-full">
                            <span className="mt-snake-circle" title={ev.date}>
                              <span className="mt-snake-circle-inner" />
                            </span>
                            <span
                              className="mt-snake-date absolute -top-5 left-1/2 translate-x-3"
                              title={ev.date}
                            >
                              {formatShortDate(ev.date)}
                            </span>
                          </div>

                          {/* Colored vertical stem + optional pill badge */}
                          <div className="relative flex flex-col items-center w-full">
                            <span aria-hidden="true" className="mt-snake-stem" />
                            <span className="mt-snake-pill absolute top-1.5 left-1/2 translate-x-2.5">
                              {TYPE_LABEL[ev.type]}
                            </span>
                          </div>

                          {/* Rounded accent-bordered event card */}
                          <div className="mt-snake-card flex flex-col gap-1 min-w-0 flex-1 justify-between">
                            <div>
                              <h2 className="font-headline text-xs font-semibold text-on-surface line-clamp-2 leading-snug">
                                {ev.title}
                              </h2>
                              {ev.description && (
                                <p className="text-[11px] text-muted-foreground line-clamp-1 mt-0.5">
                                  {ev.description}
                                </p>
                              )}
                            </div>
                            <div className="flex items-center justify-between gap-1 pt-1 border-t border-border/50 text-[10px] font-mono tabular-nums">
                              <span className="text-outline">
                                {ev.odometer.toLocaleString()} {distUnit}
                              </span>
                              <span className="font-semibold text-on-surface">
                                {ev.amount > 0 ? formatCurrency(ev.amount, sym) : ev.date}
                              </span>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Mobile Vertical Node Rail (< md) */}
          <div className="md:hidden flex flex-col gap-3">
            {pagination.pageItems.map((ev, idx) => {
              const isLast = idx === pagination.pageItems.length - 1;
              return (
                <article
                  key={ev.id}
                  data-event-type={ev.type}
                  className="mt-snake-node flex items-stretch gap-3 min-w-0"
                >
                  <div className="flex flex-col items-center shrink-0">
                    <span className="mt-snake-circle">
                      <span className="mt-snake-circle-inner" />
                    </span>
                    {!isLast && <span aria-hidden="true" className="mt-snake-mobile-line" />}
                  </div>
                  <div className="flex-1 min-w-0 pb-1">
                    <div className="flex items-center gap-2 mb-1.5">
                      <span className="mt-snake-date">{formatShortDate(ev.date)}</span>
                      <span className="mt-snake-pill">{TYPE_LABEL[ev.type]}</span>
                      <span className="font-mono text-[10px] text-outline ml-auto tabular-nums">
                        {ev.date}
                      </span>
                    </div>
                    <div className="mt-snake-card flex flex-col gap-1">
                      <div className="flex items-start justify-between gap-2">
                        <h2 className="font-headline text-xs font-semibold text-on-surface leading-snug">
                          {ev.title}
                        </h2>
                        {ev.amount > 0 && (
                          <span className="font-mono text-xs font-semibold text-on-surface tabular-nums shrink-0">
                            {formatCurrency(ev.amount, sym)}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-muted-foreground font-mono truncate">
                        {ev.odometer.toLocaleString()} {distUnit}
                        {ev.description ? ` · ${ev.description}` : ''}
                      </p>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      <Pagination
        page={pagination.page}
        pageSize={pagination.pageSize}
        totalItems={pagination.totalItems}
        totalPages={pagination.totalPages}
        startIndex={pagination.startIndex}
        endIndex={pagination.endIndex}
        pageSizeOptions={[12, 24, 48]}
        onPageChange={pagination.setPage}
        onPageSizeChange={pagination.setPageSize}
        itemLabel="events"
        className="rounded-lg border border-border"
      />
    </div>
  );
};
