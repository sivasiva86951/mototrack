import React, { useMemo, useState } from 'react';
import { ArrowDownUp } from 'lucide-react';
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

const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function formatReadableDate(iso: string): string {
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  const monthIdx = Number(parts[1]) - 1;
  const day = parts[2].padStart(2, '0');
  const month = MONTH_SHORT[monthIdx] || parts[1];
  return `${day} ${month} ${parts[0]}`;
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
      const dateCmp = a.date.localeCompare(b.date);
      const cmp =
        dateCmp !== 0
          ? dateCmp
          : a.type === 'milestone' && b.type !== 'milestone'
            ? -1
            : b.type === 'milestone' && a.type !== 'milestone'
              ? 1
              : a.odometer - b.odometer;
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

  // Show ALL events on a single page in tight rows of 5 for the serpentine roadmap
  const snakeRows = useMemo(() => {
    const chunkSize = 5;
    const rows: Array<{
      rowIdx: number;
      isOdd: boolean;
      items: TimelineEvent[];
    }> = [];
    for (let i = 0; i < visible.length; i += chunkSize) {
      const rowIdx = Math.floor(i / chunkSize);
      rows.push({
        rowIdx,
        isOdd: rowIdx % 2 === 1,
        items: visible.slice(i, i + chunkSize),
      });
    }
    return rows;
  }, [visible]);

  return (
    <div className="w-full h-full min-h-0 flex flex-col gap-2 overflow-hidden">
      <div className="shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
        <div className="min-w-0">
          <span className="font-label text-label-sm text-primary uppercase tracking-wider font-medium">
            Since {formatReadableDate(activeVehicle.purchaseDate)} · {visible.length}{' '}
            {visible.length === 1 ? 'event' : 'events'}
          </span>
          <h1 className="font-headline text-headline-lg font-bold text-on-surface leading-tight">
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
              className={`px-2 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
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
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium bg-surface-container-high text-on-surface-variant border border-border hover:text-on-surface cursor-pointer"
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
        <section className="flex-1 min-h-0 overflow-y-auto overscroll-contain rounded-xl bg-card border border-border px-2 py-2.5 sm:px-3 sm:py-3">
          {/* Desktop & Tablet Compact Serpentine Roadmap (>= md, all events on one page) */}
          <div className="hidden md:flex flex-col gap-4">
            {snakeRows.map((row, rIdx) => {
              const hasNextRow = rIdx < snakeRows.length - 1;
              const hasPrevRow = rIdx > 0;
              const slots: Array<{ event: TimelineEvent | null; seqIdx: number }> = row.isOdd
                ? [
                    ...Array.from({ length: 5 - row.items.length }, () => ({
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
                    ...Array.from({ length: 5 - row.items.length }, () => ({
                      event: null,
                      seqIdx: -1,
                    })),
                  ];

              return (
                <div key={row.rowIdx} className="mt-snake-row">
                  {hasNextRow && !row.isOdd && (
                    <span aria-hidden="true" className="mt-snake-uturn-right" />
                  )}
                  {hasNextRow && row.isOdd && (
                    <span aria-hidden="true" className="mt-snake-uturn-left" />
                  )}

                  <div className="grid grid-cols-5 gap-3 items-stretch">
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

                          {/* Readable Date above node circle (fixed slot, never overlaps ring) */}
                          <div className="mt-snake-date-slot">
                            <span className="mt-snake-date" title={ev.date}>
                              {formatReadableDate(ev.date)}
                            </span>
                          </div>

                          {/* Ring dot node marker */}
                          <div className="flex items-center justify-center w-full">
                            <span className="mt-snake-circle" title={`${ev.title} · ${formatReadableDate(ev.date)}`}>
                              <span className="mt-snake-circle-inner" />
                            </span>
                          </div>

                          {/* Compact vertical stem */}
                          <span aria-hidden="true" className="mt-snake-stem" />

                          {/* Theme-matched compact event card with top type pill */}
                          <div className="mt-snake-card flex flex-col gap-1 min-w-0 flex-1 justify-between">
                            <div>
                              <div className="flex items-center justify-between gap-1 mb-0.5">
                                <span className="mt-snake-pill">{TYPE_LABEL[ev.type]}</span>
                                {ev.amount > 0 && (
                                  <span className="font-mono text-[10.5px] font-bold text-on-surface tabular-nums shrink-0">
                                    {formatCurrency(ev.amount, sym)}
                                  </span>
                                )}
                              </div>
                              <h2 className="font-headline text-[11.5px] font-semibold text-on-surface line-clamp-1 leading-snug">
                                {ev.title}
                              </h2>
                              {ev.description && (
                                <p className="text-[10px] text-muted-foreground line-clamp-1">
                                  {ev.description}
                                </p>
                              )}
                            </div>
                            {ev.type !== 'accessory' && ev.odometer > 0 && (
                              <div className="pt-0.5 border-t border-border/50 text-[10px] font-mono text-outline tabular-nums flex items-center justify-between gap-1">
                                <span>
                                  {ev.odometer.toLocaleString()} {distUnit}
                                </span>
                              </div>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Mobile Vertical Node Rail (< md, all events on one scrollable page) */}
          <div className="md:hidden flex flex-col gap-2">
            {visible.map((ev, idx) => {
              const isLast = idx === visible.length - 1;
              return (
                <article
                  key={ev.id}
                  data-event-type={ev.type}
                  className="mt-snake-node flex items-stretch gap-2.5 min-w-0"
                >
                  <div className="flex flex-col items-center shrink-0 pt-0.5">
                    <span className="mt-snake-circle">
                      <span className="mt-snake-circle-inner" />
                    </span>
                    {!isLast && <span aria-hidden="true" className="mt-snake-mobile-line" />}
                  </div>
                  <div className="flex-1 min-w-0 pb-0.5">
                    <div className="flex items-center gap-1.5 mb-1">
                      <span className="mt-snake-date">{formatReadableDate(ev.date)}</span>
                      <span className="mt-snake-pill">{TYPE_LABEL[ev.type]}</span>
                      {ev.amount > 0 && (
                        <span className="font-mono text-[11px] font-bold text-on-surface tabular-nums ml-auto">
                          {formatCurrency(ev.amount, sym)}
                        </span>
                      )}
                    </div>
                    <div className="mt-snake-card flex flex-col gap-0.5">
                      <h2 className="font-headline text-xs font-semibold text-on-surface truncate">
                        {ev.title}
                      </h2>
                      <p className="text-[10.5px] text-muted-foreground font-mono truncate">
                        {ev.type !== 'accessory' && ev.odometer > 0
                          ? `${ev.odometer.toLocaleString()} ${distUnit}${ev.description ? ' · ' : ''}`
                          : ''}
                        {ev.description || ''}
                      </p>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
