import { deleteApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User as FirebaseAuthUser,
} from 'firebase/auth';
import { doc, getDoc, getFirestore, onSnapshot, setDoc } from 'firebase/firestore';
import {
  deleteObject,
  getDownloadURL,
  getMetadata,
  getStorage,
  listAll,
  ref,
  uploadBytes,
  uploadString,
} from 'firebase/storage';
import type { UserDatabase } from '../types';

export interface FirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId?: string;
  appId: string;
}

export type FirebaseMode = 'local' | 'default' | 'byo';

export interface FirebaseUserSettings {
  mode: FirebaseMode;
  byoConfig?: FirebaseConfig;
  autoSync: boolean;
  lastSyncedAt?: string;
  linkedEmail?: string;
  linkedUid?: string;
}

export interface CloudFileItem {
  name: string;
  fullPath: string;
  folder: string;
  downloadUrl: string;
  size: number;
  updatedAt: string;
  contentType: string;
}

const SETTINGS_KEY_PREFIX = 'mototrack_firebase_settings_';

export const RECOMMENDED_STORAGE_RULES = `rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    match /users/{userId}/{allPaths=**} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
  }
}`;

export function getDefaultFirebaseConfig(): FirebaseConfig | null {
  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY as string | undefined;
  const authDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined;
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined;
  const storageBucket = import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined;
  const messagingSenderId = import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined;
  const appId = import.meta.env.VITE_FIREBASE_APP_ID as string | undefined;

  if (!apiKey || !authDomain || !projectId || !storageBucket || !appId) {
    return null;
  }

  return {
    apiKey: apiKey.trim(),
    authDomain: authDomain.trim(),
    projectId: projectId.trim(),
    storageBucket: storageBucket.trim(),
    messagingSenderId: messagingSenderId?.trim(),
    appId: appId.trim(),
  };
}

export function loadFirebaseSettings(userId: string): FirebaseUserSettings {
  const hasDefault = Boolean(getDefaultFirebaseConfig());
  if (!userId) return { mode: hasDefault ? 'default' : 'local', autoSync: hasDefault };
  try {
    const raw = localStorage.getItem(SETTINGS_KEY_PREFIX + userId);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<FirebaseUserSettings>;
      return {
        mode: parsed.mode || (hasDefault ? 'default' : 'local'),
        byoConfig: parsed.byoConfig,
        autoSync: parsed.autoSync !== undefined ? Boolean(parsed.autoSync) : true,
        lastSyncedAt: parsed.lastSyncedAt,
        linkedEmail: parsed.linkedEmail,
        linkedUid: parsed.linkedUid,
      };
    }
  } catch {
    // ignore invalid JSON
  }
  return { mode: hasDefault ? 'default' : 'local', autoSync: hasDefault };
}

export function saveFirebaseSettings(
  userId: string,
  settings: FirebaseUserSettings,
  silent = false
) {
  if (!userId) return;
  try {
    localStorage.setItem(SETTINGS_KEY_PREFIX + userId, JSON.stringify(settings));
    if (!silent) {
      window.dispatchEvent(new CustomEvent('mototrack:firebase-settings-changed', { detail: { userId } }));
    }
  } catch {
    // ignore quota errors
  }
}

export function resolveActiveFirebaseConfig(settings: FirebaseUserSettings): FirebaseConfig | null {
  if (settings.mode === 'default') return getDefaultFirebaseConfig();
  if (settings.mode === 'byo' && settings.byoConfig) {
    return isValidFirebaseConfig(settings.byoConfig) ? settings.byoConfig : null;
  }
  return null;
}

export function isValidFirebaseConfig(cfg?: Partial<FirebaseConfig> | null): cfg is FirebaseConfig {
  if (!cfg) return false;
  return Boolean(
    cfg.apiKey?.trim() &&
      cfg.authDomain?.trim() &&
      cfg.projectId?.trim() &&
      cfg.storageBucket?.trim() &&
      cfg.appId?.trim()
  );
}

/**
 * Parses either a JSON object or a Firebase Console JS snippet (`const firebaseConfig = { ... };`).
 */
