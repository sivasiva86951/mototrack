import type { MaintenanceRecord, ServiceScheduleItem, VehicleProfile, VehicleType } from '../types';

export type ServiceStatus = 'Completed' | 'Overdue' | 'Due' | 'Approaching' | 'Upcoming';

export interface EvaluatedServiceItem {
  item: ServiceScheduleItem;
  status: ServiceStatus;
  triggerReason: string;
  anchorDate: string | null;
  anchorOdometer: number | null;
  targetMinOdometer: number | null;
  targetMaxOdometer: number | null;
  remainingKmToMin: number | null;
  remainingKmToMax: number | null;
  targetMinDate: string | null;
  targetMaxDate: string | null;
  remainingDaysToMin: number | null;
  remainingDaysToMax: number | null;
  daysElapsed: number | null;
}

export function addDaysToIsoDate(isoDate: string, days: number): string | null {
  if (!isoDate) return null;
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + days));
  return d.toISOString().slice(0, 10);
}

export function diffDaysBetweenIso(startIso: string, endIso: string): number | null {
  if (!startIso || !endIso) return null;
  const s = startIso.split('-').map(Number);
  const e = endIso.split('-').map(Number);
  if (s.length !== 3 || e.length !== 3 || s.some(Number.isNaN) || e.some(Number.isNaN)) return null;
  const startUtc = Date.UTC(s[0], s[1] - 1, s[2]);
  const endUtc = Date.UTC(e[0], e[1] - 1, e[2]);
  return Math.floor((endUtc - startUtc) / (1000 * 60 * 60 * 24));
}

export function validateServiceScheduleItem(item: {
  title: string;
  minOdometer?: number;
  maxOdometer?: number;
  minDays?: number;
  maxDays?: number;
  kmOnly?: boolean;
  cost?: number;
}): { ok: boolean; error?: string } {
  if (!item.title.trim()) {
    return { ok: false, error: 'Service name is required.' };
  }
  const minKm = Number(item.minOdometer ?? 0);
  const maxKm = Number(item.maxOdometer ?? 0);
  if (Number.isNaN(minKm) || minKm < 0) {
    return { ok: false, error: 'Starting KM must be 0 or greater.' };
  }
  if (Number.isNaN(maxKm) || maxKm <= minKm) {
    return { ok: false, error: 'Ending KM must be greater than Starting KM.' };
  }
  if (!item.kmOnly && (item.minDays !== undefined || item.maxDays !== undefined)) {
    const minD = Number(item.minDays ?? 0);
    const maxD = Number(item.maxDays ?? minD);
    if (Number.isNaN(minD) || minD < 0) {
      return { ok: false, error: 'Starting Days must be 0 or greater.' };
    }
    if (Number.isNaN(maxD) || maxD < minD) {
      return { ok: false, error: 'Ending Days must be greater than or equal to Starting Days.' };
    }
  }
  const cost = Number(item.cost ?? 0);
  if (Number.isNaN(cost) || cost < 0) {
    return { ok: false, error: 'Service cost cannot be negative.' };
  }
  return { ok: true };
}

export function getDefaultScheduleForVehicle(vehicleType: VehicleType): ServiceScheduleItem[] {
  const isEv = vehicleType === 'ev';
  return [
    {
      id: 'sched_1',
      serviceNumber: 1,
      title: '1st Service',
      minOdometer: 500,
      maxOdometer: 750,
      minDays: 30,
      maxDays: 45,
      anchorType: 'purchase',
      description: isEv
        ? 'Initial break-in inspection, brake check, battery & fastener torque check.'
        : 'Initial break-in service: engine oil & filter change, chain & fastener check.',
      requiredParts: isEv ? ['Brake Check', 'Fastener Torque'] : ['Engine Oil', 'Oil Filter'],
      manualRef: 'Default Schedule (Editable)',
      verified: true,
      enabled: true,
      cost: 0,
      isFreeService: true,
    },
    {
      id: 'sched_2',
      serviceNumber: 2,
      title: '2nd Service',
      minOdometer: 4500,
      maxOdometer: 5000,
      minDays: 120,
      maxDays: 150,
      anchorType: 'purchase',
      description: isEv
        ? 'Periodic inspection, brake pad, suspension & thermal check.'
        : 'Periodic inspection, air filter cleaning, brake pad & clutch check.',
      requiredParts: isEv ? ['Brake Pads', 'Coolant Check'] : ['Air Filter Clean/Check'],
      manualRef: 'Default Schedule (Editable)',
      verified: true,
      enabled: true,
      cost: 0,
      isFreeService: true,
    },
    {
      id: 'sched_3',
      serviceNumber: 3,
      title: '3rd Service',
      minOdometer: 9500,
      maxOdometer: 10000,
      minDays: 240,
      maxDays: 270,
      anchorType: 'purchase',
      description: isEv
        ? 'Full periodic service, brake fluid & drivetrain check.'
        : 'Engine oil & filter replacement, spark plug inspection & fluid check.',
      requiredParts: isEv ? ['Brake Fluid', 'Drivetrain Check'] : ['Engine Oil', 'Oil Filter', 'Spark Plug Check'],
      manualRef: 'Default Schedule (Editable)',
      verified: true,
      enabled: true,
      cost: 0,
      isFreeService: true,
    },
  ];
}

