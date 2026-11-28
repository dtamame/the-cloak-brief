import { initializeApp, getApps, deleteApp, type FirebaseApp } from 'firebase/app';
import { getAuth, signInAnonymously, type Auth } from 'firebase/auth';
import {
  initializeAppCheck,
  CustomProvider,
  ReCaptchaEnterpriseProvider,
  ReCaptchaV3Provider,
  getToken as getAppCheckToken,
  type AppCheck,
  type AppCheckToken,
} from 'firebase/app-check';
import {
  getRemoteConfig,
  fetchAndActivate,
  getString,
  getNumber,
  type RemoteConfig,
} from 'firebase/remote-config';
import { getFirestore, type Firestore } from 'firebase/firestore';
import { getAI, GoogleAIBackend, type AI } from 'firebase/ai';
import type { FirebaseRuntimeConfig, FirebaseStatus, PrivacyMode, RemoteConfigValues } from './types';

const SESSION_CONFIG_KEY = 'cloakbrief_runtime_firebase_config';
const EXT_DEBUG_TOKEN_KEY = 'cloakbrief_ext_appcheck_debug_token';

export const SDK_DEFAULT_CLOUD_MODEL = 'gemini-3.5-flash-lite';

export const DEFAULT_REMOTE_CONFIG: RemoteConfigValues = {
  privacy_mode: 'balanced',
  max_local_chars: 3500,
  cloud_synthesis_model: SDK_DEFAULT_CLOUD_MODEL,
};

interface AppCheckDebugGlobal {
  FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean | string;
}

/**
 * Formats Firebase AI Logic / App Check errors into actionable UI diagnostics.
 */
export function formatFirebaseRuntimeError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? 'Unknown Firebase error');
  const lower = raw.toLowerCase();

  if (lower.includes('403') || lower.includes('app check') || lower.includes('appcheck') || lower.includes('attestation')) {
    return `Firebase App Check / 403 Error: ${raw}. Register the FIREBASE_APPCHECK_DEBUG_TOKEN printed in DevTools Console under Firebase Console → App Check → Apps → Manage debug tokens.`;
  }
  if (lower.includes('404') || lower.includes('not found')) {
    return `Firebase AI Model 404: ${raw}. Automatically retried with SDK default (${SDK_DEFAULT_CLOUD_MODEL}).`;
  }
  return `Firebase AI Logic runtime notice: ${raw}`;
}

let activeApp: FirebaseApp | null = null;
let activeAuth: Auth | null = null;
let activeAppCheck: AppCheck | null = null;
let activeRemoteConfig: RemoteConfig | null = null;
let activeFirestore: Firestore | null = null;
let activeAI: AI | null = null;
let cachedRemoteValues: RemoteConfigValues = { ...DEFAULT_REMOTE_CONFIG };
let inFlightInit: Promise<{ status: FirebaseStatus; remoteConfig: RemoteConfigValues }> | null = null;
let initializedSignature: string | null = null;

let currentStatus: FirebaseStatus = {
  configured: false,
  initialized: false,
  authUid: null,
  appCheckActive: false,
  remoteConfigLoaded: false,
  firestoreReady: false,
  source: 'none',
  error: null,
};

function readEnvConfig(): FirebaseRuntimeConfig | null {
  const env = import.meta.env;
  const apiKey = (env.VITE_FIREBASE_API_KEY ?? '').trim();
  const projectId = (env.VITE_FIREBASE_PROJECT_ID ?? '').trim();
  const appId = (env.VITE_FIREBASE_APP_ID ?? '').trim();

  if (!apiKey || !projectId || !appId) {
    return null;
  }

  const providerRaw = (env.VITE_FIREBASE_APPCHECK_PROVIDER ?? 'enterprise').trim().toLowerCase();

  return {
    apiKey,
    authDomain: (env.VITE_FIREBASE_AUTH_DOMAIN ?? `${projectId}.firebaseapp.com`).trim(),
    projectId,
    storageBucket: (env.VITE_FIREBASE_STORAGE_BUCKET ?? `${projectId}.firebasestorage.app`).trim(),
    messagingSenderId: (env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? '').trim(),
    appId,
    appCheckSiteKey: (env.VITE_FIREBASE_APPCHECK_SITE_KEY ?? '').trim() || undefined,
    appCheckProvider: providerRaw === 'v3' ? 'v3' : 'enterprise',
    appCheckDebugToken: (env.VITE_FIREBASE_APPCHECK_DEBUG_TOKEN ?? '').trim() || undefined,
  };
}

