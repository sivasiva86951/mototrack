import type {
  AccessoryRecord,
  ExpenseRecord,
  FuelRecord,
  MaintenanceRecord,
  OdometerRecord,
  ReminderItem,
  TimelineEvent,
  VehicleProfile,
} from '../types';
import { evaluateServiceSchedule, type EvaluatedServiceItem } from './maintenanceEngine';

export interface ComputedFuelRow extends FuelRecord {
  totalCost: number;
  computedEfficiency: number | null;
  efficiencyLabel: string;
}

export function formatCurrency(amount: number, symbol = '₹'): string {
  const locale = symbol === '₹' ? 'en-IN' : 'en-US';
  return `${symbol}${Math.round(amount).toLocaleString(locale)}`;
}

/**
 * Formats fuel/EV quantity to exact 2 decimals using integer hundredths
 * so summed displayed rows always reconcile identically with summary cards.
 */
export function formatFuelQuantity(quantity: number): string {
  const hundredths = Math.round((Number(quantity) || 0) * 100);
  return (hundredths / 100).toFixed(2);
}

export function computeFuelStats(
  fuelLogs: FuelRecord[],
  isEV: boolean,
  distanceUnit = 'km'
): {
  rows: ComputedFuelRow[];
  totalSpent: number;
  totalQuantity: number;
  avgPricePerUnit: number | null;
  avgEfficiency: number | null;
  bestEfficiency: number | null;
  lowestEfficiency: number | null;
  isEstimated: boolean;
} {
  const unitLabel = isEV ? 'kWh' : 'L';
  const effUnit = isEV ? `${distanceUnit}/${unitLabel}` : `${distanceUnit}/l`;

  const asc = [...fuelLogs].sort((a, b) => a.odometer - b.odometer || a.date.localeCompare(b.date));
  let lastFullOdo: number | null = null;
  let pooledQtyHundredths = 0;
  let totalCycleDist = 0;
  let totalCycleQty = 0;
  const effMap = new Map<string, number | null>();

  for (const log of asc) {
    const qtyHundredths = Math.round((Number(log.quantity) || 0) * 100);
    if (lastFullOdo === null) {
      if (log.fullTank) {
        lastFullOdo = log.odometer;
      }
      effMap.set(log.id, null);
      continue;
    }

    pooledQtyHundredths += qtyHundredths;
    if (log.fullTank) {
      const dist = log.odometer - lastFullOdo;
      const pooledQty = pooledQtyHundredths / 100;
      if (dist > 0 && pooledQty > 0) {
        effMap.set(log.id, Number((dist / pooledQty).toFixed(2)));
        totalCycleDist += dist;
        totalCycleQty += pooledQty;
      } else {
        effMap.set(log.id, null);
      }
      lastFullOdo = log.odometer;
      pooledQtyHundredths = 0;
    } else {
      effMap.set(log.id, null);
    }
  }

  const desc = [...asc].reverse();
  const rows: ComputedFuelRow[] = desc.map((log) => {
    const eff = effMap.get(log.id) ?? null;
    let efficiencyLabel = 'Baseline';
    if (!log.fullTank) {
      efficiencyLabel = 'Pooled (Partial)';
    } else if (eff !== null) {
      efficiencyLabel = `${eff.toFixed(1)} ${effUnit}`;
    }
    const cost =
      log.totalAmount !== undefined
        ? Math.round(log.totalAmount)
        : Math.round(log.quantity * log.pricePerUnit);
    return {
      ...log,
      totalCost: cost,
      computedEfficiency: eff,
      efficiencyLabel,
    };
  });

  const totalSpent = rows.reduce((s, r) => s + r.totalCost, 0);
  const totalQuantity =
    rows.reduce((s, r) => s + Math.round((Number(r.quantity) || 0) * 100), 0) / 100;
  const avgPricePerUnit = totalQuantity > 0 ? totalSpent / totalQuantity : null;

  const validEffs = rows
    .map((r) => r.computedEfficiency)
    .filter((v): v is number => v !== null && v > 0);

  let isEstimated = false;
  let fallbackEffs: number[] = [];
  let fallbackDist = 0;
  let fallbackQty = 0;

  // Fallback for partial-only logs (2+ refills with increasing odometer, no full-tank pair yet)
  if (validEffs.length === 0 && asc.length >= 2) {
    for (let i = 1; i < asc.length; i++) {
      const prev = asc[i - 1];
      const curr = asc[i];
      const dist = curr.odometer - prev.odometer;
      const prevQty = Math.round((Number(prev.quantity) || 0) * 100) / 100;
      if (dist > 0 && prevQty > 0) {
        const est = Number((dist / prevQty).toFixed(2));
        fallbackEffs.push(est);
        fallbackDist += dist;
        fallbackQty += prevQty;
        const row = rows.find((r) => r.id === curr.id);
        if (row) {
          row.computedEfficiency = est;
          row.efficiencyLabel = `~${est.toFixed(1)} ${effUnit} (Est.)`;
        }
      }
    }
    if (fallbackEffs.length > 0) {
      isEstimated = true;
    }
  }

  const effPool = validEffs.length > 0 ? validEffs : fallbackEffs;
  const avgEfficiency =
    validEffs.length > 0 && totalCycleQty > 0
      ? Number((totalCycleDist / totalCycleQty).toFixed(2))
      : fallbackQty > 0
        ? Number((fallbackDist / fallbackQty).toFixed(2))
        : null;
  const bestEfficiency = effPool.length > 0 ? Math.max(...effPool) : null;
  const lowestEfficiency = effPool.length > 0 ? Math.min(...effPool) : null;

  return {
    rows,
    totalSpent,
    totalQuantity,
    avgPricePerUnit,
    avgEfficiency,
    bestEfficiency,
    lowestEfficiency,
    isEstimated,
  };
}

