import { useEffect, useState, type FormEvent } from 'react';
import { X, Shield, KeyRound, CheckCircle2, RotateCcw } from 'lucide-react';
import {
  clearExtensionDebugToken,
  clearRuntimeFirebaseConfig,
  getActiveExtensionDebugToken,
  getActiveFirebaseConfig,
  isChromeExtensionRuntime,
  readPersistedExtensionDebugToken,
  refreshAppCheckTokenOnAuthError,
  saveExtensionDebugToken,
  setRuntimeFirebaseConfig,
} from '../lib/firebase';
import type { FirebaseRuntimeConfig, FirebaseStatus } from '../lib/types';

interface FirebaseConfigModalProps {
  open: boolean;
  firebaseStatus: FirebaseStatus;
  onClose: () => void;
  onConfigUpdated: () => Promise<void>;
}

export function FirebaseConfigModal({
  open,
  firebaseStatus,
  onClose,
  onConfigUpdated,
}: FirebaseConfigModalProps) {
  const existing = getActiveFirebaseConfig().config;
  const isExt = isChromeExtensionRuntime();

  const [apiKey, setApiKey] = useState(existing?.apiKey ?? '');
  const [projectId, setProjectId] = useState(existing?.projectId ?? '');
  const [appId, setAppId] = useState(existing?.appId ?? '');
  const [authDomain, setAuthDomain] = useState(existing?.authDomain ?? '');
  const [messagingSenderId, setMessagingSenderId] = useState(existing?.messagingSenderId ?? '');
  const [appCheckSiteKey, setAppCheckSiteKey] = useState(existing?.appCheckSiteKey ?? '');
  const [appCheckDebugToken, setAppCheckDebugToken] = useState(
    existing?.appCheckDebugToken?.toLowerCase() === 'true'
      ? ''
      : (existing?.appCheckDebugToken ?? '')
  );
  const [saving, setSaving] = useState(false);

  // Sync latest config + persisted extension debug token every time the modal opens
  useEffect(() => {
    if (!open) return;
    const active = getActiveFirebaseConfig().config;
    setApiKey(active?.apiKey ?? '');
    setProjectId(active?.projectId ?? '');
    setAppId(active?.appId ?? '');
    setAuthDomain(active?.authDomain ?? '');
    setMessagingSenderId(active?.messagingSenderId ?? '');
    setAppCheckSiteKey(active?.appCheckSiteKey ?? '');

    const rawToken =
      active?.appCheckDebugToken?.toLowerCase() === 'true'
        ? ''
        : (active?.appCheckDebugToken ?? '');

    if (rawToken) {
      setAppCheckDebugToken(rawToken);
    } else if (isExt) {
      const memToken = getActiveExtensionDebugToken();
      if (memToken) {
        setAppCheckDebugToken(memToken);
      } else {
        void readPersistedExtensionDebugToken().then((saved) => {
          if (saved) setAppCheckDebugToken(saved);
        });
      }
    } else {
      setAppCheckDebugToken('');
    }
  }, [open, isExt]);

  if (!open) return null;

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!apiKey.trim() || !projectId.trim() || !appId.trim()) return;
    setSaving(true);
    const trimmedDebugToken = appCheckDebugToken.trim();
    const runtimeConfig: FirebaseRuntimeConfig = {
      apiKey: apiKey.trim(),
      projectId: projectId.trim(),
      appId: appId.trim(),
      authDomain: authDomain.trim() || `${projectId.trim()}.firebaseapp.com`,
      storageBucket: `${projectId.trim()}.firebasestorage.app`,
      messagingSenderId: messagingSenderId.trim(),
      appCheckSiteKey: appCheckSiteKey.trim() || undefined,
      appCheckProvider: 'enterprise',
      appCheckDebugToken: trimmedDebugToken || undefined,
    };
    setRuntimeFirebaseConfig(runtimeConfig);
    if (isExt && trimmedDebugToken && trimmedDebugToken.toLowerCase() !== 'true') {
      await saveExtensionDebugToken(trimmedDebugToken);
    }
    await onConfigUpdated();
    await refreshAppCheckTokenOnAuthError();
    setSaving(false);
    onClose();
  };

  const handleResetDemo = async () => {
    setSaving(true);
    clearRuntimeFirebaseConfig();
    if (isExt) {
      await clearExtensionDebugToken();
    }
    setApiKey('');
    setProjectId('');
    setAppId('');
    setAuthDomain('');
    setMessagingSenderId('');
    setAppCheckSiteKey('');
    setAppCheckDebugToken('');
    await onConfigUpdated();
    setSaving(false);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="firebase-config-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-700/80 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-emerald-400" />
            <h2 id="firebase-config-title" className="text-sm font-semibold text-slate-100">
              Firebase Credentials / Judge Demo Config
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5">
          {/* Status Banner */}
          <div
            className={`mb-4 flex items-start gap-2.5 rounded-lg border px-3 py-2.5 text-xs ${
              firebaseStatus.initialized && !firebaseStatus.error
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                : 'border-amber-500/30 bg-amber-500/10 text-amber-200'
            }`}
          >
            {firebaseStatus.initialized && !firebaseStatus.error ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            ) : (
              <Shield className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            )}
            <div className="min-w-0">
              <div className="font-semibold">
                {firebaseStatus.initialized
                  ? `Connected to Firebase AI Logic (${firebaseStatus.source} config)`
                  : 'Running in Local Judge Demo Mode (No .env.local required)'}
              </div>
              <p className="mt-0.5 text-[11px] opacity-85">
                {isExt
                  ? 'Chrome Extension MV3 uses a CSP-safe CustomProvider to exchange your registered App Check debug UUID directly for a live JWT (persisted in chrome.storage.local).'
                  : 'Runtime credentials pasted here are stored strictly in sessionStorage and wiped when the tab closes.'}
              </p>
              {firebaseStatus.error && (
                <p className="mt-1 break-words font-mono text-[10px] text-rose-300">
                  {firebaseStatus.error}
                </p>
              )}
            </div>
          </div>

          <form onSubmit={handleSave} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-[11px] font-medium text-slate-300">
                API Key *
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="AIzaSy..."
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                />
              </label>
              <label className="block text-[11px] font-medium text-slate-300">
                Project ID *
                <input
                  type="text"
                  value={projectId}
                  onChange={(e) => setProjectId(e.target.value)}
                  placeholder="my-cloakbrief-project"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-[11px] font-medium text-slate-300">
                App ID *
                <input
                  type="text"
                  value={appId}
                  onChange={(e) => setAppId(e.target.value)}
                  placeholder="1:123456:web:abcdef"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                />
              </label>
              <label className="block text-[11px] font-medium text-slate-300">
                Auth Domain (optional)
                <input
                  type="text"
                  value={authDomain}
                  onChange={(e) => setAuthDomain(e.target.value)}
                  placeholder="project.firebaseapp.com"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-[11px] font-medium text-slate-300">
                App Check Site Key (optional)
                <input
                  type="text"
                  value={appCheckSiteKey}
                  onChange={(e) => setAppCheckSiteKey(e.target.value)}
                  placeholder="reCAPTCHA Enterprise / v3"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                />
              </label>
              <label className="block text-[11px] font-medium text-slate-300">
                App Check Debug Token {isExt ? '(Registered UUID)' : '(optional)'}
                <input
                  type="text"
                  value={appCheckDebugToken}
                  onChange={(e) => setAppCheckDebugToken(e.target.value)}
                  placeholder="Paste registered App Check UUID"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={handleResetDemo}
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-slate-500 hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Session Overrides
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-400 hover:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || !apiKey.trim() || !projectId.trim() || !appId.trim()}
                  className="rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-40"
                >
                  {saving ? 'Exchanging JWT…' : 'Save & Verify Connection'}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
