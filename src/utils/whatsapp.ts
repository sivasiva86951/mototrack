import type {
  FuelRecord,
  MaintenanceRecord,
  ReminderItem,
  VehicleProfile,
} from '../types';
import { formatCurrency, formatFuelQuantity } from './calculations';

export function normalizeWhatsAppNumber(raw?: string): string {
  const digits = (raw || '').replace(/\D/g, '');
  if (!digits) return '';
  // Auto-prepend India country code (+91) for 10-digit mobile numbers
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function openWhatsAppNotification(message: string, phone?: string): void {
  const normalized = normalizeWhatsAppNumber(phone);
  const encoded = encodeURIComponent(message);
  const url = normalized
    ? `https://wa.me/${normalized}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
  window.open(url, '_blank', 'noopener,noreferrer');
}

export interface AutoWhatsAppResult {
  ok: boolean;
  configured?: boolean;
  error?: string;
}

export async function sendAutomatedWhatsApp(
  message: string,
  phone?: string
): Promise<AutoWhatsAppResult> {
  const normalized = normalizeWhatsAppNumber(phone);
  if (!normalized) {
    return { ok: false, configured: false, error: 'Add a WhatsApp number in Settings → Profile.' };
  }
  try {
    const res = await fetch('/api/whatsapp-notify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ to: normalized, message }),
    });
    const data = (await res.json().catch(() => ({}))) as AutoWhatsAppResult;
    return {
      ok: Boolean(data.ok),
      configured: data.configured,
      error: data.error,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Network error sending WhatsApp alert',
    };
  }
}

export function buildReminderWhatsAppMessage(
  vehicle: VehicleProfile,
  reminder: ReminderItem,
  distUnit = 'km'
): string {
  return [
    `*MotoTrack Reminder Alert*`,
    `Vehicle: ${vehicle.year} ${vehicle.brand} ${vehicle.model}${vehicle.registration ? ` (${vehicle.registration})` : ''}`,
    `Odometer: ${vehicle.odometer.toLocaleString('en-IN')} ${distUnit}`,
    ``,
    `*${reminder.title}*`,
    `Status: ${reminder.completed ? 'Completed' : reminder.status}`,
    `Target: ${reminder.targetLabel}`,
    `Details: ${reminder.detail}`,
  ].join('\n');
}

export function buildAllRemindersWhatsAppMessage(
  vehicle: VehicleProfile,
  reminders: ReminderItem[],
  distUnit = 'km'
): string {
  const pending = reminders.filter((r) => !r.completed);
  const lines = [
    `*MotoTrack — Vehicle Reminders Summary*`,
    `Vehicle: ${vehicle.year} ${vehicle.brand} ${vehicle.model}${vehicle.registration ? ` (${vehicle.registration})` : ''}`,
    `Current Odometer: ${vehicle.odometer.toLocaleString('en-IN')} ${distUnit}`,
    ``,
  ];
  if (pending.length === 0) {
    lines.push('All reminders are completed! Nothing pending.');
  } else {
    pending.forEach((r, i) => {
      lines.push(`${i + 1}. *${r.title}* [${r.status}]`);
      lines.push(`   ${r.targetLabel} · ${r.detail}`);
    });
  }
  return lines.join('\n');
}

export function buildFuelWhatsAppMessage(
  vehicle: VehicleProfile,
  fuel: FuelRecord,
  sym = '₹',
  distUnit = 'km'
): string {
  const isEV = vehicle.fuelType === 'Electric';
  const unit = isEV ? 'kWh' : 'L';
  const total = fuel.totalAmount ?? Math.round(fuel.quantity * fuel.pricePerUnit);
  return [
    `*MotoTrack — ${isEV ? 'Charging' : 'Fuel'} Update*`,
    `Vehicle: ${vehicle.brand} ${vehicle.model}${vehicle.registration ? ` (${vehicle.registration})` : ''}`,
    `Date: ${fuel.date}`,
    `Station: ${fuel.station}`,
    `Odometer: ${fuel.odometer.toLocaleString('en-IN')} ${distUnit}`,
    `Quantity: ${formatFuelQuantity(fuel.quantity)} ${unit} (${fuel.fullTank ? 'Full' : 'Partial'})`,
    `Rate: ${sym}${fuel.pricePerUnit.toFixed(2)}/${unit}`,
    `*Total Paid: ${formatCurrency(total, sym)}*`,
  ].join('\n');
}

export function buildMaintenanceWhatsAppMessage(
  vehicle: VehicleProfile,
  maint: MaintenanceRecord,
  sym = '₹',
  distUnit = 'km'
): string {
  const total = (maint.oilCost || 0) + maint.partsCost + (maint.otherMaterialCost || 0);
  return [
    `*MotoTrack — Service / Parts Update*`,
    `Vehicle: ${vehicle.brand} ${vehicle.model}${vehicle.registration ? ` (${vehicle.registration})` : ''}`,
    `Service: ${maint.serviceType}`,
    `Date: ${maint.date}`,
    `Odometer: ${maint.odometer.toLocaleString('en-IN')} ${distUnit}`,
    `Center: ${maint.serviceCenter}`,
    `Labour: FREE (${formatCurrency(0, sym)})`,
    `*Parts / Material Cost: ${formatCurrency(total, sym)}*`,
  ].join('\n');
}