export function parseFirebaseConfigInput(raw: string): FirebaseConfig | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Try direct JSON first
  try {
    const parsed = JSON.parse(trimmed) as Partial<FirebaseConfig>;
    if (isValidFirebaseConfig(parsed)) {
      return {
        apiKey: parsed.apiKey.trim(),
        authDomain: parsed.authDomain.trim(),
        projectId: parsed.projectId.trim(),
        storageBucket: parsed.storageBucket.trim(),
        messagingSenderId: parsed.messagingSenderId?.trim(),
        appId: parsed.appId.trim(),
      };
    }
  } catch {
    // Fall through to regex extraction for JS object literals
  }

  const extract = (key: string): string => {
    const regex = new RegExp(`["']?${key}["']?\\s*:\\s*["']([^"']+)["']`, 'i');
    const match = trimmed.match(regex);
    return match?.[1]?.trim() || '';
  };

  const candidate: Partial<FirebaseConfig> = {
    apiKey: extract('apiKey'),
    authDomain: extract('authDomain'),
    projectId: extract('projectId'),
    storageBucket: extract('storageBucket'),
    messagingSenderId: extract('messagingSenderId') || undefined,
    appId: extract('appId'),
  };

  return isValidFirebaseConfig(candidate) ? candidate : null;
}

function getAppName(config: FirebaseConfig): string {
  return `mototrack_${config.projectId}_${config.apiKey.slice(-6)}`;
}

export async function getOrInitFirebaseApp(config: FirebaseConfig): Promise<FirebaseApp> {
  const appName = getAppName(config);
  const existing = getApps().find((a) => a.name === appName);
  if (existing) return existing;

  // Clean up any stale MotoTrack Firebase app instances
  for (const app of getApps()) {
    if (app.name.startsWith('mototrack_') && app.name !== appName) {
      try {
        await deleteApp(app);
      } catch {
        // ignore cleanup failure
      }
    }
  }

  return initializeApp(config, appName);
}

export async function getCurrentFirebaseUser(config: FirebaseConfig): Promise<FirebaseAuthUser | null> {
  const app = await getOrInitFirebaseApp(config);
  const auth = getAuth(app);
  if (auth.currentUser) return auth.currentUser;

  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      unsub();
      resolve(auth.currentUser);
    }, 1500);
    const unsub = onAuthStateChanged(auth, (user) => {
      clearTimeout(timer);
      unsub();
      resolve(user);
    });
  });
}

export async function connectFirebaseWithGoogle(
  config: FirebaseConfig,
  hintEmail?: string
): Promise<{ uid: string; email: string; displayName: string }> {
  const app = await getOrInitFirebaseApp(config);
  const auth = getAuth(app);
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({
    prompt: 'select_account',
    ...(hintEmail ? { login_hint: hintEmail } : {}),
  });

  const result = await signInWithPopup(auth, provider);
  return {
    uid: result.user.uid,
    email: result.user.email || hintEmail || '',
    displayName: result.user.displayName || 'Rider',
  };
}

export async function disconnectFirebase(config: FirebaseConfig): Promise<void> {
  const app = await getOrInitFirebaseApp(config);
  const auth = getAuth(app);
  await signOut(auth);
}

export function formatFirebaseError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  const msg = (err as { message?: string })?.message || String(err);

  if (code === 'auth/operation-not-allowed') {
    return 'Google Sign-In is not enabled in this Firebase project. In Firebase Console -> Authentication -> Sign-in method, enable Google.';
  }
  if (code === 'auth/unauthorized-domain') {
    return `This domain (${window.location.hostname}) is not authorized in Firebase Auth. Add it under Authentication -> Settings -> Authorized domains.`;
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Google sign-in popup was closed before completing.';
  }
  if (code === 'storage/unauthorized') {
    return 'Firebase Storage Rules blocked access. Copy the recommended Storage Rules from the guide into Firebase Console -> Storage -> Rules.';
  }
  if (code === 'storage/bucket-not-found' || code === 'storage/project-not-found') {
    return 'Firebase Storage bucket not found. Make sure you clicked "Get Started" in Firebase Console -> Storage and copied the exact storageBucket.';
  }
  if (code === 'storage/unknown') {
    return 'Firebase Storage returned storage/unknown. Open Firebase Console -> Databases & Storage -> Storage -> Get started (and publish Storage Rules). Note: Your MotoTrack data still syncs automatically via Cloud Firestore!';
  }
  return msg;
}

