import React, { useMemo, useState } from 'react';
import {
  ArrowDownUp,
  Bike,
  Calendar,
  Flag,
  Fuel,
  Gauge,
  IndianRupee,
  Shield,
  Wrench,
} from 'lucide-react';
import { ModalWrapper } from '../components/QuickModals';
import { useActiveVehicle } from '../store/MotoTrackContext';
import type { TimelineEvent } from '../types';
import { buildTimelineEvents, formatCurrency } from '../utils/calculations';
import { diffDaysBetweenIso } from '../utils/maintenanceEngine';

const TYPE_META: Record<
  TimelineEvent['type'],
  { label: string; Icon: React.FC<{ className?: string }> }
> = {
  milestone: { label: 'Milestone', Icon: Flag },
  fuel: { label: 'Fuel', Icon: Fuel },
  service: { label: 'Service', Icon: Wrench },
  accessory: { label: 'Gear', Icon: Shield },
  odometer: { label: 'Odometer', Icon: Gauge },
  ride: { label: 'Ride', Icon: Bike },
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
  const [selected, setSelected] = useState<{ event: TimelineEvent; stepNum: number } | null>(null);
  const sym = currentUser.currencySymbol;
  const distUnit = currentUser.distanceUnit;
  const isEV = activeVehicle.fuelType === 'Electric';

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

  const counts = useMemo(() => {
    const map = { all: events.length, milestone: 0, service: 0, accessory: 0, fuel: 0, ride: 0, odometer: 0 };
    events.forEach((e) => {
      map[e.type] += 1;
    });
    return map;
  }, [events]);

  const visible = useMemo(
    () => events.filter((e) => filter === 'all' || e.type === filter),
    [events, filter]
  );

  const summaryStats = useMemo(() => {
    const fuelSpend = events.filter((e) => e.type === 'fuel').reduce((s, e) => s + e.amount, 0);
    const gearSpend = events.filter((e) => e.type === 'accessory').reduce((s, e) => s + e.amount, 0);
    const svcSpend = events.filter((e) => e.type === 'service').reduce((s, e) => s + e.amount, 0);
    const opsSpend = fuelSpend + gearSpend + svcSpend;
    const todayIso = new Date().toISOString().slice(0, 10);
    const daysOwned = activeVehicle.purchaseDate
      ? Math.max(0, diffDaysBetweenIso(activeVehicle.purchaseDate, todayIso) ?? 0)
      : 0;
    return { fuelSpend, gearSpend, svcSpend, opsSpend, daysOwned };
  }, [events, activeVehicle.purchaseDate]);

  // All events on a single page in tight rows of 5 for the serpentine roadmap
  const snakeRows = useMemo(() => {
    const chunkSize = 5;
    const rows: Array<{
      rowIdx: number;
      isOdd: boolean;
      items: Array<{ event: TimelineEvent; globalIdx: number }>;
    }> = [];
    for (let i = 0; i < visible.length; i += chunkSize) {
      const rowIdx = Math.floor(i / chunkSize);
      rows.push({
        rowIdx,
        isOdd: rowIdx % 2 === 1,
        items: visible.slice(i, i + chunkSize).map((event, localIdx) => ({
          event,
          globalIdx: i + localIdx,
        })),
      });
    }
    return rows;
  }, [visible]);

  const filterButtons: Array<{
    id: 'all' | 'milestone' | 'service' | 'accessory' | 'fuel';
    label: string;
    count: number;
  }> = [
    { id: 'all', label: 'All', count: counts.all },
    { id: 'milestone', label: 'Milestones', count: counts.milestone },
    { id: 'fuel', label: isEV ? 'Charging' : 'Fuel', count: counts.fuel },
    { id: 'service', label: 'Service', count: counts.service },
    { id: 'accessory', label: 'Gear', count: counts.accessory },
  ];

  return (
    <div className="w-full h-full min-h-0 flex flex-col gap-2 overflow-hidden">
      {/* Compact Header + Interactive Filter Chips */}
      <div className="shrink-0 flex flex-col lg:flex-row lg:items-center justify-between gap-1.5">
        <div className="min-w-0">
          <span className="font-label text-label-sm text-primary uppercase tracking-wider font-medium">
            {activeVehicle.year} {activeVehicle.brand} {activeVehicle.model} · Since{' '}
            {formatReadableDate(activeVehicle.purchaseDate)}
          </span>
          <h1 className="font-headline text-headline-lg font-bold text-on-surface leading-tight">
            Ownership Timeline
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          {filterButtons.map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => setFilter(btn.id)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium transition-all cursor-pointer ${
                filter === btn.id
                  ? 'bg-primary-container text-white shadow-xs'
                  : 'bg-card text-on-surface-variant border border-border hover:border-primary/40 hover:text-on-surface'
              }`}
            >
              <span>{btn.label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[9.5px] font-mono leading-none tabular-nums ${
                  filter === btn.id
                    ? 'bg-white/20 text-white'
                    : 'bg-surface-container-high text-outline'
                }`}
              >
                {btn.count}
              </span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-card text-on-surface-variant border border-border hover:border-primary/40 hover:text-on-surface cursor-pointer"
            title="Toggle timeline order"
          >
            <ArrowDownUp className="w-3 h-3" />
            <span>{sortOrder === 'asc' ? 'Oldest → Latest' : 'Latest → Oldest'}</span>
          </button>
        </div>
      </div>

      {/* Compact Journey KPI Strip */}
      <section className="shrink-0 grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div className="mt-snake-summary-card">
          <div className="min-w-0">
            <span className="text-[10px] text-outline block truncate">Days Owned</span>
            <span className="font-headline text-sm font-bold text-on-surface tabular-nums">
              {summaryStats.daysOwned} days
            </span>
          </div>
          <Calendar className="w-4 h-4 text-primary shrink-0" />
        </div>
        <div className="mt-snake-summary-card">
          <div className="min-w-0">
            <span className="text-[10px] text-outline block truncate">
              {isEV ? 'Charging Logged' : 'Fuel Logged'}
            </span>
            <span className="font-headline text-sm font-bold text-on-surface tabular-nums">
              {formatCurrency(summaryStats.fuelSpend, sym)}
            </span>
          </div>
          <Fuel className="w-4 h-4 text-warning shrink-0" />
        </div>
        <div className="mt-snake-summary-card">
          <div className="min-w-0">
            <span className="text-[10px] text-outline block truncate">Gear &amp; Service</span>
            <span className="font-headline text-sm font-bold text-on-surface tabular-nums">
              {formatCurrency(summaryStats.gearSpend + summaryStats.svcSpend, sym)}
            </span>
          </div>
          <Shield className="w-4 h-4 text-secondary shrink-0" />
        </div>
        <div className="mt-snake-summary-card">
          <div className="min-w-0">
            <span className="text-[10px] text-outline block truncate">Journey Spend</span>
            <span className="font-headline text-sm font-bold text-primary tabular-nums">
              {formatCurrency(summaryStats.opsSpend, sym)}
            </span>
          </div>
          <IndianRupee className="w-4 h-4 text-primary shrink-0" />
        </div>
      </section>

      {visible.length === 0 ? (
        <div className="flex-1 rounded-xl bg-card border border-border p-6 text-center text-xs text-muted-foreground flex items-center justify-center">
          No timeline events for this filter yet.
        </div>
      ) : (
        <section className="mt-snake-canvas flex-1 min-h-0 overflow-y-auto overscroll-contain rounded-xl bg-card border border-border px-2 py-3 sm:px-3 sm:py-3.5">
          {/* Desktop & Tablet Modern Serpentine Roadmap (>= md, all events on one page) */}
          <div className="hidden md:flex flex-col gap-3.5">
            {snakeRows.map((row, rIdx) => {
              const hasNextRow = rIdx < snakeRows.length - 1;
              const hasPrevRow = rIdx > 0;
              const slots: Array<{
                entry: { event: TimelineEvent; globalIdx: number } | null;
                seqIdx: number;
              }> = row.isOdd
                ? [
                    ...Array.from({ length: 5 - row.items.length }, () => ({
                      entry: null,
                      seqIdx: -1,
                    })),
                    ...[...row.items].reverse().map((entry, revIdx) => ({
                      entry,
                      seqIdx: row.items.length - 1 - revIdx,
                    })),
                  ]
                : [
                    ...row.items.map((entry, idx) => ({ entry, seqIdx: idx })),
                    ...Array.from({ length: 5 - row.items.length }, () => ({
                      entry: null,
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
                      if (!slot.entry) {
                        return <div key={`empty_${row.rowIdx}_${colIdx}`} />;
                      }
                      const { event: ev, globalIdx } = slot.entry;
                      const meta = TYPE_META[ev.type] || TYPE_META.milestone;
                      const NodeIcon = meta.Icon;
                      const isFirstGlobal = globalIdx === 0;
                      const isLastGlobal = globalIdx === visible.length - 1;
                      const isLastInRow = slot.seqIdx === row.items.length - 1;
                      const isFirstInRow = slot.seqIdx === 0;
                      const showRightLink = !row.isOdd && !isLastInRow;
                      const showLeftLink = row.isOdd && !isLastInRow;
                      const showRightOutArm = !row.isOdd && isLastInRow && hasNextRow;
                      const showRightInArm = row.isOdd && isFirstInRow && hasPrevRow;
                      const showLeftOutArm = row.isOdd && isLastInRow && hasNextRow;
                      const showLeftInArm = !row.isOdd && isFirstInRow && hasPrevRow;
                      const endcapLabel =
                        sortOrder === 'asc'
                          ? isFirstGlobal
                            ? 'Start'
                            : isLastGlobal && visible.length > 1
                              ? 'Latest'
                              : null
                          : isFirstGlobal
                            ? 'Latest'
                            : isLastGlobal && visible.length > 1
                              ? 'Start'
                              : null;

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

                          {/* Fixed-height date pill + optional Start / Latest endcap */}
                          <div className="mt-snake-date-slot">
                            <span className="mt-snake-date" title={ev.date}>
                              {formatReadableDate(ev.date)}
                            </span>
                            {endcapLabel && (
                              <span className="mt-snake-endcap inline-flex items-center gap-1">
                                {endcapLabel === 'Latest' && <span className="mt-snake-pulse" />}
                                {endcapLabel}
                              </span>
                            )}
                          </div>

                          {/* Elevated gradient icon node marker */}
                          <div className="flex items-center justify-center w-full">
                            <span
                              className="mt-snake-circle"
                              title={`${ev.title} · ${formatReadableDate(ev.date)}`}
                            >
                              <NodeIcon className="w-3.5 h-3.5" />
                            </span>
                          </div>

                          {/* Gradient connector stem */}
                          <span aria-hidden="true" className="mt-snake-stem" />

                          {/* Interactive card — click to inspect full details */}
                          <button
                            type="button"
                            onClick={() => setSelected({ event: ev, stepNum: globalIdx + 1 })}
                            className="mt-snake-card flex flex-col gap-1 min-w-0 flex-1 justify-between"
                          >
                            <div className="w-full min-w-0">
                              <div className="flex items-center justify-between gap-1 mb-0.5">
                                <div className="flex items-center gap-1 min-w-0">
                                  <span className="mt-snake-pill">{meta.label}</span>
                                  <span className="mt-snake-step">#{globalIdx + 1}</span>
                                </div>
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
                              <div className="w-full pt-0.5 border-t border-border/50 text-[10px] font-mono text-outline tabular-nums flex items-center gap-1">
                                <Gauge className="w-2.5 h-2.5 shrink-0" />
                                <span>
                                  {ev.odometer.toLocaleString()} {distUnit}
                                </span>
                              </div>
                            )}
                          </button>
                        </article>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Mobile Modern Vertical Node Rail (< md) */}
          <div className="md:hidden flex flex-col gap-2">
            {visible.map((ev, idx) => {
              const meta = TYPE_META[ev.type] || TYPE_META.milestone;
              const NodeIcon = meta.Icon;
              const isLast = idx === visible.length - 1;
              return (
                <article
                  key={ev.id}
                  data-event-type={ev.type}
                  className="mt-snake-node flex items-stretch gap-2.5 min-w-0"
                >
                  <div className="flex flex-col items-center shrink-0 pt-0.5">
                    <span className="mt-snake-circle">
                      <NodeIcon className="w-3.5 h-3.5" />
                    </span>
                    {!isLast && <span aria-hidden="true" className="mt-snake-mobile-line" />}
                  </div>
                  <div className="flex-1 min-w-0 pb-0.5">
                    <div className="flex items-center gap-1.5 mb-1">
                      <span className="mt-snake-date">{formatReadableDate(ev.date)}</span>
                      <span className="mt-snake-pill">{meta.label}</span>
                      <span className="mt-snake-step">#{idx + 1}</span>
                      {ev.amount > 0 && (
                        <span className="font-mono text-[11px] font-bold text-on-surface tabular-nums ml-auto">
                          {formatCurrency(ev.amount, sym)}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelected({ event: ev, stepNum: idx + 1 })}
                      className="mt-snake-card flex flex-col gap-0.5"
                    >
                      <h2 className="font-headline text-xs font-semibold text-on-surface truncate">
                        {ev.title}
                      </h2>
                      <p className="text-[10.5px] text-muted-foreground font-mono truncate">
                        {ev.type !== 'accessory' && ev.odometer > 0
                          ? `${ev.odometer.toLocaleString()} ${distUnit}${ev.description ? ' · ' : ''}`
                          : ''}
                        {ev.description || ''}
                      </p>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Event Detail Modal (Click any node card to view full details) */}
      {selected && (
        <ModalWrapper
          title={selected.event.title}
          subtitle={`Event #${selected.stepNum} of ${visible.length} · ${formatReadableDate(selected.event.date)}`}
          onClose={() => setSelected(null)}
        >
          <div
            data-event-type={selected.event.type}
            className="mt-snake-node p-4 flex flex-col gap-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="mt-snake-pill-solid">
                {(() => {
                  const DetailIcon = (TYPE_META[selected.event.type] || TYPE_META.milestone).Icon;
                  return <DetailIcon className="w-3.5 h-3.5" />;
                })()}
                {(TYPE_META[selected.event.type] || TYPE_META.milestone).label}
              </span>
              {selected.event.amount > 0 && (
                <span className="font-headline text-lg font-bold text-on-surface tabular-nums">
                  {formatCurrency(selected.event.amount, sym)}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-lg bg-surface-container-low border border-border p-2.5">
                <span className="text-[10px] text-outline block">Date</span>
                <span className="font-mono font-semibold text-on-surface">
                  {formatReadableDate(selected.event.date)}
                </span>
              </div>
              {selected.event.type !== 'accessory' && selected.event.odometer > 0 && (
                <div className="rounded-lg bg-surface-container-low border border-border p-2.5">
                  <span className="text-[10px] text-outline block">Odometer Reading</span>
                  <span className="font-mono font-semibold text-on-surface tabular-nums">
                    {selected.event.odometer.toLocaleString()} {distUnit}
                  </span>
                </div>
              )}
            </div>

            {selected.event.description && (
              <div className="rounded-lg bg-surface-container-low border border-border p-2.5">
                <span className="text-[10px] text-outline block mb-0.5">Details</span>
                <p className="text-xs text-on-surface leading-relaxed">
                  {selected.event.description}
                </p>
              </div>
            )}
          </div>
        </ModalWrapper>
      )}
    </div>
  );
};
