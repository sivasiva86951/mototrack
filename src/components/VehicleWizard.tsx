import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Bike,
  Car,
  Check,
  CloudDownload,
  ImagePlus,
  LogOut,
  Truck,
  Zap,
} from 'lucide-react';
import {
  connectFirebaseWithGoogle,
  formatFirebaseError,
  getDefaultFirebaseConfig,
  loadFirebaseSettings,
  restoreDatabaseWithMetaFromFirebaseStorage,
  saveFirebaseSettings,
} from '../services/firebaseStorageService';
import { useMotoTrack } from '../store/MotoTrackContext';
import {
  applyVehicleTheme,
  getDefaultThemeForVehicleType,
  getFuelTypesForVehicle,
  VEHICLE_CATEGORIES,
  VEHICLE_THEMES,
} from '../themes';
import type { FuelType, ThemeId, VehicleType } from '../types';
import {
  formatIndianRegistrationInput,
  normalizeIndianRegistration,
  validateIndianRegistration,
} from '../utils/indianRegistration';

interface VehicleWizardProps {
  isModal?: boolean;
  onDone?: () => void;
  onCancel?: () => void;
}

const STEP_LABELS = [
  'Step 1 of 5 – Vehicle Type',
  'Step 2 of 5 – Vehicle Details',
  'Step 3 of 5 – Purchase Information',
  'Step 4 of 5 – Odometer Setup',
  'Step 5 of 5 – Review & Finish',
];

const CATEGORY_ICONS: Record<VehicleType, React.ComponentType<{ className?: string }>> = {
  motorcycle: Bike,
  scooter: Bike,
  car: Car,
  suv: Car,
  ev: Zap,
  commercial: Truck,
  truck: Truck,
  other: Car,
};

