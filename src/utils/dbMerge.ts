import type { UserDatabase } from '../types';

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

function getItemTimestamp(item: EntityWithId): string {
  return item.updatedAt || item.timestamp || item.createdAt || '';
}

function mergeArrayById<T extends EntityWithId>(
  localArr: T[] | undefined,
  cloudArr: T[] | undefined,
  deletedIds: Record<string, string>,
  userId: string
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
      const latestItem =
        l && c ? (getItemTimestamp(c) > getItemTimestamp(l) ? c : l) : l || c;
      if (latestItem && getItemTimestamp(latestItem) <= deletedAt) {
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
      const lTime = getItemTimestamp(l);
      const cTime = getItemTimestamp(c);
      if (cTime > lTime) {
        const winner: T = {
          ...c,
          userId,
          imageUrl: c.imageUrl || l.imageUrl,
          meterImage: c.meterImage || l.meterImage,
          receiptUrl: c.receiptUrl || l.receiptUrl,
          fileDataUrl: c.fileDataUrl || l.fileDataUrl,
        };
        map.set(id, winner);
        changedLocal = true;
      } else if (lTime > cTime) {
        map.set(id, { ...l, userId });
        changedCloud = true;
      } else {
        // Same timestamp — preserve local media if cloud stripped it for 1MB limit
        const mergedItem: T = {
          ...c,
          ...l,
          userId,
          imageUrl: l.imageUrl || c.imageUrl,
          meterImage: l.meterImage || c.meterImage,
          receiptUrl: l.receiptUrl || c.receiptUrl,
          fileDataUrl: l.fileDataUrl || c.fileDataUrl,
        };
        map.set(id, mergedItem);
        if (JSON.stringify(l) !== JSON.stringify(c)) {
          // Only mark changedLocal if cloud actually had non-media data missing locally
          const lKeys = Object.keys(l).length;
          const cKeys = Object.keys(c).length;
          if (cKeys > lKeys) changedLocal = true;
          if (lKeys > cKeys) changedCloud = true;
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

  const vehicles = mergeArrayById(local.vehicles, cloud.vehicles, deletedIds, userId);
  const vehicleDocuments = mergeArrayById(local.vehicleDocuments, cloud.vehicleDocuments, deletedIds, userId);
  const vaultDocuments = mergeArrayById(local.vaultDocuments, cloud.vaultDocuments, deletedIds, userId);
  const documentJobs = mergeArrayById(local.documentJobs, cloud.documentJobs, deletedIds, userId);
  const extractedSpecs = mergeArrayById(local.extractedSpecs, cloud.extractedSpecs, deletedIds, userId);
  const scheduleHistory = mergeArrayById(local.scheduleHistory, cloud.scheduleHistory, deletedIds, userId);
  const expenses = mergeArrayById(local.expenses, cloud.expenses, deletedIds, userId);
  const fuelLogs = mergeArrayById(local.fuelLogs, cloud.fuelLogs, deletedIds, userId);
  const odometerLogs = mergeArrayById(local.odometerLogs, cloud.odometerLogs, deletedIds, userId);
  const maintenanceLogs = mergeArrayById(local.maintenanceLogs, cloud.maintenanceLogs, deletedIds, userId);
  const accessories = mergeArrayById(local.accessories, cloud.accessories, deletedIds, userId);
  const customEvents = mergeArrayById(local.customEvents, cloud.customEvents, deletedIds, userId);
  const customReminders = mergeArrayById(local.customReminders, cloud.customReminders, deletedIds, userId);
  const auditLogs = mergeArrayById(local.auditLogs, cloud.auditLogs, {}, userId);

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
