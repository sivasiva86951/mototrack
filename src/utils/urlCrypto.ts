import type { PageId } from '../types';

export const ENCRYPTED_ROUTE_PREFIX = '/r/';
const ROUTE_KEY_STORAGE = 'mototrack_route_key_v1';

export const VALID_PAGES: readonly PageId[] = [
  'dashboard',
  'my-bike',
  'expenses',
  'fuel',
  'odometer',
  'maintenance',
  'accessories',
  'documents',
  'timeline',
  'analytics',
  'reminders',
  'settings',
] as const;

export interface ParsedRoute {
  page: PageId;
  action?: string;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(token: string): Uint8Array | null {
  try {
    const padded = token.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (padded.length % 4)) % 4;
    const binary = atob(padded + '='.repeat(padLen));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

let cachedCryptoKey: CryptoKey | null = null;

async function getOrCreateRouteKey(): Promise<CryptoKey | null> {
  if (typeof window === 'undefined' || !window.crypto?.subtle) return null;
  if (cachedCryptoKey) return cachedCryptoKey;

  try {
    const stored = localStorage.getItem(ROUTE_KEY_STORAGE);
    if (stored) {
      const rawBytes = base64UrlToBytes(stored);
      if (rawBytes && rawBytes.byteLength === 32) {
        const keyBuffer = new Uint8Array(rawBytes).buffer;
        cachedCryptoKey = await window.crypto.subtle.importKey(
          'raw',
          keyBuffer,
          { name: 'AES-GCM' },
          false,
          ['encrypt', 'decrypt']
        );
        return cachedCryptoKey;
      }
    }

    const generated = await window.crypto.subtle.generateKey(
      { name: 'AES-GCM', length: 256 },
      true,
      ['encrypt', 'decrypt']
    );
    const exported = new Uint8Array(await window.crypto.subtle.exportKey('raw', generated));
    localStorage.setItem(ROUTE_KEY_STORAGE, bytesToBase64Url(exported));
    cachedCryptoKey = generated;
    return cachedCryptoKey;
  } catch {
    return null;
  }
}

function isValidPage(value: unknown): value is PageId {
  return typeof value === 'string' && (VALID_PAGES as readonly string[]).includes(value);
}

/**
 * Encrypts a route payload (`page` + optional `action`) into an opaque URL path:
 *   `/r/<base64url(iv[12] || aes-256-gcm-ciphertext+tag)>`
 *
 * Uses a per-browser AES-256-GCM key persisted in `localStorage` (no hardcoded
 * secret in client bundles) and a fresh random 12-byte IV on every navigation.
 */
export async function encryptRoutePath(route: ParsedRoute): Promise<string> {
  const payload = JSON.stringify({
    p: route.page,
    ...(route.action ? { a: route.action } : {}),
  });
  const encoded = new TextEncoder().encode(payload);

  const key = await getOrCreateRouteKey();
  if (key) {
    try {
      const iv = window.crypto.getRandomValues(new Uint8Array(12));
      const cipherBuf = await window.crypto.subtle.encrypt(
        { name: 'AES-GCM', iv },
        key,
        encoded
      );
      const cipherBytes = new Uint8Array(cipherBuf);
      const combined = new Uint8Array(iv.length + cipherBytes.length);
      combined.set(iv, 0);
      combined.set(cipherBytes, iv.length);
      return `${ENCRYPTED_ROUTE_PREFIX}${bytesToBase64Url(combined)}`;
    } catch {
      // fall through only when Web Crypto fails
    }
  }

  // Fallback only if Web Crypto is unavailable (e.g., non-secure context)
  return `${ENCRYPTED_ROUTE_PREFIX}${bytesToBase64Url(encoded)}`;
}

/**
 * Decrypts an encrypted `/r/<token>` URL path back into a validated `ParsedRoute`.
 * Returns `null` if the path is not an encrypted token or cannot be decrypted.
 */
export async function decryptRoutePath(pathname: string): Promise<ParsedRoute | null> {
  if (!pathname.startsWith(ENCRYPTED_ROUTE_PREFIX)) return null;
  const token = pathname.slice(ENCRYPTED_ROUTE_PREFIX.length).split('/')[0].trim();
  if (!token) return null;

  const combined = base64UrlToBytes(token);
  if (!combined) return null;

  const key = await getOrCreateRouteKey();
  if (key) {
    if (combined.length <= 12) return null;
    try {
      const iv = combined.slice(0, 12);
      const ciphertext = combined.slice(12);
      const plainBuf = await window.crypto.subtle.decrypt(
        { name: 'AES-GCM', iv },
        key,
        ciphertext
      );
      const parsed = JSON.parse(new TextDecoder().decode(plainBuf)) as {
        p?: unknown;
        a?: unknown;
      };
      if (isValidPage(parsed.p)) {
        return {
          page: parsed.p,
          action: typeof parsed.a === 'string' ? parsed.a : undefined,
        };
      }
      return null;
    } catch {
      // Undecryptable token (tampered or from another browser/key) -> caller falls back to dashboard
      return null;
    }
  }

  // Fallback decode only when Web Crypto is unavailable in the environment
  try {
    const raw = JSON.parse(new TextDecoder().decode(combined)) as {
      p?: unknown;
      a?: unknown;
    };
    if (isValidPage(raw.p)) {
      return {
        page: raw.p,
        action: typeof raw.a === 'string' ? raw.a : undefined,
      };
    }
  } catch {
    return null;
  }

  return null;
}

/**
 * Reads a legacy plaintext hash route (`#expenses?action=add`) so existing
 * bookmarks continue working and can immediately be upgraded to `/r/<token>`.
 */
export function parseLegacyHashRoute(hash: string): ParsedRoute | null {
  const raw = hash.replace(/^#/, '').trim();
  if (!raw) return null;
  const [pagePart, queryPart] = raw.split('?');
  if (!isValidPage(pagePart)) return null;
  const params = new URLSearchParams(queryPart || '');
  return { page: pagePart, action: params.get('action') || undefined };
}

export function isEncryptedPathname(pathname: string): boolean {
  return pathname.startsWith(ENCRYPTED_ROUTE_PREFIX);
}
