import React, { useState } from 'react';
import {
  BatteryCharging,
  Car,
  CircleDot,
  Droplets,
  FileText,
  Fuel,
  HardHat,
  Landmark,
  ParkingCircle,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Ticket,
  Wrench,
  Zap,
} from 'lucide-react';

export interface CategoryVisualSpec {
  key: string;
  label: string;
  accent: string;
  bgGradient: string;
  icon: React.ComponentType<{ className?: string }>;
  svgBadge: React.ReactNode;
}

const HELMET_ART = (
  <svg viewBox="0 0 96 72" className="w-20 h-14 drop-shadow-md" fill="none">
    <defs>
      <linearGradient id="mt_helm_shell" x1="20" y1="12" x2="78" y2="58" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#EF4444" />
        <stop offset="55%" stopColor="#DC2626" />
        <stop offset="100%" stopColor="#1E293B" />
      </linearGradient>
      <linearGradient id="mt_helm_visor" x1="48" y1="26" x2="78" y2="44" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#38BDF8" />
        <stop offset="100%" stopColor="#0F172A" />
      </linearGradient>
    </defs>
    <path d="M22 46C22 25 36 12 54 12C70 12 80 23 80 39C80 49 74 56 64 56H28C24 56 22 52 22 46Z" fill="url(#mt_helm_shell)" />
    <path d="M28 24C36 16 48 15 58 18" stroke="#F8FAFC" strokeWidth="3.5" strokeLinecap="round" opacity="0.85" />
    <path d="M47 26H78C80 31 80 37 78 42H50C46 42 44 38 44 33C44 29 45 26 47 26Z" fill="url(#mt_helm_visor)" stroke="#94A3B8" strokeWidth="1.5" />
    <path d="M27 49H44" stroke="#E2E8F0" strokeWidth="3" strokeLinecap="round" />
  </svg>
);

const OIL_ART = (
  <svg viewBox="0 0 96 72" className="w-20 h-14 drop-shadow-md" fill="none">
    <defs>
      <linearGradient id="mt_oil_bottle" x1="30" y1="14" x2="66" y2="62" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#334155" />
        <stop offset="100%" stopColor="#0F172A" />
      </linearGradient>
    </defs>
    <rect x="42" y="10" width="14" height="8" rx="2.5" fill="#EF4444" />
    <path d="M32 24C32 20 35 18 39 18H57C61 18 64 21 64 25V56C64 59 61 62 58 62H38C35 62 32 59 32 56V24Z" fill="url(#mt_oil_bottle)" stroke="#475569" strokeWidth="1.5" />
    <path d="M58 26H62C64 26 65 28 65 30V38" stroke="#64748B" strokeWidth="3" strokeLinecap="round" />
    <path d="M48 31C48 31 41 40 41 45C41 49 44 52 48 52C52 52 55 49 55 45C55 40 48 31 48 31Z" fill="#F59E0B" />
    <circle cx="46" cy="44" r="2" fill="#FEF3C7" opacity="0.8" />
  </svg>
);

const TYRE_ART = (
  <svg viewBox="0 0 96 72" className="w-20 h-14 drop-shadow-md" fill="none">
    <circle cx="48" cy="36" r="23" fill="#1E293B" stroke="#0F172A" strokeWidth="2" />
    <circle cx="48" cy="36" r="19" stroke="#334155" strokeWidth="3" strokeDasharray="5 3" />
    <circle cx="48" cy="36" r="13" fill="#CBD5E1" stroke="#94A3B8" strokeWidth="2" />
    <circle cx="48" cy="36" r="4" fill="#475569" />
    <path d="M48 23V32M48 40V49M35 36H44M52 36H61" stroke="#64748B" strokeWidth="2.5" strokeLinecap="round" />
  </svg>
);

const BATTERY_ART = (
  <svg viewBox="0 0 96 72" className="w-20 h-14 drop-shadow-md" fill="none">
    <rect x="26" y="16" width="10" height="6" rx="2" fill="#EF4444" />
    <rect x="60" y="16" width="10" height="6" rx="2" fill="#3B82F6" />
    <rect x="20" y="21" width="56" height="37" rx="7" fill="#1E293B" stroke="#475569" strokeWidth="1.8" />
    <path d="M50 28L41 41H49L45 52L56 38H48L50 28Z" fill="#FACC15" />
  </svg>
);

const FUEL_ART = (
  <svg viewBox="0 0 96 72" className="w-20 h-14 drop-shadow-md" fill="none">
    <rect x="24" y="12" width="34" height="48" rx="6" fill="#EF4444" stroke="#B91C1C" strokeWidth="1.5" />
    <rect x="30" y="18" width="22" height="14" rx="3" fill="#BAE6FD" />
    <path d="M41 37C41 37 36 44 36 47.5C36 50.5 38.2 52.5 41 52.5C43.8 52.5 46 50.5 46 47.5C46 44 41 37 41 37Z" fill="#FACC15" />
    <path d="M58 24H65C68 24 70 26 70 29V48C70 51 68 53 65 53H62" stroke="#334155" strokeWidth="3.5" strokeLinecap="round" />
    <path d="M68 20L74 26L70 30L64 24Z" fill="#F59E0B" />
  </svg>
);

