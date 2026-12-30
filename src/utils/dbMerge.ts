import type { AuditLogEntry, UserDatabase } from '../types';

type EntityWithId = {
  id: string;
  userId?: string;
  createdAt?: string;
  updatedAt?: string;
  timestamp?: string;
  imageUrl?: string;
  meterImage?: string;
  receiptUrl?: string;
  fileDataUrl?: string;
};

const MEDIA_KEYS = ['imageUrl', 'meterImage', 'receiptUrl', 'fileDataUrl'] as const;
const MEDIA_KEY_SET = new Set<string>(MEDIA_KEYS);

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => canonicalize(item));
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      const val = (value as Record<string, unknown>)[key];
      if (val !== undefined) {
        out[key] = canonicalize(val);
      }
    }
    return out;
  }
  return value;
}

function canonicalStringify(value: unknown): string {
  return JSON.stringify(canonicalize(value));
}

function areNonMediaFieldsEqual(a: EntityWithId, b: EntityWithId): boolean {
  const strip = (item: EntityWithId) => {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(item)) {
      if (key === 'userId' || MEDIA_KEY_SET.has(key) || val === undefined) continue;
      out[key] = val;
    }
    return out;
  };
  return canonicalStringify(strip(a)) === canonicalStringify(strip(b));
}

function mergePreservingMedia<T extends EntityWithId>(
  primary: T,
  secondary: T,
  userId: string
): T {
  const merged: T = { ...primary, userId };
  for (const key of MEDIA_KEYS) {
    const val = primary[key] || secondary[key];
    if (val !== undefined) {
      merged[key] = val;
    }
  }
  return merged;
}

function buildAuditMaxMap(auditLogs: AuditLogEntry[] | undefined): Record<string, string> {
  const maxById: Record<string, string> = {};
  if (!Array.isArray(auditLogs)) return maxById;
  for (const entry of auditLogs) {
    if (!entry?.recordId || !entry.timestamp) continue;
    if (!maxById[entry.recordId] || entry.timestamp > maxById[entry.recordId]) {
      maxById[entry.recordId] = entry.timestamp;
    }
  }
  return maxById;
}

function buildLatestUpdatedAuditMap(
  auditLogs: AuditLogEntry[]
): Map<string, AuditLogEntry> {
  const map = new Map<string, AuditLogEntry>();
  for (const entry of auditLogs) {
    if (!entry?.recordId || entry.action !== 'Updated' || !entry.updatedValue) continue;
    const prev = map.get(entry.recordId);
    if (!prev || (entry.timestamp || '') > (prev.timestamp || '')) {
      map.set(entry.recordId, entry);
    }
  }
  return map;
}

function pickAuditTieWinner(
  l: EntityWithId,
  c: EntityWithId,
  latestAudit: AuditLogEntry | undefined
): 'local' | 'cloud' | null {
  if (!latestAudit?.updatedValue) return null;
  const lRec = l as unknown as Record<string, unknown>;
  const cRec = c as unknown as Record<string, unknown>;
  let lMatches = 0;
  let cMatches = 0;
  for (const [key, targetVal] of Object.entries(latestAudit.updatedValue)) {
    const lJson = canonicalStringify(lRec[key]);
    const cJson = canonicalStringify(cRec[key]);
    if (lJson === cJson) continue;
    const targetJson = canonicalStringify(targetVal);
    if (lJson === targetJson) lMatches += 1;
    if (cJson === targetJson) cMatches += 1;
  }
  if (lMatches > cMatches) return 'local';
  if (cMatches > lMatches) return 'cloud';
  return null;
}

function getEffectiveTimestamp(
  item: EntityWithId,
  auditMax?: Record<string, string>
): string {
  const direct = item.updatedAt || '';
  const audited = auditMax?.[item.id] || '';
  const bestEdit = direct > audited ? direct : audited;
  return bestEdit || item.timestamp || item.createdAt || '';
}

