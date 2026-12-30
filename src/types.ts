export type PageId =
  | 'dashboard'
  | 'my-bike'
  | 'expenses'
  | 'fuel'
  | 'odometer'
  | 'maintenance'
  | 'accessories'
  | 'documents'
  | 'timeline'
  | 'analytics'
  | 'reminders'
  | 'settings';

export type OnboardingState =
  | 'NEW_VISITOR'
  | 'REGISTERED_USER'
  | 'VEHICLE_SETUP_PENDING'
  | 'EXPENSE_SETUP_PENDING'
  | 'FUEL_SETUP_PENDING'
  | 'ONBOARDING_COMPLETED'
  | 'RETURNING_USER';

export type VehicleType =
  | 'motorcycle'
  | 'scooter'
  | 'car'
  | 'suv'
  | 'ev'
  | 'commercial'
  | 'truck'
  | 'other';

export type FuelType = 'Petrol' | 'Diesel' | 'CNG' | 'Electric' | 'Hybrid' | 'Other';

export type ThemeId =
  | 'naked-sport'
  | 'superbike'
  | 'cruiser'
  | 'electric'
  | 'car-suv'
  | 'scooter';

export interface VehicleTheme {
  id: ThemeId;
  name: string;
  subtitle: string;
  recommendedFor: VehicleType[];
  primary: string;
  onPrimary: string;
  primaryContainer: string;
  secondary: string;
  tertiary: string;
  surface: string;
  surfaceLowest: string;
  surfaceLow: string;
  surfaceContainer: string;
  surfaceHigh: string;
  surfaceHighest: string;
  glow: string;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  emailVerified: boolean;
  provider: 'email' | 'google';
  currencySymbol: string;
  currencyCode: string;
  distanceUnit: 'km' | 'mi';
  colorMode: 'dark' | 'light';
  onboardingState: OnboardingState;
  tourCompleted: boolean;
  activeVehicleId: string;
  whatsappNumber?: string;
  autoWhatsappNotify?: boolean;
  createdAt: string;
}

export interface ServiceScheduleItem {
  id: string;
  serviceNumber: number;
  title: string;
  minOdometer?: number;
  maxOdometer?: number;
  minDays?: number;
  maxDays?: number;
  /** When true, evaluate this service strictly by odometer KM and ignore day limits */
  kmOnly?: boolean;
  anchorType: 'purchase' | 'previous_service';
  description: string;
  requiredParts?: string[];
  oilSpec?: string;
  inspectionChecklist?: string[];
  manualRef?: string;
  manualPage?: string;
  verified: boolean;
  completed?: boolean;
  completedDate?: string;
  completedOdometer?: number;
  enabled?: boolean;
  cost?: number;
  isFreeService?: boolean;
}

export interface VehicleProfile {
  id: string;
  userId: string;
  brand: string;
  model: string;
  variant?: string;
  year: number;
  category: string;
  vehicleType: VehicleType;
  themeId: ThemeId;
  registration: string;
  fuelType: FuelType;
  capacity?: string;
  color?: string;
  condition?: 'New' | 'Already Used';
  archived?: boolean;
  purchaseDate: string;
  purchasePrice: number;
  onRoadPrice: number;
  odometer: number;
  initialOdometer: number;
  imageUrl?: string;
  engineSpec?: string;
  downPayment: number;
  loanPrincipal: number;
  emiMonthly: number;
  emiTotalMonths: number;
  emiInterestRate?: number;
  emiPaidMonths: number;
  insuranceCost?: number;
  registrationCost?: number;
  otherInitialCost?: number;
  rcValidUntil: string;
  insuranceProvider: string;
  insuranceExpiry: string;
  tpInsuranceProvider?: string;
  tpInsuranceFrom?: string;
  tpInsuranceExpiry?: string;
  odInsuranceProvider?: string;
  odInsuranceFrom?: string;
  odInsuranceExpiry?: string;
  pucExpiry: string;
  periodicServiceKm: number;
  engineOilKm: number;
  chainLubeKm: number;
  lastServiceOdometer: number;
  nextServiceOdometer: number;
  serviceSchedule?: ServiceScheduleItem[];
  createdAt: string;
  updatedAt?: string;
}

export interface ExpenseRecord {
  id: string;
  userId: string;
  vehicleId: string;
  title: string;
  category: string;
  categoryId?: string;
  amount: number;
  date: string;
  odometer?: number;
  paymentMethod: string;
  notes?: string;
  receiptUrl?: string;
  metadata?: Record<string, string | number | boolean>;
  createdAt: string;
  updatedAt?: string;
}

