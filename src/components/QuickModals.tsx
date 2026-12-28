import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { Smartphone, X } from 'lucide-react';
import { ShadcnSelect } from './ui/select';
import {
  composeStationName,
  getDefaultStationBrand,
  getStationBrands,
} from '../config/fuelStations';
import { useActiveVehicle } from '../store/MotoTrackContext';
import { MAINTENANCE_TYPES } from '../themes';
import type { ExpenseRecord } from '../types';
import { DynamicExpenseForm } from './DynamicExpenseForm';
import { VehicleWizard } from './VehicleWizard';

interface ModalWrapperProps {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}

export const ModalWrapper: React.FC<ModalWrapperProps> = ({ title, subtitle, onClose, children }) =>
  createPortal(
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18 }}
        className="fixed inset-0 bg-scrim/75 backdrop-blur-xs"
      />
      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12, scale: 0.97 }}
        transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
        className="relative z-10 w-full sm:max-w-lg rounded-t-2xl sm:rounded-xl bg-card text-card-foreground border border-border shadow-2xl overflow-hidden max-h-[90dvh] flex flex-col"
      >
        <header className="shrink-0 flex items-start justify-between gap-3 px-4 py-3 border-b border-border">
          <div className="min-w-0">
            <h2 className="font-headline text-sm font-semibold text-on-surface truncate">{title}</h2>
            {subtitle && <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="w-8 h-8 rounded-lg bg-surface-container-highest text-on-surface-variant hover:text-on-surface flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </header>
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">{children}</div>
      </motion.div>
    </div>,
    document.body
  );

export const AddExpenseModal: React.FC<{
  onClose: () => void;
  initialExpense?: ExpenseRecord | null;
}> = ({ onClose, initialExpense }) => (
  <ModalWrapper
    title={initialExpense ? 'Edit Vehicle Expense' : 'Log Vehicle Expense'}
    subtitle="Fields adapt dynamically to your selected expense category."
    onClose={onClose}
  >
    <div className="p-5">
      <DynamicExpenseForm initialExpense={initialExpense} onSuccess={onClose} onCancel={onClose} />
    </div>
  </ModalWrapper>
);

