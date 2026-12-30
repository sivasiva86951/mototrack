import assert from 'node:assert/strict';
import test from 'node:test';
import { getCategoryConfigByIdOrName } from '../src/config/expenseCategories';
import { computeFuelStats, computeVehicleMetrics, formatFuelQuantity } from '../src/utils/calculations';
import { mergeDatabases } from '../src/utils/dbMerge';
import type { UserDatabase } from '../src/types';
import {
  formatIndianRegistrationInput,
  normalizeIndianRegistration,
  validateIndianRegistration,
} from '../src/utils/indianRegistration';
import type { FuelRecord, VehicleProfile } from '../src/types';

test('Indian Registration: formats lowercase, hyphens, and spaces cleanly', () => {
  assert.equal(formatIndianRegistrationInput('tn31dx4152'), 'TN 31 DX 4152');
  assert.equal(formatIndianRegistrationInput('ka03ab1234'), 'KA 03 AB 1234');
  assert.equal(formatIndianRegistrationInput('TN-31-DX-4152'), 'TN 31 DX 4152');
  assert.equal(formatIndianRegistrationInput('dl8cab1234'), 'DL 8C AB 1234');
  assert.equal(formatIndianRegistrationInput('bh12ab1234'), 'BH 12 AB 1234');
  assert.equal(formatIndianRegistrationInput('22bh1234ab'), '22 BH 1234 AB');
});

test('Indian Registration: validates standard, BH, 5-digit, invalid, and duplicate plates', () => {
  const validPlates = [
    'TN 31 DX 4152',
    'TN31DX4152',
    'TN-31-DX-4152',
    'KA 03 AB 1234',
    'KL 07 CD 5678',
    'MH 12 EF 9012',
    'DL 8C AB 1234',
    'DL 01 AB 1234',
    'AP 39 XX 1234',
    'TS 09 XX 1234',
    'UP 16 AB 1234',
    'GJ 01 AA 1234',
    'WB 02 AB 1234',
    'PY 01 AB 1234',
    'BH 12 AB 1234',
    '22 BH 1234 AB',
    'TN 31 DX 12345',
  ];

  for (const plate of validPlates) {
    const res = validateIndianRegistration(plate);
    assert.equal(res.valid, true, `Expected ${plate} to be valid, got: ${res.error}`);
  }

  assert.equal(validateIndianRegistration('XX 99 ZZ 1234').valid, false);
  assert.equal(validateIndianRegistration('INVALID').valid, false);

  const dup = validateIndianRegistration('tn31dx4152', {
    existingNormalized: [normalizeIndianRegistration('TN 31 DX 4152')],
  });
  assert.equal(dup.valid, false);
  assert.match(dup.error || '', /already registered/i);
});

test('Category Config Engine: Helmet & Insurance hide odometer, Fuel requires quantity & odometer', () => {
  const helmet = getCategoryConfigByIdOrName('helmet');
  assert.equal(helmet.hiddenFields.includes('odometer'), true);
  assert.equal(helmet.hiddenFields.includes('quantity'), true);
  assert.equal(helmet.requiredFields.includes('title'), true);

  const insurance = getCategoryConfigByIdOrName('insurance');
  assert.equal(insurance.hiddenFields.includes('odometer'), true);
  assert.equal(insurance.requiredFields.includes('insuranceCompany'), true);
  assert.equal(insurance.requiredFields.includes('expiryDate'), true);

  const fuel = getCategoryConfigByIdOrName('fuel');
  assert.equal(fuel.requiredFields.includes('quantity'), true);
  assert.equal(fuel.requiredFields.includes('odometer'), true);

  const maint = getCategoryConfigByIdOrName('maintenance');
  assert.equal(maint.optionalFields.includes('odometer'), true);
  assert.equal(maint.requiredFields.includes('serviceType'), true);
});

