import React, { useId } from 'react';

interface MotoTrackLogoProps {
  size?: number;
  showWordmark?: boolean;
  showTagline?: boolean;
  variant?: 'auto' | 'dark' | 'light';
  className?: string;
}

/**
 * MotoTrack brand emblem — crisp geometric "M" + speedometer arc
 * using unique SVG gradient IDs (useId) so multiple instances never clash.
 */
export const MotoTrackIcon: React.FC<{ size?: number; className?: string }> = ({
  size = 38,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const bgId = `mt_bg_${uid}`;
  const accentId = `mt_acc_${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="MotoTrack emblem"
    >
      <defs>
        <linearGradient id={bgId} x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1E293B" />
          <stop offset="55%" stopColor="#0F172A" />
          <stop offset="100%" stopColor="#090D16" />
        </linearGradient>
        <linearGradient id={accentId} x1="12" y1="16" x2="52" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF7A45" />
          <stop offset="100%" stopColor="#FF4D0D" />
        </linearGradient>
      </defs>

      {/* Rounded square emblem container */}
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="16"
        fill={`url(#${bgId})`}
        stroke="#334155"
        strokeWidth="1.5"
      />

      {/* Top electric-orange speedometer arc */}
      <path
        d="M14 25C18 15.5 25 11.5 32 11.5C39 11.5 46 15.5 50 25"
        stroke={`url(#${accentId})`}
        strokeWidth="4"
        strokeLinecap="round"
      />

      {/* Bold geometric "M" monogram */}
      <path
        d="M15 47V29L32 41L49 29V47"
        stroke="#FFFFFF"
        strokeWidth="5.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Orange speed accent dot (apex / needle pivot) */}
      <circle cx="32" cy="24" r="3.5" fill={`url(#${accentId})`} />
    </svg>
  );
};

export const MotoTrackLogo: React.FC<MotoTrackLogoProps> = ({
  size = 36,
  showWordmark = true,
  showTagline = false,
  variant = 'auto',
  className = '',
}) => {
  const motoTextClass =
    variant === 'light'
      ? 'text-slate-900'
      : variant === 'dark'
        ? 'text-white'
        : 'text-on-surface';

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <MotoTrackIcon size={size} className="shrink-0" />
      {showWordmark && (
        <div className="min-w-0 leading-none">
          <div className="font-headline font-extrabold tracking-tight text-lg flex items-baseline">
            <span className={motoTextClass}>Moto</span>
            <span className="text-[#FF5A1F]">Track</span>
          </div>
          {showTagline && (
            <p className="text-[10px] font-medium text-muted-foreground mt-0.5 truncate">
              Every Vehicle. Every Expense.
            </p>
          )}
        </div>
      )}
    </div>
  );
};
