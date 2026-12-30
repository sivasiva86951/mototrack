import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Bike, Check, Cloud, Download, Eye, MessageCircle, Palette, RotateCcw, SlidersHorizontal, Trash2, Upload, User } from 'lucide-react';
import { ModalWrapper } from '../components/QuickModals';
import { Switch } from '../components/ui/switch';
import { sendAutomatedWhatsApp } from '../utils/whatsapp';
import { BackupSyncPanel } from '../components/BackupSyncPanel';
import { ShadcnSelect } from '../components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { useActiveVehicle } from '../store/MotoTrackContext';
import { getDefaultThemeForVehicleType, VEHICLE_CATEGORIES, VEHICLE_THEMES } from '../themes';
import type { FuelType, ThemeId, VehicleType } from '../types';
import { compressImageFile } from '../utils/imageUtils';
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
  const [whatsappNumber, setWhatsappNumber] = useState(currentUser.whatsappNumber || '');
  const [autoWhatsappNotify, setAutoWhatsappNotify] = useState(
    Boolean(currentUser.autoWhatsappNotify)
  );
  const [testingWa, setTestingWa] = useState(false);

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
  const [previewPhotoOpen, setPreviewPhotoOpen] = useState(false);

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
        toast.error(check.error || 'Invalid registration number (check Vehicle tab).');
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
      whatsappNumber: whatsappNumber.trim() || undefined,
      autoWhatsappNotify,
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
          toast.success('Backup restored successfully');
          setSavedBanner(true);
          setTimeout(() => setSavedBanner(false), 2500);
        } else {
          toast.error('Invalid or corrupted backup file.');
        }
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="w-full flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <span className="font-label text-label-sm text-primary uppercase tracking-wider font-medium">
            Profile, Theme &amp; Automatic Backup
          </span>
          <h1 className="font-headline text-headline-lg font-bold text-on-surface">Settings</h1>
        </div>
        {savedBanner && (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-success/15 text-success font-label text-label-sm">
            <Check className="w-3.5 h-3.5" /> Saved
          </span>
        )}
      </div>

      <Tabs defaultValue="profile" className="w-full">
        <TabsList className="w-full sm:w-auto grid grid-cols-4 sm:flex h-auto p-1 gap-1">
          <TabsTrigger value="profile" className="w-full sm:w-auto flex-col sm:flex-row gap-0.5 sm:gap-1.5 py-1.5 text-[10px] sm:text-xs">
            <User className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Profile</span>
          </TabsTrigger>
          <TabsTrigger value="vehicle" className="w-full sm:w-auto flex-col sm:flex-row gap-0.5 sm:gap-1.5 py-1.5 text-[10px] sm:text-xs">
            <Palette className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Vehicle</span>
          </TabsTrigger>
          <TabsTrigger value="service" className="w-full sm:w-auto flex-col sm:flex-row gap-0.5 sm:gap-1.5 py-1.5 text-[10px] sm:text-xs">
            <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Intervals</span>
          </TabsTrigger>
          <TabsTrigger value="cloud" className="w-full sm:w-auto flex-col sm:flex-row gap-0.5 sm:gap-1.5 py-1.5 text-[10px] sm:text-xs">
            <Cloud className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Backup</span>
          </TabsTrigger>
        </TabsList>

        <form onSubmit={handleSave} className="mt-2.5">
          {/* Tab 1: Profile & Backup */}
          <TabsContent value="profile" className="mt-0 flex flex-col gap-2.5">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
              <section className="lg:col-span-6 rounded-lg bg-card border border-border p-3.5 flex flex-col gap-3">
                <h2 className="font-headline text-headline-sm font-semibold text-on-surface">
                  Rider / End-User Profile
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="flex flex-col gap-1 sm:col-span-2">
                    <span className="font-label text-label-sm text-on-surface-variant">Display Name</span>
                    <input
                      type="text"
                      value={userName}
                      onChange={(e) => setUserName(e.target.value)}
                      className="h-[34px] w-full rounded-lg bg-surface-container-lowest border border-input px-2.5 text-xs text-on-surface"
                    />
                  </label>
                  <div className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-on-surface-variant">Currency</span>
                    <ShadcnSelect
                      value={currencyCode}
                      onValueChange={setCurrencyCode}
                      options={[
                        { value: 'INR', label: 'INR (₹)' },
                        { value: 'USD', label: 'USD ($)' },
                        { value: 'EUR', label: 'EUR (€)' },
                        { value: 'GBP', label: 'GBP (£)' },
                      ]}
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-on-surface-variant">Distance Unit</span>
                    <ShadcnSelect
                      value={distanceUnit}
                      onValueChange={(v) => setDistanceUnit(v as 'km' | 'mi')}
                      options={[
                        { value: 'km', label: 'Kilometres (km)' },
                        { value: 'mi', label: 'Miles (mi)' },
                      ]}
                    />
                  </div>
                </div>
              </section>

              <section className="lg:col-span-6 rounded-lg bg-card border border-border p-3.5 flex flex-col justify-between gap-2.5">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-on-surface-variant">
                    WhatsApp Number (for Automated Alerts)
                  </span>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="tel"
                      value={whatsappNumber}
                      onChange={(e) => setWhatsappNumber(e.target.value)}
                      placeholder="e.g. 9876543210 or +919876543210"
                      className="h-[34px] flex-1 rounded-lg bg-surface-container-lowest border border-input px-2.5 font-mono text-xs text-on-surface"
                    />
                    <button
                      type="button"
                      disabled={testingWa || !whatsappNumber.trim()}
                      onClick={async () => {
                        setTestingWa(true);
                        const res = await sendAutomatedWhatsApp(
                          `MotoTrack test alert for ${activeVehicle.year} ${activeVehicle.brand} ${activeVehicle.model}. Automated WhatsApp alerts are working!`,
                          whatsappNumber.trim()
                        );
                        setTestingWa(false);
                        if (res.ok) toast.success('Test WhatsApp message sent!');
                        else toast.error(res.error || 'Could not send test message');
                      }}
                      className="h-[34px] px-3 rounded-lg bg-[#25D366]/15 text-[#15803d] dark:text-[#25D366] border border-[#25D366]/40 text-xs font-medium inline-flex items-center justify-center gap-1.5 disabled:opacity-50 shrink-0"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      {testingWa ? 'Sending...' : 'Send Test Alert'}
                    </button>
                  </div>
                </label>
                <div className="flex items-center justify-between gap-3 pt-2 border-t border-border/60">
                  <div>
                    <p className="text-xs font-medium text-on-surface">
                      Auto-Send WhatsApp Alerts
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Notify automatically when logging Fuel, Service/Parts, or Reminders.
                    </p>
                  </div>
                  <Switch
                    checked={autoWhatsappNotify}
                    onCheckedChange={setAutoWhatsappNotify}
                  />
                </div>
              </section>
            </div>

            <div className="rounded-lg bg-card border border-border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExportBackup}
                    className="inline-flex items-center justify-center gap-1.5 h-[36px] px-3 rounded-lg bg-surface-container-high text-on-surface border border-border text-xs font-medium hover:border-primary/40 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5 text-secondary shrink-0" />
                    Backup JSON
                  </button>
                  <label className="inline-flex items-center justify-center gap-1.5 h-[36px] px-3 rounded-lg bg-surface-container-high text-on-surface border border-border text-xs font-medium cursor-pointer hover:border-primary/40 transition-colors">
                    <Upload className="w-3.5 h-3.5 text-primary shrink-0" />
                    Restore JSON
                    <input type="file" accept="application/json" onChange={handleImportBackup} className="hidden" />
                  </label>
                  <button
                    type="button"
                    onClick={replayTour}
                    className="inline-flex items-center justify-center gap-1.5 h-[36px] px-3 rounded-lg bg-surface-container-high text-on-surface border border-border text-xs font-medium hover:border-primary/40 transition-colors"
                  >
                    Replay Tour
                  </button>
                  <button
                    type="button"
                    onClick={logout}
                    className="inline-flex items-center justify-center gap-1.5 h-[36px] px-3 rounded-lg bg-red-50 dark:bg-error-container/30 text-red-600 dark:text-error border border-red-200 dark:border-error/30 text-xs font-medium hover:bg-red-100 dark:hover:bg-error-container/45 transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                    Sign Out
                  </button>
                </div>
                <button
                  type="submit"
                  className="w-full sm:w-auto h-[38px] px-5 rounded-lg bg-primary-container text-white text-xs font-semibold hover:brightness-110 transition-all"
                >
                  Save Profile
                </button>
              </div>
          </TabsContent>

          {/* Tab 2: Vehicle & Theme — Side-by-Side Single-Screen Layout */}
          <TabsContent value="vehicle" className="mt-0">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
              <section className="lg:col-span-7 rounded-lg bg-card border border-border p-3.5 flex flex-col gap-2.5">
                <h2 className="font-headline text-headline-sm font-semibold text-on-surface">
                  Active Vehicle Profile
                </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-on-surface-variant">Brand</span>
                  <input
                    type="text"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    className="h-[34px] w-full rounded-lg bg-surface-container-lowest border border-input px-2.5 text-xs text-on-surface"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-on-surface-variant">Model</span>
                  <input
                    type="text"
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    className="h-[34px] w-full rounded-lg bg-surface-container-lowest border border-input px-2.5 text-xs text-on-surface"
                  />
                </label>
                <div className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-on-surface-variant">Vehicle Type</span>
                  <ShadcnSelect
                    value={vehicleType}
                    onValueChange={(v) => {
                      const vt = v as VehicleType;
                      setVehicleType(vt);
                      setThemeId(getDefaultThemeForVehicleType(vt));
                    }}
                    options={VEHICLE_CATEGORIES.map((c) => ({ value: c.id, label: c.label }))}
                  />
                </div>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-on-surface-variant">Model Year</span>
                  <input
                    type="number"
                    min="1900"
                    max="2100"
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                    className="h-[34px] w-full rounded-lg bg-surface-container-lowest border border-input px-2.5 font-mono text-xs text-on-surface"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-on-surface-variant">Registration</span>
                  <input
                    type="text"
                    value={registration}
                    onChange={(e) => {
                      setRegError('');
                      setRegistration(formatIndianRegistrationInput(e.target.value));
                    }}
                    placeholder="TN 31 DX 4152"
                    className="h-[34px] w-full rounded-lg bg-surface-container-lowest border border-input px-2.5 font-mono text-xs text-on-surface uppercase"
                  />
                  {regError && <span className="text-[11px] text-error">{regError}</span>}
                </label>
                <div className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-on-surface-variant">Fuel / Energy</span>
                  <ShadcnSelect
                    value={fuelType}
                    onValueChange={(v) => setFuelType(v as FuelType)}
                    options={['Petrol', 'Electric', 'Diesel', 'CNG']}
                  />
                </div>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-on-surface-variant">Purchase Date</span>
                  <input
                    type="date"
                    value={purchaseDate}
                    onChange={(e) => setPurchaseDate(e.target.value)}
                    className="h-[34px] w-full rounded-lg bg-surface-container-lowest border border-input px-2.5 font-mono text-xs text-on-surface"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-on-surface-variant">
                    Purchase Price ({currentUser.currencySymbol})
                  </span>
                  <input
                    type="number"
                    min="0"
                    value={purchasePrice}
                    onChange={(e) => setPurchasePrice(e.target.value)}
                    className="h-[34px] w-full rounded-lg bg-surface-container-lowest border border-input px-2.5 font-mono text-xs text-on-surface"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-on-surface-variant">
                    Odometer ({currentUser.distanceUnit})
                  </span>
                  <input
                    type="number"
                    min="0"
                    value={odometer}
                    onChange={(e) => setOdometer(e.target.value)}
                    className="h-[34px] w-full rounded-lg bg-surface-container-lowest border border-input px-2.5 font-mono text-xs text-on-surface"
                  />
                </label>
                <div className="flex flex-col gap-1.5 sm:col-span-3">
                  <span className="font-label text-label-sm text-on-surface-variant">
                    Vehicle Photo
                  </span>
                  <div className="flex items-center gap-3 rounded-lg bg-surface-container-low border border-border p-2">
                    <div
                      onClick={() => imageUrl && setPreviewPhotoOpen(true)}
                      className={`relative w-28 h-20 rounded-md overflow-hidden bg-surface-container-lowest border border-border flex items-center justify-center shrink-0 ${
                        imageUrl ? 'cursor-pointer group' : ''
                      }`}
                    >
                      {imageUrl ? (
                        <>
                          <img
                            src={imageUrl}
                            alt={`${brand} ${model} preview`}
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1 text-white text-[10px] font-medium">
                            <Eye className="w-3 h-3" />
                            Full
                          </div>
                        </>
                      ) : (
                        <div className="flex flex-col items-center gap-0.5 text-outline">
                          <Bike className="w-6 h-6 text-primary/60" />
                          <span className="text-[9.5px]">No photo</span>
                        </div>
                      )}
                    </div>

                    <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <label className="inline-flex items-center gap-1.5 h-[32px] px-2.5 rounded-lg bg-primary-container text-white text-xs font-semibold cursor-pointer shrink-0 hover:opacity-90">
                          <Upload className="w-3.5 h-3.5" />
                          {imageUrl ? 'Change Photo' : 'Upload Photo'}
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              e.target.value = '';
                              if (!file || !file.type.startsWith('image/')) return;
                              const compressed = await compressImageFile(file);
                              setImageUrl(compressed);
                              updateVehicle(activeVehicle.id, { imageUrl: compressed });
                              toast.success('Vehicle photo updated');
                            }}
                          />
                        </label>
                        {imageUrl && (
                          <>
                            <button
                              type="button"
                              onClick={() => setPreviewPhotoOpen(true)}
                              className="inline-flex items-center gap-1 h-[32px] px-2.5 rounded-lg bg-surface-container-high border border-border text-xs font-medium text-on-surface hover:text-primary shrink-0"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              View
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setImageUrl('');
                                updateVehicle(activeVehicle.id, { imageUrl: undefined });
                                toast.success('Vehicle photo removed');
                              }}
                              className="inline-flex items-center gap-1 h-[32px] px-2.5 rounded-lg bg-red-50 dark:bg-error-container/25 border border-red-200 dark:border-error/30 text-xs font-medium text-red-600 dark:text-error hover:bg-red-100 dark:hover:bg-error-container/40 shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Remove
                            </button>
                          </>
                        )}
                      </div>
                      <p className="text-[10px] text-outline truncate">
                        Shown on Dashboard, My Vehicles, and Settings. Click image to zoom.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <section className="lg:col-span-5 rounded-lg bg-card border border-border p-3.5 flex flex-col justify-between gap-2.5">
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-headline text-headline-sm font-semibold text-on-surface">
                    Cockpit Theme
                  </h2>
                  <button
                    type="submit"
                    className="h-[32px] px-3.5 rounded-lg bg-primary-container text-white text-xs font-semibold hover:brightness-110"
                  >
                    Save Vehicle
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {Object.values(VEHICLE_THEMES).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setThemeId(t.id);
                        updateVehicle(activeVehicle.id, { themeId: t.id });
                      }}
                      className={`p-2 rounded-lg border text-left flex items-center gap-2 transition-all ${
                        themeId === t.id
                          ? 'border-primary bg-surface-container-highest ring-1 ring-primary/40'
                          : 'border-border bg-surface-container-lowest hover:border-outline-variant'
                      }`}
                    >
                      <span
                        data-theme-swatch={t.id}
                        className="mt-swatch w-5 h-5 rounded-md shrink-0 border border-white/15"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-on-surface truncate">{t.name}</div>
                        <div className="text-[10px] text-outline truncate">{t.subtitle}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
              <p className="text-[10px] text-outline pt-1 border-t border-border/60">
                Theme applies instantly across charts, buttons, and timeline accents.
              </p>
            </section>
            </div>
          </TabsContent>

          {/* Tab 3: Service Intervals */}
          <TabsContent value="service" className="mt-0">
            <section className="rounded-lg bg-card border border-border p-3.5 flex flex-col gap-3">
              <h2 className="font-headline text-headline-sm font-semibold text-on-surface">
                Configurable Service Intervals
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-on-surface-variant">
                    Periodic Service ({currentUser.distanceUnit})
                  </span>
                  <input
                    type="number"
                    min="100"
                    value={periodicServiceKm}
                    onChange={(e) => setPeriodicServiceKm(e.target.value)}
                    className="h-[34px] w-full rounded-lg bg-surface-container-lowest border border-input px-2.5 font-mono text-xs text-on-surface"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-on-surface-variant">
                    Engine Oil / Check ({currentUser.distanceUnit})
                  </span>
                  <input
                    type="number"
                    min="100"
                    value={engineOilKm}
                    onChange={(e) => setEngineOilKm(e.target.value)}
                    className="h-[34px] w-full rounded-lg bg-surface-container-lowest border border-input px-2.5 font-mono text-xs text-on-surface"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-on-surface-variant">
                    Chain / Inspection ({currentUser.distanceUnit})
                  </span>
                  <input
                    type="number"
                    min="50"
                    value={chainLubeKm}
                    onChange={(e) => setChainLubeKm(e.target.value)}
                    className="h-[34px] w-full rounded-lg bg-surface-container-lowest border border-input px-2.5 font-mono text-xs text-on-surface"
                  />
                </label>
              </div>
              <div className="flex justify-end pt-2 border-t border-border">
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-primary-container text-white text-xs font-medium hover:brightness-110"
                >
                  Save Intervals
                </button>
              </div>
            </section>
          </TabsContent>
        </form>

        {/* Tab 4: Automatic Backup & Sync */}
        <TabsContent value="cloud" className="mt-2.5">
          <BackupSyncPanel />
        </TabsContent>
      </Tabs>

      {previewPhotoOpen && imageUrl && (
        <ModalWrapper
          title={`${activeVehicle.year} ${brand} ${model}`}
          onClose={() => setPreviewPhotoOpen(false)}
        >
          <div className="p-3">
            <img
              src={imageUrl}
              alt={`${brand} ${model}`}
              className="w-full max-h-[70vh] object-contain rounded-lg"
            />
          </div>
        </ModalWrapper>
      )}
    </div>
  );
};