const SEVERITY_RANK: Record<ServiceStatus, number> = {
  Completed: 0,
  Upcoming: 1,
  Approaching: 2,
  Due: 3,
  Overdue: 4,
};

export function evaluateServiceSchedule(
  vehicle: VehicleProfile,
  maintenanceLogs: MaintenanceRecord[],
  todayIso: string = new Date().toISOString().slice(0, 10)
): EvaluatedServiceItem[] {
  const schedule =
    vehicle.serviceSchedule && vehicle.serviceSchedule.length > 0
      ? [...vehicle.serviceSchedule].sort((a, b) => a.serviceNumber - b.serviceNumber)
      : getDefaultScheduleForVehicle(vehicle.vehicleType);

  const sortedMaintAsc = [...maintenanceLogs].sort(
    (a, b) => a.date.localeCompare(b.date) || a.odometer - b.odometer
  );

  let prevCompletedDate: string | null = null;
  let prevCompletedOdo: number | null = null;

  return schedule.map((item, idx) => {
    // Match completion either directly on item or by matching maintenance log index/title
    const matchedLog = sortedMaintAsc[idx];
    const isCompleted = Boolean(item.completed || matchedLog);
    const compDate = item.completedDate || matchedLog?.date || null;
    const compOdo = item.completedOdometer ?? matchedLog?.odometer ?? null;

    if (isCompleted) {
      prevCompletedDate = compDate;
      prevCompletedOdo = compOdo;
      return {
        item: { ...item, completed: true, completedDate: compDate || undefined, completedOdometer: compOdo ?? undefined },
        status: 'Completed',
        triggerReason: `Completed${compDate ? ` on ${compDate}` : ''}${compOdo !== null ? ` at ${compOdo.toLocaleString()} km` : ''}`,
        anchorDate: compDate,
        anchorOdometer: compOdo,
        targetMinOdometer: null,
        targetMaxOdometer: null,
        remainingKmToMin: 0,
        remainingKmToMax: 0,
        targetMinDate: null,
        targetMaxDate: null,
        remainingDaysToMin: 0,
        remainingDaysToMax: 0,
        daysElapsed: null,
      };
    }

    // Determine anchor
    let anchorDate: string | null = null;
    let anchorOdometer: number | null = null;

    if (item.anchorType === 'purchase' || idx === 0) {
      anchorDate = vehicle.purchaseDate || null;
      anchorOdometer = vehicle.condition === 'Already Used' ? vehicle.initialOdometer : 0;
    } else if (prevCompletedDate !== null && prevCompletedOdo !== null) {
      anchorDate = prevCompletedDate;
      anchorOdometer = prevCompletedOdo;
    } else {
      // Previous service not yet completed — do not guess unverified dates
      return {
        item,
        status: 'Upcoming',
        triggerReason: `Waiting for Service #${item.serviceNumber - 1} completion`,
        anchorDate: null,
        anchorOdometer: null,
        targetMinOdometer: null,
        targetMaxOdometer: null,
        remainingKmToMin: null,
        remainingKmToMax: null,
        targetMinDate: null,
        targetMaxDate: null,
        remainingDaysToMin: null,
        remainingDaysToMax: null,
        daysElapsed: null,
      };
    }

    const targetMinOdo =
      item.minOdometer !== undefined && anchorOdometer !== null
        ? anchorOdometer + item.minOdometer
        : null;
    const targetMaxOdo =
      item.maxOdometer !== undefined && anchorOdometer !== null
        ? anchorOdometer + item.maxOdometer
        : targetMinOdo;

    const remainingKmToMin =
      targetMinOdo !== null ? Math.max(0, targetMinOdo - vehicle.odometer) : null;
    const remainingKmToMax =
      targetMaxOdo !== null ? Math.max(0, targetMaxOdo - vehicle.odometer) : null;

    const targetMinDate =
      !item.kmOnly && item.minDays !== undefined && anchorDate
        ? addDaysToIsoDate(anchorDate, item.minDays)
        : null;
    const targetMaxDate =
      !item.kmOnly && item.maxDays !== undefined && anchorDate
        ? addDaysToIsoDate(anchorDate, item.maxDays)
        : targetMinDate;

    const daysElapsed = anchorDate ? diffDaysBetweenIso(anchorDate, todayIso) : null;
    const remainingDaysToMin =
      !item.kmOnly && item.minDays !== undefined && daysElapsed !== null
        ? Math.max(0, item.minDays - daysElapsed)
        : null;
    const remainingDaysToMax =
      !item.kmOnly && item.maxDays !== undefined && daysElapsed !== null
        ? Math.max(0, item.maxDays - daysElapsed)
        : remainingDaysToMin;

    // Evaluate distance condition independently
    let distStatus: ServiceStatus = 'Upcoming';
    if (targetMaxOdo !== null && vehicle.odometer > targetMaxOdo) {
      distStatus = 'Overdue';
    } else if (targetMinOdo !== null && vehicle.odometer >= targetMinOdo) {
      distStatus = 'Due';
    } else if (remainingKmToMin !== null && remainingKmToMin <= 150) {
      distStatus = 'Approaching';
    }

    // Evaluate time condition independently (skipped when Track by KM Only is enabled)
    let timeStatus: ServiceStatus = 'Upcoming';
    if (!item.kmOnly) {
      if (item.maxDays !== undefined && daysElapsed !== null && daysElapsed > item.maxDays) {
        timeStatus = 'Overdue';
      } else if (item.minDays !== undefined && daysElapsed !== null && daysElapsed >= item.minDays) {
        timeStatus = 'Due';
      } else if (remainingDaysToMin !== null && remainingDaysToMin <= 7) {
        timeStatus = 'Approaching';
      }
    }

    const overallStatus =
      SEVERITY_RANK[distStatus] >= SEVERITY_RANK[timeStatus] ? distStatus : timeStatus;

    let triggerReason = item.kmOnly
      ? remainingKmToMin !== null
        ? `KM-only tracking · ${remainingKmToMin.toLocaleString()} km to window`
        : 'KM-only tracking active'
      : 'Scheduled within normal operating range';
    if (overallStatus === 'Overdue' || overallStatus === 'Due') {
      if (SEVERITY_RANK[distStatus] >= 3 && SEVERITY_RANK[timeStatus] >= 3) {
        triggerReason = `Both distance & time thresholds reached (${overallStatus.toLowerCase()})`;
      } else if (SEVERITY_RANK[distStatus] >= 3) {
        triggerReason = `Distance threshold reached (${vehicle.odometer.toLocaleString()} km)`;
      } else {
        triggerReason = `Time threshold reached (${daysElapsed} days elapsed)`;
      }
    } else if (overallStatus === 'Approaching') {
      if (distStatus === 'Approaching') {
        triggerReason = `Approaching distance window (${remainingKmToMin} km left)`;
      } else {
        triggerReason = `Approaching time window (${remainingDaysToMin} days left)`;
      }
    }

    return {
      item,
      status: overallStatus,
      triggerReason,
      anchorDate,
      anchorOdometer,
      targetMinOdometer: targetMinOdo,
      targetMaxOdometer: targetMaxOdo,
      remainingKmToMin,
      remainingKmToMax,
      targetMinDate,
      targetMaxDate,
      remainingDaysToMin,
      remainingDaysToMax,
      daysElapsed,
    };
  });
}