const EV_ART = (
  <svg viewBox="0 0 96 72" className="w-20 h-14 drop-shadow-md" fill="none">
    <rect x="26" y="12" width="34" height="48" rx="6" fill="#10B981" stroke="#047857" strokeWidth="1.5" />
    <rect x="32" y="18" width="22" height="14" rx="3" fill="#DCFCE7" />
    <path d="M44 35L37 45H43L40 54L50 43H44L44 35Z" fill="#FEF08A" />
    <path d="M60 28H68C70 28 72 30 72 33V48" stroke="#334155" strokeWidth="3.5" strokeLinecap="round" />
  </svg>
);

const INSURANCE_ART = (
  <svg viewBox="0 0 96 72" className="w-20 h-14 drop-shadow-md" fill="none">
    <defs>
      <linearGradient id="mt_shield" x1="26" y1="10" x2="70" y2="62" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#60A5FA" />
        <stop offset="100%" stopColor="#1D4ED8" />
      </linearGradient>
    </defs>
    <path d="M48 10L72 19V35C72 49 61.5 58.5 48 63C34.5 58.5 24 49 24 35V19L48 10Z" fill="url(#mt_shield)" />
    <path d="M37 36L45 44L60 28" stroke="#FFFFFF" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const MAINTENANCE_ART = (
  <svg viewBox="0 0 96 72" className="w-20 h-14 drop-shadow-md" fill="none">
    <circle cx="58" cy="44" r="14" fill="#2563EB" />
    <circle cx="58" cy="44" r="6" fill="#0F172A" />
    <path d="M58 27V31M58 57V61M41 44H45M71 44H75M46 32L49 35M67 53L70 56M70 32L67 35M49 53L46 56" stroke="#2563EB" strokeWidth="4" strokeLinecap="round" />
    <path d="M27 48L47 28C46 23 48 17 53 15C56 14 59 14 61 15L55 21L59 25L65 19C66 21 66 24 65 27C63 32 57 34 52 33L32 53C30 55 27 55 25 53C23 51 25 49 27 48Z" fill="#E2E8F0" stroke="#94A3B8" strokeWidth="1.5" />
  </svg>
);

const PARKING_ART = (
  <svg viewBox="0 0 96 72" className="w-20 h-14 drop-shadow-md" fill="none">
    <rect x="24" y="12" width="48" height="48" rx="12" fill="#2563EB" />
    <path d="M40 50V22H51C57 22 61 25.5 61 31C61 36.5 57 40 51 40H46V50H40ZM46 34.5H50.5C53.5 34.5 55 33.2 55 31C55 28.8 53.5 27.5 50.5 27.5H46V34.5Z" fill="#FFFFFF" />
  </svg>
);

const TOLL_ART = (
  <svg viewBox="0 0 96 72" className="w-20 h-14 drop-shadow-md" fill="none">
    <rect x="20" y="20" width="22" height="38" rx="4" fill="#1D4ED8" />
    <rect x="24" y="25" width="14" height="12" rx="2" fill="#BAE6FD" />
    <path d="M42 36L76 24" stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" />
    <path d="M46 34.5L54 31.8M60 29.8L68 27" stroke="#EF4444" strokeWidth="5" strokeLinecap="round" />
    <rect x="16" y="56" width="30" height="5" rx="2" fill="#475569" />
  </svg>
);

const WASHING_ART = (
  <svg viewBox="0 0 96 72" className="w-20 h-14 drop-shadow-md" fill="none">
    <circle cx="34" cy="24" r="7" fill="#BAE6FD" opacity="0.85" />
    <circle cx="48" cy="18" r="9" fill="#E0F2FE" opacity="0.9" />
    <circle cx="62" cy="24" r="7" fill="#BAE6FD" opacity="0.85" />
    <path d="M26 44L32 30H64L70 44V54C70 56 68 58 66 58H30C28 58 26 56 26 54V44Z" fill="#0EA5E9" />
    <rect x="33" y="34" width="30" height="10" rx="3" fill="#E0F2FE" />
    <circle cx="35" cy="49" r="3" fill="#FEF08A" />
    <circle cx="61" cy="49" r="3" fill="#FEF08A" />
  </svg>
);

const REGISTRATION_ART = (
  <svg viewBox="0 0 96 72" className="w-20 h-14 drop-shadow-md" fill="none">
    <rect x="16" y="20" width="64" height="32" rx="5" fill="#F8FAFC" stroke="#475569" strokeWidth="2.5" />
    <rect x="20" y="24" width="8" height="24" rx="2" fill="#1D4ED8" />
    <text x="52" y="34" textAnchor="middle" fill="#0F172A" fontSize="8" fontWeight="bold" fontFamily="sans-serif">IND</text>
    <text x="52" y="45" textAnchor="middle" fill="#0F172A" fontSize="9" fontWeight="bold" fontFamily="monospace">TN 31</text>
  </svg>
);

const EMI_ART = (
  <svg viewBox="0 0 96 72" className="w-20 h-14 drop-shadow-md" fill="none">
    <path d="M48 12L74 25H22L48 12Z" fill="#94A3B8" />
    <rect x="26" y="27" width="8" height="24" rx="1.5" fill="#CBD5E1" />
    <rect x="44" y="27" width="8" height="24" rx="1.5" fill="#CBD5E1" />
    <rect x="62" y="27" width="8" height="24" rx="1.5" fill="#CBD5E1" />
    <rect x="20" y="52" width="56" height="6" rx="2" fill="#64748B" />
    <circle cx="66" cy="48" r="10" fill="#F59E0B" stroke="#FEF3C7" strokeWidth="1.5" />
    <text x="66" y="51.5" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="bold" fontFamily="sans-serif">₹</text>
  </svg>
);

const ACCESSORIES_ART = (
  <svg viewBox="0 0 96 72" className="w-20 h-14 drop-shadow-md" fill="none">
    <rect x="20" y="22" width="56" height="36" rx="9" fill="#92400E" />
    <rect x="20" y="22" width="56" height="14" rx="6" fill="#B45309" />
    <rect x="52" y="34" width="26" height="12" rx="6" fill="#78350F" />
    <circle cx="62" cy="40" r="3" fill="#FACC15" />
    <path d="M30 22L46 12L58 22H30Z" fill="#22C55E" />
  </svg>
);

const VEHICLE_ART = (
  <svg viewBox="0 0 96 72" className="w-20 h-14 drop-shadow-md" fill="none">
    <circle cx="28" cy="48" r="10" stroke="#94A3B8" strokeWidth="4" fill="#0F172A" />
    <circle cx="68" cy="48" r="10" stroke="#94A3B8" strokeWidth="4" fill="#0F172A" />
    <path d="M24 38L38 32L48 24L64 26L72 36L64 42H46L34 45L24 38Z" fill="#2563EB" />
    <path d="M56 22L64 19L66 26H58Z" fill="#38BDF8" />
    <path d="M60 27L68 48" stroke="#E2E8F0" strokeWidth="3.5" strokeLinecap="round" />
  </svg>
);

export function resolveCategoryVisual(categoryOrTitle: string): CategoryVisualSpec {
  const s = (categoryOrTitle || '').toLowerCase();

  if (s.includes('helmet')) {
    return {
      key: 'helmet',
      label: 'Helmet',
      accent: '#FF5A1F',
      bgGradient: 'from-[#FF5A1F]/20 via-[#FF5A1F]/5 to-transparent',
      icon: HardHat,
      svgBadge: HELMET_ART,
    };
  }
  if (s.includes('oil') || s.includes('lubricant')) {
    return {
      key: 'engine_oil',
      label: 'Engine Oil',
      accent: '#F59E0B',
      bgGradient: 'from-[#F59E0B]/20 via-[#F59E0B]/5 to-transparent',
      icon: Droplets,
      svgBadge: OIL_ART,
    };
  }
  if (s.includes('tyre') || s.includes('tire') || s.includes('wheel')) {
    return {
      key: 'tyres',
      label: 'Tyres',
      accent: '#94A3B8',
      bgGradient: 'from-[#94A3B8]/20 via-[#94A3B8]/5 to-transparent',
      icon: CircleDot,
      svgBadge: TYRE_ART,
    };
  }
  if (s.includes('battery')) {
    return {
      key: 'battery',
      label: 'Battery',
      accent: '#10B981',
      bgGradient: 'from-[#10B981]/20 via-[#10B981]/5 to-transparent',
      icon: BatteryCharging,
      svgBadge: BATTERY_ART,
    };
  }
  if (s.includes('ev') || s.includes('charging')) {
    return {
      key: 'ev_charging',
      label: 'EV Charging',
      accent: '#10B981',
      bgGradient: 'from-[#10B981]/20 via-[#10B981]/5 to-transparent',
      icon: Zap,
      svgBadge: EV_ART,
    };
  }
  if (s.includes('fuel') || s.includes('petrol') || s.includes('diesel')) {
    return {
      key: 'fuel',
      label: 'Fuel',
      accent: '#FF5A1F',
      bgGradient: 'from-[#FF5A1F]/20 via-[#FF5A1F]/5 to-transparent',
      icon: Fuel,
      svgBadge: FUEL_ART,
    };
  }
  if (s.includes('insurance')) {
    return {
      key: 'insurance',
      label: 'Insurance',
      accent: '#3B82F6',
      bgGradient: 'from-[#3B82F6]/20 via-[#3B82F6]/5 to-transparent',
      icon: ShieldCheck,
      svgBadge: INSURANCE_ART,
    };
  }
  if (s.includes('parking')) {
    return {
      key: 'parking',
      label: 'Parking',
      accent: '#8B5CF6',
      bgGradient: 'from-[#8B5CF6]/20 via-[#8B5CF6]/5 to-transparent',
      icon: ParkingCircle,
      svgBadge: PARKING_ART,
    };
  }
  if (s.includes('toll')) {
    return {
      key: 'toll',
      label: 'Tolls',
      accent: '#06B6D4',
      bgGradient: 'from-[#06B6D4]/20 via-[#06B6D4]/5 to-transparent',
      icon: Ticket,
      svgBadge: TOLL_ART,
    };
  }
  if (s.includes('wash') || s.includes('clean')) {
    return {
      key: 'washing',
      label: 'Washing',
      accent: '#0EA5E9',
      bgGradient: 'from-[#0EA5E9]/20 via-[#0EA5E9]/5 to-transparent',
      icon: Sparkles,
      svgBadge: WASHING_ART,
    };
  }
  if (s.includes('rto') || s.includes('registration') || s.includes('puc')) {
    return {
      key: 'registration',
      label: 'Registration / RTO',
      accent: '#14B8A6',
      bgGradient: 'from-[#14B8A6]/20 via-[#14B8A6]/5 to-transparent',
      icon: FileText,
      svgBadge: REGISTRATION_ART,
    };
  }
  if (s.includes('emi') || s.includes('loan')) {
    return {
      key: 'emi',
      label: 'EMI / Loan',
      accent: '#EC4899',
      bgGradient: 'from-[#EC4899]/20 via-[#EC4899]/5 to-transparent',
      icon: Landmark,
      svgBadge: EMI_ART,
    };
  }
  if (s.includes('service') || s.includes('repair') || s.includes('maintenance') || s.includes('part')) {
    return {
      key: 'maintenance',
      label: 'Maintenance & Repairs',
      accent: '#3B82F6',
      bgGradient: 'from-[#3B82F6]/20 via-[#3B82F6]/5 to-transparent',
      icon: Wrench,
      svgBadge: MAINTENANCE_ART,
    };
  }
  if (s.includes('jacket') || s.includes('glove') || s.includes('guard') || s.includes('ppf') || s.includes('accessor') || s.includes('gear')) {
    return {
      key: 'accessories',
      label: 'Accessories & Gear',
      accent: '#FF5A1F',
      bgGradient: 'from-[#FF5A1F]/15 via-[#B9C8DE]/10 to-transparent',
      icon: ShoppingBag,
      svgBadge: ACCESSORIES_ART,
    };
  }

  return {
    key: 'general',
    label: 'Vehicle Item',
    accent: '#3B82F6',
    bgGradient: 'from-[#3B82F6]/15 via-[#94A3B8]/5 to-transparent',
    icon: Car,
    svgBadge: VEHICLE_ART,
  };
}

interface SmartThumbnailProps {
  imageUrl?: string;
  categoryOrTitle: string;
  alt: string;
  className?: string;
  compact?: boolean;
}

export const SmartCategoryThumbnail: React.FC<SmartThumbnailProps> = ({
  imageUrl,
  categoryOrTitle,
  alt,
  className = 'w-full h-40',
  compact = false,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const spec = resolveCategoryVisual(categoryOrTitle);
  const Icon = spec.icon;

  if (imageUrl && !imgFailed) {
    return (
      <div className={`relative overflow-hidden bg-surface-container-lowest ${className}`}>
        <img
          src={imageUrl}
          alt={alt}
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  const accentKey = spec.accent.replace('#', '').toUpperCase();
  return (
    <div
      data-accent={accentKey}
      className={`mt-cat-visual relative overflow-hidden bg-gradient-to-br ${spec.bgGradient} bg-surface-container-lowest flex flex-col items-center justify-center gap-1.5 ${className}`}
    >
      {!compact && spec.svgBadge ? (
        spec.svgBadge
      ) : (
        <div
          className={`mt-cat-visual-badge ${compact ? 'w-9 h-9 rounded-lg' : 'w-14 h-14 rounded-2xl'} flex items-center justify-center border border-current/25`}
        >
          <Icon className={compact ? 'w-4 h-4' : 'w-7 h-7'} />
        </div>
      )}
      {!compact && (
        <span className="text-[11px] font-medium uppercase tracking-wider opacity-80">
          {spec.label}
        </span>
      )}
    </div>
  );
};
