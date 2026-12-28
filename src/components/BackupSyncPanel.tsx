import React, { useState } from 'react';
import { toast } from 'sonner';
import {
  CheckCircle2,
  Cloud,
  CloudDownload,
  CloudOff,
  Loader2,
  LogOut,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { Switch } from './ui/switch';
import {
  connectFirebaseWithGoogle,
  disconnectFirebase,
  getDefaultFirebaseConfig,
  loadFirebaseSettings,
  resolveActiveFirebaseConfig,
  restoreDatabaseFromFirebaseStorage,
  saveFirebaseSettings,
} from '../services/firebaseStorageService';
import { formatLastSynced, sanitizeCloudError } from '../services/syncEngine';
import { useActiveVehicle } from '../store/MotoTrackContext';

/**
 * Privacy-first Backup & Sync settings panel.
 * Keeps cloud backup seamless & automatic without exposing technical backend details.
 */
export const BackupSyncPanel: React.FC = () => {
  const { currentUser, db, syncStatus, triggerSyncNow, importStateJson } = useActiveVehicle();
  const [settings, setSettings] = useState(() => loadFirebaseSettings(currentUser.id));
  const [busy, setBusy] = useState<string | null>(null);

  const hasCloudService = Boolean(
    resolveActiveFirebaseConfig(settings) || getDefaultFirebaseConfig()
  );
  const isConnected = Boolean(settings.linkedUid && settings.mode !== 'local');

  const handleToggleAutoBackup = (enabled: boolean) => {
    const nextMode = enabled
      ? settings.byoConfig
        ? 'byo'
        : getDefaultFirebaseConfig()
          ? 'default'
          : 'local'
      : 'local';
    const next = { ...settings, mode: nextMode as typeof settings.mode, autoSync: enabled };
    setSettings(next);
    saveFirebaseSettings(currentUser.id, next);
    toast.success(enabled ? 'Automatic cloud backup enabled' : 'Data will stay on this device');
  };

  const handleConnectGoogle = async () => {
    const cfg = resolveActiveFirebaseConfig(settings) || getDefaultFirebaseConfig();
    if (!cfg) {
      toast.error('Cloud backup is not available right now.');
      return;
    }
    setBusy('connect');
    try {
      const account = await connectFirebaseWithGoogle(cfg, currentUser.email);
      const next = {
        ...settings,
        mode: (settings.byoConfig ? 'byo' : 'default') as typeof settings.mode,
        autoSync: true,
        linkedUid: account.uid,
        linkedEmail: account.email,
      };
      setSettings(next);
      saveFirebaseSettings(currentUser.id, next);
      toast.success('Account connected. Your backup is syncing automatically.');
    } catch (err) {
      toast.error(sanitizeCloudError(err));
    } finally {
      setBusy(null);
    }
  };

  const handleDisconnect = async () => {
    const cfg = resolveActiveFirebaseConfig(settings) || getDefaultFirebaseConfig();
    setBusy('disconnect');
    try {
      if (cfg) await disconnectFirebase(cfg);
      const next = { ...settings, linkedEmail: undefined, linkedUid: undefined };
      setSettings(next);
      saveFirebaseSettings(currentUser.id, next);
      toast.success('Backup account disconnected. Local records are safe.');
    } catch (err) {
      toast.error(sanitizeCloudError(err));
    } finally {
      setBusy(null);
    }
  };

  const handleSyncNow = async () => {
    setBusy('sync');
    try {
      await triggerSyncNow();
      setSettings(loadFirebaseSettings(currentUser.id));
      toast.success('All data up to date');
    } catch (err) {
      toast.error(sanitizeCloudError(err));
    } finally {
      setBusy(null);
    }
  };

  const handleRestore = async () => {
    const cfg = resolveActiveFirebaseConfig(settings) || getDefaultFirebaseConfig();
    if (!cfg || !settings.linkedUid) return;
    setBusy('restore');
    try {
      const restored = await restoreDatabaseFromFirebaseStorage(cfg, settings.linkedUid);
      const ok = importStateJson(JSON.stringify(restored));
      if (ok) {
        toast.success('Your backed-up records have been restored.');
      } else {
        toast.error('Unable to restore backup right now.');
      }
    } catch {
      toast.error('No previous backup was found for this account.');
    } finally {
      setBusy(null);
    }
  };

  const recordSummary = {
    vehicles: db.vehicles.length,
    expenses: db.expenses.length,
    fuel: db.fuelLogs.length,
    services: db.maintenanceLogs.length,
    docs: (db.vaultDocuments || []).length,
  };

  return (
    <section className="flex flex-col gap-3">
      {/* Live Status Card */}
      <article className="rounded-xl bg-card border border-border p-3.5 flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <span
              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                syncStatus.state === 'synced'
                  ? 'bg-success/15 text-success'
                  : syncStatus.state === 'offline'
                    ? 'bg-surface-container-high text-outline'
                    : 'bg-primary-container/15 text-primary'
              }`}
            >
              {syncStatus.state === 'syncing' || syncStatus.state === 'setting_up' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : syncStatus.state === 'offline' ? (
                <CloudOff className="w-4 h-4" />
              ) : syncStatus.state === 'synced' ? (
                <CheckCircle2 className="w-4 h-4" />
              ) : (
                <Cloud className="w-4 h-4" />
              )}
            </span>
            <div className="min-w-0">
              <h2 className="font-headline text-sm font-semibold text-on-surface">
                {syncStatus.label}
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                {isConnected
                  ? `Last backup: ${formatLastSynced(syncStatus.lastSyncedAt || settings.lastSyncedAt)}`
                  : 'Connect your Google account to automatically keep your records safe across devices.'}
              </p>
            </div>
          </div>

          {syncStatus.pendingCount > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-warning/15 text-warning text-[11px] font-medium shrink-0">
              {syncStatus.pendingCount} pending
            </span>
          )}
        </div>

        {/* Auto-backup toggle */}
        <div className="flex items-center justify-between gap-3 pt-3 border-t border-border">
          <div>
            <p className="text-xs font-medium text-on-surface">Automatic Cloud Backup</p>
            <p className="text-[11px] text-muted-foreground">
              Changes save instantly on this device and back up automatically in the background.
            </p>
          </div>
          <Switch
            checked={settings.mode !== 'local' && settings.autoSync}
            disabled={!hasCloudService}
            onCheckedChange={handleToggleAutoBackup}
          />
        </div>

        {/* Account connection row */}
        {hasCloudService && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-3 border-t border-border">
            <div className="flex items-center gap-2 min-w-0">
              <ShieldCheck className="w-4 h-4 text-success shrink-0" />
              <span className="text-xs text-on-surface truncate">
                {isConnected
                  ? `Backed up as ${settings.linkedEmail || currentUser.email}`
                  : 'Not connected to a backup account yet'}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0">
              {isConnected ? (
                <>
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={handleSyncNow}
                    className="h-[34px] px-3 rounded-lg bg-primary-container text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    {busy === 'sync' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="w-3.5 h-3.5" />
                    )}
                    Sync Now
                  </button>
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={handleRestore}
                    className="h-[34px] px-3 rounded-lg bg-surface-container-high border border-border text-xs font-medium text-on-surface inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    {busy === 'restore' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <CloudDownload className="w-3.5 h-3.5 text-secondary" />
                    )}
                    Restore
                  </button>
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={handleDisconnect}
                    className="col-span-2 sm:col-span-1 h-[34px] px-3 rounded-lg bg-error-container/25 border border-error/30 text-xs font-medium text-error inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Disconnect
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={handleConnectGoogle}
                  className="col-span-2 h-[36px] px-4 rounded-lg bg-primary-container text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  {busy === 'connect' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Cloud className="w-3.5 h-3.5" />
                  )}
                  Connect Google Account
                </button>
              )}
            </div>
          </div>
        )}
      </article>

      {/* Simple Privacy & Summary Card */}
      <article className="rounded-xl bg-card border border-border p-3.5 flex flex-col gap-2.5">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-primary shrink-0" />
          <h3 className="font-headline text-xs font-semibold text-on-surface">
            Your Private Vehicle Vault
          </h3>
        </div>
        <p className="text-xs text-muted-foreground leading-relaxed">
          MotoTrack works offline first. Every record you add, edit, or delete is saved instantly on your device and securely synced only to your own account whenever you are online.
        </p>
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 pt-1">
          {[
            { label: 'Vehicles', val: recordSummary.vehicles },
            { label: 'Fuel Logs', val: recordSummary.fuel },
            { label: 'Services', val: recordSummary.services },
            { label: 'Expenses', val: recordSummary.expenses },
            { label: 'Documents', val: recordSummary.docs },
          ].map((s) => (
            <div
              key={s.label}
              className="rounded-lg bg-surface-container-low border border-border px-2.5 py-2 text-center"
            >
              <p className="font-headline text-sm font-bold text-on-surface tabular-nums">{s.val}</p>
              <p className="text-[10px] text-outline">{s.label}</p>
            </div>
          ))}
        </div>
      </article>
    </section>
  );
};
