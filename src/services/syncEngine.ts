import type { UserDatabase } from '../types';
import {
  getCurrentFirebaseUser,
  loadFirebaseSettings,
  resolveActiveFirebaseConfig,
  restoreDatabaseWithMetaFromFirebaseStorage,
  saveFirebaseSettings,
  subscribeToCloudDatabase,
  syncDatabaseToFirebaseStorage,
} from './firebaseStorageService';
import { mergeDatabases } from '../utils/dbMerge';

export type SyncState =
  | 'local'
  | 'setting_up'
  | 'syncing'
  | 'synced'
  | 'pending'
  | 'offline'
  | 'error';

export interface SyncStatusInfo {
  state: SyncState;
  label: string;
  lastSyncedAt: string | null;
  pendingCount: number;
  autoBackupEnabled: boolean;
  connectedEmail: string | null;
}

const QUEUE_KEY_PREFIX = 'mototrack_sync_queue_';

interface PersistedQueue {
  pendingCount: number;
  lastQueuedAt: string;
  retries: number;
}

export function getSyncStateLabel(state: SyncState): string {
  switch (state) {
    case 'setting_up':
      return 'Setting up your backup';
    case 'syncing':
      return 'Syncing your data';
    case 'synced':
      return 'All data up to date';
    case 'pending':
      return 'Sync pending';
    case 'offline':
      return "You're offline. Your changes are saved.";
    case 'error':
      return "Unable to sync. We'll retry automatically.";
    case 'local':
    default:
      return 'Saved on this device';
  }
}

export function formatLastSynced(iso?: string | null): string {
  if (!iso) return 'Not backed up yet';
  const time = new Date(iso).getTime();
  if (Number.isNaN(time)) return 'Not backed up yet';
  const diffSec = Math.floor((Date.now() - time) / 1000);
  if (diffSec < 45) return 'Just now';
  if (diffSec < 3600) {
    const mins = Math.max(1, Math.floor(diffSec / 60));
    return `${mins} min${mins === 1 ? '' : 's'} ago`;
  }
  if (diffSec < 86400) {
    const hrs = Math.floor(diffSec / 3600);
    return `${hrs} hr${hrs === 1 ? '' : 's'} ago`;
  }
  return new Date(iso).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function loadQueue(userId: string): PersistedQueue {
  try {
    const raw = localStorage.getItem(QUEUE_KEY_PREFIX + userId);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedQueue>;
      return {
        pendingCount: Math.max(0, Number(parsed.pendingCount) || 0),
        lastQueuedAt: parsed.lastQueuedAt || '',
        retries: Math.max(0, Number(parsed.retries) || 0),
      };
    }
  } catch {
    // ignore corrupt queue
  }
  return { pendingCount: 0, lastQueuedAt: '', retries: 0 };
}

function saveQueue(userId: string, queue: PersistedQueue): void {
  try {
    if (queue.pendingCount <= 0 && queue.retries <= 0) {
      localStorage.removeItem(QUEUE_KEY_PREFIX + userId);
    } else {
      localStorage.setItem(QUEUE_KEY_PREFIX + userId, JSON.stringify(queue));
    }
  } catch {
    // ignore quota issues
  }
}

export function sanitizeCloudError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  if (code === 'auth/popup-closed-by-user') {
    return 'Sign-in was cancelled before finishing.';
  }
  if (code === 'auth/network-request-failed' || !navigator.onLine) {
    return "You're offline. Your changes are saved on this device.";
  }
  return "Unable to sync right now. We'll retry automatically.";
}

const BACKOFF_MS = [3000, 8000, 20000, 45000, 60000];

export interface SyncControllerCallbacks {
  getLatestDb: () => UserDatabase;
  onMergedFromCloud: (merged: UserDatabase) => void;
  onStatusChange: (status: SyncStatusInfo) => void;
}

/**
 * Reusable offline-first sync controller:
 * - Persists pending queue count in localStorage
 * - Automatically retries failed syncs with exponential backoff
 * - Flushes immediately when connectivity returns
 * - Merges bidirectional changes cleanly by record ID + tombstones
 * - Never exposes backend/Firebase jargon to the UI
 */