export function computeDistanceTravelled(
  vehicle: VehicleProfile,
  odometerLogs: OdometerRecord[]
): number | null {
  const maxLogOdo = odometerLogs.reduce((max, o) => Math.max(max, o.value), 0);
  const currentOdo = Math.max(vehicle.odometer || 0, maxLogOdo);
  const initialOdo =
    vehicle.initialOdometer !== undefined
      ? vehicle.initialOdometer
      : odometerLogs.length > 0
        ? Math.min(...odometerLogs.map((o) => o.value))
        : 0;
  const diff = currentOdo - initialOdo;
  return diff > 0 ? diff : null;
}

function classifyExpenseGroup(e: ExpenseRecord):
  | 'purchase'
  | 'emi'
  | 'fuel'
  | 'ev_charging'
  | 'maintenance'
  | 'accessories'
  | 'insurance'
  | 'rto'
  | 'parking_toll'
  | 'other' {
  const id = (e.categoryId || '').toLowerCase();
  const name = (e.category || '').toLowerCase();

  if (id === 'vehicle_purchase' || name === 'purchase' || name === 'vehicle purchase' || name === 'down payment') {
    return 'purchase';
  }
  if (id === 'emi_loan' || name.includes('emi') || name.includes('loan')) {
    return 'emi';
  }
  if (id === 'ev_charging' || name.includes('ev charging')) {
    return 'ev_charging';
  }
  if (id === 'fuel' || name.includes('fuel') || name.includes('petrol') || name.includes('diesel')) {
    return 'fuel';
  }
  if (
    id === 'maintenance' ||
    id === 'engine_oil' ||
    id === 'spare_parts' ||
    name.includes('servicing') ||
    name.includes('service') ||
    name.includes('oil') ||
    name.includes('repair') ||
    name.includes('parts')
  ) {
    return 'maintenance';
  }
  if (id === 'helmet' || id === 'accessories' || name.includes('helmet') || name.includes('accessor')) {
    return 'accessories';
  }
  if (id === 'insurance' || name.includes('insurance')) {
    return 'insurance';
  }
  if (id === 'rto_puc' || name.includes('rto') || name.includes('registration') || name.includes('puc')) {
    return 'rto';
  }
  if (id === 'parking_toll_fines' || name.includes('parking') || name.includes('toll') || name.includes('fine') || name.includes('washing')) {
    return 'parking_toll';
  }
  return 'other';
}

