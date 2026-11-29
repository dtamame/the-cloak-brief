import {
  ShieldCheck,
  Wifi,
  WifiOff,
  Cpu,
  Cloud,
  Lock,
  Settings2,
  SlidersHorizontal,
  Download,
  Loader2,
  RefreshCw,
  Shield,
  Zap,
} from 'lucide-react';
import type {
  FirebaseStatus,
  NanoReadinessState,
  PrivacyMode,
  WebGpuEngineState,
} from '../lib/types';

interface TopStatusBarProps {
  isExtension: boolean;
  firebaseStatus: FirebaseStatus;
  nanoReadiness: NanoReadinessState;
  webGpuState: WebGpuEngineState;
  onWarmUpNano: () => void;
  onCheckNanoStatus: () => void;
  onToggleLocalShield: () => void;
  onLoadWebGpu: () => void;
  onToggleWebGpuEnabled: () => void;
  privacyMode: PrivacyMode;
  onPrivacyModeChange: (mode: PrivacyMode) => void;
  offlineSimulated: boolean;
  onToggleOffline: () => void;
  onOpenConfigModal: () => void;
}

export function TopStatusBar({
  isExtension,
  firebaseStatus,
  nanoReadiness,
  webGpuState,
  onWarmUpNano,
  onCheckNanoStatus,
  onToggleLocalShield,
  onLoadWebGpu,
  onToggleWebGpuEnabled,
  privacyMode,
  onPrivacyModeChange,
  offlineSimulated,
  onToggleOffline,
  onOpenConfigModal,
}: TopStatusBarProps) {
  const showWarmUp =
    !offlineSimulated &&
    (nanoReadiness.status === 'downloadable' ||
      nanoReadiness.status === 'downloading' ||
      nanoReadiness.isWarmingUp);

  const showWebGpuControl =
    nanoReadiness.status !== 'available' && webGpuState.supported;

  const nanoLabel =
    nanoReadiness.status === 'available'
      ? 'Nano 4: Ready'
      : nanoReadiness.stalled
        ? `Nano 4: Stalled (${nanoReadiness.downloadProgress ?? 0}%)`
        : nanoReadiness.status === 'downloading' || nanoReadiness.isWarmingUp
          ? `Nano 4: Downloading (${nanoReadiness.downloadProgress ?? 0}%)`
          : nanoReadiness.status === 'downloadable'
            ? 'Nano 4: Downloadable'
            : 'Nano 4: Unavailable';

  const usingWebGpu =
    nanoReadiness.status !== 'available' &&
    !nanoReadiness.localShieldPreferred &&
    webGpuState.enabled &&
    webGpuState.status === 'ready';

  const usingLocalShield =
    !usingWebGpu &&
    (offlineSimulated ||
      privacyMode === 'strict' ||
      nanoReadiness.localShieldPreferred ||
      !firebaseStatus.initialized);

  const activeEngineLabel =
    nanoReadiness.status === 'available' && !offlineSimulated && !nanoReadiness.localShieldPreferred
      ? 'ON_DEVICE · GEMINI NANO 4'
      : usingWebGpu
        ? 'ON_DEVICE · WEBGPU'
        : usingLocalShield
          ? 'LOCAL_HEURISTIC_SHIELD'
          : 'CLOUD_FALLBACK · GEMINI';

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
                title="Chrome 158+: Enable chrome://flags/#prompt-api and #prompt-api-multimodal-input (Chrome 138–155 legacy: #prompt-api-for-gemini-nano & #optimization-guide-on-device-model)"
                className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono ${
                  nanoReadiness.status === 'available'
                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                    : nanoReadiness.stalled ||
                        nanoReadiness.status === 'downloadable' ||
                        nanoReadiness.status === 'downloading'
                      ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                      : 'border-slate-700 bg-slate-900 text-slate-400'
                }`}
              >
                <Cpu className="h-2.5 w-2.5" />
                {nanoLabel}
              </span>
              <span
                title="Active Layer 2 execution engine: Chrome Nano 4 -> Local WebGPU -> Local Heuristic Shield or Cloud Fallback"
                className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono font-semibold ${
                  nanoReadiness.status === 'available' && !nanoReadiness.localShieldPreferred
                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                    : usingWebGpu
                      ? 'border-fuchsia-500/50 bg-fuchsia-500/15 text-fuchsia-200'
                      : usingLocalShield
                        ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300'
                        : 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                }`}
              >
                {usingWebGpu ? (
                  <Zap className="h-2.5 w-2.5" />
                ) : (
                  <Shield className="h-2.5 w-2.5" />
                )}
                {activeEngineLabel}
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

        {/* Controls: Warm Up / Check Nano + Local WebGPU + Local Shield + Privacy Mode + Offline + Config */}
        <div className="flex flex-wrap items-center gap-1.5">
          {showWarmUp && (
            <button
              type="button"
              onClick={onWarmUpNano}
              disabled={nanoReadiness.isWarmingUp}
              title="Trigger Chrome Built-in Gemini Nano 4 weight download via firebase/ai initializeDeviceModel(); auto-detects stalls so you never hang at 0%."
              className="relative inline-flex items-center gap-1.5 overflow-hidden rounded-lg border border-amber-500/50 bg-amber-500/15 px-2.5 py-1 text-[10px] font-semibold text-amber-200 transition hover:bg-amber-500/25 disabled:opacity-80"
            >
              {nanoReadiness.downloadProgress !== null && (
                <span
                  className="pointer-events-none absolute inset-y-0 left-0 bg-emerald-500/25 transition-all duration-300"
                  style={{ width: `${nanoReadiness.downloadProgress}%` }}
                />
              )}
              <span className="relative z-10 inline-flex items-center gap-1">
                {nanoReadiness.isWarmingUp ? (
                  <Loader2 className="h-3 w-3 animate-spin text-emerald-300" />
                ) : (
                  <Download className="h-3 w-3 text-amber-300" />
                )}
                {nanoReadiness.isWarmingUp
                  ? `Warming Up (${nanoReadiness.downloadProgress ?? 0}%)`
                  : nanoReadiness.stalled
                    ? 'Retry Nano 4'
                    : 'Warm Up Nano 4'}
              </span>
            </button>
          )}

          {/* Opt-In Browser WebGPU Local AI Fallback */}
          {showWebGpuControl && (
            <button
              type="button"
              onClick={
                webGpuState.status === 'ready' ? onToggleWebGpuEnabled : onLoadWebGpu
              }
              disabled={webGpuState.status === 'loading'}
              title={
                webGpuState.status === 'ready'
                  ? `Local WebGPU model (${webGpuState.modelId}) loaded in browser cache (0 B egress). Click to toggle.`
                  : `Load lightweight browser-side WebGPU model (${webGpuState.modelId}) for real on-device inference (0 bytes sent to cloud) when Chrome Nano 4 is stalled/unavailable.`
              }
              className={`relative inline-flex items-center gap-1 overflow-hidden rounded-lg border px-2 py-1 text-[10px] font-semibold transition disabled:opacity-80 ${
                webGpuState.status === 'ready' && webGpuState.enabled
                  ? 'border-fuchsia-500/60 bg-fuchsia-500/20 text-fuchsia-200'
                  : webGpuState.status === 'loading'
                    ? 'border-fuchsia-500/50 bg-fuchsia-500/10 text-fuchsia-200'
                    : 'border-slate-700 bg-slate-900 text-fuchsia-300 hover:border-fuchsia-500/50 hover:bg-fuchsia-500/10'
              }`}
            >
              {webGpuState.status === 'loading' && (
                <span
                  className="pointer-events-none absolute inset-y-0 left-0 bg-fuchsia-500/25 transition-all duration-300"
                  style={{ width: `${webGpuState.progress}%` }}
                />
              )}
              <span className="relative z-10 inline-flex items-center gap-1">
                {webGpuState.status === 'loading' ? (
                  <Loader2 className="h-3 w-3 animate-spin text-fuchsia-300" />
                ) : (
                  <Zap className="h-3 w-3" />
                )}
                {webGpuState.status === 'loading'
                  ? `WebGPU ${webGpuState.progress}%`
                  : webGpuState.status === 'ready'
                    ? webGpuState.enabled
                      ? 'WebGPU Active'
                      : 'WebGPU Ready'
                    : 'Load WebGPU AI'}
              </span>
            </button>
          )}

          {/* On-Demand Check Nano Status Button */}
          <button
            type="button"
            onClick={onCheckNanoStatus}
            disabled={nanoReadiness.isChecking}
            title="Re-check Chrome Built-in LanguageModel.availability() without reloading the page"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 px-2 py-1 text-[10px] font-medium text-slate-300 transition hover:border-cyan-500/50 hover:text-cyan-200 disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3 w-3 ${nanoReadiness.isChecking ? 'animate-spin text-cyan-400' : ''}`}
            />
            <span>Check Nano</span>
          </button>

          {/* Local Heuristic Shield Override Toggle (when Nano 4 isn't ready) */}
          {nanoReadiness.status !== 'available' && !offlineSimulated && (
            <button
              type="button"
              onClick={onToggleLocalShield}
              aria-pressed={nanoReadiness.localShieldPreferred}
              title="Force 100% deterministic local Layer 2 redaction (LOCAL_HEURISTIC_SHIELD, 0 B cloud egress)"
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-semibold transition ${
                nanoReadiness.localShieldPreferred
                  ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200'
                  : 'border-slate-800 bg-slate-900 text-slate-400 hover:border-slate-700 hover:text-slate-200'
              }`}
            >
              <Shield className="h-3 w-3" />
              <span>{nanoReadiness.localShieldPreferred ? 'Local Shield On' : 'Local Shield'}</span>
            </button>
          )}

          {/* Remote Config Privacy Mode Selector */}
          <div
            className="flex flex-wrap items-center rounded-lg border border-slate-800 bg-slate-900/90 p-0.5 text-[10px]"
            title="Remote Config InferenceMode Policy"
          >
            <button
              type="button"
              onClick={() => onPrivacyModeChange('strict')}
              className={`inline-flex items-center gap-1 rounded-md px-1.5 py-1 font-mono font-medium transition sm:px-2 ${
                privacyMode === 'strict'
                  ? 'bg-emerald-500/20 text-emerald-300 shadow-inner'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Lock className="h-2.5 w-2.5 shrink-0" />
              <span>strict: ONLY_ON_DEVICE</span>
            </button>
            <button
              type="button"
              onClick={() => onPrivacyModeChange('balanced')}
              className={`inline-flex items-center gap-1 rounded-md px-1.5 py-1 font-mono font-medium transition sm:px-2 ${
                privacyMode === 'balanced'
                  ? 'bg-cyan-500/20 text-cyan-300 shadow-inner'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <SlidersHorizontal className="h-2.5 w-2.5 shrink-0" />
              <span>balanced: PREFER_ON_DEVICE</span>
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