export const AddFuelModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { currentUser, activeVehicle, addFuelLog } = useActiveVehicle();
  const isEV = activeVehicle.fuelType === 'Electric';
  const today = new Date().toISOString().slice(0, 10);
  const [odometer, setOdometer] = useState(String(activeVehicle.odometer));
  const [quantity, setQuantity] = useState('');
  const [pricePerUnit, setPricePerUnit] = useState('');
  const [stationBrand, setStationBrand] = useState(() => getDefaultStationBrand(isEV));
  const [stationLocation, setStationLocation] = useState('');
  const [stationError, setStationError] = useState('');
  const [date, setDate] = useState(today);
  const [fullTank, setFullTank] = useState(true);
  const stationBrands = getStationBrands(isEV);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quantity || !odometer) return;
    if (!stationLocation.trim()) {
      setStationError('Location is required.');
      return;
    }
    setStationError('');
    addFuelLog({
      date,
      station: composeStationName(stationBrand, stationLocation),
      odometer: Number(odometer),
      quantity: Number(quantity),
      pricePerUnit: Number(pricePerUnit) || 0,
      fullTank,
    });
    onClose();
  };

  return (
    <ModalWrapper
      title={isEV ? 'Log Charging Session' : 'Log Fuel Refill'}
      subtitle={
        isEV
          ? 'Updates km/kWh range efficiency and charging cost automatically.'
          : 'Partial refills are pooled until the next full tank.'
      }
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="flex flex-col">
        <div className="p-5 sm:p-6 flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-label-sm text-on-surface-variant">
                Odometer ({currentUser.distanceUnit})
              </span>
              <input
                type="number"
                required
                value={odometer}
                onChange={(e) => setOdometer(e.target.value)}
                className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3.5 py-2 font-mono text-body-md text-on-surface"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-label-sm text-on-surface-variant">
                {isEV ? 'Energy (kWh)' : 'Litres'}
              </span>
              <input
                type="number"
                step="0.01"
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder={isEV ? '12.5' : '10.0'}
                className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3.5 py-2 font-mono text-body-md text-on-surface"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-label-sm text-on-surface-variant">
                Price / {isEV ? 'kWh' : 'L'} ({currentUser.currencySymbol})
              </span>
              <input
                type="number"
                step="0.01"
                required
                value={pricePerUnit}
                onChange={(e) => setPricePerUnit(e.target.value)}
                placeholder={isEV ? '14.00' : '104.50'}
                className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3.5 py-2 font-mono text-body-md text-on-surface"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-label-sm text-on-surface-variant">Date</span>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3.5 py-2 font-mono text-body-md text-on-surface"
              />
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <span className="text-label-sm text-on-surface-variant">
                {isEV ? 'Charging Network' : 'Petroleum Station'} <span className="text-primary">*</span>
              </span>
              <ShadcnSelect
                value={stationBrand}
                onValueChange={setStationBrand}
                options={stationBrands}
              />
            </div>
            <label className="flex flex-col gap-1.5">
              <span className="text-label-sm text-on-surface-variant">
                Location <span className="text-primary">*</span>
              </span>
              <input
                type="text"
                required
                value={stationLocation}
                onChange={(e) => {
                  setStationLocation(e.target.value);
                  if (stationError) setStationError('');
                }}
                placeholder={isEV ? 'e.g. T Nagar, Chennai' : 'e.g. Vadalur / Nesapakkam'}
                className={`w-full h-[34px] rounded-lg bg-surface-container-lowest border px-3 text-xs text-on-surface ${
                  stationError ? 'border-error' : 'border-input'
                }`}
              />
              {stationError && <span className="text-[11px] text-error">{stationError}</span>}
            </label>
          </div>
          <label className="flex items-center justify-between gap-2.5 pt-1">
            <span className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={fullTank}
                onChange={(e) => setFullTank(e.target.checked)}
                className="rounded-sm bg-surface-container-lowest border-outline-variant text-primary-container"
              />
              <span className="text-body-sm text-on-surface">
                {isEV ? 'Full charge (100%)' : 'Full tank refill (accurate km/l)'}
              </span>
            </span>
            {quantity && pricePerUnit && (
              <span className="font-mono text-xs font-bold text-primary tabular-nums shrink-0">
                {currentUser.currencySymbol}
                {Math.round(Number(quantity) * Number(pricePerUnit)).toLocaleString()}
              </span>
            )}
          </label>
        </div>
        <footer className="flex items-center justify-end gap-3 px-6 py-4 bg-surface-container border-t border-outline-variant/40">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-surface-container-high text-on-surface border border-outline-variant/60 font-label text-label-lg"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-primary-container text-on-primary font-label text-label-lg font-medium"
          >
            {isEV ? 'Save Charge' : 'Save Refill'}
          </button>
        </footer>
      </form>
    </ModalWrapper>
  );
};