export async function syncDatabaseToFirebaseStorage(
  config: FirebaseConfig,
  uid: string,
  db: UserDatabase
): Promise<{ updatedAt: string; fullPath: string; downloadUrl: string }> {
  const app = await getOrInitFirebaseApp(config);
  const exportedAt = new Date().toISOString();
  const cleanDb = JSON.parse(JSON.stringify(db)) as UserDatabase;

  // Primary: Cloud Firestore (instant, zero-CORS; guard against 1MB Firestore doc limit)
  let firestoreDb = cleanDb;
  const rawLen = JSON.stringify(cleanDb).length;
  if (rawLen > 850_000) {
    firestoreDb = JSON.parse(
      JSON.stringify(cleanDb, (_k, v) =>
        typeof v === 'string' && v.startsWith('data:') && v.length > 30_000 ? '' : v
      )
    ) as UserDatabase;
  }

  let firestoreOk = false;
  let firestoreErr: unknown = null;
  try {
    const firestore = getFirestore(app);
    await setDoc(doc(firestore, 'users', uid, 'mototrack', 'database'), {
      app: 'MotoTrack',
      exportedAt,
      database: firestoreDb,
    });
    firestoreOk = true;
  } catch (err) {
    firestoreErr = err;
  }

  // Secondary: Firebase Storage JSON backup
  const fullPath = `users/${uid}/mototrack/database_backup.json`;
  try {
    const storage = getStorage(app);
    const fileRef = ref(storage, fullPath);
    const payload = JSON.stringify({ app: 'MotoTrack', exportedAt, database: cleanDb }, null, 2);
    await uploadString(fileRef, payload, 'raw', { contentType: 'application/json' });
    const downloadUrl = await getDownloadURL(fileRef);
    return { updatedAt: exportedAt, fullPath, downloadUrl };
  } catch (err) {
    if (firestoreOk) {
      return {
        updatedAt: exportedAt,
        fullPath: `firestore://users/${uid}/mototrack/database`,
        downloadUrl: '',
      };
    }
    throw firestoreErr || err;
  }
}

export async function restoreDatabaseWithMetaFromFirebaseStorage(
  config: FirebaseConfig,
  uid: string
): Promise<{ exportedAt: string; database: UserDatabase } | null> {
  const app = await getOrInitFirebaseApp(config);

  // Primary: Cloud Firestore
  try {
    const firestore = getFirestore(app);
    const snap = await getDoc(doc(firestore, 'users', uid, 'mototrack', 'database'));
    if (snap.exists()) {
      const data = snap.data() as { exportedAt?: string; database?: UserDatabase };
      if (data?.database && Array.isArray(data.database.vehicles)) {
        return {
          exportedAt: data.exportedAt || new Date(0).toISOString(),
          database: data.database,
        };
      }
    }
  } catch {
    // Fall back to Firebase Storage
  }

  // Secondary: Firebase Storage
  try {
    const storage = getStorage(app);
    const fileRef = ref(storage, `users/${uid}/mototrack/database_backup.json`);
    const url = await getDownloadURL(fileRef);
    const res = await fetch(url);
    if (!res.ok) return null;
    const parsed = (await res.json()) as { exportedAt?: string; database?: UserDatabase } & Partial<UserDatabase>;
    const db = parsed.database || parsed;
    if (!db || !Array.isArray(db.vehicles)) return null;
    return {
      exportedAt: parsed.exportedAt || new Date(0).toISOString(),
      database: db as UserDatabase,
    };
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    if (code === 'storage/object-not-found') return null;
    throw err;
  }
}

