import {
  ShieldCheck,
  Wifi,
  WifiOff,
  Cpu,
  Cloud,
  Lock,
  Settings2,
  SlidersHorizontal,
} from 'lucide-react';
import type { FirebaseStatus, PrivacyMode } from '../lib/types';

interface TopStatusBarProps {
  isExtension: boolean;
  firebaseStatus: FirebaseStatus;
  privacyMode: PrivacyMode;
  onPrivacyModeChange: (mode: PrivacyMode) => void;
  offlineSimulated: boolean;
  onToggleOffline: () => void;
  onOpenConfigModal: () => void;
}

export function TopStatusBar({
  isExtension,
  firebaseStatus,
  privacyMode,
  onPrivacyModeChange,
  offlineSimulated,
  onToggleOffline,
  onOpenConfigModal,
}: TopStatusBarProps) {
  return (
    <header className="border-b border-slate-800/90 bg-slate-950/95 px-3.5 py-2.5 backdrop-blur-md">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Brand & Environment Badge */}
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-400 shadow-[0_0_16px_rgba(16,185,129,0.18)]">
            <ShieldCheck className="h-4.5 w-4.5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-semibold tracking-tight text-slate-50">
                CloakBrief
              </h1>
              <span className="text-[11px] font-medium text-slate-500">·</span>
              <span className="text-[11px] font-medium text-emerald-400">
                Hybrid Privacy Firewall
              </span>
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px]">
              <span className="rounded border border-slate-700/80 bg-slate-900 px-1.5 py-0.5 font-mono text-slate-300">
                {isExtension ? 'MV3 SidePanel' : 'Web Playground'}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono ${
                  offlineSimulated
                    ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                    : firebaseStatus.initialized
                      ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300'
                      : 'border-slate-700 bg-slate-900 text-slate-400'
                }`}
              >
                <Cpu className="h-2.5 w-2.5" />
                Gemini Nano 4
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono ${
                  offlineSimulated
                    ? 'border-slate-700 bg-slate-900 text-slate-500 line-through'
                    : firebaseStatus.initialized
                      ? 'border-indigo-500/40 bg-indigo-500/10 text-indigo-300'
                      : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                }`}
              >
                <Cloud className="h-2.5 w-2.5" />
                {firebaseStatus.initialized ? 'Firebase AI Live' : 'Demo Mode'}
              </span>
            </div>
          </div>
        </div>

        {/* Controls: Privacy Mode + Offline Switch + Config */}
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Remote Config Privacy Mode Selector */}
          <div
            className="flex items-center rounded-lg border border-slate-800 bg-slate-900/90 p-0.5 text-[10px]"
            title="Remote Config InferenceMode Policy"
          >
            <button
              type="button"
              onClick={() => onPrivacyModeChange('strict')}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-mono font-medium transition ${
                privacyMode === 'strict'
                  ? 'bg-emerald-500/20 text-emerald-300 shadow-inner'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Lock className="h-2.5 w-2.5" />
              strict: ONLY_ON_DEVICE
            </button>
            <button
              type="button"
              onClick={() => onPrivacyModeChange('balanced')}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-mono font-medium transition ${
                privacyMode === 'balanced'
                  ? 'bg-cyan-500/20 text-cyan-300 shadow-inner'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <SlidersHorizontal className="h-2.5 w-2.5" />
              balanced: PREFER_ON_DEVICE
            </button>
          </div>

          {/* Simulate Offline Mode Switch */}
          <button
            type="button"
            onClick={onToggleOffline}
            aria-pressed={offlineSimulated}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-medium transition ${
              offlineSimulated
                ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
                : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700 hover:text-white'
            }`}
            title="Simulate Air-Gapped / Offline Execution"
          >
            {offlineSimulated ? (
              <WifiOff className="h-3.5 w-3.5 text-amber-400" />
            ) : (
              <Wifi className="h-3.5 w-3.5 text-emerald-400" />
            )}
            <span>{offlineSimulated ? 'Offline Sim' : 'Online'}</span>
          </button>

          {/* Firebase Config Modal Trigger */}
          <button
            type="button"
            onClick={onOpenConfigModal}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 px-2 py-1 text-[11px] font-medium text-slate-300 transition hover:border-slate-600 hover:text-white"
            title="Firebase Credentials / Judge Demo Config"
          >
            <Settings2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Config</span>
          </button>
        </div>
      </div>
    </header>
  );
}