test('Calculations: Zero state has no divide-by-zero and distinguishes unmeasured mileage', () => {
  const v: VehicleProfile = {
    id: 'v1',
    userId: 'u1',
    brand: 'Honda',
    model: 'City',
    year: 2025,
    category: 'Car',
    vehicleType: 'car',
    themeId: 'car-suv',
    registration: 'TN 31 DX 4152',
    fuelType: 'Petrol',
    purchaseDate: '2025-01-01',
    purchasePrice: 0,
    onRoadPrice: 0,
    odometer: 1000,
    initialOdometer: 1000,
    downPayment: 0,
    loanPrincipal: 0,
    emiMonthly: 0,
    emiTotalMonths: 0,
    emiPaidMonths: 0,
    rcValidUntil: '',
    insuranceProvider: '',
    insuranceExpiry: '',
    pucExpiry: '',
    periodicServiceKm: 5000,
    engineOilKm: 3000,
    chainLubeKm: 500,
    lastServiceOdometer: 1000,
    nextServiceOdometer: 6000,
    createdAt: '2025-01-01T00:00:00Z',
  };

  const m = computeVehicleMetrics(v, [], [], [], [], []);
  assert.equal(m.operatingCost, 0);
  assert.equal(m.fuelStats.totalSpent, 0);
  assert.equal(m.fuelStats.avgEfficiency, null);
  assert.equal(m.distanceTravelled, null);
  assert.equal(m.fuelCostPerKm, null);
  assert.equal(m.totalTransactions, 0);
});

test('Fuel Mileage: Full-tank-to-full-tank pools partial refills accurately', () => {
  const logs: FuelRecord[] = [
    {
      id: 'f1',
      userId: 'u1',
      vehicleId: 'v1',
      date: '2026-01-01',
      station: 'Shell',
      odometer: 1000,
      quantity: 10,
      pricePerUnit: 100,
      fullTank: true,
      createdAt: '2026-01-01T00:00:00Z',
    },
    {
      id: 'f2',
      userId: 'u1',
      vehicleId: 'v1',
      date: '2026-01-05',
      station: 'HPCL',
      odometer: 1200,
      quantity: 4,
      pricePerUnit: 100,
      fullTank: false,
      createdAt: '2026-01-05T00:00:00Z',
    },
    {
      id: 'f3',
      userId: 'u1',
      vehicleId: 'v1',
      date: '2026-01-10',
      station: 'Shell',
      odometer: 1400,
      quantity: 6,
      pricePerUnit: 100,
      fullTank: true,
      createdAt: '2026-01-10T00:00:00Z',
    },
  ];

  const stats = computeFuelStats(logs, false, 'km');
  // Distance = 1400 - 1000 = 400 km; Pooled qty = 4 + 6 = 10 L -> 40.0 km/l
  assert.equal(stats.avgEfficiency, 40.0);
  assert.equal(stats.totalSpent, 2000);
});

test('Fuel Calculations: 2-decimal quantity sums match card totals exactly and avgEfficiency is distance-weighted', () => {
  const logs: FuelRecord[] = [
    { id: 'q1', userId: 'u1', vehicleId: 'v1', date: '2026-11-01', station: 'IOC', odometer: 0, quantity: 1.85, pricePerUnit: 108.11, totalAmount: 200, fullTank: true, createdAt: '' },
    { id: 'q2', userId: 'u1', vehicleId: 'v1', date: '2026-11-05', station: 'IOC', odometer: 100, quantity: 1.85, pricePerUnit: 108.11, totalAmount: 200, fullTank: true, createdAt: '' },
    { id: 'q3', userId: 'u1', vehicleId: 'v1', date: '2026-11-10', station: 'BPCL', odometer: 500, quantity: 10.0, pricePerUnit: 105.0, totalAmount: 1050, fullTank: true, createdAt: '' },
    { id: 'q4', userId: 'u1', vehicleId: 'v1', date: '2026-11-15', station: 'HPCL', odometer: 560, quantity: 2.44, pricePerUnit: 102.46, totalAmount: 250, fullTank: false, createdAt: '' },
  ];
  const stats = computeFuelStats(logs, false, 'km');
  const displayedSum = stats.rows.reduce((s, r) => s + Number(formatFuelQuantity(r.quantity)), 0);
  assert.equal(formatFuelQuantity(displayedSum), formatFuelQuantity(stats.totalQuantity));
  assert.equal(stats.totalQuantity, 16.14);
  assert.equal(stats.totalSpent, 1700);
  // Distance-weighted avg: (100 + 400) / (1.85 + 10.00) = 500 / 11.85 = 42.19
  assert.equal(stats.avgEfficiency, 42.19);
});