function readSessionConfig(): FirebaseRuntimeConfig | null {
  if (typeof window === 'undefined' || !window.sessionStorage) {
    return null;
  }
  try {
    const raw = window.sessionStorage.getItem(SESSION_CONFIG_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<FirebaseRuntimeConfig>;
    if (!parsed.apiKey || !parsed.projectId || !parsed.appId) {
      return null;
    }
    return {
      apiKey: parsed.apiKey.trim(),
      authDomain: (parsed.authDomain ?? `${parsed.projectId}.firebaseapp.com`).trim(),
      projectId: parsed.projectId.trim(),
      storageBucket: (parsed.storageBucket ?? `${parsed.projectId}.firebasestorage.app`).trim(),
      messagingSenderId: (parsed.messagingSenderId ?? '').trim(),
      appId: parsed.appId.trim(),
      appCheckSiteKey: parsed.appCheckSiteKey?.trim() || undefined,
      appCheckProvider: parsed.appCheckProvider === 'v3' ? 'v3' : 'enterprise',
      appCheckDebugToken: parsed.appCheckDebugToken?.trim() || undefined,
    };
  } catch {
    return null;
  }
}

export function getActiveFirebaseConfig(): {
  config: FirebaseRuntimeConfig | null;
  source: 'env' | 'session' | 'none';
} {
  const sessionCfg = readSessionConfig();
  if (sessionCfg) {
    return { config: sessionCfg, source: 'session' };
  }
  const envCfg = readEnvConfig();
  if (envCfg) {
    return { config: envCfg, source: 'env' };
  }
  return { config: null, source: 'none' };
}

export function isFirebaseConfigured(): boolean {
  return getActiveFirebaseConfig().config !== null;
}

export function setRuntimeFirebaseConfig(config: FirebaseRuntimeConfig): void {
  if (typeof window !== 'undefined' && window.sessionStorage) {
    window.sessionStorage.setItem(SESSION_CONFIG_KEY, JSON.stringify(config));
  }
}

export function clearRuntimeFirebaseConfig(): void {
  if (typeof window !== 'undefined' && window.sessionStorage) {
    window.sessionStorage.removeItem(SESSION_CONFIG_KEY);
  }
}

export function getFirebaseStatus(): FirebaseStatus {
  return { ...currentStatus };
}

export function getFirebaseAI(): AI | null {
  return activeAI;
}

export function getFirebaseFirestore(): Firestore | null {
  return activeFirestore;
}

export function getFirebaseAppCheck(): AppCheck | null {
  return activeAppCheck;
}

/**
 * Forces a fresh App Check token exchange (bypassing memory & IndexedDB caches).
 * Used automatically to recover from stale/expired token 401/403 responses.
 */
export async function refreshAppCheckTokenOnAuthError(): Promise<boolean> {
  if (!activeAppCheck) return false;
  try {
    const result = await getAppCheckToken(activeAppCheck, true);
    return Boolean(result?.token && result.token.split('.').length === 3);
  } catch (err: unknown) {
    console.error('[CloakBrief][AppCheck] Force token refresh failed:', err);
    return false;
  }
}

/**
 * Clears stale cached App Check tokens from IndexedDB so an outdated or invalid
 * extension token can never linger across reloads or debug token updates.
 */
async function clearStaleAppCheckIndexedDb(): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  try {
    await new Promise<void>((resolve) => {
      const req = indexedDB.deleteDatabase('firebase-app-check-database');
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
      req.onblocked = () => resolve();
    });
  } catch {
    // Ignore IndexedDB errors in restricted contexts
  }
}

export function getRemoteConfigValues(): RemoteConfigValues {
  return { ...cachedRemoteValues };
}

export function isChromeExtensionRuntime(): boolean {
  const hasChromeRuntimeId =
    typeof chrome !== 'undefined' && Boolean(chrome.runtime?.id);
  const isExtProtocol =
    typeof window !== 'undefined' &&
    window.location?.protocol === 'chrome-extension:';
  return hasChromeRuntimeId || isExtProtocol;
}

function isProductionHostingDomain(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  return host.endsWith('.web.app') || host.endsWith('.firebaseapp.com');
}

function isLocalOrExtensionContext(): boolean {
  if (isChromeExtensionRuntime()) return true;
  if (typeof window === 'undefined') return false;
  const hostname = window.location.hostname.toLowerCase();
  return hostname === 'localhost' || hostname === '127.0.0.1';
}

