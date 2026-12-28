import React, { useState } from 'react';
import { toast } from 'sonner';
import { Cloud, CloudDownload, Loader2, LogOut, ShieldCheck } from 'lucide-react';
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
import { sanitizeCloudError } from '../services/syncEngine';
import { useActiveVehicle } from '../store/MotoTrackContext';

/**
 * Clean, quiet Account Backup settings panel.
 * Automatic backup runs silently in the background with zero routine sync banners or technical jargon.
 */
export const BackupSyncPanel: React.FC = () => {
  const { currentUser, db, importStateJson } = useActiveVehicle();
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
  };

  const handleConnectGoogle = async () => {
    const cfg = resolveActiveFirebaseConfig(settings) || getDefaultFirebaseConfig();
    if (!cfg) {
      toast.error('Cloud backup is currently unavailable.');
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
      toast.success('Google account connected.');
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
      toast.success('Account disconnected. Local records remain safe.');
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
        toast.success('Your backup has been restored.');
      } else {
        toast.error('Unable to restore backup right now.');
      }
    } catch {
      toast.error('No backup was found for this account.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="flex flex-col gap-3">
      <article className="rounded-xl bg-card border border-border p-3.5 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-headline text-sm font-semibold text-on-surface">
              Automatic Backup
            </h2>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              Changes save immediately on this device and stay backed up quietly in the background.
            </p>
          </div>
          <Switch
            checked={settings.mode !== 'local' && settings.autoSync}
            disabled={!hasCloudService}
            onCheckedChange={handleToggleAutoBackup}
          />
        </div>

        {hasCloudService && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-3 border-t border-border">
            <div className="flex items-center gap-2 min-w-0">
              <ShieldCheck className="w-4 h-4 text-success shrink-0" />
              <span className="text-xs text-on-surface truncate">
                {isConnected
                  ? settings.linkedEmail || currentUser.email
                  : 'No Google account connected'}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0">
              {isConnected ? (
                <>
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
                    className="h-[34px] px-3 rounded-lg bg-error-container/25 border border-error/30 text-xs font-medium text-error inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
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

      <article className="rounded-xl bg-card border border-border p-3.5 flex flex-col gap-2.5">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-primary shrink-0" />
          <h3 className="font-headline text-xs font-semibold text-on-surface">
            Your Private Vehicle Vault
          </h3>
        </div>
        <p className="text-xs text-muted-foreground leading-relaxed">
          All records work offline and are saved privately to your own account without needing manual backups.
        </p>
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 pt-1">
          {[
            { label: 'Vehicles', val: db.vehicles.length },
            { label: 'Fuel Logs', val: db.fuelLogs.length },
            { label: 'Services', val: db.maintenanceLogs.length },
            { label: 'Expenses', val: db.expenses.length },
            { label: 'Documents', val: (db.vaultDocuments || []).length },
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