export class MotoTrackSyncController {
  private userId: string;
  private callbacks: SyncControllerCallbacks;
  private debounceTimer: number | null = null;
  private retryTimer: number | null = null;
  private unsubSnapshot: (() => void) | null = null;
  private inFlight = false;
  private initInFlight = false;
  private lastInitPullAt = 0;
  private destroyed = false;
  private queue: PersistedQueue;
  private state: SyncState = 'local';
  private lastSyncedAt: string | null = null;
  private connectedEmail: string | null = null;

  constructor(userId: string, callbacks: SyncControllerCallbacks) {
    this.userId = userId;
    this.callbacks = callbacks;
    this.queue = loadQueue(userId);
    const settings = loadFirebaseSettings(userId);
    this.lastSyncedAt = settings.lastSyncedAt || null;
    this.connectedEmail = settings.linkedEmail || null;
    const cfg = resolveActiveFirebaseConfig(settings);
    if (!cfg || settings.mode === 'local' || !settings.autoSync) {
      this.state = 'local';
    } else if (!navigator.onLine) {
      this.state = 'offline';
    } else if (this.queue.pendingCount > 0) {
      this.state = 'pending';
    } else if (this.lastSyncedAt) {
      this.state = 'synced';
    } else {
      this.state = 'setting_up';
    }
  }

  public getStatus(): SyncStatusInfo {
    const settings = loadFirebaseSettings(this.userId);
    return {
      state: this.state,
      label: getSyncStateLabel(this.state),
      lastSyncedAt: this.lastSyncedAt,
      pendingCount: this.queue.pendingCount,
      autoBackupEnabled: settings.mode !== 'local' && settings.autoSync,
      connectedEmail: this.connectedEmail || settings.linkedEmail || null,
    };
  }

  private emit() {
    if (this.destroyed) return;
    this.callbacks.onStatusChange(this.getStatus());
  }

