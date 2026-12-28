import type { FuelType, ThemeId, VehicleTheme, VehicleType } from './types';

export const VEHICLE_THEMES: Record<ThemeId, VehicleTheme> = {
  'naked-sport': {
    id: 'naked-sport',
    name: 'Sport Carbon',
    subtitle: 'Electric Orange · Motorcycle Cockpit',
    recommendedFor: ['motorcycle'],
    primary: '#FFB59E',
    onPrimary: '#5E1700',
    primaryContainer: '#FF5A1F',
    secondary: '#B9C8DE',
    tertiary: '#FFB3B6',
    surface: '#10131A',
    surfaceLowest: '#0B0E15',
    surfaceLow: '#191C23',
    surfaceContainer: '#1D2027',
    surfaceHigh: '#272A31',
    surfaceHighest: '#32353C',
    glow: 'rgba(255, 90, 31, 0.14)',
  },
  superbike: {
    id: 'superbike',
    name: 'Track Crimson',
    subtitle: 'Crimson Red · Performance Telemetry',
    recommendedFor: ['motorcycle', 'car'],
    primary: '#FDA4AF',
    onPrimary: '#4C0519',
    primaryContainer: '#E11D48',
    secondary: '#CBD5E1',
    tertiary: '#FDBA74',
    surface: '#0D0F14',
    surfaceLowest: '#08090D',
    surfaceLow: '#151821',
    surfaceContainer: '#191C26',
    surfaceHigh: '#232734',
    surfaceHighest: '#2E3343',
    glow: 'rgba(225, 29, 72, 0.16)',
  },
  cruiser: {
    id: 'cruiser',
    name: 'Touring Amber',
    subtitle: 'Amber Gold · Commercial & Heavy',
    recommendedFor: ['commercial', 'truck'],
    primary: '#FDE68A',
    onPrimary: '#451A03',
    primaryContainer: '#F59E0B',
    secondary: '#D6D3D1',
    tertiary: '#FCA5A5',
    surface: '#13110F',
    surfaceLowest: '#0D0B0A',
    surfaceLow: '#1C1916',
    surfaceContainer: '#211E1A',
    surfaceHigh: '#2B2722',
    surfaceHighest: '#36312B',
    glow: 'rgba(245, 158, 11, 0.14)',
  },
  electric: {
    id: 'electric',
    name: 'Volt Emerald',
    subtitle: 'Volt Green · EV Battery Cockpit',
    recommendedFor: ['ev'],
    primary: '#6EE7B7',
    onPrimary: '#022C22',
    primaryContainer: '#10B981',
    secondary: '#7DD3FC',
    tertiary: '#FDE68A',
    surface: '#0B1217',
    surfaceLowest: '#070C10',
    surfaceLow: '#121C24',
    surfaceContainer: '#15222B',
    surfaceHigh: '#1E2F3B',
    surfaceHighest: '#273C4B',
    glow: 'rgba(16, 185, 129, 0.14)',
  },
  'car-suv': {
    id: 'car-suv',
    name: 'Grand Tourer',
    subtitle: 'Cobalt Blue · Car & SUV Cockpit',
    recommendedFor: ['car', 'suv'],
    primary: '#93C5FD',
    onPrimary: '#172554',
    primaryContainer: '#3B82F6',
    secondary: '#CBD5E1',
    tertiary: '#FCA5A5',
    surface: '#0E131D',
    surfaceLowest: '#090D15',
    surfaceLow: '#161D2B',
    surfaceContainer: '#1A2334',
    surfaceHigh: '#232F45',
    surfaceHighest: '#2C3A54',
    glow: 'rgba(59, 130, 246, 0.15)',
  },
  scooter: {
    id: 'scooter',
    name: 'Urban Teal',
    subtitle: 'Teal Pulse · Scooter & Commuter',
    recommendedFor: ['scooter', 'other'],
    primary: '#99F6E4',
    onPrimary: '#042F2E',
    primaryContainer: '#14B8A6',
    secondary: '#CBD5E1',
    tertiary: '#FDBA74',
    surface: '#0E1517',
    surfaceLowest: '#090E10',
    surfaceLow: '#152023',
    surfaceContainer: '#19262A',
    surfaceHigh: '#223237',
    surfaceHighest: '#2B3E44',
    glow: 'rgba(20, 184, 166, 0.14)',
  },
};

export const VEHICLE_CATEGORIES: {
  id: VehicleType;
  label: string;
  subtitle: string;
}[] = [
  { id: 'motorcycle', label: 'Motorcycle', subtitle: 'Street, Sport, Cruiser' },
  { id: 'scooter', label: 'Scooter', subtitle: 'Commuter & Moped' },
  { id: 'car', label: 'Car', subtitle: 'Hatchback, Sedan, Coupe' },
  { id: 'suv', label: 'SUV', subtitle: 'Crossover & 4x4' },
  { id: 'ev', label: 'Electric Vehicle', subtitle: '2W, 4W & Fleet EV' },
  { id: 'commercial', label: 'Commercial Vehicle', subtitle: 'Van, Cab, Delivery' },
  { id: 'truck', label: 'Truck', subtitle: 'Pickup & Heavy Cargo' },
  { id: 'other', label: 'Other', subtitle: 'Personal or Business' },
];