export function computeVehicleMetrics(
  vehicle: VehicleProfile,
  expenses: ExpenseRecord[],
  fuelLogs: FuelRecord[],
  maintenanceLogs: MaintenanceRecord[],
  accessories: AccessoryRecord[],
  odometerLogs: OdometerRecord[] = []
) {
  const isEV = vehicle.fuelType === 'Electric';
  const fuelStats = computeFuelStats(fuelLogs, isEV);

  // Single source of truth: classify expenses without double-counting accessories/fuel/maintenance
  let fuelFromExpenses = 0;
  let evFromExpenses = 0;
  let maintFromExpenses = 0;
  let accFromExpenses = 0;
  let insuranceTotal = 0;
  let rtoTotal = 0;
  let parkingTollTotal = 0;
  let otherOpsTotal = 0;
  let emiPrincipalPaid = 0;
  let emiInterestPaid = 0;
  let emiTotalPaid = 0;

  for (const e of expenses) {
    const grp = classifyExpenseGroup(e);
    switch (grp) {
      case 'fuel':
        fuelFromExpenses += e.amount;
        break;
      case 'ev_charging':
        evFromExpenses += e.amount;
        break;
      case 'maintenance':
        maintFromExpenses += e.amount;
        break;
      case 'accessories':
        accFromExpenses += e.amount;
        break;
      case 'insurance':
        insuranceTotal += e.amount;
        break;
      case 'rto':
        rtoTotal += e.amount;
        break;
      case 'parking_toll':
        parkingTollTotal += e.amount;
        break;
      case 'emi':
        emiTotalPaid += e.amount;
        emiPrincipalPaid += Number(e.metadata?.principalComponent) || 0;
        emiInterestPaid += Number(e.metadata?.interestComponent) || 0;
        break;
      case 'purchase':
        // Tracked separately as asset purchase price, never added to operating cost
        break;
      default:
        otherOpsTotal += e.amount;
    }
  }

  // Fallback only if legacy records exist outside expenses
  const maintTotal =
    maintFromExpenses > 0
      ? maintFromExpenses
      : maintenanceLogs.reduce((s, m) => s + m.partsCost + m.labourCost, 0);

  const accTotal =
    accFromExpenses > 0 ? accFromExpenses : accessories.reduce((s, a) => s + a.cost, 0);

  const energySpent =
    fuelFromExpenses + evFromExpenses > 0
      ? fuelFromExpenses + evFromExpenses
      : fuelStats.totalSpent;

  const energySpentRounded = Math.round(energySpent);
  const maintTotalRounded = Math.round(maintTotal);
  const accTotalRounded = Math.round(accTotal);
  const insuranceTotalRounded = Math.round(insuranceTotal);
  const rtoTotalRounded = Math.round(rtoTotal);
  const parkingTollTotalRounded = Math.round(parkingTollTotal);
  const otherOpsCombined = Math.round(
    insuranceTotal + rtoTotal + parkingTollTotal + otherOpsTotal
  );
  const emiInterestRounded = Math.round(emiInterestPaid);

  const operatingCost =
    energySpentRounded +
    maintTotalRounded +
    accTotalRounded +
    otherOpsCombined +
    emiInterestRounded;

  const totalOwnershipCost = (vehicle.purchasePrice || 0) + operatingCost;

  const distanceTravelled = computeDistanceTravelled(vehicle, odometerLogs);

  const fuelCostPerKm =
    fuelStats.avgEfficiency !== null &&
    fuelStats.avgEfficiency > 0 &&
    fuelStats.avgPricePerUnit !== null
      ? fuelStats.avgPricePerUnit / fuelStats.avgEfficiency
      : null;

  const fuelPlusMaintCostPerKm =
    distanceTravelled !== null && distanceTravelled > 0 && energySpent + maintTotal > 0
      ? (energySpent + maintTotal) / distanceTravelled
      : null;

  const totalOwnershipCostPerKm =
    distanceTravelled !== null && distanceTravelled > 0 && totalOwnershipCost > 0
      ? totalOwnershipCost / distanceTravelled
      : null;

  const emiPaidTotal = emiTotalPaid > 0 ? emiTotalPaid : (vehicle.emiMonthly || 0) * (vehicle.emiPaidMonths || 0);
  const emiTotalPayable = (vehicle.emiMonthly || 0) * (vehicle.emiTotalMonths || 0);
  const loanOutstanding = Math.max(0, (vehicle.loanPrincipal || emiTotalPayable) - (emiPrincipalPaid || emiPaidTotal));

  // Evaluate vehicle-specific service schedule
  const evaluatedSchedule = evaluateServiceSchedule(vehicle, maintenanceLogs);
  const nextPendingService: EvaluatedServiceItem | null =
    evaluatedSchedule.find((s) => s.status !== 'Completed') || null;

  const serviceRemaining = nextPendingService?.remainingKmToMin ?? 0;
  const serviceTargetOdo = nextPendingService?.targetMinOdometer ?? vehicle.nextServiceOdometer;
  const serviceProgressPct =
    nextPendingService &&
    nextPendingService.targetMinOdometer !== null &&
    nextPendingService.anchorOdometer !== null
      ? Math.min(
          100,
          Math.max(
            0,
            Math.round(
              ((vehicle.odometer - nextPendingService.anchorOdometer) /
                Math.max(1, nextPendingService.targetMinOdometer - nextPendingService.anchorOdometer)) *
                100
            )
          )
        )
      : 0;

  return {
    fuelStats,
    energySpent: energySpentRounded,
    maintTotal: maintTotalRounded,
    accTotal: accTotalRounded,
    insuranceTotal: insuranceTotalRounded,
    rtoTotal: rtoTotalRounded,
    parkingTollTotal: parkingTollTotalRounded,
    otherOpsTotal: otherOpsCombined,
    operatingCost,
    totalOwnershipCost,
    distanceTravelled,
    fuelCostPerKm,
    fuelPlusMaintCostPerKm,
    runningCostPerKm: fuelPlusMaintCostPerKm,
    totalOwnershipCostPerKm,
    emiPaidTotal,
    emiPrincipalPaid,
    emiInterestPaid,
    loanOutstanding,
    evaluatedSchedule,
    nextPendingService,
    serviceRemaining,
    serviceTargetOdo,
    serviceProgressPct,
    totalTransactions: expenses.length,
  };
}

