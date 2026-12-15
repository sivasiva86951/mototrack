import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { applyVehicleTheme, getDefaultThemeForVehicleType } from '../themes';
import type {
  AccessoryRecord,
  AuthUser,
  DocumentProcessingJob,
  ExpenseRecord,
  ExtractedSpecField,
  ExtractedVehicleSpecs,
  FuelRecord,
  MaintenanceRecord,
  MaintenanceScheduleHistoryEntry,
  OdometerRecord,
  OnboardingState,
  ReminderItem,
  ServiceScheduleItem,
  ThemeId,
  TimelineEvent,
  UserDatabase,
  VehicleDocument,
  VehicleProfile,
} from '../types';
import { getDefaultScheduleForVehicle } from '../utils/maintenanceEngine';
import { processManualFile } from '../utils/manualExtractor';

const USERS_KEY = 'mototrack_users_v1';
const SESSION_KEY = 'mototrack_session_v1';
const VISITOR_TOUR_KEY = 'mototrack_visitor_tour_v1';
const DB_PREFIX = 'mototrack_db_';

const LEGACY_USERS_KEY = 'autotrack_users_v1';
const LEGACY_SESSION_KEY = 'autotrack_session_v1';
const LEGACY_VISITOR_TOUR_KEY = 'autotrack_visitor_tour_v1';
const LEGACY_DB_PREFIX = 'autotrack_db_';

function migrateLegacyStorageKeys() {
  try {
    if (!localStorage.getItem(USERS_KEY) && localStorage.getItem(LEGACY_USERS_KEY)) {
      localStorage.setItem(USERS_KEY, localStorage.getItem(LEGACY_USERS_KEY)!);
    }
    if (!localStorage.getItem(SESSION_KEY) && localStorage.getItem(LEGACY_SESSION_KEY)) {
      localStorage.setItem(SESSION_KEY, localStorage.getItem(LEGACY_SESSION_KEY)!);
    }
    if (!localStorage.getItem(VISITOR_TOUR_KEY) && localStorage.getItem(LEGACY_VISITOR_TOUR_KEY)) {
      localStorage.setItem(VISITOR_TOUR_KEY, localStorage.getItem(LEGACY_VISITOR_TOUR_KEY)!);
    }
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(LEGACY_DB_PREFIX)) {
        const suffix = key.slice(LEGACY_DB_PREFIX.length);
        const newKey = DB_PREFIX + suffix;
        if (!localStorage.getItem(newKey)) {
          const val = localStorage.getItem(key);
          if (val) localStorage.setItem(newKey, val);
        }
      }
    }
  } catch {
    // ignore storage errors
  }
}

migrateLegacyStorageKeys();

function createEmptyDb(): UserDatabase {
  return {
    vehicles: [],
    vehicleDocuments: [],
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
  };
}

async function hashPassword(password: string, salt = 'mototrack_salt_'): Promise<string> {
  try {
    if (window.crypto?.subtle) {
      const data = new TextEncoder().encode(salt + password);
      const buf = await window.crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // fallback below
  }
  return btoa(unescape(encodeURIComponent('mt_' + password)));
}

function loadUsers(): AuthUser[] {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    if (raw) return JSON.parse(raw) as AuthUser[];
  } catch {
    // ignore
  }
  return [];
}

function saveUsers(users: AuthUser[]) {
  try {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  } catch {
    // ignore
  }
}

function loadUserDb(userId: string): UserDatabase {
  if (!userId) return createEmptyDb();
  try {
    const raw = localStorage.getItem(DB_PREFIX + userId);
    if (raw) {
      const parsed = JSON.parse(raw) as UserDatabase;
      return {
        vehicles: parsed.vehicles || [],
        vehicleDocuments: parsed.vehicleDocuments || [],
        documentJobs: parsed.documentJobs || [],
        extractedSpecs: parsed.extractedSpecs || [],
        scheduleHistory: parsed.scheduleHistory || [],
        expenses: parsed.expenses || [],
        fuelLogs: parsed.fuelLogs || [],
        odometerLogs: parsed.odometerLogs || [],
        maintenanceLogs: parsed.maintenanceLogs || [],
        accessories: parsed.accessories || [],
        customEvents: parsed.customEvents || [],
        customReminders: parsed.customReminders || [],
      };
    }
  } catch {
    // ignore
  }
  return createEmptyDb();
}

function saveUserDb(userId: string, db: UserDatabase) {
  if (!userId) return;
  try {
    localStorage.setItem(DB_PREFIX + userId, JSON.stringify(db));
  } catch {
    // ignore quota error
  }
}

