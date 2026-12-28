import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Fuel, Zap } from 'lucide-react';
import { ShadcnSelect } from './ui/select';
import {
  composeStationName,
  getDefaultStationBrand,
  getStationBrands,
} from '../config/fuelStations';
import { useActiveVehicle } from '../store/MotoTrackContext';

export const InitialFuelSetup: React.FC = () => {
  const { currentUser, activeVehicle, addFuelLog, setOnboardingState } = useActiveVehicle();
  const isEV = activeVehicle.fuelType === 'Electric';
  const sym = currentUser.currencySymbol;

  const [stationBrand, setStationBrand] = useState(() => getDefaultStationBrand(isEV));
  const [stationLocation, setStationLocation] = useState('');
  const [stationError, setStationError] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [odometer, setOdometer] = useState(String(activeVehicle.odometer));
  const [quantity, setQuantity] = useState('');
  const [pricePerUnit, setPricePerUnit] = useState('');
  const [fullTank, setFullTank] = useState(true);
  const [chargingType, setChargingType] = useState('Fast DC');

  const computedTotal =
    quantity && pricePerUnit ? Math.round(Number(quantity) * Number(pricePerUnit)) : 0;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (quantity && Number(quantity) > 0) {
      if (!stationLocation.trim()) {
        setStationError('Location is required.');
        return;
      }
      setStationError('');
      addFuelLog({
        date,
        station: composeStationName(stationBrand, stationLocation),
        odometer: Number(odometer) || activeVehicle.odometer,
        quantity: Number(quantity),
        pricePerUnit: Number(pricePerUnit) || 0,
        totalAmount: computedTotal,
        fullTank,
        chargingType: isEV ? chargingType : undefined,
      });
    }
    setOnboardingState('ONBOARDING_COMPLETED');
  };

  const handleSkip = () => {
    setOnboardingState('ONBOARDING_COMPLETED');
  };

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col items-center justify-center p-4 sm:p-6">
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-xl rounded-3xl bg-surface-container/95 backdrop-blur-xl border border-outline-variant/50 shadow-2xl overflow-hidden"
      >
        <header className="p-6 border-b border-outline-variant/40 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary-container/15 text-primary flex items-center justify-center">
              {isEV ? <Zap className="w-5 h-5" /> : <Fuel className="w-5 h-5" />}
            </div>
            <div>
              <span className="text-xs font-mono text-primary uppercase tracking-wider">
                Optional First {isEV ? 'Charging' : 'Fuel'} Entry
              </span>
              <h1 className="font-headline text-lg font-bold text-on-surface">
                {isEV ? 'Record First Charge' : 'Record First Fuel Refill'}
              </h1>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSkip}
            className="text-xs text-outline hover:text-on-surface"
          >
            Skip to Dashboard
          </button>
        </header>

        <form onSubmit={handleSave} className="p-6 flex flex-col gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <span className="text-xs text-on-surface-variant">
                {isEV ? 'Charging Network' : 'Petroleum Station'}
              </span>
              <ShadcnSelect
                value={stationBrand}
                onValueChange={setStationBrand}
                options={getStationBrands(isEV)}
              />
            </div>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-on-surface-variant">
                Location <span className="text-primary">*</span>
              </span>
              <input
                type="text"
                required={Boolean(quantity && Number(quantity) > 0)}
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
            <label className="flex flex-col gap-1">
              <span className="text-xs text-on-surface-variant">Date</span>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3 py-2 font-mono text-sm text-on-surface"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-on-surface-variant">
                Odometer ({currentUser.distanceUnit})
              </span>
              <input
                type="number"
                value={odometer}
                onChange={(e) => setOdometer(e.target.value)}
                className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3 py-2 font-mono text-sm text-on-surface"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-on-surface-variant">
                {isEV ? 'Energy Consumed (kWh)' : 'Fuel Quantity (Litres)'}
              </span>
              <input
                type="number"
                step="0.01"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder={isEV ? 'e.g. 12.5' : 'e.g. 10.2'}
                className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3 py-2 font-mono text-sm text-on-surface"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-on-surface-variant">
                Price per {isEV ? 'kWh' : 'Litre'} ({sym})
              </span>
              <input
                type="number"
                step="0.01"
                value={pricePerUnit}
                onChange={(e) => setPricePerUnit(e.target.value)}
                placeholder={isEV ? 'e.g. 14.00' : 'e.g. 104.50'}
                className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3 py-2 font-mono text-sm text-on-surface"
              />
            </label>
            {isEV ? (
              <label className="flex flex-col gap-1">
                <span className="text-xs text-on-surface-variant">Charging Type</span>
                <select
                  value={chargingType}
                  onChange={(e) => setChargingType(e.target.value)}
                  className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3 py-2 text-sm text-on-surface"
                >
                  <option>Home AC</option>
                  <option>Fast DC</option>
                  <option>Public AC</option>
                </select>
              </label>
            ) : (
              <div className="flex flex-col justify-end pb-1">
                <span className="text-xs text-outline">
                  Total: <strong className="font-mono text-on-surface">{sym}{computedTotal.toLocaleString()}</strong>
                </span>
              </div>
            )}
          </div>

          <label className="flex items-center gap-2.5 pt-1">
            <input
              type="checkbox"
              checked={fullTank}
              onChange={(e) => setFullTank(e.target.checked)}
              className="rounded-sm bg-surface-container-lowest border-outline-variant text-primary-container"
            />
            <span className="text-xs text-on-surface">
              {isEV
                ? 'Full charge (100%) — baseline for km/kWh calculation'
                : 'Full tank refill — baseline for full-tank-to-full-tank mileage'}
            </span>
          </label>

          <footer className="flex items-center justify-between gap-3 pt-4 border-t border-outline-variant/30">
            <button
              type="button"
              onClick={handleSkip}
              className="px-4 py-2 rounded-xl bg-surface-container-high text-on-surface-variant text-sm font-medium"
            >
              Skip &amp; Open Dashboard
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary-container text-on-primary text-sm font-semibold"
            >
              {quantity ? 'Save & Open Dashboard' : 'Go to Dashboard'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </footer>
        </form>
      </motion.div>
    </div>
  );
};