import { computeExpenseSummaries } from '../src/utils/calculations';
import {
  evaluateServiceSchedule,
  getDefaultScheduleForVehicle,
  parseManualScheduleText,
} from '../src/utils/maintenanceEngine';
import type { AccessoryRecord, ExpenseRecord, MaintenanceRecord } from '../src/types';

function makeNs200(overrides: Partial<VehicleProfile> = {}): VehicleProfile {
  return {
    id: 'v_ns200',
    userId: 'u1',
    brand: 'Bajaj',
    model: 'Pulsar NS200',
    year: 2026,
    category: 'Motorcycle',
    vehicleType: 'motorcycle',
    themeId: 'naked-sport',
    registration: 'TN 31 DX 4152',
    fuelType: 'Petrol',
    condition: 'New',
    purchaseDate: '2026-12-01',
    purchasePrice: 158000,
    onRoadPrice: 178000,
    odometer: 65,
    initialOdometer: 0,
    downPayment: 40000,
    loanPrincipal: 118000,
    emiMonthly: 5500,
    emiTotalMonths: 24,
    emiPaidMonths: 0,
    rcValidUntil: '',
    insuranceProvider: '',
    insuranceExpiry: '',
    pucExpiry: '',
    periodicServiceKm: 5000,
    engineOilKm: 3000,
    chainLubeKm: 500,
    lastServiceOdometer: 0,
    nextServiceOdometer: 500,
    serviceSchedule: getDefaultScheduleForVehicle('motorcycle'),
    createdAt: '2026-12-01T00:00:00Z',
    ...overrides,
  };
}

test('Maintenance Engine: New Pulsar NS200 at 65 km calculates 435 km remaining and 17 days remaining', () => {
  const bike = makeNs200({ odometer: 65, purchaseDate: '2026-12-01' });
  const evals = evaluateServiceSchedule(bike, [], '2026-12-14');
  const first = evals[0];
  assert.equal(first.status, 'Upcoming');
  assert.equal(first.targetMinOdometer, 500);
  assert.equal(first.targetMaxOdometer, 750);
  assert.equal(first.remainingKmToMin, 435);
  assert.equal(first.remainingKmToMax, 685);
  assert.equal(first.daysElapsed, 13);
  assert.equal(first.remainingDaysToMin, 17);
  assert.equal(first.remainingDaysToMax, 32);
});

test('Maintenance Engine: Independent distance & time triggers (Due / Overdue)', () => {
  // Distance within 500-750 km even if only 5 days elapsed -> Due
  const distDue = makeNs200({ odometer: 550, purchaseDate: '2026-12-10' });
  assert.equal(evaluateServiceSchedule(distDue, [], '2026-12-15')[0].status, 'Due');

  // Distance above 750 km -> Overdue
  const distOver = makeNs200({ odometer: 800, purchaseDate: '2026-12-10' });
  assert.equal(evaluateServiceSchedule(distOver, [], '2026-12-15')[0].status, 'Overdue');

  // Time within 30-45 days even at 100 km -> Due
  const timeDue = makeNs200({ odometer: 100, purchaseDate: '2026-11-10' });
  assert.equal(evaluateServiceSchedule(timeDue, [], '2026-12-14')[0].status, 'Due');

  // Time above 45 days -> Overdue
  const timeOver = makeNs200({ odometer: 100, purchaseDate: '2026-10-01' });
  assert.equal(evaluateServiceSchedule(timeOver, [], '2026-12-14')[0].status, 'Overdue');
});

test('Maintenance Engine: Completed First Service anchors Second Service from actual completed odometer & date', () => {
  const bike = makeNs200({ odometer: 700, purchaseDate: '2026-12-01' });
  const maint: MaintenanceRecord[] = [
    {
      id: 'm1',
      userId: 'u1',
      vehicleId: 'v_ns200',
      serviceType: 'First Service',
      date: '2026-12-20',
      odometer: 650,
      serviceCenter: 'Bajaj Service',
      partsCost: 850,
      labourCost: 0,
      nextDueOdometer: 3650,
      createdAt: '2026-12-20T00:00:00Z',
    },
  ];
  const evals = evaluateServiceSchedule(bike, maint, '2026-12-25');
  assert.equal(evals[0].status, 'Completed');
  assert.equal(evals[1].status, 'Upcoming');
  // Second service is 3000-4000 km AFTER 650 km -> 3650-4650 km
  assert.equal(evals[1].targetMinOdometer, 3650);
  assert.equal(evals[1].targetMaxOdometer, 4650);
  assert.equal(evals[1].remainingKmToMin, 2950);
});

