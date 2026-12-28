export const PETROL_STATION_BRANDS = [
  'Indian Oil',
  'Bharat Petroleum',
  'HP Petrol Bunk',
  'Shell',
  'Nayara Energy',
  'Jio-bp',
  'MRPL',
  'Other',
] as const;

export const EV_STATION_BRANDS = [
  'Ather Grid',
  'Tata Power EZ Charge',
  'Statiq',
  'Zeon Charging',
  'Ola Hypercharger',
  'Jio-bp pulse',
  'Home Charging',
  'Other',
] as const;

export function getStationBrands(isEV: boolean): string[] {
  return [...(isEV ? EV_STATION_BRANDS : PETROL_STATION_BRANDS)];
}

export function getDefaultStationBrand(isEV: boolean): string {
  return isEV ? EV_STATION_BRANDS[0] : PETROL_STATION_BRANDS[0];
}

const MATCH_ALIASES: Array<{ brand: string; patterns: string[] }> = [
  { brand: 'Indian Oil', patterns: ['indian oil', 'indianoil', 'iocl'] },
  { brand: 'Bharat Petroleum', patterns: ['bharath petroleum', 'bharat petroleum', 'bpcl', 'bharat'] },
  { brand: 'HP Petrol Bunk', patterns: ['hp petrol bunk', 'hp petrol', 'hindustan petroleum', 'hpcl', 'hp bunk', 'hp '] },
  { brand: 'Shell', patterns: ['shell'] },
  { brand: 'Nayara Energy', patterns: ['nayara energy', 'nayara', 'essar'] },
  { brand: 'Jio-bp', patterns: ['jio-bp', 'jiobp', 'jio bp', 'reliance'] },
  { brand: 'MRPL', patterns: ['mrpl'] },
  { brand: 'Ather Grid', patterns: ['ather grid', 'ather'] },
  { brand: 'Tata Power EZ Charge', patterns: ['tata power ez charge', 'tata power'] },
  { brand: 'Statiq', patterns: ['statiq'] },
  { brand: 'Zeon Charging', patterns: ['zeon charging', 'zeon'] },
  { brand: 'Ola Hypercharger', patterns: ['ola hypercharger', 'ola '] },
  { brand: 'Jio-bp pulse', patterns: ['jio-bp pulse'] },
  { brand: 'Home Charging', patterns: ['home charging', 'home'] },
];

/**
 * Splits a saved station string like "Bharath Petroleum Nesapakkam" or
 * "HP Petrol Bunk T Nagar Chennai" into dropdown brand + free-text location.
 */
export function parseStationName(
  raw: string,
  isEV: boolean
): { brand: string; location: string } {
  const clean = (raw || '').trim();
  const defaultBrand = getDefaultStationBrand(isEV);
  if (!clean || /^fuel station$/i.test(clean) || /^charging station$/i.test(clean)) {
    return { brand: defaultBrand, location: '' };
  }

  const lower = clean.toLowerCase();
  const allowedBrands = getStationBrands(isEV);

  for (const entry of MATCH_ALIASES) {
    if (!allowedBrands.includes(entry.brand)) continue;
    for (const pat of entry.patterns) {
      if (lower.startsWith(pat)) {
        const rest = clean.slice(pat.length).replace(/^[\s\-–,]+/, '').trim();
        return { brand: entry.brand, location: rest };
      }
    }
  }

  return { brand: 'Other', location: clean };
}

/**
 * Combines selected brand dropdown and mandatory location into a single readable name.
 */
export function composeStationName(brand: string, location: string): string {
  const cleanLoc = location.trim();
  if (!brand || brand === 'Other') return cleanLoc;
  if (!cleanLoc) return brand;
  return `${brand} ${cleanLoc}`;
}
