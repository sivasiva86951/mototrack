import type { MaintenanceRecord, VehicleProfile } from '../types';
import { diffDaysBetweenIso } from './maintenanceEngine';

export type HealthStatus = 'healthy' | 'attention' | 'due_soon' | 'overdue';

export interface VehicleHealthItem {
  id: string;
  name: string;
  status: HealthStatus;
  statusLabel: string;
  intervalKm: number;
  intervalDays: number;
  usedKm: number;
  remainingKm: number;
  remainingDays: number | null;
  progressPct: number;
  lastDoneDate: string | null;
  lastDoneOdo: number;
}

interface ComponentSpec {
  id: string;
  name: string;
  keywords: string[];
  defaultKm: number;
  defaultDays: number;
  skipForEv?: boolean;
  chainOnly?: boolean;
}

const COMPONENT_SPECS: ComponentSpec[] = [
  {
    id: 'engine_oil',
    name: 'Engine Oil',
    keywords: ['oil', 'lubricant', 'synthetic'],
    defaultKm: 3000,
    defaultDays: 180,
    skipForEv: true,
  },
  {
    id: 'chain_lube',
    name: 'Chain Lubrication',
    keywords: ['chain', 'sprocket', 'lube'],
    defaultKm: 500,
    defaultDays: 30,
    skipForEv: true,
    chainOnly: true,
  },
  {
    id: 'air_filter',
    name: 'Air Filter',
    keywords: ['air filter', 'filter'],
    defaultKm: 10000,
    defaultDays: 365,
    skipForEv: true,
  },
  {
    id: 'brake_pads',
    name: 'Brake Pads',
    keywords: ['brake', 'pad', 'caliper', 'shoe'],
    defaultKm: 12000,
    defaultDays: 365,
  },
  {
    id: 'tyres',
    name: 'Tyres',
    keywords: ['tyre', 'tire', 'wheel'],
    defaultKm: 25000,
    defaultDays: 1095,
  },
  {
    id: 'battery',
    name: 'Battery',
    keywords: ['battery', 'charge cell'],
    defaultKm: 36000,
    defaultDays: 730,
  },
  {
    id: 'spark_plug',
    name: 'Spark Plug',
    keywords: ['spark', 'plug'],
    defaultKm: 12000,
    defaultDays: 365,
    skipForEv: true,
  },
  {
    id: 'periodic_service',
    name: 'Periodic Service',
    keywords: ['service', 'periodic', 'inspection', 'general'],
    defaultKm: 5000,
    defaultDays: 180,
  },
];

function getLocalTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function computeVehicleHealth(
  vehicle: VehicleProfile,
  maintenanceLogs: MaintenanceRecord[],
  todayIso: string = getLocalTodayIso()
): VehicleHealthItem[] {
  const isEv = vehicle.fuelType === 'Electric' || vehicle.vehicleType === 'ev';
  const hasChain = vehicle.vehicleType === 'motorcycle';
  const baseOdo = vehicle.condition === 'Already Used' ? vehicle.initialOdometer || 0 : 0;

  const sortedDesc = [...maintenanceLogs].sort(
    (a, b) => b.odometer - a.odometer || b.date.localeCompare(a.date)
  );

  return COMPONENT_SPECS.filter((spec) => {
    if (isEv && spec.skipForEv) return false;
    if (spec.chainOnly && !hasChain) return false;
    return true;
  }).map((spec) => {
    let intervalKm = spec.defaultKm;
    if (spec.id === 'engine_oil' && vehicle.engineOilKm > 0) intervalKm = vehicle.engineOilKm;
    if (spec.id === 'chain_lube' && vehicle.chainLubeKm > 0) intervalKm = vehicle.chainLubeKm;
    if (spec.id === 'periodic_service' && vehicle.periodicServiceKm > 0) {
      intervalKm = vehicle.periodicServiceKm;
    }

    const match = sortedDesc.find((log) => {
      const hay = `${log.serviceType} ${log.notes || ''}`.toLowerCase();
      return spec.keywords.some((kw) => hay.includes(kw));
    });

    const lastDoneOdo = match ? match.odometer : baseOdo;
    const lastDoneDate = match ? match.date : vehicle.purchaseDate || null;

    const usedKm = Math.max(0, vehicle.odometer - lastDoneOdo);
    const remainingKm = intervalKm - usedKm;
    const kmRatio = intervalKm > 0 ? usedKm / intervalKm : 0;

    const daysElapsed = lastDoneDate ? Math.max(0, diffDaysBetweenIso(lastDoneDate, todayIso) ?? 0) : null;
    const remainingDays = daysElapsed !== null ? spec.defaultDays - daysElapsed : null;
    const timeRatio = daysElapsed !== null && spec.defaultDays > 0 ? daysElapsed / spec.defaultDays : 0;

    const worstRatio = Math.max(kmRatio, timeRatio);
    let status: HealthStatus = 'healthy';
    let statusLabel = 'Healthy';
    if (worstRatio >= 1) {
      status = 'overdue';
      statusLabel = 'Overdue';
    } else if (worstRatio >= 0.85) {
      status = 'due_soon';
      statusLabel = 'Due soon';
    } else if (worstRatio >= 0.65) {
      status = 'attention';
      statusLabel = 'Attention required';
    }

    return {
      id: spec.id,
      name: spec.name,
      status,
      statusLabel,
      intervalKm,
      intervalDays: spec.defaultDays,
      usedKm,
      remainingKm,
      remainingDays,
      progressPct: Math.min(100, Math.max(0, Math.round(worstRatio * 100))),
      lastDoneDate,
      lastDoneOdo,
    };
  });
}
