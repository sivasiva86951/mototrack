import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  getCurrentFirebaseUser,
  loadFirebaseSettings,
  resolveActiveFirebaseConfig,
  saveFirebaseSettings,
} from '../services/firebaseStorageService';
import { MotoTrackSyncController, type SyncStatusInfo } from '../services/syncEngine';
import {
  buildFuelWhatsAppMessage,
  buildMaintenanceWhatsAppMessage,
  buildReminderWhatsAppMessage,
  sendAutomatedWhatsApp,
} from '../utils/whatsapp';
import { applyVehicleTheme, getDefaultThemeForVehicleType } from '../themes';
import type {
  AccessoryRecord,
  AuditAction,
  AuditLogEntry,
  AuditRecordType,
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
  VaultDocument,
  VehicleDocument,
  VehicleProfile,
} from '../types';
import { formatFuelQuantity } from '../utils/calculations';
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
        vaultDocuments: parsed.vaultDocuments || [],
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
        auditLogs: parsed.auditLogs || [],
        deletedIds: parsed.deletedIds || {},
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
  vehicleVaultDocuments: VaultDocument[];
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
  vehicleAuditLogs: AuditLogEntry[];
  allAuditLogs: AuditLogEntry[];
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
  updateFuelLog: (id: string, patch: Partial<FuelRecord>) => void;
  deleteFuelLog: (id: string) => void;
  addOdometerReading: (
    reading: Omit<OdometerRecord, 'id' | 'userId' | 'vehicleId' | 'createdAt'>
  ) => { ok: boolean; error?: string };
  updateOdometerReading: (id: string, patch: Partial<OdometerRecord>) => { ok: boolean; error?: string };
  deleteOdometerReading: (id: string) => void;
  addMaintenanceLog: (log: Omit<MaintenanceRecord, 'id' | 'userId' | 'vehicleId' | 'createdAt'>) => void;
  updateMaintenanceLog: (id: string, patch: Partial<MaintenanceRecord>) => void;
  deleteMaintenanceLog: (id: string) => void;
  addAccessory: (acc: Omit<AccessoryRecord, 'id' | 'userId' | 'vehicleId' | 'createdAt'>) => void;
  updateAccessory: (id: string, patch: Partial<AccessoryRecord>) => void;
  deleteAccessory: (id: string) => void;
  addReminder: (rem: Omit<ReminderItem, 'id' | 'userId' | 'vehicleId'>) => void;
  updateReminder: (id: string, patch: Partial<ReminderItem>) => void;
  deleteReminder: (id: string) => void;
  toggleReminderComplete: (id: string) => void;
  addVaultDocument: (doc: Omit<VaultDocument, 'id' | 'userId' | 'vehicleId' | 'createdAt'>) => void;
  updateVaultDocument: (id: string, patch: Partial<VaultDocument>) => void;
  deleteVaultDocument: (id: string) => void;
  syncStatus: SyncStatusInfo;
  triggerSyncNow: () => Promise<void>;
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

  const dbRef = useRef<UserDatabase>(db);
  dbRef.current = db;

  const skipNextCloudUploadRef = useRef(false);
  const isInitialDbEffectRef = useRef(true);
  const syncControllerRef = useRef<MotoTrackSyncController | null>(null);
  const [fbSyncTrigger, setFbSyncTrigger] = useState(0);
  const [syncStatus, setSyncStatus] = useState<SyncStatusInfo>({
    state: 'local',
    label: 'Saved on this device',
    lastSyncedAt: null,
    pendingCount: 0,
    autoBackupEnabled: false,
    connectedEmail: null,
  });

  useEffect(() => {
    const onSettingsChanged = () => setFbSyncTrigger((t) => t + 1);
    const onVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        void syncControllerRef.current?.handleOnline();
      }
    };
    const onOnline = () => void syncControllerRef.current?.handleOnline();
    const onOffline = () => syncControllerRef.current?.handleOffline();
    window.addEventListener('mototrack:firebase-settings-changed', onSettingsChanged);
    window.addEventListener('focus', onVisibilityOrFocus);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    document.addEventListener('visibilitychange', onVisibilityOrFocus);
    return () => {
      window.removeEventListener('mototrack:firebase-settings-changed', onSettingsChanged);
      window.removeEventListener('focus', onVisibilityOrFocus);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      document.removeEventListener('visibilitychange', onVisibilityOrFocus);
    };
  }, []);

  // Offline-first automatic cloud backup controller (queue + retry + real-time merge)
  useEffect(() => {
    if (!currentUser) {
      syncControllerRef.current?.destroy();
      syncControllerRef.current = null;
      return;
    }

    const controller = new MotoTrackSyncController(currentUser.id, {
      getLatestDb: () => dbRef.current,
      onMergedFromCloud: (merged) => {
        skipNextCloudUploadRef.current = true;
        dbRef.current = merged;
        setDb(merged);
        if (
          merged.vehicles.length > 0 &&
          (currentUser.onboardingState === 'VEHICLE_SETUP_PENDING' || !currentUser.activeVehicleId)
        ) {
          const firstId = merged.vehicles.find((v) => !v.archived)?.id || merged.vehicles[0].id;
          persistUser({
            ...currentUser,
            activeVehicleId: firstId,
            onboardingState: 'RETURNING_USER',
          });
        }
      },
      onStatusChange: (next) => setSyncStatus(next),
    });

    syncControllerRef.current = controller;
    void controller.initialize();

    // Ensure session link stays warm if user signed in earlier
    const settings = loadFirebaseSettings(currentUser.id);
    const cfg = resolveActiveFirebaseConfig(settings);
    if (cfg && settings.mode !== 'local' && !settings.linkedUid) {
      void getCurrentFirebaseUser(cfg).then((fbUser) => {
        if (fbUser?.uid) {
          saveFirebaseSettings(
            currentUser.id,
            { ...settings, linkedUid: fbUser.uid, linkedEmail: fbUser.email || settings.linkedEmail },
            true
          );
          void controller.initialize();
        }
      });
    }

    return () => {
      controller.destroy();
      if (syncControllerRef.current === controller) syncControllerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.id, fbSyncTrigger]);

  // Save locally immediately & enqueue non-blocking background cloud sync
  useEffect(() => {
    if (!currentUser) return;
    saveUserDb(currentUser.id, db);

    if (isInitialDbEffectRef.current) {
      isInitialDbEffectRef.current = false;
      return;
    }

    if (skipNextCloudUploadRef.current) {
      skipNextCloudUploadRef.current = false;
      return;
    }

    if (db.vehicles.length === 0) return;

    syncControllerRef.current?.enqueueChange();
  }, [currentUser, db]);

  const triggerSyncNow = async () => {
    if (!syncControllerRef.current) return;
    await syncControllerRef.current.flushNow();
  };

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
      updatedAt: nowIso,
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
      updatedAt: nowIso,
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
      createdAt: nowIso,
      updatedAt: nowIso,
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

  const makeAuditEntry = (
    vehicleId: string,
    recordType: AuditRecordType,
    recordId: string,
    recordLabel: string,
    action: AuditAction,
    previousValue: Record<string, unknown> | null,
    updatedValue: Record<string, unknown> | null,
    vehiclesSnapshot?: VehicleProfile[]
  ): AuditLogEntry => {
    const v = (vehiclesSnapshot || db.vehicles).find((veh) => veh.id === vehicleId) || activeVehicle;
    return {
      id: 'aud_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      userId: currentUser?.id || '',
      userName: currentUser?.name || 'Rider',
      userEmail: currentUser?.email || '',
      vehicleId,
      vehicleLabel: v ? `${v.brand} ${v.model} (${v.registration || v.year})` : vehicleId,
      recordType,
      recordId,
      recordLabel,
      action,
      previousValue,
      updatedValue,
      timestamp: new Date().toISOString(),
    };
  };

  const updateVehicle = (id: string, patch: Partial<VehicleProfile>) => {
    setDb((prev) => {
      const existing = prev.vehicles.find((v) => v.id === id);
      if (!existing) return prev;
      const nowIso = new Date().toISOString();
      const updated = { ...existing, ...patch, updatedAt: nowIso };
      const isScheduleOnly = Object.keys(patch).length === 1 && 'serviceSchedule' in patch;
      const coreKeys = new Set(['brand', 'model', 'year', 'registration', 'odometer']);
      const prevAuditVal: Record<string, unknown> = {
        brand: existing.brand,
        model: existing.model,
        year: existing.year,
        registration: existing.registration,
        odometer: existing.odometer,
      };
      const nextAuditVal: Record<string, unknown> = {
        brand: updated.brand,
        model: updated.model,
        year: updated.year,
        registration: updated.registration,
        odometer: updated.odometer,
      };
      for (const key of Object.keys(patch)) {
        if (coreKeys.has(key) || key === 'imageUrl' || key === 'serviceSchedule' || key === 'updatedAt') {
          continue;
        }
        prevAuditVal[key] = (existing as unknown as Record<string, unknown>)[key];
        nextAuditVal[key] = (updated as unknown as Record<string, unknown>)[key];
      }
      const audit = isScheduleOnly
        ? null
        : makeAuditEntry(
            id,
            'vehicle',
            id,
            `${existing.brand} ${existing.model}`,
            'Updated',
            prevAuditVal,
            nextAuditVal,
            prev.vehicles
          );
      return {
        ...prev,
        vehicles: prev.vehicles.map((v) => (v.id === id ? updated : v)),
        customEvents: prev.customEvents.map((ev) =>
          ev.id.startsWith('tl_init_') && ev.vehicleId === id
            ? {
                ...ev,
                date: updated.purchaseDate || ev.date,
                odometer: updated.initialOdometer ?? ev.odometer,
                amount: updated.onRoadPrice || updated.purchasePrice || ev.amount,
                title: `${updated.year} ${updated.brand} ${updated.model} Registered`,
                description: `${updated.condition} · ${updated.fuelType}${updated.registration ? ` · ${updated.registration}` : ''}`,
                updatedAt: nowIso,
              }
            : ev
        ),
        auditLogs: audit ? [audit, ...(prev.auditLogs || [])] : prev.auditLogs || [],
      };
    });
  };

  const updateVehicleSchedule = (id: string, schedule: ServiceScheduleItem[]) => {
    if (!currentUser) return;
    setDb((prev) => {
      const nowIso = new Date().toISOString();
      const existing = prev.vehicles.find((v) => v.id === id);
      const prevSched = existing?.serviceSchedule || [];
      const audit = makeAuditEntry(
        id,
        'service_config',
        id,
        `Service Schedule (${schedule.length} steps)`,
        'Updated',
        {
          services: prevSched.map((s) => ({
            id: s.id,
            serviceNumber: s.serviceNumber,
            title: s.title,
            minOdometer: s.minOdometer,
            maxOdometer: s.maxOdometer,
            cost: s.cost ?? 0,
            enabled: s.enabled !== false,
          })),
        },
        {
          services: schedule.map((s) => ({
            id: s.id,
            serviceNumber: s.serviceNumber,
            title: s.title,
            minOdometer: s.minOdometer,
            maxOdometer: s.maxOdometer,
            cost: s.cost ?? 0,
            enabled: s.enabled !== false,
          })),
        },
        prev.vehicles
      );
      return {
        ...prev,
        vehicles: prev.vehicles.map((v) =>
          v.id === id ? { ...v, serviceSchedule: schedule, updatedAt: nowIso } : v
        ),
        scheduleHistory: [
          {
            id: 'sh_' + Date.now(),
            vehicleId: id,
            userId: currentUser.id,
            timestamp: nowIso,
            source: 'Service Configuration Editor',
            summary: `Updated ${schedule.length} service schedule step(s).`,
          },
          ...prev.scheduleHistory,
        ],
        auditLogs: [audit, ...(prev.auditLogs || [])],
      };
    });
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
      updatedAt: nowIso,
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
      updatedAt: nowIso,
    };

    setDb((prev) => ({
      ...prev,
      vehicleDocuments: [newDoc, ...prev.vehicleDocuments],
      documentJobs: [newJob, ...prev.documentJobs],
    }));

    const result = await processManualFile(file, (ev) => {
      const evIso = new Date().toISOString();
      setDb((prev) => ({
        ...prev,
        vehicleDocuments: prev.vehicleDocuments.map((d) =>
          d.id === docId
            ? { ...d, status: ev.stageIndex >= 3 ? 'Extracting' : 'Processing', updatedAt: evIso }
            : d
        ),
        documentJobs: prev.documentJobs.map((j) =>
          j.id === jobId
            ? {
                ...j,
                stage: ev.stage,
                stageIndex: ev.stageIndex,
                progressPct: ev.progressPct,
                status: ev.stageIndex >= 3 ? 'Extracting' : 'Processing',
                updatedAt: evIso,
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
          d.id === docId
            ? { ...d, status: 'Failed', errorMessage: result.error, updatedAt: completedIso }
            : d
        ),
        documentJobs: prev.documentJobs.map((j) =>
          j.id === jobId
            ? {
                ...j,
                status: 'Failed',
                errorInfo: result.error,
                completedAt: completedIso,
                updatedAt: completedIso,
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
      updatedAt: completedIso,
    };

    setDb((prev) => ({
      ...prev,
      vehicleDocuments: prev.vehicleDocuments.map((d) =>
        d.id === docId ? { ...d, status: 'Review Required', updatedAt: completedIso } : d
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
              updatedAt: completedIso,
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
        s.id === specId
          ? { ...s, fields, scheduleDrafts: verifiedSchedule, approvedAt: nowIso, updatedAt: nowIso }
          : s
      ),
      vehicleDocuments: prev.vehicleDocuments.map((d) =>
        d.id === spec.documentId ? { ...d, status: 'Approved', updatedAt: nowIso } : d
      ),
      documentJobs: prev.documentJobs.map((j) =>
        j.documentId === spec.documentId
          ? {
              ...j,
              stage: 'Completed',
              stageIndex: 9,
              status: 'Approved',
              completedAt: nowIso,
              updatedAt: nowIso,
            }
          : j
      ),
      vehicles: prev.vehicles.map((v) =>
        v.id === activeVehicle.id && verifiedSchedule.length > 0
          ? { ...v, serviceSchedule: verifiedSchedule, updatedAt: nowIso }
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
    const nowIso = new Date().toISOString();
    setDb((prev) => {
      const deletedMap: Record<string, string> = { [docId]: nowIso };
      prev.documentJobs
        .filter((j) => j.documentId === docId)
        .forEach((j) => {
          deletedMap[j.id] = nowIso;
        });
      prev.extractedSpecs
        .filter((s) => s.documentId === docId)
        .forEach((s) => {
          deletedMap[s.id] = nowIso;
        });
      return {
        ...prev,
        vehicleDocuments: prev.vehicleDocuments.filter((d) => d.id !== docId),
        documentJobs: prev.documentJobs.filter((j) => j.documentId !== docId),
        extractedSpecs: prev.extractedSpecs.filter((s) => s.documentId !== docId),
        deletedIds: { ...(prev.deletedIds || {}), ...deletedMap },
      };
    });
  };

  const archiveVehicle = (id: string, archived: boolean) => {
    updateVehicle(id, { archived });
  };

  const deleteVehicle = (id: string) => {
    if (!currentUser) return;
    const nowIso = new Date().toISOString();
    setDb((prev) => {
      const deletedMap: Record<string, string> = { [id]: nowIso };
      const collect = (items: { id: string; vehicleId: string }[] | undefined) => {
        if (!items) return;
        for (const item of items) {
          if (item.vehicleId === id) deletedMap[item.id] = nowIso;
        }
      };
      collect(prev.vehicleDocuments);
      collect(prev.vaultDocuments);
      collect(prev.documentJobs);
      collect(prev.extractedSpecs);
      collect(prev.scheduleHistory);
      collect(prev.expenses);
      collect(prev.fuelLogs);
      collect(prev.odometerLogs);
      collect(prev.maintenanceLogs);
      collect(prev.accessories);
      collect(prev.customEvents);
      collect(prev.customReminders);
      return {
        ...prev,
        vehicles: prev.vehicles.filter((v) => v.id !== id),
        vehicleDocuments: prev.vehicleDocuments.filter((d) => d.vehicleId !== id),
        vaultDocuments: (prev.vaultDocuments || []).filter((d) => d.vehicleId !== id),
        documentJobs: prev.documentJobs.filter((j) => j.vehicleId !== id),
        extractedSpecs: prev.extractedSpecs.filter((s) => s.vehicleId !== id),
        scheduleHistory: prev.scheduleHistory.filter((h) => h.vehicleId !== id),
        expenses: prev.expenses.filter((e) => e.vehicleId !== id),
        fuelLogs: prev.fuelLogs.filter((f) => f.vehicleId !== id),
        odometerLogs: prev.odometerLogs.filter((o) => o.vehicleId !== id),
        maintenanceLogs: prev.maintenanceLogs.filter((m) => m.vehicleId !== id),
        accessories: prev.accessories.filter((a) => a.vehicleId !== id),
        customEvents: prev.customEvents.filter((t) => t.vehicleId !== id),
        customReminders: prev.customReminders.filter((r) => r.vehicleId !== id),
        deletedIds: { ...(prev.deletedIds || {}), ...deletedMap },
      };
    });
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

    const nowIso = new Date().toISOString();
    const newLog: OdometerRecord = {
      ...reading,
      id: 'odo_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      userId: currentUser.id,
      vehicleId: activeVehicle.id,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    setDb((prev) => {
      const audit = makeAuditEntry(
        activeVehicle.id,
        'odometer',
        newLog.id,
        `${newLog.value} ${currentUser.distanceUnit}`,
        'Created',
        null,
        { date: newLog.date, value: newLog.value, source: newLog.source, notes: newLog.notes },
        prev.vehicles
      );
      return {
        ...prev,
        vehicles: prev.vehicles.map((v) => {
          if (v.id !== activeVehicle.id) return v;
          const nextOdo = reading.isCorrection ? reading.value : Math.max(v.odometer, reading.value);
          return nextOdo !== v.odometer ? { ...v, odometer: nextOdo, updatedAt: nowIso } : v;
        }),
        odometerLogs: [newLog, ...prev.odometerLogs],
        auditLogs: [audit, ...(prev.auditLogs || [])],
      };
    });

    return { ok: true };
  };

  const updateOdometerReading = (
    id: string,
    patch: Partial<OdometerRecord>
  ): { ok: boolean; error?: string } => {
    if (patch.value !== undefined && (Number.isNaN(Number(patch.value)) || Number(patch.value) < 0)) {
      return { ok: false, error: 'Odometer reading must be 0 or greater.' };
    }
    setDb((prev) => {
      const existing = prev.odometerLogs.find((o) => o.id === id);
      if (!existing) return prev;
      const nowIso = new Date().toISOString();
      const updated = { ...existing, ...patch, updatedAt: nowIso };
      const nextOdoLogs = prev.odometerLogs.map((o) => (o.id === id ? updated : o));
      let nextInitialOdo: number | undefined;
      if (updated.source === 'initial') {
        nextInitialOdo = updated.value;
      } else if (existing.source === 'initial') {
        const otherInitial = nextOdoLogs.find(
          (o) => o.vehicleId === existing.vehicleId && o.source === 'initial'
        );
        if (otherInitial) nextInitialOdo = otherInitial.value;
      }
      const audit = makeAuditEntry(
        existing.vehicleId,
        'odometer',
        id,
        `${updated.value} km`,
        'Updated',
        {
          date: existing.date,
          value: existing.value,
          source: existing.source,
          notes: existing.notes,
        },
        {
          date: updated.date,
          value: updated.value,
          source: updated.source,
          notes: updated.notes,
        },
        prev.vehicles
      );
      return {
        ...prev,
        vehicles:
          nextInitialOdo !== undefined
            ? prev.vehicles.map((v) =>
                v.id === existing.vehicleId && v.initialOdometer !== nextInitialOdo
                  ? { ...v, initialOdometer: nextInitialOdo, updatedAt: nowIso }
                  : v
              )
            : prev.vehicles,
        customEvents:
          nextInitialOdo !== undefined
            ? prev.customEvents.map((ev) =>
                ev.id.startsWith('tl_init_') && ev.vehicleId === existing.vehicleId
                  ? { ...ev, odometer: nextInitialOdo, updatedAt: nowIso }
                  : ev
              )
            : prev.customEvents,
        odometerLogs: nextOdoLogs,
        auditLogs: [audit, ...(prev.auditLogs || [])],
      };
    });
    return { ok: true };
  };

  const deleteOdometerReading = (id: string) => {
    setDb((prev) => {
      const existing = prev.odometerLogs.find((o) => o.id === id);
      if (!existing) return prev;
      const audit = makeAuditEntry(
        existing.vehicleId,
        'odometer',
        id,
        `${existing.value} km`,
        'Deleted',
        { date: existing.date, value: existing.value, notes: existing.notes },
        null,
        prev.vehicles
      );
      return {
        ...prev,
        odometerLogs: prev.odometerLogs.filter((o) => o.id !== id),
        auditLogs: [audit, ...(prev.auditLogs || [])],
        deletedIds: { ...(prev.deletedIds || {}), [id]: new Date().toISOString() },
      };
    });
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
      updatedAt: nowIso,
    };
    setDb((prev) => {
      const audit = makeAuditEntry(
        activeVehicle.id,
        'expense',
        newExp.id,
        newExp.title,
        'Created',
        null,
        { title: newExp.title, category: newExp.category, amount: newExp.amount, date: newExp.date },
        prev.vehicles
      );
      return {
        ...prev,
        vehicles: prev.vehicles.map((v) => {
          if (v.id !== activeVehicle.id) return v;
          const nextOdo = Math.max(v.odometer, exp.odometer || 0);
          return nextOdo !== v.odometer ? { ...v, odometer: nextOdo, updatedAt: nowIso } : v;
        }),
        expenses: [newExp, ...prev.expenses],
        auditLogs: [audit, ...(prev.auditLogs || [])],
      };
    });
  };

  const updateExpense = (id: string, patch: Partial<ExpenseRecord>) => {
    setDb((prev) => {
      const existing = prev.expenses.find((e) => e.id === id);
      if (!existing) return prev;
      const nowIso = new Date().toISOString();
      const updated = { ...existing, ...patch, updatedAt: nowIso };
      const audit = makeAuditEntry(
        existing.vehicleId,
        'expense',
        id,
        updated.title,
        'Updated',
        { title: existing.title, category: existing.category, amount: existing.amount, date: existing.date },
        { title: updated.title, category: updated.category, amount: updated.amount, date: updated.date },
        prev.vehicles
      );
      return {
        ...prev,
        expenses: prev.expenses.map((e) => (e.id === id ? updated : e)),
        auditLogs: [audit, ...(prev.auditLogs || [])],
      };
    });
  };

  const deleteExpense = (id: string) => {
    setDb((prev) => {
      const existing = prev.expenses.find((e) => e.id === id);
      if (!existing) return prev;
      const nowIso = new Date().toISOString();
      const extraDeleted: Record<string, string> = { [id]: nowIso };

      let nextFuelLogs = prev.fuelLogs;
      let nextMaintLogs = prev.maintenanceLogs;
      let nextAccessories = prev.accessories;
      let nextOdoLogs = prev.odometerLogs;

      if (id.startsWith('exp_fuel_')) {
        const fuelId = id.replace(/^exp_fuel_/, 'fuel_');
        const odoId = id.replace(/^exp_fuel_/, 'odo_f_');
        if (prev.fuelLogs.some((f) => f.id === fuelId)) {
          nextFuelLogs = prev.fuelLogs.filter((f) => f.id !== fuelId);
          extraDeleted[fuelId] = nowIso;
        }
        if (prev.odometerLogs.some((o) => o.id === odoId)) {
          nextOdoLogs = prev.odometerLogs.filter((o) => o.id !== odoId);
          extraDeleted[odoId] = nowIso;
        }
      } else if (id.startsWith('exp_maint_')) {
        const maintId = id.replace(/^exp_maint_/, 'maint_');
        const odoId = id.replace(/^exp_maint_/, 'odo_m_');
        if (prev.maintenanceLogs.some((m) => m.id === maintId)) {
          nextMaintLogs = prev.maintenanceLogs.filter((m) => m.id !== maintId);
          extraDeleted[maintId] = nowIso;
        }
        if (prev.odometerLogs.some((o) => o.id === odoId)) {
          nextOdoLogs = prev.odometerLogs.filter((o) => o.id !== odoId);
          extraDeleted[odoId] = nowIso;
        }
      } else if (id.startsWith('exp_acc_')) {
        const accId = id.replace(/^exp_acc_/, 'acc_');
        if (prev.accessories.some((a) => a.id === accId)) {
          nextAccessories = prev.accessories.filter((a) => a.id !== accId);
          extraDeleted[accId] = nowIso;
        }
      }

      const audit = makeAuditEntry(
        existing.vehicleId,
        'expense',
        id,
        existing.title,
        'Deleted',
        { title: existing.title, category: existing.category, amount: existing.amount, date: existing.date },
        null,
        prev.vehicles
      );
      return {
        ...prev,
        expenses: prev.expenses.filter((e) => e.id !== id),
        fuelLogs: nextFuelLogs,
        maintenanceLogs: nextMaintLogs,
        accessories: nextAccessories,
        odometerLogs: nextOdoLogs,
        auditLogs: [audit, ...(prev.auditLogs || [])],
        deletedIds: { ...(prev.deletedIds || {}), ...extraDeleted },
      };
    });
  };

  const addFuelLog = (log: Omit<FuelRecord, 'id' | 'userId' | 'vehicleId' | 'createdAt'>) => {
    if (!currentUser || !activeVehicle) return;
    const nowIso = new Date().toISOString();
    const stamp = Date.now();
    const newLog: FuelRecord = {
      ...log,
      id: 'fuel_' + stamp,
      userId: currentUser.id,
      vehicleId: activeVehicle.id,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    const totalCost = log.totalAmount ?? Math.round(log.quantity * log.pricePerUnit);
    const linkedExp: ExpenseRecord = {
      id: 'exp_fuel_' + stamp,
      userId: currentUser.id,
      vehicleId: activeVehicle.id,
      title: `${log.station} (${formatFuelQuantity(log.quantity)} ${activeVehicle.fuelType === 'Electric' ? 'kWh' : 'L'})`,
      category: activeVehicle.fuelType === 'Electric' ? 'EV Charging' : 'Fuel / Petrol / Diesel',
      categoryId: activeVehicle.fuelType === 'Electric' ? 'ev_charging' : 'fuel',
      amount: totalCost,
      date: log.date,
      odometer: log.odometer,
      paymentMethod: 'UPI',
      metadata: {
        quantity: log.quantity,
        station: log.station,
        fullTank: log.fullTank,
      },
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    const odoLog: OdometerRecord = {
      id: 'odo_f_' + stamp,
      userId: currentUser.id,
      vehicleId: activeVehicle.id,
      date: log.date,
      value: log.odometer,
      source: 'fuel',
      notes: `${log.station} (${log.fullTank ? 'Full' : 'Partial'})`,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    setDb((prev) => {
      const audit = makeAuditEntry(
        activeVehicle.id,
        'fuel',
        newLog.id,
        `${newLog.station} · ${newLog.date}`,
        'Created',
        null,
        {
          date: newLog.date,
          station: newLog.station,
          odometer: newLog.odometer,
          quantity: newLog.quantity,
          pricePerUnit: newLog.pricePerUnit,
          totalAmount: totalCost,
          fullTank: newLog.fullTank,
        },
        prev.vehicles
      );
      return {
        ...prev,
        vehicles: prev.vehicles.map((v) => {
          if (v.id !== activeVehicle.id) return v;
          const nextOdo = Math.max(v.odometer, log.odometer);
          return nextOdo !== v.odometer ? { ...v, odometer: nextOdo, updatedAt: nowIso } : v;
        }),
        fuelLogs: [newLog, ...prev.fuelLogs],
        expenses: [linkedExp, ...prev.expenses],
        odometerLogs: [odoLog, ...prev.odometerLogs],
        auditLogs: [audit, ...(prev.auditLogs || [])],
      };
    });

    if (currentUser.autoWhatsappNotify && currentUser.whatsappNumber) {
      void sendAutomatedWhatsApp(
        buildFuelWhatsAppMessage(activeVehicle, newLog, currentUser.currencySymbol, currentUser.distanceUnit),
        currentUser.whatsappNumber
      );
    }
  };

  const updateFuelLog = (id: string, patch: Partial<FuelRecord>) => {
    setDb((prev) => {
      const existing = prev.fuelLogs.find((f) => f.id === id);
      if (!existing) return prev;
      const nowIso = new Date().toISOString();
      const updated = { ...existing, ...patch, updatedAt: nowIso };
      const existingTotal =
        existing.totalAmount ?? Math.round(existing.quantity * existing.pricePerUnit);
      const nextTotal =
        updated.totalAmount ?? Math.round(updated.quantity * updated.pricePerUnit);
      const linkedExpId = id.replace(/^fuel_/, 'exp_fuel_');
      const linkedOdoId = id.replace(/^fuel_/, 'odo_f_');
      const vehicle = prev.vehicles.find((v) => v.id === existing.vehicleId);
      const qtyUnit = vehicle?.fuelType === 'Electric' ? 'kWh' : 'L';
      const nextExpTitle = `${updated.station} (${formatFuelQuantity(updated.quantity)} ${qtyUnit})`;
      const hasExactExpMatch = prev.expenses.some((e) => e.id === linkedExpId);
      const audit = makeAuditEntry(
        existing.vehicleId,
        'fuel',
        id,
        `${updated.station} · ${updated.date}`,
        'Updated',
        {
          date: existing.date,
          station: existing.station,
          odometer: existing.odometer,
          quantity: existing.quantity,
          pricePerUnit: existing.pricePerUnit,
          fullTank: existing.fullTank,
        },
        {
          date: updated.date,
          station: updated.station,
          odometer: updated.odometer,
          quantity: updated.quantity,
          pricePerUnit: updated.pricePerUnit,
          fullTank: updated.fullTank,
        },
        prev.vehicles
      );
      return {
        ...prev,
        fuelLogs: prev.fuelLogs.map((f) => (f.id === id ? { ...updated, totalAmount: nextTotal } : f)),
        expenses: prev.expenses.map((e) => {
          const isMatch = hasExactExpMatch
            ? e.id === linkedExpId
            : e.vehicleId === existing.vehicleId &&
              (e.categoryId === 'fuel' || e.categoryId === 'ev_charging') &&
              e.date === existing.date &&
              e.odometer === existing.odometer &&
              Math.round(e.amount) === Math.round(existingTotal);
          if (!isMatch) return e;
          return {
            ...e,
            title: nextExpTitle,
            amount: nextTotal,
            date: updated.date,
            odometer: updated.odometer,
            metadata: {
              ...(e.metadata || {}),
              station: updated.station,
              quantity: updated.quantity,
              fullTank: updated.fullTank,
            },
            updatedAt: nowIso,
          };
        }),
        odometerLogs: prev.odometerLogs.map((o) =>
          o.id === linkedOdoId
            ? {
                ...o,
                date: updated.date,
                value: updated.odometer,
                notes: `${updated.station} (${updated.fullTank ? 'Full' : 'Partial'})`,
                updatedAt: nowIso,
              }
            : o
        ),
        auditLogs: [audit, ...(prev.auditLogs || [])],
      };
    });
  };

  const deleteFuelLog = (id: string) => {
    setDb((prev) => {
      const existing = prev.fuelLogs.find((f) => f.id === id);
      if (!existing) return prev;
      const nowIso = new Date().toISOString();
      const linkedExpId = id.replace(/^fuel_/, 'exp_fuel_');
      const linkedOdoId = id.replace(/^fuel_/, 'odo_f_');
      const fuelAmount = existing.totalAmount ?? Math.round(existing.quantity * existing.pricePerUnit);
      const deletedMap: Record<string, string> = {
        [id]: nowIso,
        [linkedExpId]: nowIso,
        [linkedOdoId]: nowIso,
      };
      // Match linked expense by ID, or fallback to matching legacy fuel expense
      const matchedExpIds = new Set(
        prev.expenses
          .filter(
            (e) =>
              e.id === linkedExpId ||
              (e.vehicleId === existing.vehicleId &&
                (e.categoryId === 'fuel' || e.categoryId === 'ev_charging') &&
                e.date === existing.date &&
                Math.round(e.amount) === Math.round(fuelAmount) &&
                e.odometer === existing.odometer)
          )
          .map((e) => e.id)
      );
      matchedExpIds.forEach((eid) => {
        deletedMap[eid] = nowIso;
      });
      const audit = makeAuditEntry(
        existing.vehicleId,
        'fuel',
        id,
        `${existing.station} · ${existing.date}`,
        'Deleted',
        {
          date: existing.date,
          station: existing.station,
          odometer: existing.odometer,
          quantity: existing.quantity,
          pricePerUnit: existing.pricePerUnit,
        },
        null,
        prev.vehicles
      );
      return {
        ...prev,
        fuelLogs: prev.fuelLogs.filter((f) => f.id !== id),
        expenses: prev.expenses.filter((e) => !matchedExpIds.has(e.id)),
        odometerLogs: prev.odometerLogs.filter((o) => o.id !== linkedOdoId),
        auditLogs: [audit, ...(prev.auditLogs || [])],
        deletedIds: { ...(prev.deletedIds || {}), ...deletedMap },
      };
    });
  };

  const addMaintenanceLog = (
    log: Omit<MaintenanceRecord, 'id' | 'userId' | 'vehicleId' | 'createdAt'>
  ) => {
    if (!currentUser || !activeVehicle) return;
    const nowIso = new Date().toISOString();
    const stamp = Date.now();
    // Free Labour for scheduled services: labourCost is always ₹0
    const freeLabourLog: MaintenanceRecord = {
      ...log,
      labourCost: 0,
      id: 'maint_' + stamp,
      userId: currentUser.id,
      vehicleId: activeVehicle.id,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    const total =
      (freeLabourLog.oilCost || 0) +
      freeLabourLog.partsCost +
      (freeLabourLog.otherMaterialCost || 0);
    const linkedExp: ExpenseRecord = {
      id: 'exp_maint_' + stamp,
      userId: currentUser.id,
      vehicleId: activeVehicle.id,
      title: freeLabourLog.serviceType,
      category: 'Maintenance / Periodic Service',
      categoryId: 'maintenance',
      amount: total,
      date: freeLabourLog.date,
      odometer: freeLabourLog.odometer,
      paymentMethod: 'UPI',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    const odoLog: OdometerRecord = {
      id: 'odo_m_' + stamp,
      userId: currentUser.id,
      vehicleId: activeVehicle.id,
      date: freeLabourLog.date,
      value: freeLabourLog.odometer,
      source: 'maintenance',
      notes: freeLabourLog.serviceType,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    setDb((prev) => {
      const audit = makeAuditEntry(
        activeVehicle.id,
        'maintenance',
        freeLabourLog.id,
        freeLabourLog.serviceType,
        'Created',
        null,
        {
          serviceType: freeLabourLog.serviceType,
          date: freeLabourLog.date,
          odometer: freeLabourLog.odometer,
          serviceCenter: freeLabourLog.serviceCenter,
          partsCost: freeLabourLog.partsCost,
          labourCost: 0,
        },
        prev.vehicles
      );
      return {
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
                completedDate: freeLabourLog.date,
                completedOdometer: freeLabourLog.odometer,
              };
            }
            return item;
          });
          const nextPending = updatedSched.find((i) => !i.completed);
          const nextOdo = nextPending?.minOdometer
            ? freeLabourLog.odometer + nextPending.minOdometer
            : freeLabourLog.nextDueOdometer || v.nextServiceOdometer;
          return {
            ...v,
            odometer: Math.max(v.odometer, freeLabourLog.odometer),
            lastServiceOdometer: freeLabourLog.odometer,
            nextServiceOdometer: nextOdo,
            serviceSchedule: updatedSched,
            updatedAt: nowIso,
          };
        }),
        maintenanceLogs: [freeLabourLog, ...prev.maintenanceLogs],
        expenses: [linkedExp, ...prev.expenses],
        odometerLogs: [odoLog, ...prev.odometerLogs],
        auditLogs: [audit, ...(prev.auditLogs || [])],
      };
    });

    if (currentUser.autoWhatsappNotify && currentUser.whatsappNumber) {
      void sendAutomatedWhatsApp(
        buildMaintenanceWhatsAppMessage(activeVehicle, freeLabourLog, currentUser.currencySymbol, currentUser.distanceUnit),
        currentUser.whatsappNumber
      );
    }
  };

  const updateMaintenanceLog = (id: string, patch: Partial<MaintenanceRecord>) => {
    setDb((prev) => {
      const existing = prev.maintenanceLogs.find((m) => m.id === id);
      if (!existing) return prev;
      const nowIso = new Date().toISOString();
      const updated: MaintenanceRecord = {
        ...existing,
        ...patch,
        labourCost: 0,
        updatedAt: nowIso,
      };
      const total =
        (updated.oilCost || 0) + updated.partsCost + (updated.otherMaterialCost || 0);
      const linkedExpId = id.replace(/^maint_/, 'exp_maint_');
      const audit = makeAuditEntry(
        existing.vehicleId,
        'maintenance',
        id,
        updated.serviceType,
        'Updated',
        {
          serviceType: existing.serviceType,
          date: existing.date,
          odometer: existing.odometer,
          serviceCenter: existing.serviceCenter,
          partsCost: existing.partsCost,
          labourCost: existing.labourCost,
        },
        {
          serviceType: updated.serviceType,
          date: updated.date,
          odometer: updated.odometer,
          serviceCenter: updated.serviceCenter,
          partsCost: updated.partsCost,
          labourCost: 0,
        },
        prev.vehicles
      );
      return {
        ...prev,
        maintenanceLogs: prev.maintenanceLogs.map((m) => (m.id === id ? updated : m)),
        expenses: prev.expenses.map((e) =>
          e.id === linkedExpId
            ? {
                ...e,
                title: updated.serviceType,
                amount: total,
                date: updated.date,
                odometer: updated.odometer,
                updatedAt: nowIso,
              }
            : e
        ),
        auditLogs: [audit, ...(prev.auditLogs || [])],
      };
    });
  };

  const deleteMaintenanceLog = (id: string) => {
    setDb((prev) => {
      const existing = prev.maintenanceLogs.find((m) => m.id === id);
      if (!existing) return prev;
      const nowIso = new Date().toISOString();
      const linkedExpId = id.replace(/^maint_/, 'exp_maint_');
      const linkedOdoId = id.replace(/^maint_/, 'odo_m_');
      const total =
        (existing.oilCost || 0) + existing.partsCost + (existing.otherMaterialCost || 0);
      const deletedMap: Record<string, string> = {
        [id]: nowIso,
        [linkedExpId]: nowIso,
        [linkedOdoId]: nowIso,
      };
      const matchedExpIds = new Set(
        prev.expenses
          .filter(
            (e) =>
              e.id === linkedExpId ||
              (e.vehicleId === existing.vehicleId &&
                e.categoryId === 'maintenance' &&
                e.date === existing.date &&
                e.title === existing.serviceType &&
                Math.round(e.amount) === Math.round(total))
          )
          .map((e) => e.id)
      );
      matchedExpIds.forEach((eid) => {
        deletedMap[eid] = nowIso;
      });
      const audit = makeAuditEntry(
        existing.vehicleId,
        'maintenance',
        id,
        existing.serviceType,
        'Deleted',
        {
          serviceType: existing.serviceType,
          date: existing.date,
          odometer: existing.odometer,
          partsCost: existing.partsCost,
          labourCost: existing.labourCost,
        },
        null,
        prev.vehicles
      );
      return {
        ...prev,
        maintenanceLogs: prev.maintenanceLogs.filter((m) => m.id !== id),
        expenses: prev.expenses.filter((e) => !matchedExpIds.has(e.id)),
        odometerLogs: prev.odometerLogs.filter((o) => o.id !== linkedOdoId),
        auditLogs: [audit, ...(prev.auditLogs || [])],
        deletedIds: { ...(prev.deletedIds || {}), ...deletedMap },
      };
    });
  };

  const addAccessory = (acc: Omit<AccessoryRecord, 'id' | 'userId' | 'vehicleId' | 'createdAt'>) => {
    if (!currentUser || !activeVehicle) return;
    const nowIso = new Date().toISOString();
    const stamp = Date.now();
    const newAcc: AccessoryRecord = {
      ...acc,
      id: 'acc_' + stamp,
      userId: currentUser.id,
      vehicleId: activeVehicle.id,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    const linkedExp: ExpenseRecord = {
      id: 'exp_acc_' + stamp,
      userId: currentUser.id,
      vehicleId: activeVehicle.id,
      title: `${acc.name} (${acc.brand})`,
      category: 'Accessories & Riding Gear',
      categoryId: 'accessories',
      amount: acc.cost,
      date: acc.date,
      paymentMethod: 'UPI',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    setDb((prev) => {
      const audit = makeAuditEntry(
        activeVehicle.id,
        'accessory',
        newAcc.id,
        `${newAcc.name} (${newAcc.brand})`,
        'Created',
        null,
        {
          name: newAcc.name,
          brand: newAcc.brand,
          cost: newAcc.cost,
          date: newAcc.date,
          shop: newAcc.shop,
          warranty: newAcc.warranty,
        },
        prev.vehicles
      );
      return {
        ...prev,
        accessories: [newAcc, ...prev.accessories],
        expenses: [linkedExp, ...prev.expenses],
        auditLogs: audit ? [audit, ...(prev.auditLogs || [])] : prev.auditLogs || [],
      };
    });
  };

  const updateAccessory = (id: string, patch: Partial<AccessoryRecord>) => {
    const linkedExpId = id.replace(/^acc_/, 'exp_acc_');
    setDb((prev) => {
      const existing = prev.accessories.find((a) => a.id === id);
      if (!existing) return prev;
      const nowIso = new Date().toISOString();
      const updated = { ...existing, ...patch, updatedAt: nowIso };
      const audit = makeAuditEntry(
        existing.vehicleId,
        'accessory',
        id,
        `${updated.name} (${updated.brand})`,
        'Updated',
        {
          name: existing.name,
          brand: existing.brand,
          cost: existing.cost,
          date: existing.date,
          warranty: existing.warranty,
        },
        {
          name: updated.name,
          brand: updated.brand,
          cost: updated.cost,
          date: updated.date,
          warranty: updated.warranty,
        },
        prev.vehicles
      );
      return {
        ...prev,
        accessories: prev.accessories.map((a) => (a.id === id ? updated : a)),
        expenses: prev.expenses.map((e) =>
          e.id === linkedExpId
            ? {
                ...e,
                title: `${updated.name} (${updated.brand})`,
                amount: updated.cost,
                date: updated.date,
                updatedAt: nowIso,
              }
            : e
        ),
        auditLogs: audit ? [audit, ...(prev.auditLogs || [])] : prev.auditLogs || [],
      };
    });
  };

  const deleteAccessory = (id: string) => {
    setDb((prev) => {
      const existing = prev.accessories.find((a) => a.id === id);
      const nowIso = new Date().toISOString();
      const linkedExpId = id.replace(/^acc_/, 'exp_acc_');
      const deletedMap: Record<string, string> = {
        [id]: nowIso,
        [linkedExpId]: nowIso,
      };
      const matchedExpIds = new Set(
        prev.expenses
          .filter(
            (e) =>
              e.id === linkedExpId ||
              (existing &&
                e.vehicleId === existing.vehicleId &&
                e.categoryId === 'accessories' &&
                e.date === existing.date &&
                Math.round(e.amount) === Math.round(existing.cost) &&
                e.title.toLowerCase().includes(existing.name.toLowerCase()))
          )
          .map((e) => e.id)
      );
      matchedExpIds.forEach((eid) => {
        deletedMap[eid] = nowIso;
      });
      const audit = existing
        ? makeAuditEntry(
            existing.vehicleId,
            'accessory',
            id,
            existing.name,
            'Deleted',
            { name: existing.name, brand: existing.brand, cost: existing.cost, date: existing.date },
            null,
            prev.vehicles
          )
        : null;
      return {
        ...prev,
        accessories: prev.accessories.filter((a) => a.id !== id),
        expenses: prev.expenses.filter((e) => !matchedExpIds.has(e.id)),
        auditLogs: audit ? [audit, ...(prev.auditLogs || [])] : prev.auditLogs || [],
        deletedIds: {
          ...(prev.deletedIds || {}),
          ...deletedMap,
        },
      };
    });
  };

  const addReminder = (rem: Omit<ReminderItem, 'id' | 'userId' | 'vehicleId'>) => {
    if (!currentUser || !activeVehicle) return;
    const nowIso = new Date().toISOString();
    const newRem: ReminderItem = {
      ...rem,
      id: 'rem_' + Date.now(),
      userId: currentUser.id,
      vehicleId: activeVehicle.id,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    setDb((prev) => {
      const audit = makeAuditEntry(
        activeVehicle.id,
        'reminder',
        newRem.id,
        newRem.title,
        'Created',
        null,
        { title: newRem.title, targetLabel: newRem.targetLabel, detail: newRem.detail },
        prev.vehicles
      );
      return {
        ...prev,
        customReminders: [newRem, ...prev.customReminders],
        auditLogs: [audit, ...(prev.auditLogs || [])],
      };
    });

    if (currentUser.autoWhatsappNotify && currentUser.whatsappNumber) {
      void sendAutomatedWhatsApp(
        buildReminderWhatsAppMessage(activeVehicle, newRem, currentUser.distanceUnit),
        currentUser.whatsappNumber
      );
    }
  };

  const updateReminder = (id: string, patch: Partial<ReminderItem>) => {
    setDb((prev) => {
      const existing = prev.customReminders.find((r) => r.id === id);
      if (!existing) return prev;
      const nowIso = new Date().toISOString();
      const updated = { ...existing, ...patch, updatedAt: nowIso };
      const audit = makeAuditEntry(
        existing.vehicleId,
        'reminder',
        id,
        updated.title,
        'Updated',
        { title: existing.title, targetLabel: existing.targetLabel, detail: existing.detail },
        { title: updated.title, targetLabel: updated.targetLabel, detail: updated.detail },
        prev.vehicles
      );
      return {
        ...prev,
        customReminders: prev.customReminders.map((r) => (r.id === id ? updated : r)),
        auditLogs: [audit, ...(prev.auditLogs || [])],
      };
    });
  };

  const deleteReminder = (id: string) => {
    setDb((prev) => {
      const existing = prev.customReminders.find((r) => r.id === id);
      if (!existing) return prev;
      const audit = makeAuditEntry(
        existing.vehicleId,
        'reminder',
        id,
        existing.title,
        'Deleted',
        { title: existing.title, targetLabel: existing.targetLabel, detail: existing.detail },
        null,
        prev.vehicles
      );
      return {
        ...prev,
        customReminders: prev.customReminders.filter((r) => r.id !== id),
        auditLogs: [audit, ...(prev.auditLogs || [])],
        deletedIds: { ...(prev.deletedIds || {}), [id]: new Date().toISOString() },
      };
    });
  };

  const toggleReminderComplete = (id: string) => {
    setDb((prev) => {
      const existing = prev.customReminders.find((r) => r.id === id);
      if (!existing) return prev;
      const nowIso = new Date().toISOString();
      const nextCompleted = !existing.completed;
      const audit = makeAuditEntry(
        existing.vehicleId,
        'reminder',
        id,
        existing.title,
        'Updated',
        { completed: Boolean(existing.completed), status: existing.status },
        { completed: nextCompleted, status: nextCompleted ? 'Completed' : 'Upcoming' },
        prev.vehicles
      );
      return {
        ...prev,
        customReminders: prev.customReminders.map((r) =>
          r.id === id
            ? {
                ...r,
                completed: nextCompleted,
                status: nextCompleted ? 'Completed' : 'Upcoming',
                updatedAt: nowIso,
              }
            : r
        ),
        auditLogs: [audit, ...(prev.auditLogs || [])],
      };
    });
  };

  const addVaultDocument = (
    docInput: Omit<VaultDocument, 'id' | 'userId' | 'vehicleId' | 'createdAt'>
  ) => {
    if (!currentUser || !activeVehicle) return;
    const nowIso = new Date().toISOString();
    const newDoc: VaultDocument = {
      ...docInput,
      id: 'vdoc_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
      userId: currentUser.id,
      vehicleId: activeVehicle.id,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    setDb((prev) => ({
      ...prev,
      vaultDocuments: [newDoc, ...(prev.vaultDocuments || [])],
    }));
  };

  const updateVaultDocument = (id: string, patch: Partial<VaultDocument>) => {
    const nowIso = new Date().toISOString();
    setDb((prev) => ({
      ...prev,
      vaultDocuments: (prev.vaultDocuments || []).map((d) =>
        d.id === id ? { ...d, ...patch, updatedAt: nowIso } : d
      ),
    }));
  };

  const deleteVaultDocument = (id: string) => {
    const nowIso = new Date().toISOString();
    setDb((prev) => ({
      ...prev,
      vaultDocuments: (prev.vaultDocuments || []).filter((d) => d.id !== id),
      deletedIds: { ...(prev.deletedIds || {}), [id]: nowIso },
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
          vaultDocuments: (parsed.vaultDocuments || []).map((d) => ({ ...d, userId: currentUser.id })),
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
          auditLogs: (parsed.auditLogs || []).map((a) => ({ ...a, userId: currentUser.id })),
          deletedIds: parsed.deletedIds || {},
        };
        skipNextCloudUploadRef.current = true;
        setDb(scoped);
        const firstActive = scoped.vehicles.find((v) => !v.archived) || scoped.vehicles[0];
        if (
          firstActive &&
          (!scoped.vehicles.some((v) => v.id === currentUser.activeVehicleId) ||
            currentUser.onboardingState === 'VEHICLE_SETUP_PENDING')
        ) {
          persistUser({
            ...currentUser,
            activeVehicleId: firstActive.id,
            onboardingState: 'RETURNING_USER',
          });
        }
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
  const vehicleVaultDocuments = useMemo(
    () => (db.vaultDocuments || []).filter((d) => d.vehicleId === activeId),
    [db.vaultDocuments, activeId]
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
  const vehicleAuditLogs = useMemo(
    () => (db.auditLogs || []).filter((a) => a.vehicleId === activeId),
    [db.auditLogs, activeId]
  );
  const allAuditLogs = useMemo(() => db.auditLogs || [], [db.auditLogs]);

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
        vehicleVaultDocuments,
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
        updateFuelLog,
        deleteFuelLog,
        addOdometerReading,
        updateOdometerReading,
        deleteOdometerReading,
        addMaintenanceLog,
        updateMaintenanceLog,
        deleteMaintenanceLog,
        addAccessory,
        updateAccessory,
        deleteAccessory,
        addReminder,
        updateReminder,
        deleteReminder,
        toggleReminderComplete,
        addVaultDocument,
        updateVaultDocument,
        deleteVaultDocument,
        syncStatus,
        triggerSyncNow,
        vehicleAuditLogs,
        allAuditLogs,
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
