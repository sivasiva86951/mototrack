import type { VehicleType } from '../types';

export type DynamicFieldKey =
  | 'date'
  | 'title'
  | 'amount'
  | 'odometer'
  | 'paymentMethod'
  | 'notes'
  | 'receipt'
  // Vehicle purchase
  | 'brand'
  | 'model'
  | 'registration'
  | 'dealer'
  | 'downPayment'
  | 'loanInfo'
  | 'registrationCharges'
  | 'insuranceCharges'
  // Fuel / EV Charging
  | 'quantity'
  | 'pricePerUnit'
  | 'station'
  | 'fullTank'
  | 'chargingType'
  | 'batteryBefore'
  | 'batteryAfter'
  // Helmet / Accessories / Parts
  | 'size'
  | 'shop'
  | 'warranty'
  | 'warrantyExpiry'
  | 'itemModel'
  // Maintenance / Engine Oil
  | 'serviceType'
  | 'serviceCenter'
  | 'partsCost'
  | 'labourCost'
  | 'nextServiceDate'
  | 'nextServiceKm'
  | 'oilType'
  | 'nextInterval'
  // Insurance
  | 'insuranceCompany'
  | 'policyType'
  | 'policyStartDate'
  | 'expiryDate'
  | 'policyNumber'
  | 'insuranceProvider'
  | 'vehicleIdv'
  // Registration / RTO / PUC
  | 'documentType'
  | 'rtoProvider'
  | 'documentNumber'
  // Parking / Toll / Washing / Fines
  | 'expenseSubtype'
  | 'location'
  // EMI / Loan
  | 'loanProvider'
  | 'loanAmount'
  | 'principalComponent'
  | 'interestComponent'
  | 'outstandingAmount'
  | 'loanTenure';

export interface FieldDef {
  key: DynamicFieldKey;
  label: string;
  type: 'text' | 'number' | 'date' | 'select' | 'checkbox' | 'textarea';
  placeholder?: string;
  options?: string[];
  step?: string;
}

export interface CategoryConfig {
  id: string;
  name: string;
  requiredFields: DynamicFieldKey[];
  optionalFields: DynamicFieldKey[];
  hiddenFields: DynamicFieldKey[];
  applicableVehicleTypes: VehicleType[] | 'all';
  supportsReceipt: boolean;
  defaultValues?: Record<string, string | number | boolean>;
  fieldOverrides?: Partial<Record<DynamicFieldKey, Partial<FieldDef>>>;
}