test('Calculations: Zero double-counting for Helmet & Purchase/EMI', () => {
  const bike = makeNs200({ odometer: 65, purchasePrice: 158000 });
  const expenses: ExpenseRecord[] = [
    {
      id: 'e1',
      userId: 'u1',
      vehicleId: 'v_ns200',
      title: 'Axor Helmet',
      category: 'Helmet',
      categoryId: 'helmet',
      amount: 6999,
      date: '2026-11-09',
      paymentMethod: 'UPI',
      createdAt: '2026-11-09T00:00:00Z',
    },
    {
      id: 'e2',
      userId: 'u1',
      vehicleId: 'v_ns200',
      title: 'Vehicle Purchase',
      category: 'Purchase',
      categoryId: 'vehicle_purchase',
      amount: 158000,
      date: '2026-12-01',
      paymentMethod: 'UPI',
      createdAt: '2026-12-01T00:00:00Z',
    },
  ];
  const acc: AccessoryRecord[] = [
    {
      id: 'a1',
      userId: 'u1',
      vehicleId: 'v_ns200',
      name: 'Axor Helmet',
      brand: 'Axor',
      cost: 6999,
      date: '2026-11-09',
      shop: 'Store',
      warranty: '1 Year',
      createdAt: '2026-11-09T00:00:00Z',
    },
  ];

  const metrics = computeVehicleMetrics(bike, expenses, [], [], acc, []);
  // Must be 6999 (NOT 13998 and NOT 164999)
  assert.equal(metrics.accTotal, 6999);
  assert.equal(metrics.operatingCost, 6999);
  assert.equal(metrics.totalOwnershipCost, 158000 + 6999);
});

test('Manual Import & Expense Summaries: parses manual text as unverified and computes daily/monthly/yearly totals', () => {
  const parsed = parseManualScheduleText('1, First Service, 500-750, 30-45, purchase, Engine oil, Page 42');
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].verified, false);
  assert.equal(parsed[0].minOdometer, 500);
  assert.equal(parsed[0].maxOdometer, 750);

  const expenses: ExpenseRecord[] = [
    { id: '1', userId: 'u1', vehicleId: 'v1', title: 'Fuel', category: 'Fuel', categoryId: 'fuel', amount: 500, date: '2026-12-14', paymentMethod: 'UPI', createdAt: '' },
    { id: '2', userId: 'u1', vehicleId: 'v1', title: 'Toll', category: 'Parking / Toll / Washing / Fines', categoryId: 'parking_toll_fines', amount: 120, date: '2026-12-10', paymentMethod: 'UPI', createdAt: '' },
  ];
  const sums = computeExpenseSummaries(expenses, '2026-12-14');
  assert.equal(sums.daily, 500);
  assert.equal(sums.weekly, 500);
  assert.equal(sums.monthly, 620);
  assert.equal(sums.yearly, 620);
});

test('Default Maintenance Schedules: generates vehicle-type defaults without preloading brand manuals', () => {
  const motoSched = getDefaultScheduleForVehicle('motorcycle');
  const carSched = getDefaultScheduleForVehicle('car');
  const evSched = getDefaultScheduleForVehicle('ev');

  assert.ok(motoSched.length >= 2);
  assert.ok(carSched.length >= 2);
  assert.ok(evSched.length >= 2);
  assert.equal(motoSched[0].manualRef, 'Default Motorcycle Schedule (Editable)');
  assert.equal(evSched[0].manualRef, undefined);
});

import { resolveCategoryVisual } from '../src/utils/categoryVisuals';
import { extractSpecsFromPages } from '../src/utils/manualExtractor';