export function computeExpenseSummaries(
  expenses: ExpenseRecord[],
  todayIso: string = new Date().toISOString().slice(0, 10)
) {
  const yearPrefix = todayIso.slice(0, 4);
  const monthPrefix = todayIso.slice(0, 7);

  // Start of week (Monday) in UTC
  const parts = todayIso.split('-').map(Number);
  const todayUtc = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  const dayOfWeek = (todayUtc.getUTCDay() + 6) % 7;
  const weekStart = new Date(todayUtc.getTime() - dayOfWeek * 86400000).toISOString().slice(0, 10);

  let daily = 0;
  let weekly = 0;
  let monthly = 0;
  let yearly = 0;

  for (const e of expenses) {
    const grp = classifyExpenseGroup(e);
    if (grp === 'purchase') continue;
    if (e.date === todayIso) daily += e.amount;
    if (e.date >= weekStart && e.date <= todayIso) weekly += e.amount;
    if (e.date.startsWith(monthPrefix)) monthly += e.amount;
    if (e.date.startsWith(yearPrefix)) yearly += e.amount;
  }

  return { daily, weekly, monthly, yearly };
}

export function buildVehicleReminders(
  vehicle: VehicleProfile,
  customReminders: ReminderItem[],
  maintenanceLogs: MaintenanceRecord[] = []
): ReminderItem[] {
  const evaluated = evaluateServiceSchedule(vehicle, maintenanceLogs);
  const activeServices = evaluated.filter((e) => e.status !== 'Completed').slice(0, 2);

  const items: ReminderItem[] = activeServices.map((ev) => {
    const targetParts: string[] = [];
    if (ev.targetMinOdometer !== null) {
      targetParts.push(
        ev.targetMaxOdometer && ev.targetMaxOdometer !== ev.targetMinOdometer
          ? `${ev.targetMinOdometer.toLocaleString()}–${ev.targetMaxOdometer.toLocaleString()} km`
          : `${ev.targetMinOdometer.toLocaleString()} km`
      );
    }
    if (ev.targetMinDate) {
      targetParts.push(
        ev.targetMaxDate && ev.targetMaxDate !== ev.targetMinDate
          ? `${ev.targetMinDate} to ${ev.targetMaxDate}`
          : ev.targetMinDate
      );
    }

    const statusMap: Record<string, ReminderItem['status']> = {
      Overdue: 'Due Soon',
      Due: 'Due Soon',
      Approaching: 'Due Soon',
      Upcoming: 'Upcoming',
      Completed: 'Completed',
    };

    const pct =
      ev.targetMinOdometer !== null && ev.anchorOdometer !== null
        ? Math.min(
            100,
            Math.max(
              0,
              Math.round(
                ((vehicle.odometer - ev.anchorOdometer) /
                  Math.max(1, ev.targetMinOdometer - ev.anchorOdometer)) *
                  100
              )
            )
          )
        : 10;

    return {
      id: `rem_sched_${vehicle.id}_${ev.item.id}`,
      userId: vehicle.userId,
      vehicleId: vehicle.id,
      title: `${ev.item.title} (#${ev.item.serviceNumber})`,
      targetLabel: targetParts.join(' · ') || 'Schedule pending',
      progressPct: pct,
      status: statusMap[ev.status] || 'Upcoming',
      detail: ev.triggerReason,
    };
  });

  if (vehicle.pucExpiry && vehicle.fuelType !== 'Electric') {
    const days = Math.ceil((new Date(vehicle.pucExpiry).getTime() - Date.now()) / 86400000);
    const totalWindow = 365;
    const pct =
      days <= 0
        ? 100
        : Math.min(99, Math.max(3, Math.round(((totalWindow - Math.min(totalWindow, days)) / totalWindow) * 100)));
    items.push({
      id: `rem_puc_${vehicle.id}`,
      userId: vehicle.userId,
      vehicleId: vehicle.id,
      title: 'PUC Certificate Renewal',
      targetLabel: `Target: ${vehicle.pucExpiry}`,
      progressPct: pct,
      status: days <= 30 ? 'Due Soon' : 'Upcoming',
      detail: days >= 0 ? `${days.toLocaleString()} days remaining before renewal.` : `Expired ${Math.abs(days)} days ago.`,
    });
  }

  if (vehicle.odInsuranceExpiry) {
    const days = Math.ceil((new Date(vehicle.odInsuranceExpiry).getTime() - Date.now()) / 86400000);
    const totalWindow = 365;
    const pct =
      days <= 0
        ? 100
        : Math.min(99, Math.max(3, Math.round(((totalWindow - Math.min(totalWindow, days)) / totalWindow) * 100)));
    items.push({
      id: `rem_ins_od_${vehicle.id}`,
      userId: vehicle.userId,
      vehicleId: vehicle.id,
      title: 'Own-Damage (OD) Insurance Renewal',
      targetLabel: `Target: ${vehicle.odInsuranceExpiry}`,
      progressPct: pct,
      status: days <= 30 ? 'Due Soon' : 'Upcoming',
      detail: `${days >= 0 ? `${days.toLocaleString()} days remaining` : 'Expired'} · ${vehicle.odInsuranceProvider || vehicle.insuranceProvider || 'OD Policy'}`,
    });
  }

  if (vehicle.tpInsuranceExpiry) {
    const days = Math.ceil((new Date(vehicle.tpInsuranceExpiry).getTime() - Date.now()) / 86400000);
    const totalWindow = days > 400 ? 1825 : 365;
    const pct =
      days <= 0
        ? 100
        : Math.min(99, Math.max(3, Math.round(((totalWindow - Math.min(totalWindow, days)) / totalWindow) * 100)));
    items.push({
      id: `rem_ins_tp_${vehicle.id}`,
      userId: vehicle.userId,
      vehicleId: vehicle.id,
      title: 'Third-Party (TP) Insurance Renewal',
      targetLabel: `Target: ${vehicle.tpInsuranceExpiry}`,
      progressPct: pct,
      status: days <= 30 ? 'Due Soon' : 'Upcoming',
      detail: `${days >= 0 ? `${days.toLocaleString()} days remaining` : 'Expired'} · ${vehicle.tpInsuranceProvider || vehicle.insuranceProvider || 'TP Policy'}`,
    });
  }

  if (!vehicle.odInsuranceExpiry && !vehicle.tpInsuranceExpiry && vehicle.insuranceExpiry) {
    const days = Math.ceil((new Date(vehicle.insuranceExpiry).getTime() - Date.now()) / 86400000);
    const totalWindow = days > 400 ? 1825 : 365;
    const pct =
      days <= 0
        ? 100
        : Math.min(99, Math.max(3, Math.round(((totalWindow - Math.min(totalWindow, days)) / totalWindow) * 100)));
    items.push({
      id: `rem_ins_${vehicle.id}`,
      userId: vehicle.userId,
      vehicleId: vehicle.id,
      title: 'Insurance Renewal',
      targetLabel: `Target: ${vehicle.insuranceExpiry}`,
      progressPct: pct,
      status: days <= 30 ? 'Due Soon' : 'Upcoming',
      detail: `${days >= 0 ? `${days.toLocaleString()} days remaining` : 'Expired'} · ${vehicle.insuranceProvider || 'Policy'}`,
    });
  }

  return [...customReminders, ...items];
}

