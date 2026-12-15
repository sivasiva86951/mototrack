import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Cloud,
  CloudDownload,
  CloudUpload,
  ExternalLink,
  FileText,
  HardDrive,
  Link2,
  Loader2,
  LogOut,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  connectFirebaseWithGoogle,
  deleteFirebaseUserFile,
  disconnectFirebase,
  formatFirebaseError,
  getCurrentFirebaseUser,
  getDefaultFirebaseConfig,
  isValidFirebaseConfig,
  listFirebaseUserFiles,
  loadFirebaseSettings,
  parseFirebaseConfigInput,
  resolveActiveFirebaseConfig,
  restoreDatabaseFromFirebaseStorage,
  saveFirebaseSettings,
  syncDatabaseToFirebaseStorage,
  testFirebaseStorageConnection,
  uploadFileToFirebaseStorage,
  type CloudFileItem,
  type FirebaseConfig,
  type FirebaseMode,
  type FirebaseUserSettings,
} from '../services/firebaseStorageService';
import { useActiveVehicle } from '../store/MotoTrackContext';
import { FirebaseGuideModal } from './FirebaseGuideModal';

export const FirebaseStoragePanel: React.FC = () => {
  const { currentUser, db, importStateJson } = useActiveVehicle();

  const defaultConfig = getDefaultFirebaseConfig();
  const [settings, setSettings] = useState<FirebaseUserSettings>(() =>
    loadFirebaseSettings(currentUser.id)
  );
  const [rawPaste, setRawPaste] = useState('');
  const [byoFields, setByoFields] = useState<FirebaseConfig>(() => ({
    apiKey: settings.byoConfig?.apiKey || '',
    authDomain: settings.byoConfig?.authDomain || '',
    projectId: settings.byoConfig?.projectId || '',
    storageBucket: settings.byoConfig?.storageBucket || '',
    messagingSenderId: settings.byoConfig?.messagingSenderId || '',
    appId: settings.byoConfig?.appId || '',
  }));

  const [guideOpen, setGuideOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [cloudFiles, setCloudFiles] = useState<CloudFileItem[]>([]);

  const activeConfig = resolveActiveFirebaseConfig(settings);

  useEffect(() => {
    const loaded = loadFirebaseSettings(currentUser.id);
    setSettings(loaded);
    if (loaded.byoConfig) {
      setByoFields(loaded.byoConfig);
    }
  }, [currentUser.id]);

  useEffect(() => {
    let cancelled = false;
    const checkSession = async () => {
      if (!activeConfig) return;
      try {
        const fbUser = await getCurrentFirebaseUser(activeConfig);
        if (!cancelled && fbUser) {
          setSettings((prev) => {
            const next: FirebaseUserSettings = {
              ...prev,
              linkedUid: fbUser.uid,
              linkedEmail: fbUser.email || prev.linkedEmail,
            };
            saveFirebaseSettings(currentUser.id, next);
            return next;
          });
          const files = await listFirebaseUserFiles(activeConfig, fbUser.uid);
          if (!cancelled) setCloudFiles(files);
        }
      } catch {
        // ignore silent session check errors
      }
    };
    void checkSession();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser.id, settings.mode, activeConfig?.projectId]);

  const updateSettings = (next: FirebaseUserSettings) => {
    setSettings(next);
    saveFirebaseSettings(currentUser.id, next);
  };

  const handleModeChange = (mode: FirebaseMode) => {
    setStatusMsg(null);
    updateSettings({ ...settings, mode });
  };

  const handleSmartPaste = (value: string) => {
    setRawPaste(value);
    const parsed = parseFirebaseConfigInput(value);
    if (parsed) {
      setByoFields(parsed);
      setStatusMsg({
        ok: true,
        text: `Parsed Firebase config for project "${parsed.projectId}". Click "Save & Sign In with Gmail" to connect.`,
      });
    }
  };

  const handleConnectGmail = async (overrideConfig?: FirebaseConfig) => {
    const cfg = overrideConfig || activeConfig;
    if (!cfg || !isValidFirebaseConfig(cfg)) {
      setStatusMsg({
        ok: false,
        text: 'Please provide a valid Firebase configuration first.',
      });
      return;
    }
    setBusy('connect');
    setStatusMsg(null);
    try {
      const fbUser = await connectFirebaseWithGoogle(cfg, currentUser.email);
      const next: FirebaseUserSettings = {
        ...settings,
        mode: overrideConfig ? 'byo' : settings.mode,
        byoConfig: overrideConfig || settings.byoConfig,
        autoSync: true,
        linkedUid: fbUser.uid,
        linkedEmail: fbUser.email,
      };
      updateSettings(next);
      const files = await listFirebaseUserFiles(cfg, fbUser.uid);
      setCloudFiles(files);
      setStatusMsg({
        ok: true,
        text: `Attached Gmail (${fbUser.email}) to "${cfg.projectId}". Auto-sync is active!`,
      });
    } catch (err) {
      setStatusMsg({ ok: false, text: formatFirebaseError(err) });
    } finally {
      setBusy(null);
    }
  };

  const handleSaveByoAndConnect = async () => {
    if (!isValidFirebaseConfig(byoFields)) {
      setStatusMsg({
        ok: false,
        text: 'Fill in apiKey, authDomain, projectId, storageBucket, and appId (or paste the Firebase snippet above).',
      });
      return;
    }
    const cleaned: FirebaseConfig = {
      apiKey: byoFields.apiKey.trim(),
      authDomain: byoFields.authDomain.trim(),
      projectId: byoFields.projectId.trim(),
      storageBucket: byoFields.storageBucket.trim(),
      messagingSenderId: byoFields.messagingSenderId?.trim() || undefined,
      appId: byoFields.appId.trim(),
    };
    const next: FirebaseUserSettings = {
      ...settings,
      mode: 'byo',
      byoConfig: cleaned,
    };
    updateSettings(next);
    await handleConnectGmail(cleaned);
  };

  const handleDisconnect = async () => {
    if (!activeConfig) return;
    setBusy('disconnect');
    try {
      await disconnectFirebase(activeConfig);
      updateSettings({ ...settings, linkedEmail: undefined, linkedUid: undefined });
      setCloudFiles([]);
      setStatusMsg({ ok: true, text: 'Disconnected Firebase Gmail session.' });
    } catch (err) {
      setStatusMsg({ ok: false, text: formatFirebaseError(err) });
    } finally {
      setBusy(null);
    }
  };

  const handleTestConnection = async () => {
    if (!activeConfig || !settings.linkedUid) return;
    setBusy('test');
    setStatusMsg(null);
    const res = await testFirebaseStorageConnection(activeConfig, settings.linkedUid);
    setStatusMsg({ ok: res.ok, text: res.message });
    setBusy(null);
  };

  const handleSyncBackup = async () => {
    if (!activeConfig || !settings.linkedUid) return;
    setBusy('sync');
    setStatusMsg(null);
    try {
      const res = await syncDatabaseToFirebaseStorage(activeConfig, settings.linkedUid, db);
      updateSettings({ ...settings, lastSyncedAt: res.updatedAt });
      const files = await listFirebaseUserFiles(activeConfig, settings.linkedUid);
      setCloudFiles(files);
      setStatusMsg({
        ok: true,
        text: `Synced ${db.vehicles.length} vehicle(s), ${db.fuelLogs.length} fuel, ${db.expenses.length} expenses to Cloud!`,
      });
    } catch (err) {
      setStatusMsg({ ok: false, text: formatFirebaseError(err) });
    } finally {
      setBusy(null);
    }
  };

  const handleRestoreBackup = async () => {
    if (!activeConfig || !settings.linkedUid) return;
    setBusy('restore');
    setStatusMsg(null);
    try {
      const cloudDb = await restoreDatabaseFromFirebaseStorage(activeConfig, settings.linkedUid);
      const ok = importStateJson(JSON.stringify(cloudDb));
      setStatusMsg({
        ok,
        text: ok
          ? `Restored ${cloudDb.vehicles.length} vehicle(s), ${cloudDb.fuelLogs?.length || 0} fuel, ${cloudDb.expenses?.length || 0} expenses from Cloud!`
          : 'Could not import cloud database.',
      });
    } catch (err) {
      setStatusMsg({ ok: false, text: formatFirebaseError(err) });
    } finally {
      setBusy(null);
    }
  };

  const handleUploadAsset = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !activeConfig || !settings.linkedUid) return;
    setBusy('upload');
    setStatusMsg(null);
    try {
      const folder = file.type.startsWith('image/') ? 'vehicles' : 'documents';
      const uploaded = await uploadFileToFirebaseStorage(
        activeConfig,
        settings.linkedUid,
        folder,
        file
      );
      setCloudFiles((prev) => [uploaded, ...prev]);
      setStatusMsg({
        ok: true,
        text: `Uploaded "${uploaded.name}" to Firebase Storage.`,
      });
    } catch (err) {
      setStatusMsg({ ok: false, text: formatFirebaseError(err) });
    } finally {
      setBusy(null);
    }
  };

  const handleDeleteFile = async (fullPath: string) => {
    if (!activeConfig) return;
    setBusy('delete');
    try {
      await deleteFirebaseUserFile(activeConfig, fullPath);
      setCloudFiles((prev) => prev.filter((f) => f.fullPath !== fullPath));
      setStatusMsg({ ok: true, text: 'Removed file from Firebase Storage.' });
    } catch (err) {
      setStatusMsg({ ok: false, text: formatFirebaseError(err) });
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="rounded-2xl bg-surface-container/80 border border-outline-variant/40 p-6 flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-headline text-headline-sm font-semibold text-on-surface flex items-center gap-2">
            <Cloud className="w-5 h-5 text-primary" />
            Cloud Storage &amp; Firebase Sync
          </h2>
          <p className="text-body-sm text-on-surface-variant mt-0.5">
            Use MotoTrack&apos;s default Firebase Storage or connect your own personal Firebase project via your Gmail account.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary/15 text-primary border border-primary/30 text-label-sm font-medium hover:opacity-90"
          >
            <BookOpen className="w-4 h-4" />
            User Setup Guide
          </button>
          <a
            href="https://console.firebase.google.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface-container-high text-on-surface border border-outline-variant/60 text-label-sm font-medium hover:opacity-90"
          >
            Firebase Console
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Mode Selector */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() => handleModeChange('local')}
          className={`p-3.5 rounded-xl border text-left transition ${
            settings.mode === 'local'
              ? 'border-primary bg-primary/10'
              : 'border-outline-variant/50 bg-surface-container-lowest hover:border-outline-variant'
          }`}
        >
          <div className="flex items-center gap-2 font-label text-label-md font-semibold text-on-surface">
            <HardDrive className="w-4 h-4 text-secondary" />
            Local Only
          </div>
          <p className="text-body-xs text-on-surface-variant mt-1">
            Data stays in this browser. Export JSON manually anytime.
          </p>
        </button>

        <button
          type="button"
          onClick={() => handleModeChange('default')}
          className={`p-3.5 rounded-xl border text-left transition ${
            settings.mode === 'default'
              ? 'border-primary bg-primary/10'
              : 'border-outline-variant/50 bg-surface-container-lowest hover:border-outline-variant'
          }`}
        >
          <div className="flex items-center gap-2 font-label text-label-md font-semibold text-on-surface">
            <Cloud className="w-4 h-4 text-primary" />
            MotoTrack Cloud
          </div>
          <p className="text-body-xs text-on-surface-variant mt-1">
            Uses the app&apos;s built-in Firebase Storage with your Gmail login.
          </p>
        </button>

        <button
          type="button"
          onClick={() => handleModeChange('byo')}
          className={`p-3.5 rounded-xl border text-left transition ${
            settings.mode === 'byo'
              ? 'border-primary bg-primary/10'
              : 'border-outline-variant/50 bg-surface-container-lowest hover:border-outline-variant'
          }`}
        >
          <div className="flex items-center gap-2 font-label text-label-md font-semibold text-on-surface">
            <Link2 className="w-4 h-4 text-tertiary" />
            My Own Firebase (BYO)
          </div>
          <p className="text-body-xs text-on-surface-variant mt-1">
            Attach your own Firebase project &amp; Storage bucket via Gmail.
          </p>
        </button>
      </div>

      {/* App Default Firebase Mode */}
      {settings.mode === 'default' && (
        <div className="rounded-xl bg-surface-container-lowest border border-outline-variant/50 p-3 flex flex-col gap-3">
          {defaultConfig ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-label text-label-md text-on-surface font-medium">
                  App Firebase Project: <span className="font-mono text-primary">{defaultConfig.projectId}</span>
                </p>
                <p className="text-body-xs text-on-surface-variant">
                  Bucket: <span className="font-mono">{defaultConfig.storageBucket}</span>
                </p>
              </div>
              {!settings.linkedUid ? (
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => void handleConnectGmail(defaultConfig)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary-container text-surface-container-lowest font-label text-label-sm font-medium hover:opacity-90 disabled:opacity-50"
                >
                  {busy === 'connect' && <Loader2 className="w-4 h-4 animate-spin" />}
                  Attach Gmail &amp; Connect
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => void handleDisconnect()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface-container-high text-on-surface border border-outline-variant/60 text-label-sm"
                >
                  <LogOut className="w-4 h-4" />
                  Disconnect Gmail
                </button>
              )}
            </div>
          ) : (
            <div className="text-body-sm text-on-surface-variant leading-relaxed">
              <strong className="text-on-surface">App Default Firebase is not configured yet.</strong>
              <br />
              To enable your own Firebase account as the app&apos;s default storage, add{' '}
              <code className="text-on-surface">VITE_FIREBASE_API_KEY</code>,{' '}
              <code className="text-on-surface">VITE_FIREBASE_AUTH_DOMAIN</code>,{' '}
              <code className="text-on-surface">VITE_FIREBASE_PROJECT_ID</code>,{' '}
              <code className="text-on-surface">VITE_FIREBASE_STORAGE_BUCKET</code>, and{' '}
              <code className="text-on-surface">VITE_FIREBASE_APP_ID</code> to{' '}
              <code className="text-on-surface">.env.local</code> (or Vercel Environment Variables), or switch to{' '}
              <strong>My Own Firebase (BYO)</strong> to paste your config directly.
            </div>
          )}
        </div>
      )}

      {/* BYO Firebase Mode */}
      {settings.mode === 'byo' && (
        <div className="rounded-xl bg-surface-container-lowest border border-outline-variant/50 p-3 flex flex-col gap-2.5">
          <div className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-on-surface-variant">
              Smart Config Paste (paste <code className="text-on-surface">const firebaseConfig = &#123;...&#125;</code> or JSON from Firebase Console)
            </span>
            <textarea
              rows={3}
              value={rawPaste}
              onChange={(e) => handleSmartPaste(e.target.value)}
              placeholder={`const firebaseConfig = {\n  apiKey: "...",\n  authDomain: "...",\n  projectId: "...",\n  storageBucket: "...",\n  appId: "..."\n};`}
              className="w-full rounded-xl bg-surface-container border border-outline-variant/60 px-3.5 py-2 font-mono text-xs text-on-surface"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-xs text-on-surface-variant">apiKey *</span>
              <input
                type="text"
                value={byoFields.apiKey}
                onChange={(e) => setByoFields((p) => ({ ...p, apiKey: e.target.value }))}
                className="rounded-xl bg-surface-container border border-outline-variant/60 px-3 py-1.5 font-mono text-xs text-on-surface"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-xs text-on-surface-variant">authDomain *</span>
              <input
                type="text"
                value={byoFields.authDomain}
                onChange={(e) => setByoFields((p) => ({ ...p, authDomain: e.target.value }))}
                placeholder="your-app.firebaseapp.com"
                className="rounded-xl bg-surface-container border border-outline-variant/60 px-3 py-1.5 font-mono text-xs text-on-surface"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-xs text-on-surface-variant">projectId *</span>
              <input
                type="text"
                value={byoFields.projectId}
                onChange={(e) => setByoFields((p) => ({ ...p, projectId: e.target.value }))}
                className="rounded-xl bg-surface-container border border-outline-variant/60 px-3 py-1.5 font-mono text-xs text-on-surface"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-xs text-on-surface-variant">storageBucket *</span>
              <input
                type="text"
                value={byoFields.storageBucket}
                onChange={(e) => setByoFields((p) => ({ ...p, storageBucket: e.target.value }))}
                placeholder="your-app.firebasestorage.app"
                className="rounded-xl bg-surface-container border border-outline-variant/60 px-3 py-1.5 font-mono text-xs text-on-surface"
              />
            </label>
            <label className="flex flex-col gap-1 sm:col-span-2">
              <span className="font-label text-label-xs text-on-surface-variant">appId *</span>
              <input
                type="text"
                value={byoFields.appId}
                onChange={(e) => setByoFields((p) => ({ ...p, appId: e.target.value }))}
                className="rounded-xl bg-surface-container border border-outline-variant/60 px-3 py-1.5 font-mono text-xs text-on-surface"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="text-label-sm text-primary hover:underline"
            >
              Need help creating a Firebase project? Open step-by-step guide →
            </button>
            <div className="flex items-center gap-2">
              {settings.linkedUid && (
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => void handleDisconnect()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface-container-high text-on-surface border border-outline-variant/60 text-label-sm"
                >
                  <LogOut className="w-4 h-4" />
                  Disconnect
                </button>
              )}
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => void handleSaveByoAndConnect()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary-container text-surface-container-lowest font-label text-label-sm font-medium hover:opacity-90 disabled:opacity-50"
              >
                {busy === 'connect' && <Loader2 className="w-4 h-4 animate-spin" />}
                Save &amp; Sign In with Gmail
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Connected Actions & Cloud Files */}
      {settings.mode !== 'local' && activeConfig && settings.linkedUid && (
        <div className="rounded-xl bg-surface-container-lowest border border-secondary/40 p-3 flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-secondary shrink-0" />
              <div>
                <p className="font-label text-label-md font-semibold text-on-surface">
                  Connected as {settings.linkedEmail || settings.linkedUid}
                </p>
                <p className="text-body-xs text-on-surface-variant">
                  Project: <span className="font-mono">{activeConfig.projectId}</span>
                  {settings.lastSyncedAt && (
                    <> · Last synced: {new Date(settings.lastSyncedAt).toLocaleString()}</>
                  )}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-container-high border border-outline-variant/60 text-label-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.autoSync}
                  onChange={(e) => updateSettings({ ...settings, autoSync: e.target.checked })}
                />
                Auto-Sync
              </label>
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => void handleTestConnection()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-container-high text-on-surface border border-outline-variant/60 text-label-sm"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${busy === 'test' ? 'animate-spin' : ''}`} />
                Test Storage
              </button>
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => void handleSyncBackup()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary-container text-surface-container-lowest text-label-sm font-medium"
              >
                <CloudUpload className="w-3.5 h-3.5" />
                {busy === 'sync' ? 'Syncing...' : 'Sync Backup'}
              </button>
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => void handleRestoreBackup()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-container-high text-on-surface border border-outline-variant/60 text-label-sm"
              >
                <CloudDownload className="w-3.5 h-3.5 text-secondary" />
                {busy === 'restore' ? 'Restoring...' : 'Restore Cloud'}
              </button>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-container-high text-on-surface border border-outline-variant/60 text-label-sm cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-primary" />
                {busy === 'upload' ? 'Uploading...' : 'Upload File'}
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  onChange={handleUploadAsset}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {cloudFiles.length > 0 && (
            <div className="flex flex-col gap-2 border-t border-outline-variant/30 pt-3">
              <span className="font-label text-label-xs uppercase tracking-wider text-on-surface-variant">
                Files in Your Firebase Storage ({cloudFiles.length})
              </span>
              <div className="flex flex-col gap-1.5 max-h-48 overflow-y-auto">
                {cloudFiles.map((file) => (
                  <div
                    key={file.fullPath}
                    className="flex items-center justify-between gap-2 rounded-lg bg-surface-container px-3 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="w-4 h-4 text-primary shrink-0" />
                      <a
                        href={file.downloadUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="truncate text-on-surface hover:underline font-mono"
                      >
                        [{file.folder}] {file.name}
                      </a>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDeleteFile(file.fullPath)}
                      className="p-1 rounded hover:bg-error-container/30 text-error shrink-0"
                      title="Delete from Firebase Storage"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {statusMsg && (
        <div
          className={`rounded-xl px-4 py-2.5 text-body-sm border ${
            statusMsg.ok
              ? 'bg-secondary/10 border-secondary/40 text-secondary'
              : 'bg-error-container/30 border-error/40 text-error'
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      <FirebaseGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
    </section>
  );
};