/**
 * Parses a Protobuf Duration TTL string (e.g. "3600s") into milliseconds.
 */
export function parseProtobufTtlMs(ttl: string | undefined): number {
  if (!ttl) return 3_600_000;
  const match = ttl.match(/^([\d.]+)s$/);
  if (!match || Number.isNaN(Number(match[1]))) {
    return 3_600_000;
  }
  return Math.max(60_000, Math.round(Number(match[1]) * 1000));
}

async function resolveExtensionDebugTokenAsync(
  config: FirebaseRuntimeConfig
): Promise<string> {
  const configured = config.appCheckDebugToken?.trim();
  if (configured && configured.toLowerCase() !== 'true') {
    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      void chrome.storage.local.set({ [EXT_DEBUG_TOKEN_KEY]: configured }).catch(() => {});
    }
    return configured;
  }

  // Check chrome.storage.local for a previously saved extension debug token
  if (typeof chrome !== 'undefined' && chrome.storage?.local) {
    try {
      const stored = await chrome.storage.local.get(EXT_DEBUG_TOKEN_KEY);
      const saved = stored[EXT_DEBUG_TOKEN_KEY];
      if (typeof saved === 'string' && saved.trim().length >= 16) {
        return saved.trim();
      }
    } catch {
      // Ignore storage access errors
    }
  }

  if (typeof self !== 'undefined') {
    const existingGlobal = (self as unknown as AppCheckDebugGlobal).FIREBASE_APPCHECK_DEBUG_TOKEN;
    if (typeof existingGlobal === 'string' && existingGlobal.trim().length >= 16) {
      return existingGlobal.trim();
    }
  }

  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      const cached = window.sessionStorage.getItem(EXT_DEBUG_TOKEN_KEY);
      if (cached && cached.length >= 16) {
        return cached;
      }
      const generated = crypto.randomUUID().toUpperCase();
      window.sessionStorage.setItem(EXT_DEBUG_TOKEN_KEY, generated);
      if (typeof chrome !== 'undefined' && chrome.storage?.local) {
        void chrome.storage.local.set({ [EXT_DEBUG_TOKEN_KEY]: generated }).catch(() => {});
      }
      return generated;
    }
  } catch {
    // Fallback to ephemeral UUID if storage is restricted
  }

  return crypto.randomUUID().toUpperCase();
}

/**
 * Exchanges a Firebase App Check debug token directly over HTTPS without loading
 * any external reCAPTCHA script (100% Chrome Extension MV3 CSP compliant).
 * Returns a real Firebase App Check JWT (never the raw debug UUID).
 */
export async function exchangeExtensionDebugToken(
  config: Pick<FirebaseRuntimeConfig, 'projectId' | 'appId' | 'apiKey'>,
  debugToken: string
): Promise<AppCheckToken> {
  const endpoint = `https://firebaseappcheck.googleapis.com/v1beta/projects/${encodeURIComponent(
    config.projectId
  )}/apps/${encodeURIComponent(config.appId)}:exchangeDebugToken?key=${encodeURIComponent(
    config.apiKey
  )}`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ debugToken }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    let serverMessage = errText.slice(0, 220);
    try {
      const parsed = JSON.parse(errText) as { error?: { message?: string; status?: string } };
      if (parsed?.error?.message) {
        serverMessage = `${parsed.error.status ?? res.status}: ${parsed.error.message}`;
      }
    } catch {
      // Keep raw snippet
    }

    console.error('[CloakBrief][AppCheck] :exchangeDebugToken failed', {
      httpStatus: res.status,
      projectId: config.projectId,
      appId: config.appId,
      debugTokenPrefix: `${debugToken.slice(0, 8)}…`,
      serverMessage,
    });

    if (res.status === 403 || res.status === 401) {
      throw new Error(
        `App Check debug token rejected (HTTP ${res.status} — ${serverMessage}). Register token "${debugToken}" in Firebase Console → App Check → Apps → Manage debug tokens, or paste your registered UUID in Config.`
      );
    }
    throw new Error(
      `App Check debug exchange failed (HTTP ${res.status}): ${serverMessage}`
    );
  }

  const data = (await res.json()) as { token?: string; ttl?: string };
  if (!data.token || data.token.split('.').length !== 3) {
    console.error('[CloakBrief][AppCheck] Unexpected non-JWT response from :exchangeDebugToken', {
      hasToken: Boolean(data.token),
      ttl: data.ttl,
    });
    throw new Error('App Check debug exchange returned an invalid non-JWT token.');
  }

  return {
    token: data.token,
    expireTimeMillis: Date.now() + parseProtobufTtlMs(data.ttl),
  };
}

