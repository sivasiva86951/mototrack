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

export function getDefaultScheduleForVehicle(vehicleType: VehicleType): ServiceScheduleItem[] {
  switch (vehicleType) {
    case 'motorcycle':
      return [
        {
          id: 'sched_1',
          serviceNumber: 1,
          title: 'First Service',
          minOdometer: 500,
          maxOdometer: 750,
          minDays: 30,
          maxDays: 45,
          anchorType: 'purchase',
          description: 'Initial break-in service: engine oil & filter change, chain tension & lube, fastener torque check.',
          requiredParts: ['Engine Oil', 'Oil Filter'],
          oilSpec: 'Manufacturer Recommended Grade',
          inspectionChecklist: ['Chain slack & lubrication', 'Brake free-play', 'Coolant & fluid levels', 'Fastener torque'],
          manualRef: 'Default Motorcycle Schedule (Editable)',
          verified: true,
        },
        {
          id: 'sched_2',
          serviceNumber: 2,
          title: 'Second Service',
          minOdometer: 3000,
          maxOdometer: 4000,
          minDays: 120,
          maxDays: 150,
          anchorType: 'previous_service',
          description: 'Periodic inspection, air filter cleaning, brake pad & clutch check.',
          requiredParts: ['Air Filter Clean/Check'],
          inspectionChecklist: ['Air filter', 'Brake pads', 'Clutch cable', 'Chain & sprocket'],
          manualRef: 'Default Motorcycle Schedule (Editable)',
          verified: true,
        },
        {
          id: 'sched_3',
          serviceNumber: 3,
          title: 'Third Service',
          minOdometer: 4000,
          maxOdometer: 5000,
          minDays: 150,
          maxDays: 180,
          anchorType: 'previous_service',
          description: 'Engine oil & filter replacement, spark plug inspection, coolant & brake fluid check.',
          requiredParts: ['Engine Oil', 'Oil Filter', 'Spark Plug Check'],
          inspectionChecklist: ['Spark plug', 'Coolant', 'Brake fluid', 'Suspension'],
          manualRef: 'Default Motorcycle Schedule (Editable)',
          verified: true,
        },
      ];
    case 'scooter':
      return [
        {
          id: 'sched_1',
          serviceNumber: 1,
          title: 'First Service',
          minOdometer: 500,
          maxOdometer: 750,
          minDays: 30,
          maxDays: 45,
          anchorType: 'purchase',
          description: 'Initial break-in oil change, CVT check, and brake adjustment.',
          requiredParts: ['Engine Oil', 'Gear Oil'],
          verified: true,
        },
        {
          id: 'sched_2',
          serviceNumber: 2,
          title: 'Second Service',
          minOdometer: 3000,
          maxOdometer: 3500,
          minDays: 120,
          maxDays: 150,
          anchorType: 'previous_service',
          description: 'Periodic engine oil, air filter, and CVT belt inspection.',
          verified: true,
        },
      ];
    case 'car':
    case 'suv':
      return [
        {
          id: 'sched_1',
          serviceNumber: 1,
          title: 'First Inspection Service',
          minOdometer: 1000,
          maxOdometer: 1500,
          minDays: 30,
          maxDays: 45,
          anchorType: 'purchase',
          description: 'Initial fluid top-up, underbody & electrical inspection.',
          verified: true,
        },
        {
          id: 'sched_2',
          serviceNumber: 2,
          title: 'Second Periodic Service',
          minOdometer: 10000,
          maxOdometer: 10500,
          minDays: 330,
          maxDays: 365,
          anchorType: 'previous_service',
          description: 'Engine oil, oil filter, cabin AC filter, wheel alignment & balancing.',
          requiredParts: ['Engine Oil', 'Oil Filter', 'AC Filter'],
          verified: true,
        },
      ];
    case 'ev':
      return [
        {
          id: 'sched_1',
          serviceNumber: 1,
          title: 'First EV Checkup',
          minOdometer: 1000,
          maxOdometer: 1500,
          minDays: 45,
          maxDays: 60,
          anchorType: 'purchase',
          description: 'Battery diagnostics, BMS firmware check, and brake inspection.',
          verified: true,
        },
        {
          id: 'sched_2',
          serviceNumber: 2,
          title: 'Periodic EV Service',
          minOdometer: 5000,
          maxOdometer: 6000,
          minDays: 180,
          maxDays: 210,
          anchorType: 'previous_service',
          description: 'Brake fluid, coolant/thermal loop, suspension & battery health check.',
          verified: true,
        },
      ];
    case 'commercial':
    case 'truck':
      return [
        {
          id: 'sched_1',
          serviceNumber: 1,
          title: 'First Commercial Service',
          minOdometer: 2500,
          maxOdometer: 3000,
          minDays: 30,
          maxDays: 45,
          anchorType: 'purchase',
          description: 'Break-in oil change, axle & brake inspection.',
          verified: true,
        },
        {
          id: 'sched_2',
          serviceNumber: 2,
          title: 'Heavy Periodic Service',
          minOdometer: 10000,
          maxOdometer: 11000,
          minDays: 90,
          maxDays: 120,
          anchorType: 'previous_service',
          description: 'Oil, fuel filter, air filter, differential & brake lining service.',
          verified: true,
        },
      ];
    default:
      return [
        {
          id: 'sched_1',
          serviceNumber: 1,
          title: 'First Service',
          minOdometer: 1000,
          maxOdometer: 1500,
          minDays: 45,
          maxDays: 60,
          anchorType: 'purchase',
          description: 'Initial inspection and fluid check.',
          verified: true,
        },
      ];
  }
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
      item.minDays !== undefined && anchorDate ? addDaysToIsoDate(anchorDate, item.minDays) : null;
    const targetMaxDate =
      item.maxDays !== undefined && anchorDate
        ? addDaysToIsoDate(anchorDate, item.maxDays)
        : targetMinDate;

    const daysElapsed = anchorDate ? diffDaysBetweenIso(anchorDate, todayIso) : null;
    const remainingDaysToMin =
      item.minDays !== undefined && daysElapsed !== null
        ? Math.max(0, item.minDays - daysElapsed)
        : null;
    const remainingDaysToMax =
      item.maxDays !== undefined && daysElapsed !== null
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

    // Evaluate time condition independently
    let timeStatus: ServiceStatus = 'Upcoming';
    if (item.maxDays !== undefined && daysElapsed !== null && daysElapsed > item.maxDays) {
      timeStatus = 'Overdue';
    } else if (item.minDays !== undefined && daysElapsed !== null && daysElapsed >= item.minDays) {
      timeStatus = 'Due';
    } else if (remainingDaysToMin !== null && remainingDaysToMin <= 7) {
      timeStatus = 'Approaching';
    }

    const overallStatus =
      SEVERITY_RANK[distStatus] >= SEVERITY_RANK[timeStatus] ? distStatus : timeStatus;

    let triggerReason = 'Scheduled within normal operating range';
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