interface MotoTrackContextValue {
  visitorTourDone: boolean;
  completeVisitorTour: () => void;
  replayTour: () => void;
  currentUser: AuthUser | null;
  db: UserDatabase;
  activeVehicle: VehicleProfile | null;
  activeVehicles: VehicleProfile[];
  archivedVehicles: VehicleProfile[];
  vehicleDocuments: VehicleDocument[];
  vehicleDocumentJobs: DocumentProcessingJob[];
  vehicleExtractedSpecs: ExtractedVehicleSpecs[];
  vehicleScheduleHistory: MaintenanceScheduleHistoryEntry[];
  vehicleExpenses: ExpenseRecord[];
  vehicleFuelLogs: FuelRecord[];
  vehicleOdometerLogs: OdometerRecord[];
  vehicleMaintenanceLogs: MaintenanceRecord[];
  vehicleAccessories: AccessoryRecord[];
  vehicleCustomEvents: TimelineEvent[];
  vehicleCustomReminders: ReminderItem[];
  uploadAndProcessManual: (
    file: File,
    meta: {
      title: string;
      documentType: VehicleDocument['documentType'];
      manufacturer: string;
      model: string;
      variant?: string;
      year: number;
    }
  ) => Promise<void>;
  approveExtractedSpecs: (
    specId: string,
    fields: ExtractedSpecField[],
    scheduleDrafts: ServiceScheduleItem[]
  ) => void;
  deleteVehicleDocument: (docId: string) => void;
  registerWithEmail: (name: string, email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  loginWithEmail: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  loginWithGoogle: (name: string, email: string) => { ok: boolean; error?: string };
  savedGoogleAccounts: Pick<AuthUser, 'id' | 'name' | 'email'>[];
  resetPassword: (email: string, newPassword: string) => Promise<{ ok: boolean; error?: string }>;
  verifyEmail: () => void;
  logout: () => void;
  updateUserProfile: (patch: Partial<AuthUser>) => void;
  setOnboardingState: (next: OnboardingState) => void;
  setActiveVehicleId: (id: string) => void;
  addVehicle: (
    vehicle: Partial<VehicleProfile> & { brand: string; model: string },
    readingDate?: string
  ) => VehicleProfile | null;
  updateVehicle: (id: string, patch: Partial<VehicleProfile>) => void;
  updateVehicleSchedule: (id: string, schedule: ServiceScheduleItem[]) => void;
  archiveVehicle: (id: string, archived: boolean) => void;
  deleteVehicle: (id: string) => void;
  setVehicleTheme: (id: string, themeId: ThemeId) => void;
  addExpense: (exp: Omit<ExpenseRecord, 'id' | 'userId' | 'vehicleId' | 'createdAt'>) => void;
  updateExpense: (id: string, patch: Partial<ExpenseRecord>) => void;
  deleteExpense: (id: string) => void;
  addFuelLog: (log: Omit<FuelRecord, 'id' | 'userId' | 'vehicleId' | 'createdAt'>) => void;
  deleteFuelLog: (id: string) => void;
  addOdometerReading: (
    reading: Omit<OdometerRecord, 'id' | 'userId' | 'vehicleId' | 'createdAt'>
  ) => { ok: boolean; error?: string };
  addMaintenanceLog: (log: Omit<MaintenanceRecord, 'id' | 'userId' | 'vehicleId' | 'createdAt'>) => void;
  deleteMaintenanceLog: (id: string) => void;
  addAccessory: (acc: Omit<AccessoryRecord, 'id' | 'userId' | 'vehicleId' | 'createdAt'>) => void;
  updateAccessory: (id: string, patch: Partial<AccessoryRecord>) => void;
  deleteAccessory: (id: string) => void;
  addReminder: (rem: Omit<ReminderItem, 'id' | 'userId' | 'vehicleId'>) => void;
  toggleReminderComplete: (id: string) => void;
  importStateJson: (raw: string) => boolean;
}

const MotoTrackContext = createContext<MotoTrackContextValue | null>(null);

export const MotoTrackProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [visitorTourDone, setVisitorTourDone] = useState<boolean>(() => {
    return localStorage.getItem(VISITOR_TOUR_KEY) === 'true';
  });

  const [currentUser, setCurrentUser] = useState<AuthUser | null>(() => {
    const sessionId = localStorage.getItem(SESSION_KEY);
    if (!sessionId) return null;
    const users = loadUsers();
    const found = users.find((u) => u.id === sessionId) || null;
    if (found && found.onboardingState === 'ONBOARDING_COMPLETED') {
      return { ...found, onboardingState: 'RETURNING_USER' };
    }
    return found;
  });

  const [db, setDb] = useState<UserDatabase>(() =>
    currentUser ? loadUserDb(currentUser.id) : createEmptyDb()
  );

  useEffect(() => {
    if (currentUser) {
      saveUserDb(currentUser.id, db);
    }
  }, [currentUser, db]);

  const activeVehicles = useMemo(
    () => db.vehicles.filter((v) => !v.archived),
    [db.vehicles]
  );

  const archivedVehicles = useMemo(
    () => db.vehicles.filter((v) => v.archived),
    [db.vehicles]
  );

  const activeVehicle = useMemo(() => {
    if (!currentUser || activeVehicles.length === 0) return null;
    return activeVehicles.find((v) => v.id === currentUser.activeVehicleId) || activeVehicles[0];
  }, [currentUser, activeVehicles]);

  useEffect(() => {
    const themeId = activeVehicle ? activeVehicle.themeId : 'naked-sport';
    const mode = currentUser?.colorMode || 'dark';
    applyVehicleTheme(themeId, mode);
  }, [activeVehicle, currentUser?.colorMode]);

  const persistUser = (updated: AuthUser) => {
    setCurrentUser(updated);
    const users = loadUsers();
    const idx = users.findIndex((u) => u.id === updated.id);
    if (idx >= 0) {
      users[idx] = updated;
    } else {
      users.push(updated);
    }
    saveUsers(users);
  };

  const completeVisitorTour = () => {
    localStorage.setItem(VISITOR_TOUR_KEY, 'true');
    setVisitorTourDone(true);
    if (currentUser && !currentUser.tourCompleted) {
      persistUser({ ...currentUser, tourCompleted: true });
    }
  };

  const replayTour = () => {
    localStorage.setItem(VISITOR_TOUR_KEY, 'false');
    setVisitorTourDone(false);
    if (currentUser) {
      persistUser({ ...currentUser, tourCompleted: false });
    }
  };

