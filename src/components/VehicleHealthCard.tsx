import React, { useId } from 'react';
import {
  BatteryCharging,
  ChevronRight,
  CircleDot,
  Disc3,
  Droplets,
  Gauge,
  Link2,
  Wind,
  Wrench,
  Zap,
} from 'lucide-react';
import type { HealthStatus, VehicleHealthItem } from '../utils/vehicleHealth';

interface VehicleHealthCardProps {
  items: VehicleHealthItem[];
  distanceUnit: string;
  compact?: boolean;
  onSelectComponent?: (item: VehicleHealthItem) => void;
  onViewAll?: () => void;
}

const STATUS_STYLE: Record<
  HealthStatus,
  {
    color: string;
    trackGlow: string;
    badge: string;
    borderHover: string;
    dot: string;
  }
> = {
  healthy: {
    color: '#10b981',
    trackGlow: 'rgba(16, 185, 129, 0.35)',
    badge: 'bg-success/15 text-success',
    borderHover: 'hover:border-success/50',
    dot: 'bg-success',
  },
  attention: {
    color: '#3b82f6',
    trackGlow: 'rgba(59, 130, 246, 0.35)',
    badge: 'bg-secondary/15 text-secondary',
    borderHover: 'hover:border-secondary/50',
    dot: 'bg-secondary',
  },
  due_soon: {
    color: '#f59e0b',
    trackGlow: 'rgba(245, 158, 11, 0.4)',
    badge: 'bg-warning/15 text-warning',
    borderHover: 'hover:border-warning/60',
    dot: 'bg-warning',
  },
  overdue: {
    color: '#ef4444',
    trackGlow: 'rgba(239, 68, 68, 0.45)',
    badge: 'bg-error-container/40 text-error',
    borderHover: 'hover:border-error/60',
    dot: 'bg-error',
  },
};

function getPartIcon(id: string) {
  const cls = 'w-3.5 h-3.5 shrink-0';
  switch (id) {
    case 'engine_oil':
      return <Droplets className={cls} />;
    case 'chain_lube':
      return <Link2 className={cls} />;
    case 'air_filter':
      return <Wind className={cls} />;
    case 'brake_pads':
      return <Disc3 className={cls} />;
    case 'tyres':
      return <CircleDot className={cls} />;
    case 'battery':
      return <BatteryCharging className={cls} />;
    case 'spark_plug':
      return <Zap className={cls} />;
    default:
      return <Wrench className={cls} />;
  }
}

interface SpeedometerGaugeProps {
  /** Remaining health percentage: 0 (overdue/empty) to 100 (fresh/full) */
  healthPct: number;
  status: HealthStatus;
  size?: 'master' | 'mini';
  centerLabel?: string;
}