export const FIELD_REGISTRY: Record<DynamicFieldKey, FieldDef> = {
  date: { key: 'date', label: 'Date', type: 'date' },
  title: { key: 'title', label: 'Title / Description', type: 'text', placeholder: 'Enter details' },
  amount: { key: 'amount', label: 'Amount', type: 'number', placeholder: '0', step: '0.01' },
  odometer: { key: 'odometer', label: 'Odometer Reading', type: 'number', placeholder: 'e.g. 4820' },
  paymentMethod: {
    key: 'paymentMethod',
    label: 'Payment Method',
    type: 'select',
    options: ['UPI', 'Credit Card', 'Debit Card', 'Cash', 'Net Banking'],
  },
  notes: { key: 'notes', label: 'Notes', type: 'text', placeholder: 'Optional notes' },
  receipt: { key: 'receipt', label: 'Receipt / Invoice', type: 'text' },

  brand: { key: 'brand', label: 'Manufacturer / Brand', type: 'text', placeholder: 'e.g. Honda / Motul' },
  model: { key: 'model', label: 'Vehicle Model', type: 'text', placeholder: 'e.g. City / NS200' },
  registration: { key: 'registration', label: 'Registration Number', type: 'text', placeholder: 'TN 31 DX 4152' },
  dealer: { key: 'dealer', label: 'Dealer', type: 'text', placeholder: 'Dealership name' },
  downPayment: { key: 'downPayment', label: 'Down Payment', type: 'number', placeholder: '0' },
  loanInfo: { key: 'loanInfo', label: 'Loan Information', type: 'text', placeholder: 'Bank / tenure' },
  registrationCharges: { key: 'registrationCharges', label: 'Registration Charges', type: 'number', placeholder: '0' },
  insuranceCharges: { key: 'insuranceCharges', label: 'Insurance Charges', type: 'number', placeholder: '0' },

  quantity: { key: 'quantity', label: 'Quantity (Litres)', type: 'number', placeholder: '10.5', step: '0.01' },
  pricePerUnit: { key: 'pricePerUnit', label: 'Price per Unit (Auto)', type: 'number', placeholder: '0', step: '0.01' },
  station: { key: 'station', label: 'Fuel Station', type: 'text', placeholder: 'e.g. IndianOil / Shell' },
  fullTank: { key: 'fullTank', label: 'Full Tank Refill', type: 'checkbox' },
  chargingType: {
    key: 'chargingType',
    label: 'Charging Type',
    type: 'select',
    options: ['Home AC', 'Fast DC', 'Public AC'],
  },
  batteryBefore: { key: 'batteryBefore', label: 'Battery Before (%)', type: 'number', placeholder: '20' },
  batteryAfter: { key: 'batteryAfter', label: 'Battery After (%)', type: 'number', placeholder: '90' },

  size: { key: 'size', label: 'Size', type: 'select', options: ['XS', 'S', 'M', 'L', 'XL', 'XXL'] },
  shop: { key: 'shop', label: 'Shop / Store', type: 'text', placeholder: 'Store name' },
  warranty: { key: 'warranty', label: 'Warranty (in yr)', type: 'number', placeholder: 'e.g. 1' },
  warrantyExpiry: { key: 'warrantyExpiry', label: 'Warranty Expiry', type: 'date' },
  itemModel: { key: 'itemModel', label: 'Model', type: 'text', placeholder: 'Model name' },

  serviceType: {
    key: 'serviceType',
    label: 'Service Type',
    type: 'select',
    options: [
      'Periodic Service',
      'First Service',
      'Second Service',
      'Third Service',
      'General Inspection',
      'Brake Service',
      'Clutch Service',
      'Chain & Sprocket',
    ],
  },
  serviceCenter: { key: 'serviceCenter', label: 'Service Center / Workshop', type: 'text', placeholder: 'Workshop name' },
  partsCost: { key: 'partsCost', label: 'Spare Parts Cost', type: 'number', placeholder: '0' },
  labourCost: { key: 'labourCost', label: 'Labour Cost', type: 'number', placeholder: '0' },
  nextServiceDate: { key: 'nextServiceDate', label: 'Next Service Date', type: 'date' },
  nextServiceKm: { key: 'nextServiceKm', label: 'Next Service Odometer', type: 'number', placeholder: 'e.g. 10000' },
  oilType: { key: 'oilType', label: 'Oil Type / Grade', type: 'text', placeholder: 'e.g. 10W40 Fully Synthetic' },
  nextInterval: { key: 'nextInterval', label: 'Next Replacement Interval (km)', type: 'number', placeholder: '3000' },

  insuranceCompany: { key: 'insuranceCompany', label: 'Insurance Company', type: 'text', placeholder: 'e.g. HDFC Ergo / ICICI' },
  policyType: {
    key: 'policyType',
    label: 'Policy Type',
    type: 'select',
    options: ['Comprehensive', 'Zero Depreciation', 'Third Party', 'Own Damage'],
  },
  policyStartDate: { key: 'policyStartDate', label: 'Policy Start Date', type: 'date' },
  expiryDate: { key: 'expiryDate', label: 'Expiry / Validity Date', type: 'date' },
  policyNumber: { key: 'policyNumber', label: 'Policy Number', type: 'text', placeholder: 'Policy #12345' },
  insuranceProvider: { key: 'insuranceProvider', label: 'Agent / Provider', type: 'text', placeholder: 'Broker / Portal' },
  vehicleIdv: { key: 'vehicleIdv', label: 'Vehicle IDV', type: 'number', placeholder: '0' },

  documentType: {
    key: 'documentType',
    label: 'Document Type',
    type: 'select',
    options: ['Registration / RC', 'PUC Certificate', 'Road Tax', 'Fitness Certificate', 'Permit'],
  },
  rtoProvider: { key: 'rtoProvider', label: 'RTO / Service Provider', type: 'text', placeholder: 'e.g. TN-31 RTO' },
  documentNumber: { key: 'documentNumber', label: 'Document Number', type: 'text', placeholder: 'Doc number' },

  expenseSubtype: {
    key: 'expenseSubtype',
    label: 'Expense Type',
    type: 'select',
    options: ['Parking', 'Toll / FASTag', 'Washing & Detailing', 'Traffic Fine'],
  },
  location: { key: 'location', label: 'Location', type: 'text', placeholder: 'e.g. Highway Plaza' },

  loanProvider: { key: 'loanProvider', label: 'Loan Provider / Bank', type: 'text', placeholder: 'e.g. HDFC / SBI' },
  loanAmount: { key: 'loanAmount', label: 'Total Loan Amount', type: 'number', placeholder: '0' },
  principalComponent: { key: 'principalComponent', label: 'Principal Component', type: 'number', placeholder: '0' },
  interestComponent: { key: 'interestComponent', label: 'Interest Component', type: 'number', placeholder: '0' },
  outstandingAmount: { key: 'outstandingAmount', label: 'Outstanding Loan Amount', type: 'number', placeholder: '0' },
  loanTenure: { key: 'loanTenure', label: 'Loan Tenure (Months)', type: 'number', placeholder: '24' },
};