export async function initializeFirebaseServices(forceReinit = false): Promise<{
  status: FirebaseStatus;
  remoteConfig: RemoteConfigValues;
}> {
  const { config, source } = getActiveFirebaseConfig();
  const signature = config ? `${source}:${config.projectId}:${config.appId}:${config.apiKey}:${config.appCheckSiteKey ?? ''}:${config.appCheckDebugToken ?? ''}` : 'none';

  if (!forceReinit && inFlightInit && initializedSignature === signature) {
    return inFlightInit;
  }
  if (!forceReinit && currentStatus.initialized && initializedSignature === signature) {
    return { status: getFirebaseStatus(), remoteConfig: getRemoteConfigValues() };
  }

  initializedSignature = signature;

  const task = (async () => {
    if (!config) {
      activeFirestore = null;
      currentStatus = {
        configured: false,
        initialized: false,
        authUid: null,
        appCheckActive: false,
        remoteConfigLoaded: false,
        firestoreReady: false,
        source: 'none',
        error: null,
      };
      return { status: getFirebaseStatus(), remoteConfig: getRemoteConfigValues() };
    }

    try {
      // Re-initialize cleanly only if config changed or forceReinit requested
      const existing = getApps();
      if (existing.length > 0) {
        await Promise.all(existing.map((appInstance) => deleteApp(appInstance)));
      }

      activeApp = initializeApp({
        apiKey: config.apiKey,
        authDomain: config.authDomain,
        projectId: config.projectId,
        storageBucket: config.storageBucket,
        messagingSenderId: config.messagingSenderId,
        appId: config.appId,
      });

      // 1. Environment-Aware App Check (initialized strictly BEFORE getAI)
      // - Chrome Extension MV3 (chrome-extension:// or chrome.runtime.id):
      //   NEVER instantiate ReCaptchaEnterpriseProvider/ReCaptchaV3Provider (blocked by MV3 CSP).
      //   Use CustomProvider exchanging the debug token directly via Firebase App Check REST API.
      // - Standard http:/https: Web Origins:
      //   Use ReCaptchaEnterpriseProvider / ReCaptchaV3Provider; production *.web.app never uses debug tokens.
      let appCheckActive = false;
      let appCheckNotice: string | null = null;
      if (typeof self !== 'undefined') {
        const debugTarget = self as unknown as AppCheckDebugGlobal;
        const isExtRuntime = isChromeExtensionRuntime();
        const isProdHosting = isProductionHostingDomain();

        if (isExtRuntime) {
          const extDebugToken = await resolveExtensionDebugTokenAsync(config);
          console.info(
            `[CloakBrief] Chrome Extension MV3 App Check CustomProvider active (debug token: ${extDebugToken})`
          );

          // Clear stale cached IndexedDB tokens before initializing CustomProvider
          // so old/invalid tokens from earlier sessions never cause 401s.
          await clearStaleAppCheckIndexedDb();

          // Keep global debug flag unset while initializing so @firebase/app-check
          // NEVER locks into static debugState and ALWAYS delegates to CustomProvider.getToken().
          delete debugTarget.FIREBASE_APPCHECK_DEBUG_TOKEN;

          const extensionProvider = new CustomProvider({
            getToken: () => exchangeExtensionDebugToken(config, extDebugToken),
          });

          activeAppCheck = initializeAppCheck(activeApp, {
            provider: extensionProvider,
            isTokenAutoRefreshEnabled: true,
          });
          appCheckActive = Boolean(activeAppCheck);

          // Force-refresh immediately to verify a real exchanged App Check JWT is issued
          try {
            const exchanged = await getAppCheckToken(activeAppCheck, true);
            if (!exchanged?.token || exchanged.token.split('.').length !== 3) {
              appCheckNotice = `Chrome Extension App Check returned an invalid token. Open Config and paste a registered debug UUID (or register "${extDebugToken}" in Firebase Console → App Check → Apps → Manage debug tokens).`;
            }
          } catch (probeErr: unknown) {
            const detail = probeErr instanceof Error ? probeErr.message : String(probeErr);
            appCheckNotice = detail.includes('Register token')
              ? detail
              : `Chrome Extension App Check debug token "${extDebugToken}" is not registered yet. Register it in Firebase Console → App Check → Apps → Manage debug tokens, or open Config and paste your registered UUID.`;
          }
        } else {
          const allowDebugToken =
            !isProdHosting && (import.meta.env.DEV || isLocalOrExtensionContext());

          if (allowDebugToken) {
            if (config.appCheckDebugToken) {
              debugTarget.FIREBASE_APPCHECK_DEBUG_TOKEN =
                config.appCheckDebugToken.toLowerCase() === 'true'
                  ? true
                  : config.appCheckDebugToken;
            } else if (config.appCheckSiteKey) {
              debugTarget.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
            }
          } else {
            delete debugTarget.FIREBASE_APPCHECK_DEBUG_TOKEN;
          }

          if (config.appCheckSiteKey) {
            const webProvider =
              config.appCheckProvider === 'v3'
                ? new ReCaptchaV3Provider(config.appCheckSiteKey)
                : new ReCaptchaEnterpriseProvider(config.appCheckSiteKey);

            activeAppCheck = initializeAppCheck(activeApp, {
              provider: webProvider,
              isTokenAutoRefreshEnabled: true,
            });
            appCheckActive = Boolean(activeAppCheck);
          }
        }
      }

      // 2. Firebase AI Logic & Cloud Firestore (initialized after App Check)
      activeAI = getAI(activeApp, { backend: new GoogleAIBackend() });
      let firestoreReady = false;
      try {
        activeFirestore = getFirestore(activeApp);
        firestoreReady = Boolean(activeFirestore);
      } catch {
        activeFirestore = null;
      }

      // 3. Anonymous Authentication
      let authUid: string | null = null;
      try {
        activeAuth = getAuth(activeApp);
        const cred = await signInAnonymously(activeAuth);
        authUid = cred.user.uid;
      } catch {
        // Anonymous Auth may not be enabled in a user's project; keep app running safely.
        authUid = null;
      }

      // 4. Remote Config with safe defaults
      let remoteConfigLoaded = false;
      try {
        activeRemoteConfig = getRemoteConfig(activeApp);
        activeRemoteConfig.settings.minimumFetchIntervalMillis = 60_000;
        activeRemoteConfig.defaultConfig = {
          privacy_mode: DEFAULT_REMOTE_CONFIG.privacy_mode,
          max_local_chars: DEFAULT_REMOTE_CONFIG.max_local_chars,
          cloud_synthesis_model: DEFAULT_REMOTE_CONFIG.cloud_synthesis_model,
        };
        await fetchAndActivate(activeRemoteConfig);
        const rawPrivacyMode = getString(activeRemoteConfig, 'privacy_mode');
        const privacyMode: PrivacyMode = rawPrivacyMode === 'strict' ? 'strict' : 'balanced';
        const maxLocalChars = getNumber(activeRemoteConfig, 'max_local_chars');
        const cloudModel = getString(activeRemoteConfig, 'cloud_synthesis_model');

        cachedRemoteValues = {
          privacy_mode: privacyMode,
          max_local_chars: maxLocalChars > 0 ? maxLocalChars : DEFAULT_REMOTE_CONFIG.max_local_chars,
          cloud_synthesis_model: cloudModel || DEFAULT_REMOTE_CONFIG.cloud_synthesis_model,
        };
        remoteConfigLoaded = true;
      } catch {
        cachedRemoteValues = { ...DEFAULT_REMOTE_CONFIG };
        remoteConfigLoaded = false;
      }

      currentStatus = {
        configured: true,
        initialized: true,
        authUid,
        appCheckActive,
        remoteConfigLoaded,
        firestoreReady,
        source,
        error: appCheckNotice,
      };
    } catch (err: unknown) {
      activeAI = null;
      activeFirestore = null;
      const message = err instanceof Error ? err.message : 'Firebase initialization failed';
      currentStatus = {
        configured: true,
        initialized: false,
        authUid: null,
        appCheckActive: false,
        remoteConfigLoaded: false,
        firestoreReady: false,
        source,
        error: message,
      };
    }

    return { status: getFirebaseStatus(), remoteConfig: getRemoteConfigValues() };
  })();

  inFlightInit = task;
  try {
    return await task;
  } finally {
    if (inFlightInit === task) {
      inFlightInit = null;
    }
  }
}