export interface FuelRecord {
  id: string;
  userId: string;
  vehicleId: string;
  date: string;
  station: string;
  odometer: number;
  quantity: number;
  pricePerUnit: number;
  totalAmount?: number;
  fullTank: boolean;
  chargingType?: string;
  notes?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface OdometerRecord {
  id: string;
  userId: string;
  vehicleId: string;
  date: string;
  value: number;
  source: 'initial' | 'manual' | 'fuel' | 'maintenance' | 'correction';
  notes?: string;
  meterImage?: string;
  isCorrection?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface MaintenanceRecord {
  id: string;
  userId: string;
  vehicleId: string;
  serviceType: string;
  date: string;
  odometer: number;
  serviceCenter: string;
  oilCost?: number;
  partsCost: number;
  otherMaterialCost?: number;
  labourCost: number;
  nextDueOdometer: number;
  notes?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface AccessoryRecord {
  id: string;
  userId: string;
  vehicleId: string;
  name: string;
  category?: string;
  brand: string;
  cost: number;
  date: string;
  shop: string;
  warranty: string;
  notes?: string;
  imageUrl?: string;
  createdAt: string;
  updatedAt?: string;
}

export type DocumentProcessingStatus =
  | 'Pending'
  | 'Uploading'
  | 'Processing'
  | 'Extracting'
  | 'Review Required'
  | 'Approved'
  | 'Failed';

export interface VehicleDocument {
  id: string;
  userId: string;
  vehicleId: string;
  title: string;
  manufacturer: string;
  model: string;
  variant?: string;
  year: number;
  documentType: 'Owner Manual' | 'Service Booklet' | 'Warranty Card' | 'Insurance Policy' | 'RC / Registration' | 'Other';
  fileName: string;
  fileType: string;
  fileSize: number;
  uploadDate: string;
  status: DocumentProcessingStatus;
  version: number;
  errorMessage?: string;
  updatedAt?: string;
}

export interface DocumentProcessingJob {
  id: string;
  documentId: string;
  vehicleId: string;
  userId: string;
  stage: string;
  stageIndex: number;
  totalStages: number;
  progressPct: number | null;
  status: DocumentProcessingStatus;
  errorInfo?: string;
  createdAt: string;
  completedAt?: string;
  updatedAt?: string;
}

export interface ExtractedSpecField {
  id: string;
  section:
    | 'Vehicle Specifications'
    | 'Engine & Fluid Information'
    | 'Service Schedule'
    | 'Maintenance Checklist'
    | 'Replacement Intervals'
    | 'Tyre & Battery Information';
  label: string;
  value: string;
  unit?: string;
  sourceDocument: string;
  sourcePage: string;
  extractedText: string;
  confidence: number;
  status: 'pending' | 'approved' | 'rejected' | 'edited';
  validationStatus?: 'verified' | 'uncertain' | 'missing' | 'incorrect';
}

export interface ExtractedVehicleSpecs {
  id: string;
  documentId: string;
  vehicleId: string;
  userId: string;
  fields: ExtractedSpecField[];
  scheduleDrafts: ServiceScheduleItem[];
  pageSnapshots?: Record<string, string>;
  approvedAt?: string;
  updatedAt?: string;
}

export interface MaintenanceScheduleHistoryEntry {
  id: string;
  vehicleId: string;
  userId: string;
  timestamp: string;
  source: string;
  summary: string;
}

export interface TimelineEvent {
  id: string;
  userId: string;
  vehicleId: string;
  type: 'milestone' | 'service' | 'ride' | 'fuel' | 'accessory' | 'odometer';
  date: string;
  odometer: number;
  amount: number;
  title: string;
  description: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ReminderItem {
  id: string;
  userId: string;
  vehicleId: string;
  title: string;
  targetLabel: string;
  progressPct: number;
  status: 'Due Soon' | 'Upcoming' | 'Completed';
  detail: string;
  completed?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export type AuditRecordType =
  | 'vehicle'
  | 'service_config'
  | 'maintenance'
  | 'fuel'
  | 'odometer'
  | 'expense'
  | 'accessory'
  | 'reminder';

export type AuditAction = 'Created' | 'Updated' | 'Deleted';

export interface AuditLogEntry {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  vehicleId: string;
  vehicleLabel: string;
  recordType: AuditRecordType;
  recordId: string;
  recordLabel: string;
  action: AuditAction;
  previousValue: Record<string, unknown> | null;
  updatedValue: Record<string, unknown> | null;
  timestamp: string;
}

export type VaultDocumentCategory =
  | 'Registration Certificate (RC)'
  | 'Insurance (Own-Damage)'
  | 'Insurance (Third-Party)'
  | 'PUC Certificate'
  | 'Driving License'
  | 'Service Invoice'
  | 'Purchase Invoice'
  | 'Other';

export interface VaultDocument {
  id: string;
  userId: string;
  vehicleId: string;
  title: string;
  category: VaultDocumentCategory;
  documentNumber?: string;
  provider?: string;
  issueDate?: string;
  expiryDate?: string;
  notes?: string;
  fileDataUrl?: string;
  fileName?: string;
  fileType?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface UserDatabase {
  vehicles: VehicleProfile[];
  vehicleDocuments: VehicleDocument[];
  vaultDocuments?: VaultDocument[];
  documentJobs: DocumentProcessingJob[];
  extractedSpecs: ExtractedVehicleSpecs[];
  scheduleHistory: MaintenanceScheduleHistoryEntry[];
  expenses: ExpenseRecord[];
  fuelLogs: FuelRecord[];
  odometerLogs: OdometerRecord[];
  maintenanceLogs: MaintenanceRecord[];
  accessories: AccessoryRecord[];
  customEvents: TimelineEvent[];
  customReminders: ReminderItem[];
  auditLogs?: AuditLogEntry[];
  deletedIds?: Record<string, string>;
}