export const VehicleWizard: React.FC<VehicleWizardProps> = ({ isModal, onDone, onCancel }) => {
  const { currentUser, db, addVehicle, addExpense, updateUserProfile, importStateJson, logout } =
    useMotoTrack();
  const [restoringCloud, setRestoringCloud] = useState(false);

  const handleRestoreFromCloud = async () => {
    if (!currentUser) return;
    const cfg = getDefaultFirebaseConfig();
    if (!cfg) {
      setError('Cloud sync is not configured.');
      return;
    }
    setError('');
    setRestoringCloud(true);
    try {
      const fbUser = await connectFirebaseWithGoogle(cfg, currentUser.email);
      const prev = loadFirebaseSettings(currentUser.id);
      saveFirebaseSettings(currentUser.id, {
        ...prev,
        mode: 'default',
        autoSync: true,
        linkedUid: fbUser.uid,
        linkedEmail: fbUser.email,
      });
      const cloud = await restoreDatabaseWithMetaFromFirebaseStorage(cfg, fbUser.uid);
      if (!cloud || cloud.database.vehicles.length === 0) {
        setError(
          `No backed-up vehicles were found for ${fbUser.email} yet. Make sure Automatic Backup is turned on in Settings → Backup on your other device.`
        );
        return;
      }
      const ok = importStateJson(JSON.stringify(cloud.database));
      if (ok) {
        const firstId =
          cloud.database.vehicles.find((v) => !v.archived)?.id || cloud.database.vehicles[0].id;
        updateUserProfile({ activeVehicleId: firstId, onboardingState: 'RETURNING_USER' });
      }
    } catch (err) {
      setError(formatFirebaseError(err));
    } finally {
      setRestoringCloud(false);
    }
  };

  const [step, setStep] = useState(1);

  // Step 1
  const [vehicleType, setVehicleType] = useState<VehicleType>('motorcycle');
  const [themeId, setThemeId] = useState<ThemeId>('naked-sport');

  // Step 2
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [variant, setVariant] = useState('');
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [registration, setRegistration] = useState('');
  const [fuelType, setFuelType] = useState<FuelType>('Petrol');
  const [capacity, setCapacity] = useState('');
  const [color, setColor] = useState('');
  const [imageUrl, setImageUrl] = useState('');

  // Step 3 (Optional)
  const [purchaseDate, setPurchaseDate] = useState(new Date().toISOString().slice(0, 10));
  const [purchasePrice, setPurchasePrice] = useState('');
  const [onRoadPrice, setOnRoadPrice] = useState('');
  const [downPayment, setDownPayment] = useState('');
  const [loanPrincipal, setLoanPrincipal] = useState('');
  const [emiTotalMonths, setEmiTotalMonths] = useState('');
  const [emiMonthly, setEmiMonthly] = useState('');
  const [emiInterestRate, setEmiInterestRate] = useState('');
  const [insuranceCost, setInsuranceCost] = useState('');
  const [registrationCost, setRegistrationCost] = useState('');
  const [otherInitialCost, setOtherInitialCost] = useState('');

  // Step 4 (Odometer)
  const [condition, setCondition] = useState<'New' | 'Already Used'>('New');
  const [odometer, setOdometer] = useState('');
  const [distanceUnit, setDistanceUnit] = useState<'km' | 'mi'>(currentUser?.distanceUnit || 'km');
  const [readingDate, setReadingDate] = useState(new Date().toISOString().slice(0, 10));
  const [error, setError] = useState('');

  useEffect(() => {
    applyVehicleTheme(themeId, currentUser?.colorMode || 'dark');
  }, [themeId, currentUser?.colorMode]);

  const handleSelectType = (vt: VehicleType) => {
    setVehicleType(vt);
    const t = getDefaultThemeForVehicleType(vt);
    setThemeId(t);
    const allowedFuels = getFuelTypesForVehicle(vt);
    if (!allowedFuels.includes(fuelType)) {
      setFuelType(allowedFuels[0]);
    }
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setImageUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleNext = () => {
    setError('');
    if (step === 2) {
      if (!brand.trim() || !model.trim()) {
        setError('Please enter Manufacturer and Model to continue.');
        return;
      }
      if (registration.trim()) {
        const existingNorm = db.vehicles.map((v) => normalizeIndianRegistration(v.registration));
        const regRes = validateIndianRegistration(registration, { existingNormalized: existingNorm });
        if (!regRes.valid) {
          setError(regRes.error || 'Invalid registration number.');
          return;
        }
        setRegistration(regRes.formatted);
      }
    }
    if (step === 4) {
      if (odometer === '' || Number(odometer) < 0) {
        setError('Please enter your vehicle’s current odometer reading (0 or higher).');
        return;
      }
      if (condition === 'Already Used' && Number(odometer) === 0) {
        setError('For a used vehicle, please enter the actual current meter reading.');
        return;
      }
    }
    setStep((s) => Math.min(5, s + 1));
  };

  const handleFinish = () => {
    if (currentUser && distanceUnit !== currentUser.distanceUnit) {
      updateUserProfile({ distanceUnit });
    }
    const catLabel = VEHICLE_CATEGORIES.find((c) => c.id === vehicleType)?.label || 'Vehicle';
    const created = addVehicle(
      {
        brand: brand.trim(),
        model: model.trim(),
        variant: variant.trim(),
        year: Number(year) || new Date().getFullYear(),
        category: catLabel,
        vehicleType,
        themeId,
        registration: registration.trim(),
        fuelType,
        capacity: capacity.trim(),
        color: color.trim(),
        condition,
        imageUrl,
        purchaseDate,
        purchasePrice: Number(purchasePrice) || 0,
        onRoadPrice: Number(onRoadPrice) || Number(purchasePrice) || 0,
        downPayment: Number(downPayment) || 0,
        loanPrincipal: Number(loanPrincipal) || 0,
        emiTotalMonths: Number(emiTotalMonths) || 0,
        emiMonthly: Number(emiMonthly) || 0,
        emiInterestRate: Number(emiInterestRate) || 0,
        insuranceCost: Number(insuranceCost) || 0,
        registrationCost: Number(registrationCost) || 0,
        otherInitialCost: Number(otherInitialCost) || 0,
        odometer: Number(odometer) || 0,
      },
      readingDate
    );

    if (created) {
      if (Number(insuranceCost) > 0) {
        addExpense({
          title: 'Initial Insurance',
          category: 'Insurance',
          amount: Number(insuranceCost),
          date: purchaseDate,
          odometer: Number(odometer) || 0,
          paymentMethod: 'UPI',
        });
      }
      if (Number(registrationCost) > 0) {
        addExpense({
          title: 'Registration & RTO',
          category: 'Registration & RTO',
          amount: Number(registrationCost),
          date: purchaseDate,
          odometer: Number(odometer) || 0,
          paymentMethod: 'UPI',
        });
      }
      if (Number(otherInitialCost) > 0) {
        addExpense({
          title: 'Other Initial Expense',
          category: 'Other Expenses',
          amount: Number(otherInitialCost),
          date: purchaseDate,
          odometer: Number(odometer) || 0,
          paymentMethod: 'UPI',
        });
      }
    }
    onDone?.();
  };

  const sym = currentUser?.currencySymbol || '₹';
  const fuelOptions = getFuelTypesForVehicle(vehicleType);

  return (
    <div
      className={
        isModal
          ? 'w-full'
          : 'min-h-screen bg-surface text-on-surface flex flex-col items-center justify-center p-4 sm:p-6'
      }
    >
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-3xl rounded-3xl bg-surface-container/95 backdrop-blur-xl border border-outline-variant/50 shadow-2xl overflow-hidden"
      >
        <header className="px-6 py-4 border-b border-outline-variant/40 flex items-center justify-between gap-4">
          <div>
            <span className="text-xs font-mono text-primary uppercase tracking-wider">
              {STEP_LABELS[step - 1]}
            </span>
            <h1 className="font-headline text-lg sm:text-xl font-bold text-on-surface">
              Vehicle Registration Wizard
            </h1>
          </div>
          <div className="flex items-center gap-2">
            {onCancel ? (
              <button
                type="button"
                onClick={onCancel}
                className="px-3 py-1.5 rounded-lg bg-surface-container-high text-xs text-on-surface-variant hover:text-on-surface"
              >
                Cancel
              </button>
            ) : (
              <div className="flex items-center gap-2">
                {db.vehicles.length === 0 && (
                  <button
                    type="button"
                    disabled={restoringCloud}
                    onClick={() => void handleRestoreFromCloud()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary-container/15 text-primary border border-primary-container/40 text-xs font-medium hover:bg-primary-container/25 disabled:opacity-50"
                  >
                    <CloudDownload className="w-3.5 h-3.5" />
                    {restoringCloud ? 'Restoring...' : 'Restore from Gmail'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={logout}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container-high text-xs text-on-surface-variant hover:text-on-surface"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </div>
            )}
          </div>
        </header>

        {/* Progress Bar */}
        <div className="w-full h-1.5 bg-surface-container-lowest">
          <div
            className="h-full bg-primary-container transition-all duration-300"
            style={{ width: `${(step / 5) * 100}%` }}
          />
        </div>

        <div className="p-6 flex flex-col gap-5">
          {error && (
            <div className="p-3 rounded-xl bg-error-container/40 border border-error/40 text-xs text-error">
              {error}
            </div>
          )}

          {/* STEP 1: VEHICLE CATEGORY */}
          <AnimatePresence mode="wait">
            <motion.div
              key={step}
              initial={{ opacity: 0, x: 14 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -14 }}
              transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
              className="flex flex-col gap-4"
            >
              {step === 1 && (
            <div className="flex flex-col gap-4">
              <h2 className="font-headline text-headline-sm font-semibold text-on-surface">
                Select Vehicle Category
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {VEHICLE_CATEGORIES.map((cat) => {
                  const Icon = CATEGORY_ICONS[cat.id];
                  const selected = vehicleType === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => handleSelectType(cat.id)}
                      className={`p-4 rounded-2xl border text-left flex flex-col gap-2 transition-all ${
                        selected
                          ? 'border-primary bg-primary-container/15 ring-1 ring-primary/40'
                          : 'border-outline-variant/40 bg-surface-container-lowest hover:border-outline-variant'
                      }`}
                    >
                      <div className="w-10 h-10 rounded-xl bg-surface-container-high text-primary flex items-center justify-center">
                        <Icon className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-on-surface">{cat.label}</div>
                        <div className="text-xs text-outline">{cat.subtitle}</div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="pt-2">
                <span className="text-xs text-on-surface-variant block mb-2">
                  Vehicle-Based Cockpit Theme
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {Object.values(VEHICLE_THEMES).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setThemeId(t.id)}
                      className={`p-2.5 rounded-xl border text-left flex items-center gap-2 ${
                        themeId === t.id
                          ? 'border-primary bg-surface-container-highest'
                          : 'border-outline-variant/40 bg-surface-container-lowest'
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded-full shrink-0"
                        style={{ backgroundColor: t.primaryContainer }}
                      />
                      <span className="text-xs font-medium text-on-surface truncate">{t.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: VEHICLE DETAILS */}
          {step === 2 && (
            <div className="flex flex-col gap-4">
              <h2 className="font-headline text-headline-sm font-semibold text-on-surface">
                Vehicle Details
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs text-on-surface-variant">Manufacturer *</span>
                  <input
                    type="text"
                    required
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    placeholder="e.g. Honda, Bajaj, Hyundai, Tata"
                    className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3.5 py-2 text-sm text-on-surface"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs text-on-surface-variant">Model *</span>
                  <input
                    type="text"
                    required
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    placeholder="e.g. City, Pulsar NS200, Nexon EV"
                    className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3.5 py-2 text-sm text-on-surface"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs text-on-surface-variant">Variant</span>
                  <input
                    type="text"
                    value={variant}
                    onChange={(e) => setVariant(e.target.value)}
                    placeholder="e.g. ZX, ABS, Long Range"
                    className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3.5 py-2 text-sm text-on-surface"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs text-on-surface-variant">Manufacturing Year</span>
                  <input
                    type="number"
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                    className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3.5 py-2 font-mono text-sm text-on-surface"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs text-on-surface-variant">Registration Number (Indian RTO)</span>
                  <input
                    type="text"
                    value={registration}
                    onChange={(e) => setRegistration(formatIndianRegistrationInput(e.target.value))}
                    placeholder="TN 31 DX 4152"
                    className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3.5 py-2 font-mono text-sm text-on-surface uppercase"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs text-on-surface-variant">Fuel / Energy Type</span>
                  <select
                    value={fuelType}
                    onChange={(e) => setFuelType(e.target.value as FuelType)}
                    className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3.5 py-2 text-sm text-on-surface"
                  >
                    {fuelOptions.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs text-on-surface-variant">
                    {fuelType === 'Electric' ? 'Battery Capacity (kWh)' : 'Engine Capacity (cc)'}
                  </span>
                  <input
                    type="text"
                    value={capacity}
                    onChange={(e) => setCapacity(e.target.value)}
                    placeholder={fuelType === 'Electric' ? 'e.g. 40.5 kWh' : 'e.g. 199.5 cc'}
                    className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3.5 py-2 text-sm text-on-surface"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs text-on-surface-variant">Vehicle Color</span>
                  <input
                    type="text"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    placeholder="e.g. Matte Black"
                    className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3.5 py-2 text-sm text-on-surface"
                  />
                </label>
              </div>

              <div className="flex items-center gap-4 pt-1">
                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-surface-container-high border border-outline-variant/50 text-xs font-medium cursor-pointer">
                  <ImagePlus className="w-4 h-4 text-primary" />
                  {imageUrl ? 'Change Vehicle Photo' : 'Upload Vehicle Photo'}
                  <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                </label>
                {imageUrl && (
                  <img src={imageUrl} alt="Vehicle preview" className="w-16 h-11 rounded-lg object-cover border border-outline-variant/40" />
                )}
              </div>
            </div>
          )}

          {/* STEP 3: PURCHASE INFORMATION */}
          {step === 3 && (
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h2 className="font-headline text-headline-sm font-semibold text-on-surface">
                  Purchase &amp; Financing (Optional)
                </h2>
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  className="text-xs text-primary hover:underline"
                >
                  Skip Optional Fields →
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="text-xs text-on-surface-variant">Purchase Date</span>
                  <input
                    type="date"
                    value={purchaseDate}
                    onChange={(e) => setPurchaseDate(e.target.value)}
                    className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3 py-2 font-mono text-xs text-on-surface"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-xs text-on-surface-variant">Purchase Price ({sym})</span>
                  <input
                    type="number"
                    value={purchasePrice}
                    onChange={(e) => setPurchasePrice(e.target.value)}
                    placeholder="0"
                    className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3 py-2 font-mono text-xs text-on-surface"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-xs text-on-surface-variant">On-Road Price ({sym})</span>
                  <input
                    type="number"
                    value={onRoadPrice}
                    onChange={(e) => setOnRoadPrice(e.target.value)}
                    placeholder="0"
                    className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3 py-2 font-mono text-xs text-on-surface"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-xs text-on-surface-variant">Down Payment ({sym})</span>
                  <input
                    type="number"
                    value={downPayment}
                    onChange={(e) => setDownPayment(e.target.value)}
                    placeholder="0"
                    className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3 py-2 font-mono text-xs text-on-surface"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-xs text-on-surface-variant">Loan Amount ({sym})</span>
                  <input
                    type="number"
                    value={loanPrincipal}
                    onChange={(e) => setLoanPrincipal(e.target.value)}
                    placeholder="0"
                    className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3 py-2 font-mono text-xs text-on-surface"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-xs text-on-surface-variant">Loan Tenure (Months)</span>
                  <input
                    type="number"
                    value={emiTotalMonths}
                    onChange={(e) => setEmiTotalMonths(e.target.value)}
                    placeholder="0"
                    className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3 py-2 font-mono text-xs text-on-surface"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-xs text-on-surface-variant">EMI Amount ({sym}/mo)</span>
                  <input
                    type="number"
                    value={emiMonthly}
                    onChange={(e) => setEmiMonthly(e.target.value)}
                    placeholder="0"
                    className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3 py-2 font-mono text-xs text-on-surface"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-xs text-on-surface-variant">Interest Rate (%)</span>
                  <input
                    type="number"
                    step="0.1"
                    value={emiInterestRate}
                    onChange={(e) => setEmiInterestRate(e.target.value)}
                    placeholder="0"
                    className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3 py-2 font-mono text-xs text-on-surface"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-xs text-on-surface-variant">Insurance Cost ({sym})</span>
                  <input
                    type="number"
                    value={insuranceCost}
                    onChange={(e) => setInsuranceCost(e.target.value)}
                    placeholder="0"
                    className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3 py-2 font-mono text-xs text-on-surface"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-xs text-on-surface-variant">Registration Cost ({sym})</span>
                  <input
                    type="number"
                    value={registrationCost}
                    onChange={(e) => setRegistrationCost(e.target.value)}
                    placeholder="0"
                    className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3 py-2 font-mono text-xs text-on-surface"
                  />
                </label>
                <label className="flex flex-col gap-1 sm:col-span-2">
                  <span className="text-xs text-on-surface-variant">Other Initial Expenses ({sym})</span>
                  <input
                    type="number"
                    value={otherInitialCost}
                    onChange={(e) => setOtherInitialCost(e.target.value)}
                    placeholder="0"
                    className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3 py-2 font-mono text-xs text-on-surface"
                  />
                </label>
              </div>
            </div>
          )}

          {/* STEP 4: ODOMETER SETUP */}
          {step === 4 && (
            <div className="flex flex-col gap-4">
              <h2 className="font-headline text-headline-sm font-semibold text-on-surface">
                What is your vehicle&apos;s current meter reading?
              </h2>
              <div className="grid grid-cols-2 gap-3">
                {(['New', 'Already Used'] as const).map((cond) => (
                  <button
                    key={cond}
                    type="button"
                    onClick={() => {
                      setCondition(cond);
                      if (cond === 'New' && odometer === '') setOdometer('0');
                    }}
                    className={`p-3.5 rounded-xl border text-left transition-all ${
                      condition === cond
                        ? 'border-primary bg-primary-container/15 text-on-surface'
                        : 'border-outline-variant/40 bg-surface-container-lowest text-on-surface-variant'
                    }`}
                  >
                    <div className="text-sm font-semibold">{cond}</div>
                    <div className="text-xs text-outline">
                      {cond === 'New' ? 'Brand new (can start at 0)' : 'Pre-owned or already driven'}
                    </div>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs text-on-surface-variant">Current Odometer Reading *</span>
                  <input
                    type="number"
                    min="0"
                    required
                    value={odometer}
                    onChange={(e) => setOdometer(e.target.value)}
                    placeholder={condition === 'New' ? '0' : 'e.g. 12450'}
                    className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3.5 py-2.5 font-mono text-sm text-on-surface"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs text-on-surface-variant">Unit</span>
                  <select
                    value={distanceUnit}
                    onChange={(e) => setDistanceUnit(e.target.value as 'km' | 'mi')}
                    className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3.5 py-2.5 text-sm text-on-surface"
                  >
                    <option value="km">Kilometres (km)</option>
                    <option value="mi">Miles (mi)</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs text-on-surface-variant">Reading Date</span>
                  <input
                    type="date"
                    value={readingDate}
                    onChange={(e) => setReadingDate(e.target.value)}
                    className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3.5 py-2.5 font-mono text-sm text-on-surface"
                  />
                </label>
              </div>
            </div>
          )}

          {/* STEP 5: REVIEW & FINISH */}
          {step === 5 && (
            <div className="flex flex-col gap-4">
              <h2 className="font-headline text-headline-sm font-semibold text-on-surface">
                Review Your Vehicle
              </h2>
              <div className="rounded-2xl bg-surface-container-low border border-outline-variant/40 p-5 grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
                <div>
                  <span className="text-xs text-outline block">Vehicle</span>
                  <span className="font-semibold text-on-surface">
                    {year} {brand} {model} {variant}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-outline block">Category &amp; Theme</span>
                  <span className="text-on-surface">
                    {VEHICLE_CATEGORIES.find((c) => c.id === vehicleType)?.label} ·{' '}
                    {VEHICLE_THEMES[themeId].name}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-outline block">Fuel / Registration</span>
                  <span className="text-on-surface font-mono">
                    {fuelType} {registration ? `· ${registration}` : ''}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-outline block">Current Odometer</span>
                  <span className="text-primary font-mono font-semibold">
                    {Number(odometer || 0).toLocaleString()} {distanceUnit} ({condition})
                  </span>
                </div>
                <div>
                  <span className="text-xs text-outline block">Purchase Price</span>
                  <span className="text-on-surface font-mono">
                    {purchasePrice ? `${sym}${Number(purchasePrice).toLocaleString()}` : 'Not added'}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-outline block">Purchase Date</span>
                  <span className="text-on-surface font-mono">{purchaseDate}</span>
                </div>
              </div>
            </div>
          )}
            </motion.div>
          </AnimatePresence>
        </div>

        <footer className="px-6 py-4 bg-surface-container-low border-t border-outline-variant/40 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setStep((s) => Math.max(1, s - 1))}
            disabled={step === 1}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-surface-container-high text-on-surface border border-outline-variant/50 text-sm font-medium disabled:opacity-40"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>

          {step < 5 ? (
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary-container text-on-primary text-sm font-semibold hover:opacity-90"
            >
              Continue
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinish}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary-container text-on-primary text-sm font-semibold hover:opacity-90"
            >
              <Check className="w-4 h-4" />
              Add My Vehicle
            </button>
          )}
        </footer>
      </motion.div>
    </div>
  );
};