export const CATEGORY_CONFIGS: CategoryConfig[] = [
  {
    id: 'fuel',
    name: 'Fuel / Petrol / Diesel',
    requiredFields: ['date', 'quantity', 'amount', 'odometer'],
    optionalFields: ['station', 'fullTank', 'paymentMethod', 'notes'],
    hiddenFields: ['title', 'brand', 'size', 'insuranceCompany'],
    applicableVehicleTypes: ['motorcycle', 'scooter', 'car', 'suv', 'commercial', 'truck', 'other'],
    supportsReceipt: true,
    defaultValues: { fullTank: true },
    fieldOverrides: {
      date: { label: 'Fuel Date' },
      amount: { label: 'Total Amount' },
    },
  },
  {
    id: 'ev_charging',
    name: 'EV Charging',
    requiredFields: ['date', 'quantity', 'amount', 'odometer'],
    optionalFields: ['station', 'chargingType', 'batteryBefore', 'batteryAfter', 'fullTank', 'paymentMethod', 'notes'],
    hiddenFields: ['title', 'brand', 'size'],
    applicableVehicleTypes: ['ev', 'car', 'suv', 'scooter', 'motorcycle', 'commercial', 'other'],
    supportsReceipt: true,
    defaultValues: { fullTank: true, chargingType: 'Fast DC' },
    fieldOverrides: {
      date: { label: 'Charging Date' },
      quantity: { label: 'Energy Consumed (kWh)', placeholder: '12.5' },
      amount: { label: 'Total Charging Cost' },
      station: { label: 'Charging Station', placeholder: 'e.g. Tata Power / Ather Grid' },
      fullTank: { label: 'Full Charge (100%)' },
    },
  },
  {
    id: 'maintenance',
    name: 'Maintenance / Periodic Service',
    requiredFields: ['date', 'serviceType', 'amount'],
    optionalFields: ['odometer', 'serviceCenter', 'partsCost', 'labourCost', 'nextServiceDate', 'nextServiceKm', 'paymentMethod', 'notes'],
    hiddenFields: ['quantity', 'size', 'insuranceCompany'],
    applicableVehicleTypes: 'all',
    supportsReceipt: true,
    fieldOverrides: {
      date: { label: 'Service Date' },
      amount: { label: 'Total Service Amount' },
    },
  },
  {
    id: 'engine_oil',
    name: 'Engine Oil',
    requiredFields: ['date', 'oilType', 'amount'],
    optionalFields: ['brand', 'quantity', 'odometer', 'nextInterval', 'serviceCenter', 'paymentMethod', 'notes'],
    hiddenFields: ['size', 'insuranceCompany'],
    applicableVehicleTypes: ['motorcycle', 'scooter', 'car', 'suv', 'commercial', 'truck', 'other'],
    supportsReceipt: true,
    fieldOverrides: {
      date: { label: 'Replacement Date' },
      amount: { label: 'Total Cost' },
      quantity: { label: 'Oil Quantity (L)', placeholder: '1.2' },
      serviceCenter: { label: 'Workshop' },
    },
  },
  {
    id: 'spare_parts',
    name: 'Spare Parts / Repairs',
    requiredFields: ['date', 'title', 'amount'],
    optionalFields: ['brand', 'serviceCenter', 'odometer', 'warranty', 'paymentMethod', 'notes'],
    hiddenFields: ['quantity', 'size', 'insuranceCompany'],
    applicableVehicleTypes: 'all',
    supportsReceipt: true,
    fieldOverrides: {
      date: { label: 'Purchase / Repair Date' },
      title: { label: 'Part or Repair Description', placeholder: 'e.g. Brake Pads / Clutch Plate' },
      serviceCenter: { label: 'Workshop' },
    },
  },
  {
    id: 'helmet',
    name: 'Helmet',
    requiredFields: ['date', 'title', 'amount'],
    optionalFields: ['brand', 'size', 'shop', 'warrantyExpiry', 'paymentMethod', 'notes'],
    hiddenFields: ['odometer', 'quantity', 'fullTank', 'serviceType'],
    applicableVehicleTypes: ['motorcycle', 'scooter', 'ev', 'other'],
    supportsReceipt: true,
    fieldOverrides: {
      date: { label: 'Purchase Date' },
      title: { label: 'Helmet Name / Model', placeholder: 'e.g. Axor Apex / MT Thunder' },
    },
  },
  {
    id: 'accessories',
    name: 'Accessories & Riding Gear',
    requiredFields: ['title', 'date', 'amount'],
    optionalFields: ['brand', 'itemModel', 'warranty', 'shop', 'paymentMethod', 'notes'],
    hiddenFields: ['odometer', 'quantity', 'fullTank'],
    applicableVehicleTypes: 'all',
    supportsReceipt: true,
    fieldOverrides: {
      title: { label: 'Item Name', placeholder: 'e.g. Gloves, Jacket, Crash Guard, PPF' },
      date: { label: 'Purchase Date' },
    },
  },
  {
    id: 'insurance',
    name: 'Insurance',
    requiredFields: ['insuranceCompany', 'policyType', 'amount', 'policyStartDate', 'expiryDate'],
    optionalFields: ['policyNumber', 'insuranceProvider', 'vehicleIdv', 'paymentMethod', 'notes'],
    hiddenFields: ['odometer', 'quantity', 'fullTank', 'title'],
    applicableVehicleTypes: 'all',
    supportsReceipt: true,
    fieldOverrides: {
      amount: { label: 'Premium Amount' },
    },
  },
  {
    id: 'rto_puc',
    name: 'Registration / RTO / PUC',
    requiredFields: ['documentType', 'date', 'amount'],
    optionalFields: ['expiryDate', 'rtoProvider', 'documentNumber', 'paymentMethod', 'notes'],
    hiddenFields: ['odometer', 'quantity', 'fullTank', 'title'],
    applicableVehicleTypes: 'all',
    supportsReceipt: true,
    fieldOverrides: {
      date: { label: 'Payment Date' },
    },
  },
  {
    id: 'parking_toll_fines',
    name: 'Parking / Toll / Washing / Fines',
    requiredFields: ['date', 'amount', 'expenseSubtype'],
    optionalFields: ['location', 'odometer', 'paymentMethod', 'notes'],
    hiddenFields: ['quantity', 'fullTank', 'title'],
    applicableVehicleTypes: 'all',
    supportsReceipt: true,
  },
  {
    id: 'emi_loan',
    name: 'EMI / Loan',
    requiredFields: ['loanProvider', 'loanAmount', 'amount', 'date'],
    optionalFields: ['principalComponent', 'interestComponent', 'outstandingAmount', 'loanTenure', 'paymentMethod', 'notes'],
    hiddenFields: ['odometer', 'quantity', 'fullTank', 'title'],
    applicableVehicleTypes: 'all',
    supportsReceipt: false,
    fieldOverrides: {
      amount: { label: 'EMI Amount' },
      date: { label: 'Payment Date' },
    },
  },
  {
    id: 'vehicle_purchase',
    name: 'Vehicle Purchase',
    requiredFields: ['date', 'brand', 'model', 'amount'],
    optionalFields: ['registration', 'dealer', 'downPayment', 'loanInfo', 'registrationCharges', 'insuranceCharges', 'paymentMethod', 'notes'],
    hiddenFields: ['odometer', 'quantity', 'fullTank', 'title'],
    applicableVehicleTypes: 'all',
    supportsReceipt: true,
    fieldOverrides: {
      date: { label: 'Purchase Date' },
      amount: { label: 'Purchase Amount' },
    },
  },
  {
    id: 'other',
    name: 'Other Expenses',
    requiredFields: ['date', 'title', 'amount'],
    optionalFields: ['paymentMethod', 'notes'],
    hiddenFields: ['quantity', 'fullTank'],
    applicableVehicleTypes: 'all',
    supportsReceipt: true,
  },
];

export function getCategoryConfigByIdOrName(idOrName: string): CategoryConfig {
  return (
    CATEGORY_CONFIGS.find((c) => c.id === idOrName || c.name === idOrName) ||
    CATEGORY_CONFIGS.find((c) => c.id === 'other')!
  );
}
