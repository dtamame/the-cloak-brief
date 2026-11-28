import { initializeApp, getApps, deleteApp, type FirebaseApp } from 'firebase/app';
import { getAuth, signInAnonymously, type Auth } from 'firebase/auth';
import {
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
  ReCaptchaV3Provider,
  type AppCheck,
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

export function getRemoteConfigValues(): RemoteConfigValues {
  return { ...cachedRemoteValues };
}

function isProductionHostingDomain(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  return host.endsWith('.web.app') || host.endsWith('.firebaseapp.com');
}

function isLocalOrExtensionContext(): boolean {
  if (typeof window === 'undefined') return false;
  const protocol = window.location.protocol;
  const hostname = window.location.hostname.toLowerCase();
  return (
    protocol === 'chrome-extension:' ||
    hostname === 'localhost' ||
    hostname === '127.0.0.1'
  );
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

      // 1. App Check FIRST (Enterprise/V3 on web + Debug Token ONLY on dev/localhost/chrome-extension://)
      // Production *.web.app / *.firebaseapp.com domains NEVER activate a debug token.
      let appCheckActive = false;
      if (typeof self !== 'undefined') {
        const debugTarget = self as unknown as AppCheckDebugGlobal;
        const isProdHosting = isProductionHostingDomain();
        const isExtensionProto =
          typeof window !== 'undefined' && window.location.protocol === 'chrome-extension:';
        const allowDebugToken = !isProdHosting && (import.meta.env.DEV || isLocalOrExtensionContext());

        if (allowDebugToken) {
          if (isExtensionProto) {
            debugTarget.FIREBASE_APPCHECK_DEBUG_TOKEN =
              source === 'session' && config.appCheckDebugToken
                ? config.appCheckDebugToken.toLowerCase() === 'true'
                  ? true
                  : config.appCheckDebugToken
                : true;
          } else if (config.appCheckDebugToken) {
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
          const provider =
            config.appCheckProvider === 'v3'
              ? new ReCaptchaV3Provider(config.appCheckSiteKey)
              : new ReCaptchaEnterpriseProvider(config.appCheckSiteKey);

          activeAppCheck = initializeAppCheck(activeApp, {
            provider,
            isTokenAutoRefreshEnabled: true,
          });
          appCheckActive = Boolean(activeAppCheck);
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
        error: null,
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