export function getFuelTypesForVehicle(vt: VehicleType): FuelType[] {
  switch (vt) {
    case 'ev':
      return ['Electric'];
    case 'motorcycle':
    case 'scooter':
      return ['Petrol', 'Electric', 'CNG', 'Other'];
    case 'car':
    case 'suv':
      return ['Petrol', 'Diesel', 'CNG', 'Hybrid', 'Electric', 'Other'];
    case 'commercial':
    case 'truck':
      return ['Diesel', 'CNG', 'Petrol', 'Electric', 'Other'];
    case 'other':
    default:
      return ['Petrol', 'Diesel', 'CNG', 'Electric', 'Hybrid', 'Other'];
  }
}

export function getDefaultThemeForVehicleType(vehicleType: VehicleType): ThemeId {
  switch (vehicleType) {
    case 'ev':
      return 'electric';
    case 'car':
    case 'suv':
      return 'car-suv';
    case 'scooter':
    case 'other':
      return 'scooter';
    case 'commercial':
    case 'truck':
      return 'cruiser';
    case 'motorcycle':
    default:
      return 'naked-sport';
  }
}

export function applyVehicleTheme(themeId: ThemeId, colorMode: 'dark' | 'light' = 'dark') {
  const theme = VEHICLE_THEMES[themeId] || VEHICLE_THEMES['naked-sport'];
  const root = document.documentElement;

  if (colorMode === 'light') {
    root.classList.remove('dark');
    root.style.setProperty('--rl-primary', theme.primaryContainer);
    root.style.setProperty('--rl-on-primary', '#FFFFFF');
    root.style.setProperty('--rl-primary-container', theme.primaryContainer);
    root.style.setProperty('--rl-secondary', '#475569');
    root.style.setProperty('--rl-tertiary', '#E11D48');
    root.style.setProperty('--rl-surface', '#F8FAFC');
    root.style.setProperty('--rl-surface-lowest', '#FFFFFF');
    root.style.setProperty('--rl-surface-low', '#F1F5F9');
    root.style.setProperty('--rl-surface-container', '#FFFFFF');
    root.style.setProperty('--rl-surface-high', '#F1F5F9');
    root.style.setProperty('--rl-surface-highest', '#E2E8F0');
    root.style.setProperty('--rl-on-surface', '#0F172A');
    root.style.setProperty('--rl-on-surface-variant', '#475569');
    root.style.setProperty('--rl-outline', '#64748B');
    root.style.setProperty('--rl-outline-variant', '#CBD5E1');
    root.style.setProperty('--rl-glow', theme.glow);
    root.style.setProperty('--mt-success', '#059669');
    root.style.setProperty('--mt-warning', '#B45309');
    root.style.setProperty('--mt-error', '#DC2626');
    root.style.setProperty('--mt-error-container', '#FEE2E2');
  } else {
    root.classList.add('dark');
    root.style.setProperty('--rl-primary', theme.primary);
    root.style.setProperty('--rl-on-primary', '#FFFFFF');
    root.style.setProperty('--rl-primary-container', theme.primaryContainer);
    root.style.setProperty('--rl-secondary', theme.secondary);
    root.style.setProperty('--rl-tertiary', theme.tertiary);
    root.style.setProperty('--rl-surface', theme.surface);
    root.style.setProperty('--rl-surface-lowest', theme.surfaceLowest);
    root.style.setProperty('--rl-surface-low', theme.surfaceLow);
    root.style.setProperty('--rl-surface-container', theme.surfaceContainer);
    root.style.setProperty('--rl-surface-high', theme.surfaceHigh);
    root.style.setProperty('--rl-surface-highest', theme.surfaceHighest);
    root.style.setProperty('--rl-on-surface', '#E0E2EC');
    root.style.setProperty('--rl-on-surface-variant', '#A9ABB4');
    root.style.setProperty('--rl-outline', '#8E9099');
    root.style.setProperty('--rl-outline-variant', '#44474F');
    root.style.setProperty('--rl-glow', theme.glow);
    root.style.setProperty('--mt-success', '#4ADE80');
    root.style.setProperty('--mt-warning', '#FBBF24');
    root.style.setProperty('--mt-error', '#FFB4AB');
    root.style.setProperty('--mt-error-container', '#93000A');
  }

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', theme.primaryContainer);
  }
}

export const EXPENSE_CATEGORIES = [
  'Purchase',
  'Down Payment',
  'EMI Interest',
  'Fuel / Petrol',
  'EV Charging',
  'Insurance',
  'Registration & RTO',
  'Servicing',
  'Engine Oil',
  'Repairs',
  'Spare Parts',
  'Tyres',
  'Battery',
  'Accessories',
  'Helmet & Riding Gear',
  'PUC',
  'Parking',
  'Tolls',
  'Washing & Cleaning',
  'Fines',
  'Modifications',
  'Other Expenses',
];

export const MAINTENANCE_TYPES = [
  'First Service',
  'Second Service',
  'Third Service',
  'Periodic Service',
  'Engine Oil Replacement',
  'Oil Filter Replacement',
  'Air Filter Cleaning / Replacement',
  'Chain Cleaning & Lubrication',
  'Chain Adjustment',
  'Brake Pad Replacement',
  'Coolant Replacement',
  'Clutch Maintenance',
  'Battery Replacement',
  'Tyre Replacement',
  'General Repairs',
];