test('Smart Manual Extractor: extracts specs and service intervals with page citations and never invents missing values', () => {
  const samplePages = [
    {
      page: 12,
      text: 'Engine capacity 199.5 cc. Recommended Engine oil: Bajaj 10000 oil. Oil capacity 1.2 L. Battery 12V 8Ah. Front Tyre 25 PSI.',
    },
    {
      page: 24,
      text: '1st Free Service 30~45 Days 500~750 Kms\n2nd Free Service 240 Days 4500~5000 Kms',
    },
  ];
  const { fields, scheduleDrafts } = extractSpecsFromPages(samplePages, 'NS200_Manual.pdf');
  assert.equal(fields.some((f) => f.label === 'Engine Capacity' && f.value === '199.5' && f.sourcePage === 'Page 12'), true);
  assert.equal(fields.some((f) => f.label === 'Engine Oil Specification' && f.sourcePage === 'Page 12'), true);
  assert.equal(fields.some((f) => f.label === 'Tyre Pressure' && f.value === '25'), true);
  assert.equal(scheduleDrafts.length >= 2, true);
  assert.equal(scheduleDrafts[0].verified, false);
  assert.equal(scheduleDrafts[0].manualPage, 'Page 24');

  // Empty/unrelated text must not invent values
  const emptyRes = extractSpecsFromPages([{ page: 1, text: 'Table of contents' }], 'Empty.pdf');
  assert.equal(emptyRes.fields.length, 0);
  assert.equal(emptyRes.scheduleDrafts.length, 0);
});

test('Smart Category Visuals: resolves dedicated artwork/icons for every category without requiring user images', () => {
  assert.equal(resolveCategoryVisual('Helmet').key, 'helmet');
  assert.equal(resolveCategoryVisual('Engine Oil').key, 'engine_oil');
  assert.equal(resolveCategoryVisual('Tyres').key, 'tyres');
  assert.equal(resolveCategoryVisual('Battery').key, 'battery');
  assert.equal(resolveCategoryVisual('EV Charging').key, 'ev_charging');
  assert.equal(resolveCategoryVisual('Fuel / Petrol').key, 'fuel');
  assert.equal(resolveCategoryVisual('Insurance').key, 'insurance');
  assert.equal(resolveCategoryVisual('Parking').key, 'parking');
  assert.equal(resolveCategoryVisual('Toll').key, 'toll');
  assert.equal(resolveCategoryVisual('Washing').key, 'washing');
  assert.equal(resolveCategoryVisual('Registration / RTO').key, 'registration');
  assert.equal(resolveCategoryVisual('EMI / Loan').key, 'emi');
  assert.equal(resolveCategoryVisual('Maintenance').key, 'maintenance');
  assert.equal(resolveCategoryVisual('Riding Jacket').key, 'accessories');
});

import { reconstructLinesFromPdfItems } from '../src/utils/manualExtractor';