  const savedGoogleAccounts = useMemo(
    () =>
      loadUsers()
        .filter((u) => u.provider === 'google')
        .map((u) => ({ id: u.id, name: u.name, email: u.email })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [currentUser]
  );

  const registerWithEmail = async (name: string, email: string, password: string) => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password || password.length < 6) {
      return { ok: false, error: 'Enter a valid email and password (min 6 characters).' };
    }
    const users = loadUsers();
    if (users.some((u) => u.email === cleanEmail)) {
      return { ok: false, error: 'An account with this email already exists. Please log in.' };
    }
    const passwordHash = await hashPassword(password);
    const newUser: AuthUser = {
      id: 'usr_' + Date.now(),
      name: name.trim() || 'Rider',
      email: cleanEmail,
      passwordHash,
      emailVerified: false,
      provider: 'email',
      currencySymbol: '₹',
      currencyCode: 'INR',
      distanceUnit: 'km',
      colorMode: 'dark',
      onboardingState: 'VEHICLE_SETUP_PENDING',
      tourCompleted: true,
      activeVehicleId: '',
      createdAt: new Date().toISOString(),
    };
    saveUsers([...users, newUser]);
    localStorage.setItem(SESSION_KEY, newUser.id);
    localStorage.setItem(VISITOR_TOUR_KEY, 'true');
    setVisitorTourDone(true);
    setCurrentUser(newUser);
    setDb(createEmptyDb());
    return { ok: true };
  };

  const loginWithEmail = async (email: string, password: string) => {
    const cleanEmail = email.trim().toLowerCase();
    const users = loadUsers();
    const found = users.find((u) => u.email === cleanEmail);
    if (!found) {
      return { ok: false, error: 'No account found with this email.' };
    }
    const passwordHash = await hashPassword(password);
    const legacyHash = await hashPassword(password, 'autotrack_salt_');
    const legacyFallback = btoa(unescape(encodeURIComponent('at_' + password)));
    if (
      found.provider === 'email' &&
      found.passwordHash !== passwordHash &&
      found.passwordHash !== legacyHash &&
      found.passwordHash !== legacyFallback
    ) {
      return { ok: false, error: 'Incorrect password. Please try again.' };
    }
    const nextState: OnboardingState =
      found.onboardingState === 'ONBOARDING_COMPLETED'
        ? 'RETURNING_USER'
        : found.onboardingState;
    const updated = { ...found, onboardingState: nextState };
    persistUser(updated);
    localStorage.setItem(SESSION_KEY, updated.id);
    setDb(loadUserDb(updated.id));
    return { ok: true };
  };

  const loginWithGoogle = (name: string, email: string) => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) return { ok: false, error: 'Google email is required.' };
    const users = loadUsers();
    const existing = users.find((u) => u.email === cleanEmail);
    if (existing) {
      const nextState: OnboardingState =
        existing.onboardingState === 'ONBOARDING_COMPLETED'
          ? 'RETURNING_USER'
          : existing.onboardingState;
      const updated = { ...existing, onboardingState: nextState, emailVerified: true };
      persistUser(updated);
      localStorage.setItem(SESSION_KEY, updated.id);
      setDb(loadUserDb(updated.id));
      return { ok: true };
    }
    const newUser: AuthUser = {
      id: 'usr_' + Date.now(),
      name: name.trim() || cleanEmail.split('@')[0],
      email: cleanEmail,
      passwordHash: '',
      emailVerified: true,
      provider: 'google',
      currencySymbol: '₹',
      currencyCode: 'INR',
      distanceUnit: 'km',
      colorMode: 'dark',
      onboardingState: 'VEHICLE_SETUP_PENDING',
      tourCompleted: true,
      activeVehicleId: '',
      createdAt: new Date().toISOString(),
    };
    saveUsers([...users, newUser]);
    localStorage.setItem(SESSION_KEY, newUser.id);
    localStorage.setItem(VISITOR_TOUR_KEY, 'true');
    setVisitorTourDone(true);
    setCurrentUser(newUser);
    setDb(createEmptyDb());
    return { ok: true };
  };

  const resetPassword = async (email: string, newPassword: string) => {
    const cleanEmail = email.trim().toLowerCase();
    const users = loadUsers();
    const idx = users.findIndex((u) => u.email === cleanEmail);
    if (idx < 0) {
      return { ok: false, error: 'No account registered with that email.' };
    }
    if (newPassword.length < 6) {
      return { ok: false, error: 'Password must be at least 6 characters.' };
    }
    users[idx] = { ...users[idx], passwordHash: await hashPassword(newPassword) };
    saveUsers(users);
    return { ok: true };
  };

  const verifyEmail = () => {
    if (!currentUser) return;
    persistUser({ ...currentUser, emailVerified: true });
  };

  const logout = () => {
    localStorage.removeItem(SESSION_KEY);
    setCurrentUser(null);
    setDb(createEmptyDb());
  };

  const updateUserProfile = (patch: Partial<AuthUser>) => {
    if (!currentUser) return;
    persistUser({ ...currentUser, ...patch });
  };

  const setOnboardingState = (next: OnboardingState) => {
    if (!currentUser) return;
    persistUser({ ...currentUser, onboardingState: next });
  };

  const setActiveVehicleId = (id: string) => {
    if (!currentUser) return;
    persistUser({ ...currentUser, activeVehicleId: id });
  };

  const addVehicle = (
    partial: Partial<VehicleProfile> & { brand: string; model: string },
    readingDate?: string
  ): VehicleProfile | null => {
    if (!currentUser) return null;
    const nowIso = new Date().toISOString();
    const today = readingDate || nowIso.slice(0, 10);
    const themeId = partial.themeId || getDefaultThemeForVehicleType(partial.vehicleType || 'motorcycle');
    const odo = Number(partial.odometer) || 0;
    const schedule =
      partial.serviceSchedule ||
      getDefaultScheduleForVehicle(partial.vehicleType || 'motorcycle');
    const firstItem = schedule[0];
    const firstMinOdo = firstItem?.minOdometer ?? 500;
    const serviceInterval = Number(partial.periodicServiceKm) || firstItem?.maxOdometer || 5000;

    const newV: VehicleProfile = {
      id: 'veh_' + Date.now(),
      userId: currentUser.id,
      brand: partial.brand.trim(),
      model: partial.model.trim(),
      variant: partial.variant?.trim() || '',
      year: Number(partial.year) || new Date().getFullYear(),
      category: partial.category || 'Personal Vehicle',
      vehicleType: partial.vehicleType || 'motorcycle',
      themeId,
      registration: partial.registration?.trim() || '',
      fuelType: partial.fuelType || 'Petrol',
      capacity: partial.capacity?.trim() || '',
      color: partial.color?.trim() || '',
      condition: partial.condition || 'New',
      archived: false,
      purchaseDate: partial.purchaseDate || today,
      purchasePrice: Number(partial.purchasePrice) || 0,
      onRoadPrice: Number(partial.onRoadPrice) || Number(partial.purchasePrice) || 0,
      odometer: odo,
      initialOdometer: odo,
      imageUrl: partial.imageUrl || '',
      engineSpec: partial.engineSpec || '',
      downPayment: Number(partial.downPayment) || 0,
      loanPrincipal: Number(partial.loanPrincipal) || 0,
      emiMonthly: Number(partial.emiMonthly) || 0,
      emiTotalMonths: Number(partial.emiTotalMonths) || 0,
      emiInterestRate: Number(partial.emiInterestRate) || 0,
      emiPaidMonths: Number(partial.emiPaidMonths) || 0,
      insuranceCost: Number(partial.insuranceCost) || 0,
      registrationCost: Number(partial.registrationCost) || 0,
      otherInitialCost: Number(partial.otherInitialCost) || 0,
      rcValidUntil: partial.rcValidUntil || '',
      insuranceProvider: partial.insuranceProvider || '',
      insuranceExpiry: partial.insuranceExpiry || '',
      pucExpiry: partial.pucExpiry || '',
      periodicServiceKm: serviceInterval,
      engineOilKm: Number(partial.engineOilKm) || 3000,
      chainLubeKm: Number(partial.chainLubeKm) || 500,
      lastServiceOdometer: odo,
      nextServiceOdometer: (partial.condition === 'Already Used' ? odo : 0) + firstMinOdo,
      serviceSchedule: schedule,
      createdAt: nowIso,
    };

    const initialOdoLog: OdometerRecord = {
      id: 'odo_' + Date.now(),
      userId: currentUser.id,
      vehicleId: newV.id,
      date: today,
      value: odo,
      source: 'initial',
      notes: `${newV.condition || 'Initial'} vehicle meter reading`,
      createdAt: nowIso,
    };

    const initialMilestone: TimelineEvent = {
      id: 'tl_init_' + Date.now(),
      userId: currentUser.id,
      vehicleId: newV.id,
      type: 'milestone',
      date: newV.purchaseDate,
      odometer: odo,
      amount: newV.onRoadPrice || newV.purchasePrice || 0,
      title: `${newV.year} ${newV.brand} ${newV.model} Registered`,
      description: `${newV.condition} · ${newV.fuelType}${newV.registration ? ` · ${newV.registration}` : ''}`,
    };

    setDb((prev) => ({
      ...prev,
      vehicles: [...prev.vehicles, newV],
      odometerLogs: [initialOdoLog, ...prev.odometerLogs],
      customEvents: [initialMilestone, ...prev.customEvents],
    }));

    const nextOnboarding =
      currentUser.onboardingState === 'VEHICLE_SETUP_PENDING'
        ? 'EXPENSE_SETUP_PENDING'
        : currentUser.onboardingState;

    persistUser({
      ...currentUser,
      activeVehicleId: newV.id,
      onboardingState: nextOnboarding,
    });

    return newV;
  };

  const updateVehicle = (id: string, patch: Partial<VehicleProfile>) => {
    setDb((prev) => ({
      ...prev,
      vehicles: prev.vehicles.map((v) => (v.id === id ? { ...v, ...patch } : v)),
    }));
  };

  const updateVehicleSchedule = (id: string, schedule: ServiceScheduleItem[]) => {
    if (!currentUser) return;
    updateVehicle(id, { serviceSchedule: schedule });
    setDb((prev) => ({
      ...prev,
      scheduleHistory: [
        {
          id: 'sh_' + Date.now(),
          vehicleId: id,
          userId: currentUser.id,
          timestamp: new Date().toISOString(),
          source: 'Manual Schedule Editor',
          summary: `Updated ${schedule.length} service schedule step(s).`,
        },
        ...prev.scheduleHistory,
      ],
    }));
  };

  const uploadAndProcessManual = async (
    file: File,
    meta: {
      title: string;
      documentType: VehicleDocument['documentType'];
      manufacturer: string;
      model: string;
      variant?: string;
      year: number;
    }
  ) => {
    if (!currentUser || !activeVehicle) return;
    const duplicateActive = db.documentJobs.find(
      (j) =>
        j.vehicleId === activeVehicle.id &&
        (j.status === 'Uploading' || j.status === 'Processing' || j.status === 'Extracting')
    );
    if (duplicateActive) return;

    const nowIso = new Date().toISOString();
    const docId = 'doc_' + Date.now();
    const jobId = 'job_' + Date.now();
    const existingVersions = db.vehicleDocuments.filter(
      (d) => d.vehicleId === activeVehicle.id && d.fileName === file.name
    ).length;

    const newDoc: VehicleDocument = {
      id: docId,
      userId: currentUser.id,
      vehicleId: activeVehicle.id,
      title: meta.title.trim() || file.name,
      manufacturer: meta.manufacturer.trim() || activeVehicle.brand,
      model: meta.model.trim() || activeVehicle.model,
      variant: meta.variant?.trim(),
      year: meta.year || activeVehicle.year,
      documentType: meta.documentType,
      fileName: file.name,
      fileType: file.type || file.name.split('.').pop() || 'unknown',
      fileSize: file.size,
      uploadDate: nowIso.slice(0, 10),
      status: 'Uploading',
      version: existingVersions + 1,
    };

    const newJob: DocumentProcessingJob = {
      id: jobId,
      documentId: docId,
      vehicleId: activeVehicle.id,
      userId: currentUser.id,
      stage: 'Uploading document',
      stageIndex: 0,
      totalStages: 10,
      progressPct: 5,
      status: 'Uploading',
      createdAt: nowIso,
    };

    setDb((prev) => ({
      ...prev,
      vehicleDocuments: [newDoc, ...prev.vehicleDocuments],
      documentJobs: [newJob, ...prev.documentJobs],
    }));

    const result = await processManualFile(file, (ev) => {
      setDb((prev) => ({
        ...prev,
        vehicleDocuments: prev.vehicleDocuments.map((d) =>
          d.id === docId ? { ...d, status: ev.stageIndex >= 3 ? 'Extracting' : 'Processing' } : d
        ),
        documentJobs: prev.documentJobs.map((j) =>
          j.id === jobId
            ? {
                ...j,
                stage: ev.stage,
                stageIndex: ev.stageIndex,
                progressPct: ev.progressPct,
                status: ev.stageIndex >= 3 ? 'Extracting' : 'Processing',
              }
            : j
        ),
      }));
    });

    const completedIso = new Date().toISOString();
    if (!result.ok) {
      setDb((prev) => ({
        ...prev,
        vehicleDocuments: prev.vehicleDocuments.map((d) =>
          d.id === docId ? { ...d, status: 'Failed', errorMessage: result.error } : d
        ),
        documentJobs: prev.documentJobs.map((j) =>
          j.id === jobId
            ? {
                ...j,
                status: 'Failed',
                errorInfo: result.error,
                completedAt: completedIso,
              }
            : j
        ),
      }));
      return;
    }

    const specRecord: ExtractedVehicleSpecs = {
      id: 'spec_' + Date.now(),
      documentId: docId,
      vehicleId: activeVehicle.id,
      userId: currentUser.id,
      fields: result.fields,
      scheduleDrafts: result.scheduleDrafts,
      pageSnapshots: result.pageSnapshots,
    };

    setDb((prev) => ({
      ...prev,
      vehicleDocuments: prev.vehicleDocuments.map((d) =>
        d.id === docId ? { ...d, status: 'Review Required' } : d
      ),
      documentJobs: prev.documentJobs.map((j) =>
        j.id === jobId
          ? {
              ...j,
              stage: 'Preparing review screen',
              stageIndex: 8,
              progressPct: 100,
              status: 'Review Required',
              completedAt: completedIso,
            }
          : j
      ),
      extractedSpecs: [specRecord, ...prev.extractedSpecs],
    }));
  };

  const approveExtractedSpecs = (
    specId: string,
    fields: ExtractedSpecField[],
    scheduleDrafts: ServiceScheduleItem[]
  ) => {
    if (!currentUser || !activeVehicle) return;
    const spec = db.extractedSpecs.find((s) => s.id === specId);
    if (!spec) return;
    const nowIso = new Date().toISOString();
    const verifiedSchedule = scheduleDrafts.map((s) => ({ ...s, verified: true }));

    setDb((prev) => ({
      ...prev,
      extractedSpecs: prev.extractedSpecs.map((s) =>
        s.id === specId ? { ...s, fields, scheduleDrafts: verifiedSchedule, approvedAt: nowIso } : s
      ),
      vehicleDocuments: prev.vehicleDocuments.map((d) =>
        d.id === spec.documentId ? { ...d, status: 'Approved' } : d
      ),
      documentJobs: prev.documentJobs.map((j) =>
        j.documentId === spec.documentId
          ? { ...j, stage: 'Completed', stageIndex: 9, status: 'Approved', completedAt: nowIso }
          : j
      ),
      vehicles: prev.vehicles.map((v) =>
        v.id === activeVehicle.id && verifiedSchedule.length > 0
          ? { ...v, serviceSchedule: verifiedSchedule }
          : v
      ),
      scheduleHistory:
        verifiedSchedule.length > 0
          ? [
              {
                id: 'sh_' + Date.now(),
                vehicleId: activeVehicle.id,
                userId: currentUser.id,
                timestamp: nowIso,
                source: 'Approved Owner Manual Extraction',
                summary: `Approved ${fields.filter((f) => f.status !== 'rejected').length} spec(s) and ${verifiedSchedule.length} service interval(s).`,
              },
              ...prev.scheduleHistory,
            ]
          : prev.scheduleHistory,
    }));
  };

  const deleteVehicleDocument = (docId: string) => {
    setDb((prev) => ({
      ...prev,
      vehicleDocuments: prev.vehicleDocuments.filter((d) => d.id !== docId),
      documentJobs: prev.documentJobs.filter((j) => j.documentId !== docId),
      extractedSpecs: prev.extractedSpecs.filter((s) => s.documentId !== docId),
    }));
  };

  const archiveVehicle = (id: string, archived: boolean) => {
    updateVehicle(id, { archived });
  };

  const deleteVehicle = (id: string) => {
    if (!currentUser) return;
    setDb((prev) => ({
      ...prev,
      vehicles: prev.vehicles.filter((v) => v.id !== id),
      expenses: prev.expenses.filter((e) => e.vehicleId !== id),
      fuelLogs: prev.fuelLogs.filter((f) => f.vehicleId !== id),
      odometerLogs: prev.odometerLogs.filter((o) => o.vehicleId !== id),
      maintenanceLogs: prev.maintenanceLogs.filter((m) => m.vehicleId !== id),
      accessories: prev.accessories.filter((a) => a.vehicleId !== id),
      customEvents: prev.customEvents.filter((t) => t.vehicleId !== id),
      customReminders: prev.customReminders.filter((r) => r.vehicleId !== id),
    }));
  };

  const setVehicleTheme = (id: string, themeId: ThemeId) => {
    updateVehicle(id, { themeId });
  };

  const addOdometerReading = (
    reading: Omit<OdometerRecord, 'id' | 'userId' | 'vehicleId' | 'createdAt'>
  ): { ok: boolean; error?: string } => {
    if (!currentUser || !activeVehicle) {
      return { ok: false, error: 'No active vehicle selected.' };
    }
    const existingLogs = db.odometerLogs.filter((o) => o.vehicleId === activeVehicle.id);
    const highestVerified = existingLogs.reduce((max, o) => Math.max(max, o.value), activeVehicle.odometer);

    if (reading.value < highestVerified && !reading.isCorrection) {
      return {
        ok: false,
        error: `Reading (${reading.value.toLocaleString()}) is lower than previous verified reading (${highestVerified.toLocaleString()}). Enable "Odometer Correction / Meter Replacement" to record a lower value.`,
      };
    }

    const newLog: OdometerRecord = {
      ...reading,
      id: 'odo_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      userId: currentUser.id,
      vehicleId: activeVehicle.id,
      createdAt: new Date().toISOString(),
    };

    setDb((prev) => ({
      ...prev,
      vehicles: prev.vehicles.map((v) =>
        v.id === activeVehicle.id
          ? {
              ...v,
              odometer: reading.isCorrection ? reading.value : Math.max(v.odometer, reading.value),
            }
          : v
      ),
      odometerLogs: [newLog, ...prev.odometerLogs],
    }));

    return { ok: true };
  };

  const addExpense = (exp: Omit<ExpenseRecord, 'id' | 'userId' | 'vehicleId' | 'createdAt'>) => {
    if (!currentUser || !activeVehicle) return;
    const nowIso = new Date().toISOString();
    const newExp: ExpenseRecord = {
      ...exp,
      id: 'exp_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
      userId: currentUser.id,
      vehicleId: activeVehicle.id,
      createdAt: nowIso,
    };
    setDb((prev) => ({
      ...prev,
      vehicles: prev.vehicles.map((v) =>
        v.id === activeVehicle.id ? { ...v, odometer: Math.max(v.odometer, exp.odometer || 0) } : v
      ),
      expenses: [newExp, ...prev.expenses],
    }));
  };

  const updateExpense = (id: string, patch: Partial<ExpenseRecord>) => {
    setDb((prev) => ({
      ...prev,
      expenses: prev.expenses.map((e) => (e.id === id ? { ...e, ...patch } : e)),
    }));
  };

  const deleteExpense = (id: string) => {
    setDb((prev) => ({ ...prev, expenses: prev.expenses.filter((e) => e.id !== id) }));
  };

  const addFuelLog = (log: Omit<FuelRecord, 'id' | 'userId' | 'vehicleId' | 'createdAt'>) => {
    if (!currentUser || !activeVehicle) return;
    const nowIso = new Date().toISOString();
    const newLog: FuelRecord = {
      ...log,
      id: 'fuel_' + Date.now(),
      userId: currentUser.id,
      vehicleId: activeVehicle.id,
      createdAt: nowIso,
    };
    const totalCost = log.totalAmount ?? Math.round(log.quantity * log.pricePerUnit);
    const linkedExp: ExpenseRecord = {
      id: 'exp_fuel_' + Date.now(),
      userId: currentUser.id,
      vehicleId: activeVehicle.id,
      title: `${log.station} (${log.quantity.toFixed(1)} ${activeVehicle.fuelType === 'Electric' ? 'kWh' : 'L'})`,
      category: activeVehicle.fuelType === 'Electric' ? 'EV Charging' : 'Fuel / Petrol / Diesel',
      categoryId: activeVehicle.fuelType === 'Electric' ? 'ev_charging' : 'fuel',
      amount: totalCost,
      date: log.date,
      odometer: log.odometer,
      paymentMethod: 'UPI',
      createdAt: nowIso,
    };
    const odoLog: OdometerRecord = {
      id: 'odo_f_' + Date.now(),
      userId: currentUser.id,
      vehicleId: activeVehicle.id,
      date: log.date,
      value: log.odometer,
      source: 'fuel',
      notes: `${log.station} (${log.fullTank ? 'Full' : 'Partial'})`,
      createdAt: nowIso,
    };

    setDb((prev) => ({
      ...prev,
      vehicles: prev.vehicles.map((v) =>
        v.id === activeVehicle.id ? { ...v, odometer: Math.max(v.odometer, log.odometer) } : v
      ),
      fuelLogs: [newLog, ...prev.fuelLogs],
      expenses: [linkedExp, ...prev.expenses],
      odometerLogs: [odoLog, ...prev.odometerLogs],
    }));
  };

  const deleteFuelLog = (id: string) => {
    setDb((prev) => ({ ...prev, fuelLogs: prev.fuelLogs.filter((f) => f.id !== id) }));
  };

  const addMaintenanceLog = (
    log: Omit<MaintenanceRecord, 'id' | 'userId' | 'vehicleId' | 'createdAt'>
  ) => {
    if (!currentUser || !activeVehicle) return;
    const nowIso = new Date().toISOString();
    const newMaint: MaintenanceRecord = {
      ...log,
      id: 'maint_' + Date.now(),
      userId: currentUser.id,
      vehicleId: activeVehicle.id,
      createdAt: nowIso,
    };
    const total = log.partsCost + log.labourCost;
    const linkedExp: ExpenseRecord = {
      id: 'exp_maint_' + Date.now(),
      userId: currentUser.id,
      vehicleId: activeVehicle.id,
      title: log.serviceType,
      category: 'Maintenance / Periodic Service',
      categoryId: 'maintenance',
      amount: total,
      date: log.date,
      odometer: log.odometer,
      paymentMethod: 'UPI',
      createdAt: nowIso,
    };
    const odoLog: OdometerRecord = {
      id: 'odo_m_' + Date.now(),
      userId: currentUser.id,
      vehicleId: activeVehicle.id,
      date: log.date,
      value: log.odometer,
      source: 'maintenance',
      notes: log.serviceType,
      createdAt: nowIso,
    };

    setDb((prev) => ({
      ...prev,
      vehicles: prev.vehicles.map((v) => {
        if (v.id !== activeVehicle.id) return v;
        const currentSched = v.serviceSchedule || getDefaultScheduleForVehicle(v.vehicleType);
        let marked = false;
        const updatedSched = currentSched.map((item) => {
          if (!marked && !item.completed) {
            marked = true;
            return {
              ...item,
              completed: true,
              completedDate: log.date,
              completedOdometer: log.odometer,
            };
          }
          return item;
        });
        const nextPending = updatedSched.find((i) => !i.completed);
        const nextOdo = nextPending?.minOdometer
          ? log.odometer + nextPending.minOdometer
          : log.nextDueOdometer || v.nextServiceOdometer;
        return {
          ...v,
          odometer: Math.max(v.odometer, log.odometer),
          lastServiceOdometer: log.odometer,
          nextServiceOdometer: nextOdo,
          serviceSchedule: updatedSched,
        };
      }),
      maintenanceLogs: [newMaint, ...prev.maintenanceLogs],
      expenses: [linkedExp, ...prev.expenses],
      odometerLogs: [odoLog, ...prev.odometerLogs],
    }));
  };

  const deleteMaintenanceLog = (id: string) => {
    setDb((prev) => ({ ...prev, maintenanceLogs: prev.maintenanceLogs.filter((m) => m.id !== id) }));
  };

  const addAccessory = (acc: Omit<AccessoryRecord, 'id' | 'userId' | 'vehicleId' | 'createdAt'>) => {
    if (!currentUser || !activeVehicle) return;
    const nowIso = new Date().toISOString();
    const newAcc: AccessoryRecord = {
      ...acc,
      id: 'acc_' + Date.now(),
      userId: currentUser.id,
      vehicleId: activeVehicle.id,
      createdAt: nowIso,
    };
    const linkedExp: ExpenseRecord = {
      id: 'exp_acc_' + Date.now(),
      userId: currentUser.id,
      vehicleId: activeVehicle.id,
      title: `${acc.name} (${acc.brand})`,
      category: 'Accessories & Riding Gear',
      categoryId: 'accessories',
      amount: acc.cost,
      date: acc.date,
      paymentMethod: 'UPI',
      createdAt: nowIso,
    };
    setDb((prev) => ({
      ...prev,
      accessories: [newAcc, ...prev.accessories],
      expenses: [linkedExp, ...prev.expenses],
    }));
  };

  const updateAccessory = (id: string, patch: Partial<AccessoryRecord>) => {
    const linkedExpId = id.replace(/^acc_/, 'exp_acc_');
    setDb((prev) => {
      const existing = prev.accessories.find((a) => a.id === id);
      const nextName = patch.name ?? existing?.name ?? '';
      const nextBrand = patch.brand ?? existing?.brand ?? '';
      return {
        ...prev,
        accessories: prev.accessories.map((a) => (a.id === id ? { ...a, ...patch } : a)),
        expenses: prev.expenses.map((e) =>
          e.id === linkedExpId
            ? {
                ...e,
                title: `${nextName} (${nextBrand})`,
                amount: patch.cost ?? e.amount,
                date: patch.date ?? e.date,
              }
            : e
        ),
      };
    });
  };

  const deleteAccessory = (id: string) => {
    setDb((prev) => ({ ...prev, accessories: prev.accessories.filter((a) => a.id !== id) }));
  };

  const addReminder = (rem: Omit<ReminderItem, 'id' | 'userId' | 'vehicleId'>) => {
    if (!currentUser || !activeVehicle) return;
    setDb((prev) => ({
      ...prev,
      customReminders: [
        { ...rem, id: 'rem_' + Date.now(), userId: currentUser.id, vehicleId: activeVehicle.id },
        ...prev.customReminders,
      ],
    }));
  };

  const toggleReminderComplete = (id: string) => {
    setDb((prev) => ({
      ...prev,
      customReminders: prev.customReminders.map((r) =>
        r.id === id
          ? { ...r, completed: !r.completed, status: !r.completed ? 'Completed' : 'Upcoming' }
          : r
      ),
    }));
  };

  const importStateJson = (raw: string): boolean => {
    if (!currentUser) return false;
    try {
      const parsed = JSON.parse(raw) as UserDatabase;
      if (parsed && Array.isArray(parsed.vehicles)) {
        const scoped: UserDatabase = {
          vehicles: parsed.vehicles.map((v) => ({ ...v, userId: currentUser.id })),
          vehicleDocuments: (parsed.vehicleDocuments || []).map((d) => ({ ...d, userId: currentUser.id })),
          documentJobs: (parsed.documentJobs || []).map((j) => ({ ...j, userId: currentUser.id })),
          extractedSpecs: (parsed.extractedSpecs || []).map((s) => ({ ...s, userId: currentUser.id })),
          scheduleHistory: (parsed.scheduleHistory || []).map((h) => ({ ...h, userId: currentUser.id })),
          expenses: (parsed.expenses || []).map((e) => ({ ...e, userId: currentUser.id })),
          fuelLogs: (parsed.fuelLogs || []).map((f) => ({ ...f, userId: currentUser.id })),
          odometerLogs: (parsed.odometerLogs || []).map((o) => ({ ...o, userId: currentUser.id })),
          maintenanceLogs: (parsed.maintenanceLogs || []).map((m) => ({ ...m, userId: currentUser.id })),
          accessories: (parsed.accessories || []).map((a) => ({ ...a, userId: currentUser.id })),
          customEvents: (parsed.customEvents || []).map((t) => ({ ...t, userId: currentUser.id })),
          customReminders: (parsed.customReminders || []).map((r) => ({ ...r, userId: currentUser.id })),
        };
        setDb(scoped);
        return true;
      }
    } catch {
      // invalid json
    }
    return false;
  };

  const activeId = activeVehicle?.id || '';
  const vehicleDocuments = useMemo(
    () => db.vehicleDocuments.filter((d) => d.vehicleId === activeId),
    [db.vehicleDocuments, activeId]
  );
  const vehicleDocumentJobs = useMemo(
    () => db.documentJobs.filter((j) => j.vehicleId === activeId),
    [db.documentJobs, activeId]
  );
  const vehicleExtractedSpecs = useMemo(
    () => db.extractedSpecs.filter((s) => s.vehicleId === activeId),
    [db.extractedSpecs, activeId]
  );
  const vehicleScheduleHistory = useMemo(
    () => db.scheduleHistory.filter((h) => h.vehicleId === activeId),
    [db.scheduleHistory, activeId]
  );
  const vehicleExpenses = useMemo(() => db.expenses.filter((e) => e.vehicleId === activeId), [db.expenses, activeId]);
  const vehicleFuelLogs = useMemo(() => db.fuelLogs.filter((f) => f.vehicleId === activeId), [db.fuelLogs, activeId]);
  const vehicleOdometerLogs = useMemo(
    () => db.odometerLogs.filter((o) => o.vehicleId === activeId),
    [db.odometerLogs, activeId]
  );
  const vehicleMaintenanceLogs = useMemo(
    () => db.maintenanceLogs.filter((m) => m.vehicleId === activeId),
    [db.maintenanceLogs, activeId]
  );
  const vehicleAccessories = useMemo(
    () => db.accessories.filter((a) => a.vehicleId === activeId),
    [db.accessories, activeId]
  );
  const vehicleCustomEvents = useMemo(
    () => db.customEvents.filter((t) => t.vehicleId === activeId),
    [db.customEvents, activeId]
  );
  const vehicleCustomReminders = useMemo(
    () => db.customReminders.filter((r) => r.vehicleId === activeId),
    [db.customReminders, activeId]
  );

  return (
    <MotoTrackContext.Provider
      value={{
        visitorTourDone,
        completeVisitorTour,
        replayTour,
        currentUser,
        db,
        activeVehicle,
        activeVehicles,
        archivedVehicles,
        vehicleDocuments,
        vehicleDocumentJobs,
        vehicleExtractedSpecs,
        vehicleScheduleHistory,
        vehicleExpenses,
        vehicleFuelLogs,
        vehicleOdometerLogs,
        vehicleMaintenanceLogs,
        vehicleAccessories,
        vehicleCustomEvents,
        vehicleCustomReminders,
        registerWithEmail,
        loginWithEmail,
        loginWithGoogle,
        savedGoogleAccounts,
        resetPassword,
        verifyEmail,
        logout,
        updateUserProfile,
        setOnboardingState,
        setActiveVehicleId,
        addVehicle,
        updateVehicle,
        updateVehicleSchedule,
        uploadAndProcessManual,
        approveExtractedSpecs,
        deleteVehicleDocument,
        archiveVehicle,
        deleteVehicle,
        setVehicleTheme,
        addExpense,
        updateExpense,
        deleteExpense,
        addFuelLog,
        deleteFuelLog,
        addOdometerReading,
        addMaintenanceLog,
        deleteMaintenanceLog,
        addAccessory,
        updateAccessory,
        deleteAccessory,
        addReminder,
        toggleReminderComplete,
        importStateJson,
      }}
    >
      {children}
    </MotoTrackContext.Provider>
  );
};

export function useMotoTrack() {
  const ctx = useContext(MotoTrackContext);
  if (!ctx) throw new Error('useMotoTrack must be used inside MotoTrackProvider');
  return ctx;
}

export function useActiveVehicle() {
  const ctx = useMotoTrack();
  if (!ctx.activeVehicle || !ctx.currentUser) {
    throw new Error('useActiveVehicle requires an authenticated user and active vehicle');
  }
  return { ...ctx, activeVehicle: ctx.activeVehicle, currentUser: ctx.currentUser };
}