function mergeArrayById<T extends EntityWithId>(
  localArr: T[] | undefined,
  cloudArr: T[] | undefined,
  deletedIds: Record<string, string>,
  userId: string,
  localAuditMax?: Record<string, string>,
  cloudAuditMax?: Record<string, string>,
  latestUpdatedAudit?: Map<string, AuditLogEntry>
): { merged: T[]; changedLocal: boolean; changedCloud: boolean } {
  const local = Array.isArray(localArr) ? localArr : [];
  const cloud = Array.isArray(cloudArr) ? cloudArr : [];
  const map = new Map<string, T>();
  const localMap = new Map<string, T>();
  const cloudMap = new Map<string, T>();

  for (const item of local) {
    if (!item?.id) continue;
    localMap.set(item.id, item);
  }
  for (const item of cloud) {
    if (!item?.id) continue;
    cloudMap.set(item.id, item);
  }

  let changedLocal = false;
  let changedCloud = false;

  const allIds = new Set<string>([...localMap.keys(), ...cloudMap.keys()]);

  for (const id of allIds) {
    const l = localMap.get(id);
    const c = cloudMap.get(id);
    const deletedAt = deletedIds[id];

    if (deletedAt) {
      const lTs = l ? getEffectiveTimestamp(l, localAuditMax) : '';
      const cTs = c ? getEffectiveTimestamp(c, cloudAuditMax) : '';
      const latestTs = cTs > lTs ? cTs : lTs;
      if (latestTs <= deletedAt) {
        if (l) changedLocal = true;
        if (c) changedCloud = true;
        continue;
      }
    }

    if (l && !c) {
      map.set(id, { ...l, userId });
      changedCloud = true;
    } else if (!l && c) {
      map.set(id, { ...c, userId });
      changedLocal = true;
    } else if (l && c) {
      const lTime = getEffectiveTimestamp(l, localAuditMax);
      const cTime = getEffectiveTimestamp(c, cloudAuditMax);
      if (cTime > lTime) {
        map.set(id, mergePreservingMedia(c, l, userId));
        changedLocal = true;
      } else if (lTime > cTime) {
        map.set(id, mergePreservingMedia(l, c, userId));
        changedCloud = true;
      } else if (areNonMediaFieldsEqual(l, c)) {
        // Identical non-media state: keep local media without triggering cloud echo
        map.set(id, mergePreservingMedia(l, c, userId));
      } else {
        // Historical tie with diverged non-media fields: resolve via latest audit updatedValue,
        // otherwise converge deterministically to the cloud copy so all devices match.
        const auditWinner = pickAuditTieWinner(l, c, latestUpdatedAudit?.get(id));
        if (auditWinner === 'local') {
          map.set(id, mergePreservingMedia(l, c, userId));
          changedCloud = true;
        } else {
          map.set(id, mergePreservingMedia(c, l, userId));
          changedLocal = true;
        }
      }
    }
  }

  return { merged: Array.from(map.values()), changedLocal, changedCloud };
}