export function buildTimelineEvents(
  vehicle: VehicleProfile,
  fuelLogs: FuelRecord[],
  maintenanceLogs: MaintenanceRecord[],
  accessories: AccessoryRecord[],
  customEvents: TimelineEvent[],
  odometerLogs: OdometerRecord[] = []
): TimelineEvent[] {
  const list: TimelineEvent[] = customEvents.map((ev) => {
    if (ev.id.startsWith('tl_init_') && ev.vehicleId === vehicle.id) {
      return {
        ...ev,
        date: vehicle.purchaseDate || ev.date,
        odometer: vehicle.initialOdometer ?? ev.odometer,
        amount: vehicle.onRoadPrice || vehicle.purchasePrice || ev.amount,
        title: `${vehicle.year} ${vehicle.brand} ${vehicle.model} Registered`,
        description: `${vehicle.condition} · ${vehicle.fuelType}${vehicle.registration ? ` · ${vehicle.registration}` : ''}`,
      };
    }
    return ev;
  });

  maintenanceLogs.forEach((m) => {
    list.push({
      id: `tl_m_${m.id}`,
      userId: vehicle.userId,
      vehicleId: vehicle.id,
      type: 'service',
      date: m.date,
      odometer: m.odometer,
      amount: m.partsCost + m.labourCost,
      title: m.serviceType,
      description: `Serviced at ${m.serviceCenter}.`,
    });
  });

  accessories.forEach((a) => {
    list.push({
      id: `tl_a_${a.id}`,
      userId: vehicle.userId,
      vehicleId: vehicle.id,
      type: 'accessory',
      date: a.date,
      // Accessories do not capture an odometer reading at purchase time
      odometer: 0,
      amount: a.cost,
      title: `${a.name} (${a.brand})`,
      description: `Purchased from ${a.shop} · Warranty: ${a.warranty}.`,
    });
  });

  fuelLogs.forEach((f) => {
    list.push({
      id: `tl_f_${f.id}`,
      userId: vehicle.userId,
      vehicleId: vehicle.id,
      type: 'fuel',
      date: f.date,
      odometer: f.odometer,
      amount: f.totalAmount ?? Math.round(f.quantity * f.pricePerUnit),
      title: `${vehicle.fuelType === 'Electric' ? 'Charged' : 'Refilled'} at ${f.station}`,
      description: `${formatFuelQuantity(f.quantity)} ${vehicle.fuelType === 'Electric' ? 'kWh' : 'L'} · ${f.fullTank ? 'Full tank' : 'Partial'}`,
    });
  });

  odometerLogs
    .filter((o) => o.source === 'manual' || o.source === 'correction')
    .forEach((o) => {
      list.push({
        id: `tl_o_${o.id}`,
        userId: vehicle.userId,
        vehicleId: vehicle.id,
        type: 'odometer',
        date: o.date,
        odometer: o.value,
        amount: 0,
        title: o.isCorrection ? 'Odometer Correction' : 'Odometer Reading Logged',
        description: o.notes || `Meter recorded at ${o.value.toLocaleString()} km`,
      });
    });

  return list.sort((a, b) => b.date.localeCompare(a.date) || b.odometer - a.odometer);
}

export function downloadCSV(filename: string, headers: string[], rows: (string | number)[][]) {
  const escape = (val: string | number) => {
    const s = String(val ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csvContent = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