export async function subscribeToCloudDatabase(
  config: FirebaseConfig,
  uid: string,
  onData: (payload: { exportedAt: string; database: UserDatabase }) => void
): Promise<() => void> {
  const app = await getOrInitFirebaseApp(config);
  const firestore = getFirestore(app);
  const refDoc = doc(firestore, 'users', uid, 'mototrack', 'database');
  return onSnapshot(
    refDoc,
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data() as { exportedAt?: string; database?: UserDatabase };
      if (data?.database && Array.isArray(data.database.vehicles)) {
        onData({
          exportedAt: data.exportedAt || new Date(0).toISOString(),
          database: data.database,
        });
      }
    },
    () => undefined
  );
}

export async function restoreDatabaseFromFirebaseStorage(
  config: FirebaseConfig,
  uid: string
): Promise<UserDatabase> {
  const result = await restoreDatabaseWithMetaFromFirebaseStorage(config, uid);
  if (!result) {
    throw new Error('No cloud backup found in Firebase Storage yet.');
  }
  return result.database;
}

export async function uploadFileToFirebaseStorage(
  config: FirebaseConfig,
  uid: string,
  folder: 'vehicles' | 'documents' | 'receipts',
  file: File
): Promise<CloudFileItem> {
  const app = await getOrInitFirebaseApp(config);
  const storage = getStorage(app);
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const fullPath = `users/${uid}/mototrack/${folder}/${Date.now()}_${safeName}`;
  const fileRef = ref(storage, fullPath);

  await uploadBytes(fileRef, file, {
    contentType: file.type || 'application/octet-stream',
  });
  const [downloadUrl, meta] = await Promise.all([getDownloadURL(fileRef), getMetadata(fileRef)]);

  return {
    name: safeName,
    fullPath,
    folder,
    downloadUrl,
    size: meta.size,
    updatedAt: meta.updated,
    contentType: meta.contentType || file.type || 'application/octet-stream',
  };
}

export async function listFirebaseUserFiles(
  config: FirebaseConfig,
  uid: string
): Promise<CloudFileItem[]> {
  const app = await getOrInitFirebaseApp(config);
  const storage = getStorage(app);
  const folders = ['', 'vehicles', 'documents', 'receipts'];
  const results: CloudFileItem[] = [];

  for (const folder of folders) {
    const dirPath = folder ? `users/${uid}/mototrack/${folder}` : `users/${uid}/mototrack`;
    try {
      const res = await listAll(ref(storage, dirPath));
      for (const itemRef of res.items) {
        if (itemRef.name === '.healthcheck.txt') continue;
        try {
          const [downloadUrl, meta] = await Promise.all([
            getDownloadURL(itemRef),
            getMetadata(itemRef),
          ]);
          results.push({
            name: itemRef.name,
            fullPath: itemRef.fullPath,
            folder: folder || 'root',
            downloadUrl,
            size: meta.size,
            updatedAt: meta.updated,
            contentType: meta.contentType || 'application/octet-stream',
          });
        } catch {
          // skip unreadable item
        }
      }
    } catch {
      // folder may not exist yet
    }
  }

  return results.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
}

export async function deleteFirebaseUserFile(config: FirebaseConfig, fullPath: string): Promise<void> {
  const app = await getOrInitFirebaseApp(config);
  const storage = getStorage(app);
  await deleteObject(ref(storage, fullPath));
}

export async function testFirebaseStorageConnection(
  config: FirebaseConfig,
  uid: string
): Promise<{ ok: boolean; message: string }> {
  try {
    const app = await getOrInitFirebaseApp(config);
    const firestore = getFirestore(app);
    const healthDoc = doc(firestore, 'users', uid, 'mototrack', 'healthcheck');
    await setDoc(healthDoc, { checkedAt: new Date().toISOString() });
    const snap = await getDoc(healthDoc);
    if (!snap.exists()) {
      return { ok: false, message: 'Firestore write did not persist.' };
    }
    return {
      ok: true,
      message: `Cloud Firestore connected to "${config.projectId}"! Your data syncs automatically across web & mobile.`,
    };
  } catch (err) {
    return {
      ok: false,
      message: formatFirebaseError(err),
    };
  }
}