const SpeedometerGauge: React.FC<SpeedometerGaugeProps> = ({
  healthPct,
  status,
  size = 'mini',
  centerLabel,
}) => {
  const uid = useId().replace(/:/g, '');
  const clamped = Math.max(0, Math.min(100, healthPct));
  const st = STATUS_STYLE[status];

  const isMaster = size === 'master';
  const cx = isMaster ? 52 : 60;
  const cy = isMaster ? 46 : 54;
  const r = isMaster ? 36 : 40;
  const strokeW = isMaster ? 7 : 6.5;

  // Semi-circle arc from left (180 deg) to right (0 deg)
  const startX = cx - r;
  const endX = cx + r;
  const arcPath = `M ${startX} ${cy} A ${r} ${r} 0 0 1 ${endX} ${cy}`;
  const semiCircumference = Math.PI * r;
  const activeLen = (clamped / 100) * semiCircumference;

  // Needle rotates from -90deg (left/empty) to +90deg (right/full)
  const needleAngle = -90 + (clamped / 100) * 180;

  // Radial tick marks along the outer perimeter
  const ticks = Array.from({ length: isMaster ? 11 : 9 }, (_, idx) => {
    const count = isMaster ? 10 : 8;
    const t = idx / count;
    const deg = 180 - t * 180;
    const rad = (deg * Math.PI) / 180;
    const isMajor = idx === 0 || idx === count / 2 || idx === count;
    const innerR = r + (isMaster ? 4 : 5);
    const outerR = innerR + (isMajor ? (isMaster ? 4.5 : 5.5) : 2.8);
    return {
      key: idx,
      isMajor,
      x1: cx + innerR * Math.cos(rad),
      y1: cy - innerR * Math.sin(rad),
      x2: cx + outerR * Math.cos(rad),
      y2: cy - outerR * Math.sin(rad),
    };
  });

  const viewBox = isMaster ? '0 0 104 66' : '0 0 120 70';
  const needleLen = r - (isMaster ? 7 : 8);

  return (
    <svg
      viewBox={viewBox}
      className={
        isMaster
          ? 'w-[86px] h-[54px] shrink-0 overflow-visible text-on-surface'
          : 'w-full max-w-[132px] h-auto mx-auto overflow-visible text-on-surface'
      }
      aria-hidden="true"
    >
      <defs>
        <filter id={`glow_${uid}`} x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="0" stdDeviation="2.2" floodColor={st.color} floodOpacity="0.45" />
        </filter>
        <linearGradient id={`zone_${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#ef4444" stopOpacity="0.22" />
          <stop offset="40%" stopColor="#f59e0b" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#10b981" stopOpacity="0.25" />
        </linearGradient>
      </defs>

      {/* Subtle tinted background zone band */}
      <path
        d={arcPath}
        fill="none"
        stroke={`url(#zone_${uid})`}
        strokeWidth={strokeW + 2}
        strokeLinecap="round"
      />

      {/* Base track */}
      <path
        d={arcPath}
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.14"
        strokeWidth={strokeW}
        strokeLinecap="round"
      />

      {/* Active remaining health arc */}
      <path
        d={arcPath}
        fill="none"
        stroke={st.color}
        strokeWidth={strokeW}
        strokeLinecap="round"
        strokeDasharray={`${activeLen} ${semiCircumference}`}
        filter={`url(#glow_${uid})`}
        className="mt-gauge-arc"
      />

      {/* Precision radial speedometer ticks */}
      {ticks.map((tk) => (
        <line
          key={tk.key}
          x1={tk.x1}
          y1={tk.y1}
          x2={tk.x2}
          y2={tk.y2}
          stroke="currentColor"
          strokeOpacity={tk.isMajor ? 0.5 : 0.22}
          strokeWidth={tk.isMajor ? 1.4 : 0.9}
          strokeLinecap="round"
        />
      ))}

      {/* 0 / 100 numeric scale labels */}
      {!isMaster && (
        <>
          <text
            x={startX}
            y={cy + 12.5}
            textAnchor="middle"
            className="mt-gauge-label-scale fill-error/85 font-mono tabular-nums"
          >
            0
          </text>
          <text
            x={endX}
            y={cy + 12.5}
            textAnchor="middle"
            className="mt-gauge-label-scale fill-success/90 font-mono tabular-nums"
          >
            100
          </text>
        </>
      )}

      {/* Tapered speedometer needle */}
      <g transform={`rotate(${needleAngle} ${cx} ${cy})`}>
        <polygon
          points={`${cx - 2.1},${cy} ${cx + 2.1},${cy} ${cx},${cy - needleLen}`}
          fill={st.color}
        />
      </g>

      {/* Center pivot hub */}
      <circle cx={cx} cy={cy} r={isMaster ? 4 : 4.6} fill={st.color} />
      <circle cx={cx} cy={cy} r={isMaster ? 1.7 : 2} className="fill-card" />

      {/* Digital readout cleanly below pivot hub (never overlaps needle) */}
      {isMaster && (
        <>
          <text
            x={startX}
            y={cy + 15.5}
            textAnchor="middle"
            className="mt-gauge-label-scale-sm fill-error/80 font-mono tabular-nums"
          >
            0
          </text>
          <text
            x={cx}
            y={cy + 16}
            textAnchor="middle"
            className="mt-gauge-center-label fill-foreground font-headline tabular-nums"
          >
            {centerLabel ?? `${clamped}%`}
          </text>
          <text
            x={endX}
            y={cy + 15.5}
            textAnchor="middle"
            className="mt-gauge-label-scale-sm fill-success/85 font-mono tabular-nums"
          >
            100
          </text>
        </>
      )}
    </svg>
  );
};

export const VehicleHealthCard: React.FC<VehicleHealthCardProps> = ({
  items,
  distanceUnit,
  compact = false,
  onSelectComponent,
  onViewAll,
}) => {
  const healthyCount = items.filter((i) => i.status === 'healthy').length;
  const dueSoonCount = items.filter((i) => i.status === 'due_soon' || i.status === 'attention').length;
  const overdueCount = items.filter((i) => i.status === 'overdue').length;

  const avgHealthPct =
    items.length > 0
      ? Math.round(
          items.reduce((sum, item) => sum + Math.max(0, 100 - item.progressPct), 0) /
            items.length
        )
      : 100;

  const overallStatus: HealthStatus =
    overdueCount > 0
      ? 'overdue'
      : dueSoonCount > 0 && avgHealthPct < 65
        ? 'due_soon'
        : dueSoonCount > 0
          ? 'attention'
          : 'healthy';

  return (
    <section className="rounded-xl bg-card border border-border p-3 flex flex-col gap-2.5">
      {/* Cockpit Header with Master Health Speedometer */}
      <header className="flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <SpeedometerGauge
            healthPct={avgHealthPct}
            status={overallStatus}
            size="master"
            centerLabel={`${avgHealthPct}%`}
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <Gauge className="w-3.5 h-3.5 text-primary shrink-0" />
              <h2 className="font-headline text-sm font-semibold text-on-surface leading-tight truncate">
                Vehicle Health Cluster
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 text-[10px] font-medium">
              <span className="inline-flex items-center gap-1 text-success">
                <span className="w-1.5 h-1.5 rounded-full bg-success" />
                {healthyCount} healthy
              </span>
              {dueSoonCount > 0 && (
                <span className="inline-flex items-center gap-1 text-warning">
                  <span className="w-1.5 h-1.5 rounded-full bg-warning" />
                  {dueSoonCount} watch
                </span>
              )}
              {overdueCount > 0 && (
                <span className="inline-flex items-center gap-1 text-error">
                  <span className="w-1.5 h-1.5 rounded-full bg-error" />
                  {overdueCount} overdue
                </span>
              )}
            </div>
          </div>
        </div>
        {onViewAll && (
          <button
            type="button"
            onClick={onViewAll}
            className="text-[11px] text-primary hover:underline font-medium inline-flex items-center gap-0.5 shrink-0"
          >
            Maintenance
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        )}
      </header>

      {/* Instrument Gauge Pods */}
      <div
        className={`grid gap-2 ${
          compact
            ? 'grid-cols-2 sm:grid-cols-4'
            : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4'
        }`}
      >
        {items.map((item) => {
          const st = STATUS_STYLE[item.status];
          const remainingPct = Math.max(0, Math.min(100, 100 - item.progressPct));
          const remainingLabel = `${Math.abs(item.remainingKm).toLocaleString()} ${distanceUnit}`;
          const isTimeOverdue = item.remainingDays !== null && item.remainingDays < 0;
          const isTimeSoon =
            item.remainingDays !== null && item.remainingDays >= 0 && item.remainingDays <= 7;
          const detailText =
            item.remainingKm < 0
              ? `Over ${remainingLabel}`
              : isTimeOverdue
                ? `${Math.abs(item.remainingDays!)}d over · ${remainingLabel} left`
                : isTimeSoon
                  ? `${item.remainingDays}d · ${remainingLabel} left`
                  : `${remainingLabel} left`;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectComponent?.(item)}
              className={`group text-left rounded-xl bg-surface-container-low/90 border border-border/80 ${st.borderHover} px-2.5 pt-2.5 pb-2 flex flex-col gap-1 transition-all hover:bg-surface-container hover:shadow-xs cursor-pointer min-w-0`}
            >
              {/* Part title + icon */}
              <div className="flex items-center justify-between gap-1 min-w-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-on-surface-variant group-hover:text-primary transition-colors shrink-0">
                    {getPartIcon(item.id)}
                  </span>
                  <span className="text-[11px] sm:text-xs font-semibold text-on-surface truncate">
                    {item.name}
                  </span>
                </div>
                <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${st.dot}`} />
              </div>

              {/* Mini Speedometer Gauge */}
              <div className="pt-1 pb-0.5 text-on-surface">
                <SpeedometerGauge healthPct={remainingPct} status={item.status} size="mini" />
              </div>

              {/* Digital cluster readout row */}
              <div className="flex items-center justify-between gap-1 border-t border-border/60 pt-1.5 mt-0.5 min-w-0">
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-medium leading-none truncate ${st.badge}`}
                >
                  {item.status === 'attention' ? 'Watch' : item.statusLabel}
                </span>
                <div className="text-right min-w-0">
                  <span className="font-mono text-[10px] sm:text-[11px] font-semibold text-on-surface tabular-nums block leading-tight truncate">
                    {remainingPct}%
                  </span>
                  <span
                    className={`font-mono text-[9.5px] tabular-nums block leading-tight truncate ${
                      item.remainingKm < 0 || isTimeOverdue ? 'text-error font-medium' : 'text-outline'
                    }`}
                    title={detailText}
                  >
                    {detailText}
                  </span>
                </div>
              </div>

              {!compact && (
                <p className="text-[10px] text-outline truncate pt-0.5">
                  {item.lastDoneDate
                    ? `Last: ${item.lastDoneDate} · ${item.lastDoneOdo.toLocaleString()} ${distanceUnit}`
                    : `Interval: ${item.intervalKm.toLocaleString()} ${distanceUnit}`}
                </p>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
};