export const AddMaintenanceModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { currentUser, activeVehicle, addMaintenanceLog } = useActiveVehicle();
  const today = new Date().toISOString().slice(0, 10);
  const [serviceType, setServiceType] = useState(MAINTENANCE_TYPES[0]);
  const [odometer, setOdometer] = useState(String(activeVehicle.odometer));
  const [serviceCenter, setServiceCenter] = useState('');
  const [partsCost, setPartsCost] = useState('');
  const [nextDueOdometer, setNextDueOdometer] = useState(
    String(activeVehicle.odometer + activeVehicle.periodicServiceKm)
  );
  const [date, setDate] = useState(today);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    addMaintenanceLog({
      serviceType,
      date,
      odometer: Number(odometer) || activeVehicle.odometer,
      serviceCenter: serviceCenter.trim() || 'Service Center',
      partsCost: Number(partsCost) || 0,
      labourCost: 0,
      nextDueOdometer: Number(nextDueOdometer) || activeVehicle.odometer + activeVehicle.periodicServiceKm,
    });
    onClose();
  };

  return (
    <ModalWrapper
      title="Log Maintenance"
      subtitle="Free service (₹0 labour) — record material & spare parts cost."
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="flex flex-col">
        <div className="p-4 flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <span className="text-label-sm text-on-surface-variant">Maintenance Type</span>
            <ShadcnSelect
              value={serviceType}
              onValueChange={setServiceType}
              options={MAINTENANCE_TYPES}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-label-sm text-on-surface-variant">
                Odometer ({currentUser.distanceUnit})
              </span>
              <input
                type="number"
                required
                value={odometer}
                onChange={(e) => setOdometer(e.target.value)}
                className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3.5 py-2 font-mono text-body-md text-on-surface"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-label-sm text-on-surface-variant">
                Next Due ({currentUser.distanceUnit})
              </span>
              <input
                type="number"
                required
                value={nextDueOdometer}
                onChange={(e) => setNextDueOdometer(e.target.value)}
                className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3.5 py-2 font-mono text-body-md text-on-surface"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-label-sm text-on-surface-variant">
                Material / Parts ({currentUser.currencySymbol})
              </span>
              <input
                type="number"
                min="0"
                value={partsCost}
                onChange={(e) => setPartsCost(e.target.value)}
                placeholder="0"
                className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3 py-1.5 font-mono text-body-md text-on-surface"
              />
            </label>
            <div className="flex flex-col gap-1">
              <span className="text-label-sm text-on-surface-variant">Labour Charges</span>
              <div className="w-full rounded-xl bg-success/10 border border-success/30 px-3 py-1.5 font-mono text-body-md text-success flex items-center justify-between">
                <span>{currentUser.currencySymbol}0</span>
                <span className="text-[11px] font-sans font-medium">Free Service</span>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-label-sm text-on-surface-variant">Service Center</span>
              <input
                type="text"
                value={serviceCenter}
                onChange={(e) => setServiceCenter(e.target.value)}
                placeholder="e.g. Authorized Workshop"
                className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3.5 py-2 text-body-md text-on-surface"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-label-sm text-on-surface-variant">Date</span>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3.5 py-2 font-mono text-body-md text-on-surface"
              />
            </label>
          </div>
        </div>
        <footer className="flex items-center justify-end gap-3 px-6 py-4 bg-surface-container border-t border-outline-variant/40">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-surface-container-high text-on-surface border border-outline-variant/60 font-label text-label-lg"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-primary-container text-on-primary font-label text-label-lg font-medium"
          >
            Save Service
          </button>
        </footer>
      </form>
    </ModalWrapper>
  );
};

export const AddVehicleModal: React.FC<{ onClose: () => void }> = ({ onClose }) =>
  createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4 overflow-y-auto overscroll-contain">
      <div className="fixed inset-0 bg-scrim/75 backdrop-blur-xs" onClick={onClose} />
      <div className="relative z-10 w-full max-w-3xl my-auto">
        <VehicleWizard isModal onDone={onClose} onCancel={onClose} />
      </div>
    </div>,
    document.body
  );

export const InstallPwaModal: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <ModalWrapper
    title="Open MotoTrack as a Mobile App"
    subtitle="Install on your home screen for full-screen, offline-ready cockpit access."
    onClose={onClose}
  >
    <div className="p-6 flex flex-col gap-4">
      <div className="p-4 rounded-xl bg-surface-container border border-outline-variant/40 flex items-start gap-3">
        <Smartphone className="w-5 h-5 text-primary shrink-0 mt-0.5" />
        <div className="flex flex-col gap-1">
          <h3 className="text-title-md font-semibold text-on-surface">Android (Chrome / Edge)</h3>
          <p className="text-body-sm text-on-surface-variant">
            Tap the browser menu (<span className="font-mono text-on-surface">⋮</span>) and select{' '}
            <strong className="text-on-surface">Install app</strong> or{' '}
            <strong className="text-on-surface">Add to Home screen</strong>.
          </p>
        </div>
      </div>

      <div className="p-4 rounded-xl bg-surface-container border border-outline-variant/40 flex items-start gap-3">
        <Smartphone className="w-5 h-5 text-secondary shrink-0 mt-0.5" />
        <div className="flex flex-col gap-1">
          <h3 className="text-title-md font-semibold text-on-surface">iPhone / iPad (Safari)</h3>
          <p className="text-body-sm text-on-surface-variant">
            Tap the <strong className="text-on-surface">Share</strong> icon at the bottom of Safari, scroll down, and tap{' '}
            <strong className="text-on-surface">Add to Home Screen</strong>.
          </p>
        </div>
      </div>

      <div className="flex justify-end pt-2">
        <button
          type="button"
          onClick={onClose}
          className="px-5 py-2.5 rounded-xl bg-primary-container text-on-primary font-label text-label-lg font-medium"
        >
          Got It
        </button>
      </div>
    </div>
  </ModalWrapper>
);