/**
 * Parses lines like:
 * "1, First Service, 500-750, 30-45, purchase, Engine oil & filter, Page 42"
 * into unverified draft ServiceScheduleItem[] for user review & confirmation.
 */
export function parseManualScheduleText(rawText: string): ServiceScheduleItem[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const items: ServiceScheduleItem[] = [];
  lines.forEach((line, idx) => {
    const cols = line.split(',').map((c) => c.trim());
    if (cols.length < 3) return;
    const serviceNumber = Number(cols[0]) || idx + 1;
    const title = cols[1] || `Service #${serviceNumber}`;

    const kmParts = (cols[2] || '').split('-').map((n) => Number(n.replace(/[^\d]/g, '')));
    const minOdo = kmParts[0] || undefined;
    const maxOdo = kmParts[1] || minOdo;

    const dayParts = (cols[3] || '').split('-').map((n) => Number(n.replace(/[^\d]/g, '')));
    const minDays = dayParts[0] || undefined;
    const maxDays = dayParts[1] || minDays;

    const anchorType = cols[4]?.toLowerCase().includes('purchase') ? 'purchase' : 'previous_service';
    const description = cols[5] || 'Imported from owner manual';
    const manualPage = cols[6] || undefined;

    items.push({
      id: `manual_${Date.now()}_${idx}`,
      serviceNumber,
      title,
      minOdometer: minOdo,
      maxOdometer: maxOdo,
      minDays,
      maxDays,
      anchorType,
      description,
      manualRef: 'Owner Manual Import',
      manualPage,
      verified: false,
    });
  });

  return items;
}
