import React, { useMemo, useState } from 'react';
import { Upload } from 'lucide-react';
import { ShadcnSelect } from './ui/select';
import {
  CATEGORY_CONFIGS,
  FIELD_REGISTRY,
  getCategoryConfigByIdOrName,
  type DynamicFieldKey,
} from '../config/expenseCategories';
import {
  composeStationName,
  getDefaultStationBrand,
  getStationBrands,
  parseStationName,
} from '../config/fuelStations';
import { useActiveVehicle } from '../store/MotoTrackContext';
import type { ExpenseRecord } from '../types';
import { formatFuelQuantity } from '../utils/calculations';
import { compressImageFile } from '../utils/imageUtils';
import { formatIndianRegistrationInput } from '../utils/indianRegistration';

interface DynamicExpenseFormProps {
  initialExpense?: ExpenseRecord | null;
  defaultCategoryId?: string;
  onSuccess: () => void;
  onCancel?: () => void;
  submitLabel?: string;
}

export const DynamicExpenseForm: React.FC<DynamicExpenseFormProps> = ({
  initialExpense,
  defaultCategoryId,
  onSuccess,
  onCancel,
  submitLabel,
}) => {
  const {
    currentUser,
    activeVehicle,
    vehicleFuelLogs,
    vehicleMaintenanceLogs,
    vehicleAccessories,
    addExpense,
    updateExpense,
    addFuelLog,
    updateFuelLog,
    addMaintenanceLog,
    updateMaintenanceLog,
    addAccessory,
    updateAccessory,
    updateVehicle,
  } = useActiveVehicle();

  const applicableCategories = useMemo(
    () =>
      CATEGORY_CONFIGS.filter(
        (c) =>
          c.applicableVehicleTypes === 'all' ||
          c.applicableVehicleTypes.includes(activeVehicle.vehicleType)
      ),
    [activeVehicle.vehicleType]
  );

  const initialCat = initialExpense
    ? getCategoryConfigByIdOrName(initialExpense.categoryId || initialExpense.category)
    : getCategoryConfigByIdOrName(
        defaultCategoryId ||
          (activeVehicle.fuelType === 'Electric' ? 'ev_charging' : 'accessories')
      );

  const [categoryId, setCategoryId] = useState(initialCat.id);
  const [stationBrand, setStationBrand] = useState<string>(() => {
    const isEvCat = initialCat.id === 'ev_charging';
    if (initialExpense && (initialCat.id === 'fuel' || isEvCat)) {
      const directFuelId = initialExpense.id.replace(/^exp_fuel_/, 'fuel_');
      const linkedFuel =
        vehicleFuelLogs.find((f) => f.id === directFuelId) ||
        vehicleFuelLogs.find(
          (f) =>
            f.date === initialExpense.date &&
            f.odometer === initialExpense.odometer &&
            Math.round(f.totalAmount ?? Math.round(f.quantity * f.pricePerUnit)) ===
              Math.round(initialExpense.amount)
        );
      const rawStation =
        linkedFuel?.station ||
        String(initialExpense.metadata?.station || '') ||
        initialExpense.title.replace(/\s*\([\d.]+\s*(?:L|kWh)\)$/i, '').trim();
      return parseStationName(rawStation, isEvCat).brand;
    }
    return getDefaultStationBrand(isEvCat);
  });
  const [stationLocation, setStationLocation] = useState<string>(() => {
    const isEvCat = initialCat.id === 'ev_charging';
    if (initialExpense && (initialCat.id === 'fuel' || isEvCat)) {
      const directFuelId = initialExpense.id.replace(/^exp_fuel_/, 'fuel_');
      const linkedFuel =
        vehicleFuelLogs.find((f) => f.id === directFuelId) ||
        vehicleFuelLogs.find(
          (f) =>
            f.date === initialExpense.date &&
            f.odometer === initialExpense.odometer &&
            Math.round(f.totalAmount ?? Math.round(f.quantity * f.pricePerUnit)) ===
              Math.round(initialExpense.amount)
        );
      const rawStation =
        linkedFuel?.station ||
        String(initialExpense.metadata?.station || '') ||
        initialExpense.title.replace(/\s*\([\d.]+\s*(?:L|kWh)\)$/i, '').trim();
      return parseStationName(rawStation, isEvCat).location;
    }
    return '';
  });
  const [values, setValues] = useState<Record<string, string | number | boolean>>(() => {
    const today = new Date().toISOString().slice(0, 10);
    if (initialExpense) {
      const directFuelId = initialExpense.id.replace(/^exp_fuel_/, 'fuel_');
      const linkedFuel =
        vehicleFuelLogs.find((f) => f.id === directFuelId) ||
        vehicleFuelLogs.find(
          (f) =>
            (initialCat.id === 'fuel' || initialCat.id === 'ev_charging') &&
            f.date === initialExpense.date &&
            f.odometer === initialExpense.odometer &&
            Math.round(f.totalAmount ?? Math.round(f.quantity * f.pricePerUnit)) ===
              Math.round(initialExpense.amount)
        );
      const titleMatch = initialExpense.title.match(/^(.+?)\s*\(([\d.]+)\s*(?:L|kWh)\)$/i);
      const inferredFuelFields: Record<string, string | number | boolean> =
        initialCat.id === 'fuel' || initialCat.id === 'ev_charging'
          ? {
              quantity: linkedFuel?.quantity ?? (titleMatch ? Number(titleMatch[2]) : ''),
              station: linkedFuel?.station ?? (titleMatch ? titleMatch[1].trim() : ''),
              fullTank: linkedFuel?.fullTank ?? true,
            }
          : {};
      return {
        date: initialExpense.date,
        title: initialExpense.title,
        amount: initialExpense.amount,
        odometer: initialExpense.odometer ?? activeVehicle.odometer,
        paymentMethod: initialExpense.paymentMethod,
        notes: initialExpense.notes || '',
        ...(initialExpense.metadata || {}),
        ...inferredFuelFields,
      };
    }
    return {
      date: today,
      policyStartDate: today,
      odometer: activeVehicle.odometer,
      paymentMethod: 'UPI',
      fullTank: true,
      chargingType: 'Fast DC',
      policyType: 'Comprehensive',
      documentType: 'PUC Certificate',
      expenseSubtype: 'Parking',
      serviceType: 'Periodic Service',
      size: 'L',
      ...(initialCat.defaultValues || {}),
    };
  });

  const [receiptUrl, setReceiptUrl] = useState(initialExpense?.receiptUrl || '');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const config = useMemo(() => getCategoryConfigByIdOrName(categoryId), [categoryId]);
  const visibleFields = useMemo(
    () => [...config.requiredFields, ...config.optionalFields],
    [config]
  );

  const handleCategoryChange = (nextId: string) => {
    const nextCfg = getCategoryConfigByIdOrName(nextId);
    setCategoryId(nextId);
    if (nextId === 'fuel' || nextId === 'ev_charging') {
      setStationBrand(getDefaultStationBrand(nextId === 'ev_charging'));
    }
    setErrors({});
    setValues((prev) => ({
      ...prev,
      ...(nextCfg.defaultValues || {}),
    }));
  };

  const setField = (key: DynamicFieldKey, rawVal: string | number | boolean) => {
    let val = rawVal;
    if (key === 'registration' && typeof rawVal === 'string') {
      val = formatIndianRegistrationInput(rawVal);
    }
    setValues((prev) => ({ ...prev, [key]: val }));
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
  };

  const handleReceipt = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !file.type.startsWith('image/')) return;
    const compressed = await compressImageFile(file, 1080, 0.78);
    setReceiptUrl(compressed);
  };

  const autoRate = useMemo(() => {
    if (config.id !== 'fuel' && config.id !== 'ev_charging') return null;
    const qty = Number(values.quantity);
    const amt = Number(values.amount);
    if (qty > 0 && amt > 0) return (amt / qty).toFixed(2);
    return null;
  }, [config.id, values.quantity, values.amount]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, string> = {};

    const isFuelCategory = config.id === 'fuel' || config.id === 'ev_charging';
    const composedStation = isFuelCategory
      ? composeStationName(stationBrand, stationLocation)
      : '';

    for (const reqKey of config.requiredFields) {
      if (isFuelCategory && reqKey === 'station') continue;
      const val = values[reqKey];
      if (val === undefined || val === null || String(val).trim() === '') {
        const label = config.fieldOverrides?.[reqKey]?.label || FIELD_REGISTRY[reqKey].label;
        newErrors[reqKey] = `${label} is required.`;
      } else if (reqKey === 'amount' && Number(val) <= 0) {
        newErrors[reqKey] = 'Amount must be greater than 0.';
      } else if (reqKey === 'quantity' && Number(val) <= 0) {
        newErrors[reqKey] = 'Quantity must be greater than 0.';
      }
    }

    if (isFuelCategory && !stationLocation.trim()) {
      newErrors.station = 'Location is required.';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    // Build clean metadata containing ONLY applicable fields (never saving hidden fields)
    const metadata: Record<string, string | number | boolean> = {};
    for (const k of visibleFields) {
      if (
        k !== 'date' &&
        k !== 'title' &&
        k !== 'amount' &&
        k !== 'odometer' &&
        k !== 'paymentMethod' &&
        k !== 'notes' &&
        values[k] !== undefined &&
        values[k] !== ''
      ) {
        metadata[k] = values[k];
      }
    }
    if (isFuelCategory) {
      metadata.station = composedStation;
    }

    const effectiveDate = String(values.date || values.policyStartDate || new Date().toISOString().slice(0, 10));
    const effectiveAmount = Number(values.amount) || 0;
    const effectiveOdo = visibleFields.includes('odometer') && values.odometer !== '' ? Number(values.odometer) : undefined;

    let derivedTitle = String(values.title || '').trim();
    if (isFuelCategory) {
      derivedTitle = `${composedStation} (${formatFuelQuantity(Number(values.quantity))} ${config.id === 'ev_charging' ? 'kWh' : 'L'})`;
    } else if (!derivedTitle) {
      if (config.id === 'insurance') {
        derivedTitle = `${values.insuranceCompany} · ${values.policyType}`;
      } else if (config.id === 'maintenance') {
        derivedTitle = String(values.serviceType || 'Periodic Service');
      } else if (config.id === 'engine_oil') {
        derivedTitle = `Engine Oil (${values.oilType})`;
      } else if (config.id === 'rto_puc') {
        derivedTitle = String(values.documentType || 'RTO / PUC');
      } else if (config.id === 'parking_toll_fines') {
        derivedTitle = String(values.expenseSubtype || 'Expense');
      } else if (config.id === 'emi_loan') {
        derivedTitle = `EMI · ${values.loanProvider}`;
      } else if (config.id === 'vehicle_purchase') {
        derivedTitle = `Purchase · ${values.brand} ${values.model}`;
      } else {
        derivedTitle = config.name;
      }
    }

    if (initialExpense) {
      updateExpense(initialExpense.id, {
        title: derivedTitle,
        category: config.name,
        categoryId: config.id,
        amount: effectiveAmount,
        date: effectiveDate,
        odometer: effectiveOdo,
        paymentMethod: String(values.paymentMethod || 'UPI'),
        notes: values.notes ? String(values.notes) : undefined,
        receiptUrl: receiptUrl || undefined,
        metadata,
      });
      if (config.id === 'fuel' || config.id === 'ev_charging') {
        const directFuelId = initialExpense.id.replace(/^exp_fuel_/, 'fuel_');
        const matchedFuel =
          vehicleFuelLogs.find((f) => f.id === directFuelId) ||
          vehicleFuelLogs.find(
            (f) =>
              f.date === initialExpense.date &&
              f.odometer === initialExpense.odometer &&
              Math.round(f.totalAmount ?? Math.round(f.quantity * f.pricePerUnit)) ===
                Math.round(initialExpense.amount)
          );
        const qty = Number(values.quantity) || 0;
        if (matchedFuel && qty > 0) {
          updateFuelLog(matchedFuel.id, {
            date: effectiveDate,
            station: composedStation,
            odometer: effectiveOdo ?? activeVehicle.odometer,
            quantity: qty,
            pricePerUnit: Number((effectiveAmount / qty).toFixed(2)),
            totalAmount: effectiveAmount,
            fullTank: Boolean(values.fullTank),
          });
        }
      } else if (initialExpense.id.startsWith('exp_maint_')) {
        const maintId = initialExpense.id.replace(/^exp_maint_/, 'maint_');
        if (vehicleMaintenanceLogs.some((m) => m.id === maintId)) {
          updateMaintenanceLog(maintId, {
            serviceType: derivedTitle,
            date: effectiveDate,
            odometer: effectiveOdo ?? activeVehicle.odometer,
            partsCost: effectiveAmount,
            labourCost: 0,
            ...(values.serviceCenter ? { serviceCenter: String(values.serviceCenter) } : {}),
          });
        }
      } else if (initialExpense.id.startsWith('exp_acc_')) {
        const accId = initialExpense.id.replace(/^exp_acc_/, 'acc_');
        if (vehicleAccessories.some((a) => a.id === accId)) {
          const cleanName = derivedTitle.replace(/\s*\([^)]*\)$/, '').trim() || derivedTitle;
          updateAccessory(accId, {
            name: cleanName,
            cost: effectiveAmount,
            date: effectiveDate,
            ...(values.brand ? { brand: String(values.brand) } : {}),
          });
        }
      }
      onSuccess();
      return;
    }

    // Route to specialized collections when adding new records
    if (config.id === 'fuel' || config.id === 'ev_charging') {
      const qty = Number(values.quantity) || 0;
      addFuelLog({
        date: effectiveDate,
        station: composedStation,
        odometer: effectiveOdo ?? activeVehicle.odometer,
        quantity: qty,
        pricePerUnit: qty > 0 ? Number((effectiveAmount / qty).toFixed(2)) : 0,
        totalAmount: effectiveAmount,
        fullTank: Boolean(values.fullTank),
        chargingType: config.id === 'ev_charging' ? String(values.chargingType || 'Fast DC') : undefined,
        notes: values.notes ? String(values.notes) : undefined,
      });
    } else if (config.id === 'maintenance') {
      const parts = Number(values.partsCost) || 0;
      addMaintenanceLog({
        serviceType: String(values.serviceType || 'Periodic Service'),
        date: effectiveDate,
        odometer: effectiveOdo ?? activeVehicle.odometer,
        serviceCenter: String(values.serviceCenter || 'Service Center'),
        partsCost: parts > 0 ? parts : effectiveAmount,
        labourCost: 0,
        nextDueOdometer: Number(values.nextServiceKm) || (effectiveOdo ?? activeVehicle.odometer) + activeVehicle.periodicServiceKm,
        notes: values.notes ? String(values.notes) : undefined,
      });
    } else if (config.id === 'helmet' || config.id === 'accessories') {
      const wNum = Number(values.warranty);
      const formattedWarranty =
        !values.warranty || Number.isNaN(wNum) || wNum <= 0
          ? 'No warranty'
          : wNum === 1
            ? '1 year'
            : `${wNum} years`;
      addAccessory({
        name: derivedTitle,
        brand: String(values.brand || 'Personal'),
        cost: effectiveAmount,
        date: effectiveDate,
        shop: String(values.shop || 'Store'),
        warranty: formattedWarranty,
      });
    } else {
      addExpense({
        title: derivedTitle,
        category: config.name,
        categoryId: config.id,
        amount: effectiveAmount,
        date: effectiveDate,
        odometer: effectiveOdo,
        paymentMethod: String(values.paymentMethod || 'UPI'),
        notes: values.notes ? String(values.notes) : undefined,
        receiptUrl: receiptUrl || undefined,
        metadata,
      });

      if (config.id === 'insurance' && values.expiryDate) {
        updateVehicle(activeVehicle.id, {
          insuranceProvider: String(values.insuranceCompany || ''),
          insuranceExpiry: String(values.expiryDate),
        });
      } else if (config.id === 'rto_puc' && values.documentType === 'PUC Certificate' && values.expiryDate) {
        updateVehicle(activeVehicle.id, { pucExpiry: String(values.expiryDate) });
      }
    }

    onSuccess();
  };

  const sym = currentUser.currencySymbol;
  const distUnit = currentUser.distanceUnit;

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
      {/* Category Selector */}
      <div className="flex flex-col gap-1">
        <span className="text-xs font-medium text-on-surface-variant">Expense Category</span>
        <ShadcnSelect
          value={categoryId}
          onValueChange={handleCategoryChange}
          options={applicableCategories.map((c) => ({ value: c.id, label: c.name }))}
        />
      </div>

      {/* Dynamic Fields Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {visibleFields.map((key) => {
          const baseDef = FIELD_REGISTRY[key];
          const override = config.fieldOverrides?.[key];
          const def = { ...baseDef, ...override };
          const isRequired = config.requiredFields.includes(key);
          const err = errors[key];

          let displayLabel = def.label;
          if (key === 'amount') displayLabel = `${def.label} (${sym})`;
          if (key === 'odometer') displayLabel = `${def.label} (${distUnit})`;

          if (def.type === 'checkbox') {
            return (
              <label
                key={key}
                className="flex items-center gap-2 self-end h-[34px] px-2.5 rounded-lg bg-surface-container-low border border-border cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={Boolean(values[key])}
                  onChange={(e) => setField(key, e.target.checked)}
                  className="rounded-sm bg-surface-container-lowest border-outline-variant text-primary-container"
                />
                <span className="text-xs text-on-surface truncate">{displayLabel}</span>
              </label>
            );
          }

          if (key === 'station' && (config.id === 'fuel' || config.id === 'ev_charging')) {
            const isEvCat = config.id === 'ev_charging';
            return (
              <div key={key} className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <span className="text-xs text-on-surface-variant">
                    {isEvCat ? 'Charging Network' : 'Petroleum Station'}{' '}
                    <span className="text-primary">*</span>
                  </span>
                  <ShadcnSelect
                    value={stationBrand}
                    onValueChange={setStationBrand}
                    options={getStationBrands(isEvCat)}
                  />
                </div>
                <label className="flex flex-col gap-1">
                  <span className="text-xs text-on-surface-variant">
                    Location <span className="text-primary">*</span>
                  </span>
                  <input
                    type="text"
                    required
                    value={stationLocation}
                    onChange={(e) => {
                      setStationLocation(e.target.value);
                      setErrors((prev) => {
                        if (!prev.station) return prev;
                        const copy = { ...prev };
                        delete copy.station;
                        return copy;
                      });
                    }}
                    placeholder={isEvCat ? 'e.g. T Nagar, Chennai' : 'e.g. Vadalur / Nesapakkam'}
                    className={`w-full h-[34px] rounded-lg bg-surface-container-lowest border px-3 text-xs text-on-surface focus:outline-none ${
                      err ? 'border-error' : 'border-input focus:border-primary'
                    }`}
                  />
                  {err && <span className="text-[11px] text-error">{err}</span>}
                </label>
              </div>
            );
          }

          return (
            <label
              key={key}
              className={`flex flex-col gap-1 ${key === 'notes' || key === 'title' ? 'sm:col-span-2' : ''}`}
            >
              <span className="text-xs text-on-surface-variant">
                {displayLabel} {isRequired && <span className="text-primary">*</span>}
              </span>
              {def.type === 'select' ? (
                <ShadcnSelect
                  value={String(values[key] ?? def.options?.[0] ?? '')}
                  onValueChange={(v) => setField(key, v)}
                  options={def.options || []}
                />
              ) : (
                <input
                  type={def.type}
                  step={def.step}
                  min={def.type === 'number' ? '0' : undefined}
                  value={String(values[key] ?? '')}
                  onChange={(e) => setField(key, e.target.value)}
                  placeholder={def.placeholder}
                  className={`w-full h-[34px] rounded-lg bg-surface-container-lowest border px-2.5 text-xs text-on-surface focus:outline-none ${
                    def.type === 'number' || def.type === 'date' ? 'font-mono' : ''
                  } ${err ? 'border-error' : 'border-input focus:border-primary'}`}
                />
              )}
              {err && <span className="text-[11px] text-error">{err}</span>}
            </label>
          );
        })}
      </div>

      {/* Live Auto-Calculation Badge for Fuel / EV Charging */}
      {autoRate && (
        <div className="px-3 py-2 rounded-xl bg-primary-container/10 border border-primary-container/30 text-xs text-primary flex items-center justify-between">
          <span>Auto-calculated Rate</span>
          <span className="font-mono font-semibold">
            {sym}
            {autoRate} / {config.id === 'ev_charging' ? 'kWh' : 'L'}
          </span>
        </div>
      )}

      {/* Optional Receipt Attachment */}
      {config.supportsReceipt && (
        <div className="flex items-center gap-3">
          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-container-lowest border border-outline-variant/50 text-xs cursor-pointer hover:border-primary">
            <Upload className="w-3.5 h-3.5 text-primary" />
            {receiptUrl ? 'Receipt Attached' : 'Attach Receipt / Invoice (Optional)'}
            <input type="file" accept="image/*" onChange={handleReceipt} className="hidden" />
          </label>
          {receiptUrl && (
            <button
              type="button"
              onClick={() => setReceiptUrl('')}
              className="text-xs text-outline hover:text-error"
            >
              Remove
            </button>
          )}
        </div>
      )}

      <footer className="flex items-center justify-end gap-2.5 pt-3 border-t border-outline-variant/30">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-xl bg-surface-container-high text-on-surface border border-outline-variant/60 text-sm font-medium"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          className="px-4 py-2 rounded-xl bg-primary-container text-on-primary text-sm font-semibold hover:opacity-90"
        >
          {submitLabel || (initialExpense ? 'Update Expense' : 'Save Expense')}
        </button>
      </footer>
    </form>
  );
};
