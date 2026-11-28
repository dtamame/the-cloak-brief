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
let activeAI: AI | null = null;
let cachedRemoteValues: RemoteConfigValues = { ...DEFAULT_REMOTE_CONFIG };

let currentStatus: FirebaseStatus = {
  configured: false,
  initialized: false,
  authUid: null,
  appCheckActive: false,
  remoteConfigLoaded: false,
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

export function getRemoteConfigValues(): RemoteConfigValues {
  return { ...cachedRemoteValues };
}

function isLocalOrExtensionContext(): boolean {
  if (typeof window === 'undefined') return false;
  const protocol = window.location.protocol;
  const hostname = window.location.hostname;
  return (
    protocol === 'chrome-extension:' ||
    hostname === 'localhost' ||
    hostname === '127.0.0.1'
  );
}

export async function initializeFirebaseServices(): Promise<{
  status: FirebaseStatus;
  remoteConfig: RemoteConfigValues;
}> {
  const { config, source } = getActiveFirebaseConfig();

  if (!config) {
    currentStatus = {
      configured: false,
      initialized: false,
      authUid: null,
      appCheckActive: false,
      remoteConfigLoaded: false,
      source: 'none',
      error: null,
    };
    return { status: getFirebaseStatus(), remoteConfig: getRemoteConfigValues() };
  }

  try {
    // Re-initialize cleanly if config changed at runtime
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

    // 1. Firebase AI Logic (official GoogleAIBackend)
    activeAI = getAI(activeApp, { backend: new GoogleAIBackend() });

    // 2. App Check (Enterprise/V3 on web + Debug Token on extension/localhost)
    // IMPORTANT: Always assign self.FIREBASE_APPCHECK_DEBUG_TOKEN BEFORE initializeAppCheck()
    let appCheckActive = false;
    if (typeof self !== 'undefined') {
      const debugTarget = self as unknown as AppCheckDebugGlobal;
      if (config.appCheckDebugToken) {
        debugTarget.FIREBASE_APPCHECK_DEBUG_TOKEN =
          config.appCheckDebugToken.toLowerCase() === 'true'
            ? true
            : config.appCheckDebugToken;
      } else if (isLocalOrExtensionContext() && config.appCheckSiteKey) {
        debugTarget.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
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
      source,
      error: null,
    };
  } catch (err: unknown) {
    activeAI = null;
    const message = err instanceof Error ? err.message : 'Firebase initialization failed';
    currentStatus = {
      configured: true,
      initialized: false,
      authUid: null,
      appCheckActive: false,
      remoteConfigLoaded: false,
      source,
      error: message,
    };
  }

  return { status: getFirebaseStatus(), remoteConfig: getRemoteConfigValues() };
}
