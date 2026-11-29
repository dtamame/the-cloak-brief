import { Activity, Cpu, Cloud, Shield, Sliders, ShieldCheck, Zap } from 'lucide-react';
import type {
  AuditResult,
  ExecutedEngine,
  FirebaseStatus,
  RemoteConfigValues,
} from '../lib/types';

interface TelemetryPanelProps {
  audit: AuditResult | null;
  remoteConfig: RemoteConfigValues;
  firebaseStatus: FirebaseStatus;
}

function ExecutedEnginePill({ engine }: { engine: ExecutedEngine }) {
  if (engine === 'ON_DEVICE_NANO') {
    return (
      <span className="inline-flex items-center gap-1 rounded border border-emerald-500/50 bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-emerald-300">
        <Cpu className="h-2.5 w-2.5" />
        ON_DEVICE · GEMINI NANO 4 (0 B network)
      </span>
    );
  }
  if (engine === 'ON_DEVICE_WEBGPU') {
    return (
      <span className="inline-flex items-center gap-1 rounded border border-fuchsia-500/50 bg-fuchsia-500/15 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-fuchsia-200">
        <Zap className="h-2.5 w-2.5" />
        ON_DEVICE · WEBGPU (0 B network)
      </span>
    );
  }
  if (engine === 'CLOUD_FALLBACK_GEMINI') {
    return (
      <span className="inline-flex items-center gap-1 rounded border border-amber-500/50 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-amber-200">
        <Cloud className="h-2.5 w-2.5" />
        CLOUD_FALLBACK · GEMINI
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded border border-cyan-500/40 bg-cyan-500/10 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-cyan-200">
      <Shield className="h-2.5 w-2.5" />
      LOCAL_HEURISTIC_SHIELD
    </span>
  );
}

export function TelemetryPanel({
  audit,
  remoteConfig,
  firebaseStatus,
}: TelemetryPanelProps) {
  const avgTtft =
    audit && audit.tabTelemetry.length > 0
      ? Math.round(
          audit.tabTelemetry.reduce((acc, t) => acc + t.ttftMs, 0) /
            audit.tabTelemetry.length
        )
      : 0;

  const totalPipelineMs = audit
    ? Number(
        (
          audit.stages.layer1.durationMs +
          audit.stages.layer2.durationMs +
          audit.stages.layer3.durationMs
        ).toFixed(1)
      )
    : 0;

  return (
    <section className="space-y-2.5 rounded-xl border border-slate-800/90 bg-slate-900/60 p-3">
      <div className="flex items-center justify-between">
        <h2 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-300">
          <Activity className="h-3.5 w-3.5 text-cyan-400" />
          Live DevEx Telemetry
        </h2>
        <span className="font-mono text-[10px] text-slate-500">
          firebase/ai · GoogleAIBackend
        </span>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2">
          <div className="text-[10px] text-slate-500">On-Device Neutralized</div>
          <div className="mt-0.5 font-mono text-sm font-bold text-emerald-400">
            {audit ? `${audit.neutralizedPercent}%` : '—'}
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2">
          <div className="text-[10px] text-slate-500">Avg TTFT</div>
          <div className="mt-0.5 font-mono text-sm font-bold text-cyan-300">
            {audit ? `${avgTtft}ms` : '—'}
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2">
          <div className="text-[10px] text-slate-500">Total Latency</div>
          <div className="mt-0.5 font-mono text-sm font-bold text-slate-100">
            {audit ? `${totalPipelineMs}ms` : '—'}
          </div>
        </div>
      </div>

      {/* Per-Tab Telemetry Breakdown */}
      {audit && audit.tabTelemetry.length > 0 && (
        <div className="space-y-1">
          {audit.tabTelemetry.map((tab) => (
            <div
              key={tab.tabId}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800/80 bg-slate-950/60 px-2.5 py-1.5 text-[11px]"
            >
              <div className="min-w-0 flex-1 truncate font-medium text-slate-200">
                {tab.tabTitle}
              </div>
              <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] text-slate-400">
                <span className="rounded bg-slate-900 px-1.5 py-0.5 text-[9px] text-slate-400">
                  Policy: {remoteConfig.privacy_mode === 'strict' ? 'ONLY_ON_DEVICE' : 'PREFER_ON_DEVICE'}
                </span>
                <ExecutedEnginePill engine={tab.executedEngine} />
                <span>TTFT {tab.ttftMs}ms</span>
                <span>Total {tab.totalLatencyMs}ms</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Active Remote Config Values & Firebase Diagnostics */}
      <div className="space-y-2 rounded-lg border border-slate-800/80 bg-slate-950/80 px-2.5 py-2">
        <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          <Sliders className="h-3 w-3 text-indigo-400" />
          Active Remote Config Parameters
        </div>
        <div className="flex flex-wrap gap-2 font-mono text-[10px]">
          <span className="rounded bg-slate-900 px-1.5 py-0.5 text-slate-300">
            privacy_mode=<span className="text-emerald-300">{remoteConfig.privacy_mode}</span>
          </span>
          <span className="rounded bg-slate-900 px-1.5 py-0.5 text-slate-300">
            max_local_chars=<span className="text-cyan-300">{remoteConfig.max_local_chars}</span>
          </span>
          <span className="rounded bg-slate-900 px-1.5 py-0.5 text-slate-300">
            cloud_synthesis_model=
            <span className="text-indigo-300">{remoteConfig.cloud_synthesis_model}</span>
          </span>
        </div>

        <div className="border-t border-slate-800/70 pt-1.5">
          <div className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            <ShieldCheck className="h-3 w-3 text-emerald-400" />
            Firebase Security &amp; SDK Diagnostics
          </div>
          <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
            <span className="rounded bg-slate-900 px-1.5 py-0.5 text-slate-300">
              Auth:{' '}
              <span className={firebaseStatus.authUid ? 'text-emerald-300' : 'text-slate-400'}>
                {firebaseStatus.authUid
                  ? `Anon (${firebaseStatus.authUid.slice(0, 8)}…)`
                  : 'Local Demo'}
              </span>
            </span>
            <span className="rounded bg-slate-900 px-1.5 py-0.5 text-slate-300">
              App Check:{' '}
              <span
                className={firebaseStatus.appCheckActive ? 'text-emerald-300' : 'text-amber-300'}
              >
                {firebaseStatus.appCheckActive ? 'Enforced' : 'Debug / Standby'}
              </span>
            </span>
            <span className="rounded bg-slate-900 px-1.5 py-0.5 text-slate-300">
              Remote Config:{' '}
              <span
                className={
                  firebaseStatus.remoteConfigLoaded ? 'text-cyan-300' : 'text-slate-400'
                }
              >
                {firebaseStatus.remoteConfigLoaded ? 'Synced' : 'Local Defaults'}
              </span>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