export function mergeDatabases(
  local: UserDatabase,
  cloud: UserDatabase,
  userId: string
): { merged: UserDatabase; changedLocal: boolean; changedCloud: boolean } {
  const deletedIds: Record<string, string> = {};
  const lDel = local.deletedIds || {};
  const cDel = cloud.deletedIds || {};
  let changedLocal = false;
  let changedCloud = false;

  for (const id of new Set([...Object.keys(lDel), ...Object.keys(cDel)])) {
    const lv = lDel[id];
    const cv = cDel[id];
    if (lv && !cv) {
      deletedIds[id] = lv;
      changedCloud = true;
    } else if (!lv && cv) {
      deletedIds[id] = cv;
      changedLocal = true;
    } else if (lv && cv) {
      deletedIds[id] = cv > lv ? cv : lv;
      if (cv > lv) changedLocal = true;
      if (lv > cv) changedCloud = true;
    }
  }

  const localAuditMax = buildAuditMaxMap(local.auditLogs);
  const cloudAuditMax = buildAuditMaxMap(cloud.auditLogs);
  const auditLogs = mergeArrayById(local.auditLogs, cloud.auditLogs, {}, userId);
  const latestUpdatedAudit = buildLatestUpdatedAuditMap(auditLogs.merged);

  const vehicles = mergeArrayById(local.vehicles, cloud.vehicles, deletedIds, userId, localAuditMax, cloudAuditMax, latestUpdatedAudit);
  const vehicleDocuments = mergeArrayById(local.vehicleDocuments, cloud.vehicleDocuments, deletedIds, userId, localAuditMax, cloudAuditMax, latestUpdatedAudit);
  const vaultDocuments = mergeArrayById(local.vaultDocuments, cloud.vaultDocuments, deletedIds, userId, localAuditMax, cloudAuditMax, latestUpdatedAudit);
  const documentJobs = mergeArrayById(local.documentJobs, cloud.documentJobs, deletedIds, userId, localAuditMax, cloudAuditMax, latestUpdatedAudit);
  const extractedSpecs = mergeArrayById(local.extractedSpecs, cloud.extractedSpecs, deletedIds, userId, localAuditMax, cloudAuditMax, latestUpdatedAudit);
  const scheduleHistory = mergeArrayById(local.scheduleHistory, cloud.scheduleHistory, deletedIds, userId, localAuditMax, cloudAuditMax, latestUpdatedAudit);
  const expenses = mergeArrayById(local.expenses, cloud.expenses, deletedIds, userId, localAuditMax, cloudAuditMax, latestUpdatedAudit);
  const fuelLogs = mergeArrayById(local.fuelLogs, cloud.fuelLogs, deletedIds, userId, localAuditMax, cloudAuditMax, latestUpdatedAudit);
  const odometerLogs = mergeArrayById(local.odometerLogs, cloud.odometerLogs, deletedIds, userId, localAuditMax, cloudAuditMax, latestUpdatedAudit);
  const maintenanceLogs = mergeArrayById(local.maintenanceLogs, cloud.maintenanceLogs, deletedIds, userId, localAuditMax, cloudAuditMax, latestUpdatedAudit);
  const accessories = mergeArrayById(local.accessories, cloud.accessories, deletedIds, userId, localAuditMax, cloudAuditMax, latestUpdatedAudit);
  const customEvents = mergeArrayById(local.customEvents, cloud.customEvents, deletedIds, userId, localAuditMax, cloudAuditMax, latestUpdatedAudit);
  const customReminders = mergeArrayById(local.customReminders, cloud.customReminders, deletedIds, userId, localAuditMax, cloudAuditMax, latestUpdatedAudit);

  const anyLocal =
    changedLocal ||
    vehicles.changedLocal ||
    vehicleDocuments.changedLocal ||
    vaultDocuments.changedLocal ||
    documentJobs.changedLocal ||
    extractedSpecs.changedLocal ||
    scheduleHistory.changedLocal ||
    expenses.changedLocal ||
    fuelLogs.changedLocal ||
    odometerLogs.changedLocal ||
    maintenanceLogs.changedLocal ||
    accessories.changedLocal ||
    customEvents.changedLocal ||
    customReminders.changedLocal ||
    auditLogs.changedLocal;

  const anyCloud =
    changedCloud ||
    vehicles.changedCloud ||
    vehicleDocuments.changedCloud ||
    vaultDocuments.changedCloud ||
    documentJobs.changedCloud ||
    extractedSpecs.changedCloud ||
    scheduleHistory.changedCloud ||
    expenses.changedCloud ||
    fuelLogs.changedCloud ||
    odometerLogs.changedCloud ||
    maintenanceLogs.changedCloud ||
    accessories.changedCloud ||
    customEvents.changedCloud ||
    customReminders.changedCloud ||
    auditLogs.changedCloud;

  return {
    merged: {
      vehicles: vehicles.merged,
      vehicleDocuments: vehicleDocuments.merged,
      vaultDocuments: vaultDocuments.merged,
      documentJobs: documentJobs.merged,
      extractedSpecs: extractedSpecs.merged,
      scheduleHistory: scheduleHistory.merged,
      expenses: expenses.merged,
      fuelLogs: fuelLogs.merged,
      odometerLogs: odometerLogs.merged,
      maintenanceLogs: maintenanceLogs.merged,
      accessories: accessories.merged,
      customEvents: customEvents.merged,
      customReminders: customReminders.merged,
      auditLogs: auditLogs.merged.sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || '')),
      deletedIds,
    },
    changedLocal: anyLocal,
    changedCloud: anyCloud,
  };
}
