import React from 'react';
import { Check, Cloud, CloudOff, Loader2, RefreshCw } from 'lucide-react';
import { useMotoTrack } from '../store/MotoTrackContext';

interface SyncStatusBadgeProps {
  onClick?: () => void;
}

export const SyncStatusBadge: React.FC<SyncStatusBadgeProps> = ({ onClick }) => {
  const { syncStatus } = useMotoTrack();

  let icon = <Cloud className="w-3.5 h-3.5 shrink-0" />;
  let tone = 'bg-surface-container-high text-on-surface-variant border-border';

  switch (syncStatus.state) {
    case 'synced':
      icon = <Check className="w-3.5 h-3.5 shrink-0" />;
      tone = 'bg-success/12 text-success border-success/30';
      break;
    case 'syncing':
    case 'setting_up':
      icon = <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin" />;
      tone = 'bg-primary-container/15 text-primary border-primary-container/35';
      break;
    case 'pending':
      icon = <RefreshCw className="w-3.5 h-3.5 shrink-0" />;
      tone = 'bg-warning/15 text-warning border-warning/35';
      break;
    case 'offline':
      icon = <CloudOff className="w-3.5 h-3.5 shrink-0" />;
      tone = 'bg-surface-container-high text-outline border-border';
      break;
    case 'error':
      icon = <RefreshCw className="w-3.5 h-3.5 shrink-0" />;
      tone = 'bg-warning/15 text-warning border-warning/40';
      break;
    case 'local':
    default:
      icon = <Cloud className="w-3.5 h-3.5 shrink-0" />;
      tone = 'bg-surface-container-high text-on-surface-variant border-border';
      break;
  }

  return (
    <button
      type="button"
      onClick={onClick}
      title={syncStatus.label}
      aria-label={syncStatus.label}
      className={`inline-flex items-center justify-center gap-1.5 h-8 sm:h-9 w-8 sm:w-auto sm:px-2.5 rounded-lg border text-[11px] font-medium transition-colors shrink-0 hover:opacity-90 ${tone}`}
    >
      {icon}
      <span className="hidden md:inline whitespace-nowrap">{syncStatus.label}</span>
    </button>
  );
};