test('Regression (Pulsar_NS200_JL31.pdf): reconstructs multi-column tables and maps 500-750 to Service #1, not 29500-30000', () => {
  // Simulate coordinate-based PDF items on Page 52 (services 1..7) and Page 53 (services 8..16)
  const page52Items = [
    { str: '1st Free Service', transform: [1, 0, 0, 1, 50, 700] },
    { str: '30~45', transform: [1, 0, 0, 1, 180, 700] },
    { str: '500~750', transform: [1, 0, 0, 1, 280, 700] },
    { str: 'KMS', transform: [1, 0, 0, 1, 50, 620] },
    { str: '500~750', transform: [1, 0, 0, 1, 150, 620] },
    { str: '4500~5000', transform: [1, 0, 0, 1, 210, 620] },
    { str: '9500~10000', transform: [1, 0, 0, 1, 270, 620] },
    { str: '14500~15000', transform: [1, 0, 0, 1, 330, 620] },
    { str: '19500~20000', transform: [1, 0, 0, 1, 390, 620] },
    { str: '24500~25000', transform: [1, 0, 0, 1, 450, 620] },
    { str: '29500~30000', transform: [1, 0, 0, 1, 510, 620] },
  ];
  const page53Items = [
    { str: '34500~35000', transform: [1, 0, 0, 1, 100, 620] },
    { str: '39500~40000', transform: [1, 0, 0, 1, 160, 620] },
    { str: '44500~45000', transform: [1, 0, 0, 1, 220, 620] },
    { str: '49500~50000', transform: [1, 0, 0, 1, 280, 620] },
    { str: '54500~55000', transform: [1, 0, 0, 1, 340, 620] },
    { str: '59500~60000', transform: [1, 0, 0, 1, 400, 620] },
    { str: '64500~65000', transform: [1, 0, 0, 1, 460, 620] },
    { str: '69500~70000', transform: [1, 0, 0, 1, 520, 620] },
    { str: '74500~75000', transform: [1, 0, 0, 1, 580, 620] },
  ];

  const lines52 = reconstructLinesFromPdfItems(page52Items);
  const lines53 = reconstructLinesFromPdfItems(page53Items);

  const { scheduleDrafts } = extractSpecsFromPages(
    [
      { page: 52, text: lines52.join('\n'), lines: lines52 },
      { page: 53, text: lines53.join('\n'), lines: lines53 },
    ],
    'Pulsar_NS200_JL31.pdf'
  );

  assert.equal(scheduleDrafts.length, 16);
  assert.equal(scheduleDrafts[0].serviceNumber, 1);
  assert.equal(scheduleDrafts[0].minOdometer, 500);
  assert.equal(scheduleDrafts[0].maxOdometer, 750);
  assert.equal(scheduleDrafts[0].minDays, 30);
  assert.equal(scheduleDrafts[0].maxDays, 45);
  assert.equal(scheduleDrafts[0].manualPage, 'Page 52');

  assert.equal(scheduleDrafts[1].serviceNumber, 2);
  assert.equal(scheduleDrafts[1].minOdometer, 4500);
  assert.equal(scheduleDrafts[1].maxOdometer, 5000);

  assert.equal(scheduleDrafts[6].serviceNumber, 7);
  assert.equal(scheduleDrafts[6].minOdometer, 29500);
  assert.equal(scheduleDrafts[6].maxOdometer, 30000);

  assert.equal(scheduleDrafts[13].serviceNumber, 14);
  assert.equal(scheduleDrafts[13].minOdometer, 64500);
  assert.equal(scheduleDrafts[13].maxOdometer, 65000);
  assert.equal(scheduleDrafts[13].manualPage, 'Page 53');

  assert.equal(scheduleDrafts[15].serviceNumber, 16);
  assert.equal(scheduleDrafts[15].minOdometer, 74500);
  assert.equal(scheduleDrafts[15].maxOdometer, 75000);
});

function createTestDb(overrides: Partial<UserDatabase> = {}): UserDatabase {
  return {
    vehicles: [],
    vehicleDocuments: [],
    vaultDocuments: [],
    documentJobs: [],
    extractedSpecs: [],
    scheduleHistory: [],
    expenses: [],
    fuelLogs: [],
    odometerLogs: [],
    maintenanceLogs: [],
    accessories: [],
    customEvents: [],
    customReminders: [],
    auditLogs: [],
    deletedIds: {},
    ...overrides,
  };
}

test('Cloud Merge: updatedAt picks newer edit in both directions and preserves stripped media', () => {
  const baseVeh = makeNs200({
    purchaseDate: '2026-12-14',
    imageUrl: 'data:image/png;base64,LOCAL_PHOTO',
    createdAt: '2026-12-14T05:00:00.000Z',
  });
  const cloudVeh: VehicleProfile = {
    ...baseVeh,
    purchaseDate: '2026-11-09',
    imageUrl: '',
    updatedAt: '2026-12-28T09:00:00.000Z',
  };

  const r1 = mergeDatabases(
    createTestDb({ vehicles: [baseVeh] }),
    createTestDb({ vehicles: [cloudVeh] }),
    'u_mobile'
  );
  assert.equal(r1.changedLocal, true);
  assert.equal(r1.changedCloud, false);
  assert.equal(r1.merged.vehicles[0].purchaseDate, '2026-11-09');
  assert.equal(r1.merged.vehicles[0].imageUrl, 'data:image/png;base64,LOCAL_PHOTO');

  // Second merge after converging must NOT trigger cloud echo even though cloud stripped imageUrl
  const r2 = mergeDatabases(r1.merged, createTestDb({ vehicles: [cloudVeh] }), 'u_mobile');
  assert.equal(r2.changedLocal, false);
  assert.equal(r2.changedCloud, false);

  // Newer local edit wins and flags changedCloud
  const localNewer: VehicleProfile = {
    ...r1.merged.vehicles[0],
    purchaseDate: '2026-11-12',
    updatedAt: '2026-12-30T10:00:00.000Z',
  };
  const r3 = mergeDatabases(
    createTestDb({ vehicles: [localNewer] }),
    createTestDb({ vehicles: [cloudVeh] }),
    'u_mobile'
  );
  assert.equal(r3.changedLocal, false);
  assert.equal(r3.changedCloud, true);
  assert.equal(r3.merged.vehicles[0].purchaseDate, '2026-11-12');
});

