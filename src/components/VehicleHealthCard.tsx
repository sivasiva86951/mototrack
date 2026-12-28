import React from 'react';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Clock,
  ShieldAlert,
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
  { badge: string; bar: string; icon: React.ReactNode }
> = {
  healthy: {
    badge: 'bg-success/15 text-success',
    bar: 'bg-success',
    icon: <CheckCircle2 className="w-3.5 h-3.5 text-success shrink-0" />,
  },
  attention: {
    badge: 'bg-secondary/15 text-secondary',
    bar: 'bg-secondary',
    icon: <Clock className="w-3.5 h-3.5 text-secondary shrink-0" />,
  },
  due_soon: {
    badge: 'bg-warning/15 text-warning',
    bar: 'bg-warning',
    icon: <AlertCircle className="w-3.5 h-3.5 text-warning shrink-0" />,
  },
  overdue: {
    badge: 'bg-error-container/40 text-error',
    bar: 'bg-error',
    icon: <ShieldAlert className="w-3.5 h-3.5 text-error shrink-0" />,
  },
};

export const VehicleHealthCard: React.FC<VehicleHealthCardProps> = ({
  items,
  distanceUnit,
  compact = false,
  onSelectComponent,
  onViewAll,
}) => {
  const healthyCount = items.filter((i) => i.status === 'healthy').length;
  const attentionCount = items.filter((i) => i.status !== 'healthy').length;

  return (
    <section className="rounded-xl bg-card border border-border p-3 flex flex-col gap-2.5">
      <header className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Activity className="w-4 h-4 text-primary shrink-0" />
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-on-surface leading-tight truncate">
              Vehicle Health Overview
            </h2>
            <p className="text-[10px] text-muted-foreground truncate">
              {healthyCount} healthy
              {attentionCount > 0 ? ` · ${attentionCount} need attention` : ' · All components on track'}
            </p>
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

      <div
        className={`grid gap-2 ${
          compact ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
        }`}
      >
        {items.map((item) => {
          const st = STATUS_STYLE[item.status];
          const remainingLabel =
            item.remainingKm < 0
              ? `Overdue by ${Math.abs(item.remainingKm).toLocaleString()} ${distanceUnit}`
              : `${item.remainingKm.toLocaleString()} ${distanceUnit} left`;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectComponent?.(item)}
              className="text-left rounded-lg bg-surface-container-low border border-border/80 p-2.5 flex flex-col gap-1.5 hover:border-primary/40 transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-xs font-medium text-on-surface truncate">{item.name}</span>
                {st.icon}
              </div>

              <div className="w-full h-1.5 rounded-full bg-surface-container-lowest overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${st.bar}`}
                  style={{ width: `${Math.max(4, item.progressPct)}%` }}
                />
              </div>

              <div className="flex items-center justify-between gap-1 text-[10px]">
                <span className={`px-1.5 py-0.5 rounded font-medium ${st.badge} truncate`}>
                  {item.statusLabel}
                </span>
                <span className="font-mono text-outline tabular-nums truncate">
                  {remainingLabel}
                </span>
              </div>
              {!compact && (
                <p className="text-[10px] text-outline truncate">
                  {item.lastDoneDate
                    ? `Last: ${item.lastDoneDate} (${item.lastDoneOdo.toLocaleString()} ${distanceUnit})`
                    : `Every ${item.intervalKm.toLocaleString()} ${distanceUnit}`}
                </p>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
};
