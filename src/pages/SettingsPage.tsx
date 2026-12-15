import React, { useEffect, useState } from 'react';
import { Check, Download, RotateCcw, Upload } from 'lucide-react';
import { FirebaseStoragePanel } from '../components/FirebaseStoragePanel';
import { useActiveVehicle } from '../store/MotoTrackContext';
import { getDefaultThemeForVehicleType, VEHICLE_THEMES } from '../themes';
import type { FuelType, ThemeId, VehicleType } from '../types';
import {
  formatIndianRegistrationInput,
  normalizeIndianRegistration,
  validateIndianRegistration,
} from '../utils/indianRegistration';

export const SettingsPage: React.FC = () => {
  const {
    currentUser,
    db,
    activeVehicle,
    updateUserProfile,
    updateVehicle,
    replayTour,
    logout,
    importStateJson,
  } = useActiveVehicle();

  const [userName, setUserName] = useState(currentUser.name);
  const [currencyCode, setCurrencyCode] = useState(currentUser.currencyCode);
  const [distanceUnit, setDistanceUnit] = useState<'km' | 'mi'>(currentUser.distanceUnit);

  const [brand, setBrand] = useState(activeVehicle.brand);
  const [model, setModel] = useState(activeVehicle.model);
  const [year, setYear] = useState(String(activeVehicle.year));
  const [category, setCategory] = useState(activeVehicle.category);
  const [vehicleType, setVehicleType] = useState<VehicleType>(activeVehicle.vehicleType);
  const [themeId, setThemeId] = useState<ThemeId>(activeVehicle.themeId);
  const [registration, setRegistration] = useState(activeVehicle.registration);
  const [fuelType, setFuelType] = useState<FuelType>(activeVehicle.fuelType);
  const [purchaseDate, setPurchaseDate] = useState(activeVehicle.purchaseDate);
  const [purchasePrice, setPurchasePrice] = useState(String(activeVehicle.purchasePrice));
  const [odometer, setOdometer] = useState(String(activeVehicle.odometer));
  const [imageUrl, setImageUrl] = useState(activeVehicle.imageUrl || '');

  const [periodicServiceKm, setPeriodicServiceKm] = useState(String(activeVehicle.periodicServiceKm));
  const [engineOilKm, setEngineOilKm] = useState(String(activeVehicle.engineOilKm));
  const [chainLubeKm, setChainLubeKm] = useState(String(activeVehicle.chainLubeKm));

  const [savedBanner, setSavedBanner] = useState(false);
  const [regError, setRegError] = useState('');

  // Sync form when switching vehicles
  useEffect(() => {
    setBrand(activeVehicle.brand);
    setModel(activeVehicle.model);
    setYear(String(activeVehicle.year));
    setCategory(activeVehicle.category);
    setVehicleType(activeVehicle.vehicleType);
    setThemeId(activeVehicle.themeId);
    setRegistration(activeVehicle.registration);
    setFuelType(activeVehicle.fuelType);
    setPurchaseDate(activeVehicle.purchaseDate);
    setPurchasePrice(String(activeVehicle.purchasePrice));
    setOdometer(String(activeVehicle.odometer));
    setImageUrl(activeVehicle.imageUrl || '');
    setPeriodicServiceKm(String(activeVehicle.periodicServiceKm));
    setEngineOilKm(String(activeVehicle.engineOilKm));
    setChainLubeKm(String(activeVehicle.chainLubeKm));
  }, [activeVehicle]);

  const currencyMap: Record<string, string> = {
    INR: '₹',
    USD: '$',
    EUR: '€',
    GBP: '£',
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setRegError('');
    let formattedReg = registration.trim();
    if (formattedReg) {
      const otherNorms = db.vehicles
        .filter((v) => v.id !== activeVehicle.id)
        .map((v) => normalizeIndianRegistration(v.registration));
      const check = validateIndianRegistration(formattedReg, { existingNormalized: otherNorms });
      if (!check.valid) {
        setRegError(check.error || 'Invalid registration number.');
        return;
      }
      formattedReg = check.formatted;
      setRegistration(formattedReg);
    }
    updateUserProfile({
      name: userName.trim() || 'Rider',
      currencyCode,
      currencySymbol: currencyMap[currencyCode] || '₹',
      distanceUnit,
    });
    updateVehicle(activeVehicle.id, {
      brand: brand.trim() || 'Vehicle',
      model: model.trim() || 'Model',
      year: Number(year) || 2026,
      category: category.trim() || VEHICLE_THEMES[themeId].name,
      vehicleType,
      themeId,
      registration: formattedReg,
      fuelType,
      purchaseDate,
      purchasePrice: Number(purchasePrice) || 0,
      odometer: Number(odometer) || 0,
      imageUrl: imageUrl.trim(),
      periodicServiceKm: Number(periodicServiceKm) || 5000,
      engineOilKm: Number(engineOilKm) || 3000,
      chainLubeKm: Number(chainLubeKm) || 500,
    });
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 2500);
  };

  const handleExportBackup = () => {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `MotoTrack_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const ok = importStateJson(reader.result);
        if (ok) {
          setSavedBanner(true);
          setTimeout(() => setSavedBanner(false), 2500);
        }
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="w-full flex flex-col gap-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <span className="font-label text-label-sm text-primary uppercase tracking-wider font-medium">
            User Profile, Vehicle Theme &amp; Service Rules
          </span>
          <h1 className="font-headline text-headline-lg font-bold text-on-surface">Settings</h1>
        </div>
        {savedBanner && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-success/15 text-success font-label text-label-sm">
            <Check className="w-3.5 h-3.5" /> Settings Saved
          </span>
        )}
      </div>

      <form onSubmit={handleSave} className="flex flex-col gap-6">
        {/* End User Preferences */}
        <section className="rounded-2xl bg-surface-container/80 border border-outline-variant/40 p-6 flex flex-col gap-4">
          <h2 className="font-headline text-headline-sm font-semibold text-on-surface">
            Rider / End-User Profile
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-sm text-on-surface-variant">Display Name</span>
              <input
                type="text"
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3.5 py-2 text-body-md text-on-surface"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-sm text-on-surface-variant">Currency</span>
              <select
                value={currencyCode}
                onChange={(e) => setCurrencyCode(e.target.value)}
                className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3.5 py-2 text-body-md text-on-surface"
              >
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-sm text-on-surface-variant">Distance Unit</span>
              <select
                value={distanceUnit}
                onChange={(e) => setDistanceUnit(e.target.value as 'km' | 'mi')}
                className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3.5 py-2 text-body-md text-on-surface"
              >
                <option value="km">Kilometres (km)</option>
                <option value="mi">Miles (mi)</option>
              </select>
            </label>
          </div>
        </section>

        {/* Vehicle-Based Theme Selector */}
        <section className="rounded-2xl bg-surface-container/80 border border-outline-variant/40 p-6 flex flex-col gap-4">
          <div>
            <h2 className="font-headline text-headline-sm font-semibold text-on-surface">
              Vehicle-Based Cockpit Theme
            </h2>
            <p className="text-body-sm text-on-surface-variant mt-0.5">
              Each vehicle in your garage has its own adaptive color palette and telemetry accent.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {Object.values(VEHICLE_THEMES).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setThemeId(t.id);
                  updateVehicle(activeVehicle.id, { themeId: t.id });
                }}
                className={`p-3.5 rounded-xl border text-left flex items-center gap-3 transition-all ${
                  themeId === t.id
                    ? 'border-primary bg-surface-container-highest ring-1 ring-primary/40'
                    : 'border-outline-variant/40 bg-surface-container-lowest hover:border-outline-variant'
                }`}
              >
                <span
                  className="w-7 h-7 rounded-lg shrink-0 border border-white/15"
                  style={{ backgroundColor: t.primaryContainer }}
                />
                <div className="min-w-0">
                  <div className="text-body-sm font-semibold text-on-surface truncate">{t.name}</div>
                  <div className="text-label-sm text-outline truncate">{t.subtitle}</div>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* Vehicle Profile Configuration */}
        <section className="rounded-2xl bg-surface-container/80 border border-outline-variant/40 p-6 flex flex-col gap-4">
          <h2 className="font-headline text-headline-sm font-semibold text-on-surface">
            Active Vehicle Profile
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-sm text-on-surface-variant">Brand</span>
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3.5 py-2 text-body-md text-on-surface"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-sm text-on-surface-variant">Model</span>
              <input
                type="text"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3.5 py-2 text-body-md text-on-surface"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-sm text-on-surface-variant">Vehicle Type</span>
              <select
                value={vehicleType}
                onChange={(e) => {
                  const vt = e.target.value as VehicleType;
                  setVehicleType(vt);
                  setThemeId(getDefaultThemeForVehicleType(vt));
                }}
                className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3.5 py-2 text-body-md text-on-surface"
              >
                <option value="motorcycle">Naked / Street Bike</option>
                <option value="superbike">Superbike / Racing</option>
                <option value="cruiser">Cruiser / Touring</option>
                <option value="scooter">Scooter / Commuter</option>
                <option value="ev">Electric Vehicle (EV)</option>
                <option value="car">Car / SUV</option>
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-sm text-on-surface-variant">Model Year</span>
              <input
                type="number"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3.5 py-2 font-mono text-body-md text-on-surface"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-sm text-on-surface-variant">Category Label</span>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3.5 py-2 text-body-md text-on-surface"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-sm text-on-surface-variant">Registration Number</span>
              <input
                type="text"
                value={registration}
                onChange={(e) => {
                  setRegError('');
                  setRegistration(formatIndianRegistrationInput(e.target.value));
                }}
                placeholder="TN 31 DX 4152"
                className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3.5 py-2 font-mono text-body-md text-on-surface uppercase"
              />
              {regError && <span className="text-xs text-error">{regError}</span>}
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-sm text-on-surface-variant">Fuel / Energy Type</span>
              <select
                value={fuelType}
                onChange={(e) => setFuelType(e.target.value as FuelType)}
                className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3.5 py-2 text-body-md text-on-surface"
              >
                <option value="Petrol">Petrol</option>
                <option value="Electric">Electric</option>
                <option value="Diesel">Diesel</option>
                <option value="CNG">CNG</option>
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-sm text-on-surface-variant">Purchase Date</span>
              <input
                type="date"
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3.5 py-2 font-mono text-body-md text-on-surface"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-sm text-on-surface-variant">
                Purchase Price ({currentUser.currencySymbol})
              </span>
              <input
                type="number"
                value={purchasePrice}
                onChange={(e) => setPurchasePrice(e.target.value)}
                className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3.5 py-2 font-mono text-body-md text-on-surface"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-sm text-on-surface-variant">
                Current Odometer ({currentUser.distanceUnit})
              </span>
              <input
                type="number"
                value={odometer}
                onChange={(e) => setOdometer(e.target.value)}
                className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3.5 py-2 font-mono text-body-md text-on-surface"
              />
            </label>
            <label className="flex flex-col gap-1.5 sm:col-span-2">
              <span className="font-label text-label-sm text-on-surface-variant">
                Vehicle Image URL (Optional)
              </span>
              <input
                type="url"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3.5 py-2 text-body-md text-on-surface"
              />
            </label>
          </div>
        </section>

        {/* Configurable Service Intervals */}
        <section className="rounded-2xl bg-surface-container/80 border border-outline-variant/40 p-6 flex flex-col gap-4">
          <h2 className="font-headline text-headline-sm font-semibold text-on-surface">
            Configurable Service Intervals
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-sm text-on-surface-variant">
                Periodic Service ({currentUser.distanceUnit})
              </span>
              <input
                type="number"
                value={periodicServiceKm}
                onChange={(e) => setPeriodicServiceKm(e.target.value)}
                className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3.5 py-2 font-mono text-body-md text-on-surface"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-sm text-on-surface-variant">
                Engine Oil / Check ({currentUser.distanceUnit})
              </span>
              <input
                type="number"
                value={engineOilKm}
                onChange={(e) => setEngineOilKm(e.target.value)}
                className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3.5 py-2 font-mono text-body-md text-on-surface"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-sm text-on-surface-variant">
                Chain / Inspection ({currentUser.distanceUnit})
              </span>
              <input
                type="number"
                value={chainLubeKm}
                onChange={(e) => setChainLubeKm(e.target.value)}
                className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3.5 py-2 font-mono text-body-md text-on-surface"
              />
            </label>
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportBackup}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface-container-high text-on-surface border border-outline-variant/60 text-label-sm font-medium"
            >
              <Download className="w-4 h-4 text-secondary" />
              Backup JSON
            </button>
            <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface-container-high text-on-surface border border-outline-variant/60 text-label-sm font-medium cursor-pointer">
              <Upload className="w-4 h-4 text-primary" />
              Restore JSON
              <input type="file" accept="application/json" onChange={handleImportBackup} className="hidden" />
            </label>
            <button
              type="button"
              onClick={replayTour}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface-container-high text-on-surface border border-outline-variant/60 text-label-sm font-medium"
            >
              Replay Tour
            </button>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-error-container/30 text-error border border-error/30 text-label-sm font-medium"
            >
              <RotateCcw className="w-4 h-4" />
              Sign Out
            </button>
          </div>

          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-primary-container text-surface-container-lowest font-label text-label-lg font-medium hover:opacity-90"
          >
            Save Configuration
          </button>
        </div>
      </form>

      <FirebaseStoragePanel />
    </div>
  );
};