test('Cloud Merge: heals legacy diverged records using auditLogs timestamps and cloud tie-breaker', () => {
  const localStale = makeNs200({
    purchaseDate: '2026-12-14',
    createdAt: '2026-12-14T05:00:00.000Z',
  });
  const cloudEdited = makeNs200({
    purchaseDate: '2026-11-09',
    createdAt: '2026-12-14T05:00:00.000Z',
  });
  const editAudit = {
    id: 'aud_1',
    userId: 'u_web',
    userName: 'Rider',
    userEmail: 'r@example.com',
    vehicleId: localStale.id,
    vehicleLabel: 'Bajaj Pulsar NS200',
    recordType: 'vehicle' as const,
    recordId: localStale.id,
    recordLabel: 'Bajaj Pulsar NS200',
    action: 'Updated' as const,
    previousValue: { brand: 'Bajaj' },
    updatedValue: { brand: 'Bajaj' },
    timestamp: '2026-12-28T08:00:00.000Z',
  };

  // Case 1: Only cloud has the edit audit entry
  const r1 = mergeDatabases(
    createTestDb({ vehicles: [localStale] }),
    createTestDb({ vehicles: [cloudEdited], auditLogs: [editAudit] }),
    'u_mobile'
  );
  assert.equal(r1.changedLocal, true);
  assert.equal(r1.changedCloud, false);
  assert.equal(r1.merged.vehicles[0].purchaseDate, '2026-11-09');

  // Case 2: Both already received editAudit, still diverged without updatedAt -> converges to cloud
  const r2 = mergeDatabases(
    createTestDb({ vehicles: [localStale], auditLogs: [editAudit] }),
    createTestDb({ vehicles: [cloudEdited], auditLogs: [editAudit] }),
    'u_mobile'
  );
  assert.equal(r2.changedLocal, true);
  assert.equal(r2.changedCloud, false);
  assert.equal(r2.merged.vehicles[0].purchaseDate, '2026-11-09');
});

test('Cloud Merge: respects tombstones, resurrects newer edits, and never deletes auditLogs', () => {
  const oldFuel: FuelRecord = {
    id: 'fuel_1',
    userId: 'u1',
    vehicleId: 'v1',
    date: '2026-12-01',
    station: 'IOC',
    odometer: 100,
    quantity: 2,
    pricePerUnit: 100,
    fullTank: false,
    createdAt: '2026-12-01T00:00:00.000Z',
  };
  const delAudit = {
    id: 'aud_del',
    userId: 'u1',
    userName: 'Rider',
    userEmail: 'r@example.com',
    vehicleId: 'v1',
    vehicleLabel: 'Bike',
    recordType: 'fuel' as const,
    recordId: 'fuel_1',
    recordLabel: 'IOC',
    action: 'Deleted' as const,
    previousValue: null,
    updatedValue: null,
    timestamp: '2026-12-02T00:00:00.000Z',
  };

  const deleted = mergeDatabases(
    createTestDb({ fuelLogs: [oldFuel], auditLogs: [delAudit], deletedIds: { aud_del: '2026-12-03T00:00:00.000Z' } }),
    createTestDb({ deletedIds: { fuel_1: '2026-12-02T00:00:00.000Z' } }),
    'u1'
  );
  assert.equal(deleted.merged.fuelLogs.length, 0);
  assert.equal(deleted.merged.auditLogs?.length, 1);

  const resurrected = mergeDatabases(
    createTestDb({ fuelLogs: [{ ...oldFuel, updatedAt: '2026-12-04T00:00:00.000Z' }] }),
    createTestDb({ deletedIds: { fuel_1: '2026-12-02T00:00:00.000Z' } }),
    'u1'
  );
  assert.equal(resurrected.merged.fuelLogs.length, 1);
});