  private clearTimers() {
    if (this.debounceTimer !== null) {
      window.clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    if (this.retryTimer !== null) {
      window.clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
  }

  private scheduleRetry() {
    if (this.destroyed || this.retryTimer !== null) return;
    const idx = Math.min(this.queue.retries, BACKOFF_MS.length - 1);
    const delay = BACKOFF_MS[idx];
    this.retryTimer = window.setTimeout(() => {
      this.retryTimer = null;
      if (navigator.onLine) {
        void this.flushNow();
      } else {
        this.state = 'offline';
        this.emit();
      }
    }, delay);
  }

  public async initialize(force = false) {
    if (this.destroyed || this.initInFlight) return;
    if (!force && this.unsubSnapshot && Date.now() - this.lastInitPullAt < 2000) return;
    this.emit();

    const settings = loadFirebaseSettings(this.userId);
    const cfg = resolveActiveFirebaseConfig(settings);
    if (!cfg || settings.mode === 'local' || !settings.autoSync) {
      this.state = 'local';
      this.emit();
      return;
    }

    if (!navigator.onLine) {
      this.state = 'offline';
      this.emit();
      return;
    }

    this.initInFlight = true;
    try {
      const fbUser = await getCurrentFirebaseUser(cfg);
      const uid = fbUser?.uid || settings.linkedUid;
      if (!uid || this.destroyed) {
        this.state = 'local';
        this.emit();
        return;
      }

      if (!settings.linkedUid && fbUser?.uid) {
        saveFirebaseSettings(
          this.userId,
          {
            ...settings,
            linkedUid: fbUser.uid,
            linkedEmail: fbUser.email || settings.linkedEmail,
          },
          true
        );
      }
      this.connectedEmail = fbUser?.email || settings.linkedEmail || null;

      this.state = this.lastSyncedAt ? 'syncing' : 'setting_up';
      this.emit();

      const cloud = await restoreDatabaseWithMetaFromFirebaseStorage(cfg, uid);
      if (this.destroyed) return;
      this.lastInitPullAt = Date.now();

      if (cloud && cloud.database.vehicles.length > 0) {
        await this.applyCloudPayload(cloud.database, uid);
      } else if (this.callbacks.getLatestDb().vehicles.length > 0) {
        await this.flushNow();
      } else {
        this.state = 'synced';
        this.emit();
      }

      if (!this.destroyed) {
        if (this.unsubSnapshot) this.unsubSnapshot();
        this.unsubSnapshot = await subscribeToCloudDatabase(cfg, uid, (payload) => {
          void this.applyCloudPayload(payload.database, uid);
        });
      }
    } catch {
      this.state = navigator.onLine ? 'error' : 'offline';
      this.emit();
      if (navigator.onLine) this.scheduleRetry();
    } finally {
      this.initInFlight = false;
    }
  }

  private async applyCloudPayload(cloudDb: UserDatabase, uid: string) {
    if (this.destroyed) return;
    const localDb = this.callbacks.getLatestDb();
    const { merged, changedLocal, changedCloud } = mergeDatabases(localDb, cloudDb, this.userId);

    if (changedLocal) {
      this.callbacks.onMergedFromCloud(merged);
      localStorage.setItem(`mototrack_local_updated_${this.userId}`, new Date().toISOString());
    }

    const settings = loadFirebaseSettings(this.userId);
    const cfg = resolveActiveFirebaseConfig(settings);
    if (changedCloud && cfg && settings.autoSync && merged.vehicles.length > 0) {
      try {
        const res = await syncDatabaseToFirebaseStorage(cfg, uid, merged);
        if (!this.destroyed) {
          this.lastSyncedAt = res.updatedAt;
          this.queue = { pendingCount: 0, lastQueuedAt: '', retries: 0 };
          saveQueue(this.userId, this.queue);
          saveFirebaseSettings(
            this.userId,
            { ...settings, linkedUid: uid, lastSyncedAt: res.updatedAt },
            true
          );
          this.state = 'synced';
          this.emit();
        }
      } catch {
        this.queue = {
          pendingCount: Math.max(1, this.queue.pendingCount),
          lastQueuedAt: new Date().toISOString(),
          retries: this.queue.retries + 1,
        };
        saveQueue(this.userId, this.queue);
        this.state = navigator.onLine ? 'error' : 'offline';
        this.emit();
        if (navigator.onLine) this.scheduleRetry();
      }
    } else if (!this.destroyed) {
      if (this.queue.pendingCount > 0) {
        this.queue = { pendingCount: 0, lastQueuedAt: '', retries: 0 };
        saveQueue(this.userId, this.queue);
      }
      this.state = navigator.onLine ? 'synced' : 'offline';
      this.emit();
    }
  }

  public enqueueChange() {
    if (this.destroyed) return;
    this.queue = {
      pendingCount: this.queue.pendingCount + 1,
      lastQueuedAt: new Date().toISOString(),
      retries: 0,
    };
    saveQueue(this.userId, this.queue);
    localStorage.setItem(`mototrack_local_updated_${this.userId}`, this.queue.lastQueuedAt);

    const settings = loadFirebaseSettings(this.userId);
    const cfg = resolveActiveFirebaseConfig(settings);
    if (!cfg || settings.mode === 'local' || !settings.autoSync || !settings.linkedUid) {
      this.state = 'local';
      this.emit();
      return;
    }

    if (!navigator.onLine) {
      this.state = 'offline';
      this.emit();
      return;
    }

    this.state = 'pending';
    this.emit();

    if (this.debounceTimer !== null) window.clearTimeout(this.debounceTimer);
    this.debounceTimer = window.setTimeout(() => {
      this.debounceTimer = null;
      void this.flushNow();
    }, 1200);
  }

  public async flushNow() {
    if (this.destroyed || this.inFlight) return;
    const settings = loadFirebaseSettings(this.userId);
    const cfg = resolveActiveFirebaseConfig(settings);
    if (!cfg || settings.mode === 'local' || !settings.autoSync || !settings.linkedUid) {
      this.state = 'local';
      this.emit();
      return;
    }
    if (!navigator.onLine) {
      this.state = 'offline';
      this.emit();
      return;
    }

    const latestDb = this.callbacks.getLatestDb();
    if (latestDb.vehicles.length === 0) return;

    this.inFlight = true;
    const uploadQueueMark = this.queue.lastQueuedAt;
    this.state = this.lastSyncedAt ? 'syncing' : 'setting_up';
    this.emit();

    try {
      const uid = settings.linkedUid;
      // Pull and merge with cloud before writing so a pending edit on one device
      // never overwrites newer edits made on another device.
      let payloadDb = this.callbacks.getLatestDb();
      let shouldUpload = true;
      let cloudExportedAt: string | null = null;
      try {
        const cloud = await restoreDatabaseWithMetaFromFirebaseStorage(cfg, uid);
        if (this.destroyed) return;
        if (cloud && cloud.database.vehicles.length > 0) {
          cloudExportedAt = cloud.exportedAt;
          const { merged, changedLocal, changedCloud } = mergeDatabases(
            this.callbacks.getLatestDb(),
            cloud.database,
            this.userId
          );
          if (changedLocal) {
            this.callbacks.onMergedFromCloud(merged);
            localStorage.setItem(`mototrack_local_updated_${this.userId}`, new Date().toISOString());
          }
          payloadDb = merged;
          shouldUpload = changedCloud;
        }
      } catch {
        // Proceed with local upload if cloud read fails temporarily; write error triggers retry.
      }

      if (!shouldUpload) {
        if (!this.destroyed) {
          if (this.queue.lastQueuedAt === uploadQueueMark) {
            this.queue = { pendingCount: 0, lastQueuedAt: '', retries: 0 };
            saveQueue(this.userId, this.queue);
          }
          if (cloudExportedAt) {
            this.lastSyncedAt = cloudExportedAt;
            saveFirebaseSettings(this.userId, { ...settings, lastSyncedAt: cloudExportedAt }, true);
          }
          this.state = 'synced';
          this.emit();
        }
        return;
      }

      const res = await syncDatabaseToFirebaseStorage(cfg, uid, payloadDb);
      if (!this.destroyed) {
        this.lastSyncedAt = res.updatedAt;
        const hasNewerEdits = this.queue.lastQueuedAt !== uploadQueueMark;
        if (!hasNewerEdits) {
          this.queue = { pendingCount: 0, lastQueuedAt: '', retries: 0 };
          saveQueue(this.userId, this.queue);
        }
        localStorage.setItem(`mototrack_local_updated_${this.userId}`, res.updatedAt);
        saveFirebaseSettings(this.userId, { ...settings, lastSyncedAt: res.updatedAt }, true);
        this.state = hasNewerEdits ? 'pending' : 'synced';
        this.emit();
        if (hasNewerEdits) {
          if (this.debounceTimer !== null) window.clearTimeout(this.debounceTimer);
          this.debounceTimer = window.setTimeout(() => {
            this.debounceTimer = null;
            void this.flushNow();
          }, 800);
        }
      }
    } catch {
      if (!this.destroyed) {
        this.queue = {
          pendingCount: Math.max(1, this.queue.pendingCount),
          lastQueuedAt: this.queue.lastQueuedAt || new Date().toISOString(),
          retries: this.queue.retries + 1,
        };
        saveQueue(this.userId, this.queue);
        this.state = navigator.onLine ? 'error' : 'offline';
        this.emit();
        if (navigator.onLine) this.scheduleRetry();
      }
    } finally {
      this.inFlight = false;
    }
  }

  public handleOnline() {
    if (this.destroyed) return;
    void this.initialize();
  }

  public handleOffline() {
    if (this.destroyed) return;
    const settings = loadFirebaseSettings(this.userId);
    if (settings.mode !== 'local' && settings.autoSync) {
      this.state = 'offline';
      this.emit();
    }
  }

  public destroy() {
    this.destroyed = true;
    this.clearTimers();
    if (this.unsubSnapshot) {
      this.unsubSnapshot();
      this.unsubSnapshot = null;
    }
  }
}
