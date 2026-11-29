import { useState } from 'react';
import {
  ShieldAlert,
  Cpu,
  Cloud,
  ArrowRight,
  Eye,
  EyeOff,
  Trash2,
  ChevronDown,
  ChevronUp,
  KeyRound,
} from 'lucide-react';
import type { ExecutedEngine, PipelineStageMetrics, VaultEntry } from '../lib/types';

function ExecutedEngineBadge({ engine }: { engine: ExecutedEngine }) {
  if (engine === 'ON_DEVICE_NANO') {
    return (
      <span className="inline-flex items-center rounded border border-emerald-500/50 bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-emerald-300">
        ON_DEVICE · GEMINI NANO 4 (0 B network)
      </span>
    );
  }
  if (engine === 'ON_DEVICE_WEBGPU') {
    return (
      <span className="inline-flex items-center rounded border border-fuchsia-500/50 bg-fuchsia-500/15 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-fuchsia-200">
        ON_DEVICE · WEBGPU (0 B network)
      </span>
    );
  }
  if (engine === 'CLOUD_FALLBACK_GEMINI') {
    return (
      <span className="inline-flex items-center rounded border border-amber-500/50 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-amber-200">
        CLOUD_FALLBACK · GEMINI
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded border border-cyan-500/40 bg-cyan-500/10 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-cyan-200">
      LOCAL_HEURISTIC_SHIELD
    </span>
  );
}

interface FirewallPipelineViewProps {
  stages: PipelineStageMetrics;
  vaultEntries: VaultEntry[];
  highlightedPlaceholder?: string | null;
  onPurgeVault: () => void;
}

export function FirewallPipelineView({
  stages,
  vaultEntries,
  highlightedPlaceholder,
  onPurgeVault,
}: FirewallPipelineViewProps) {
  const [vaultOpen, setVaultOpen] = useState(true);
  const [revealedKeys, setRevealedKeys] = useState<Record<string, boolean>>({});
  const isDrawerExpanded = vaultOpen || Boolean(highlightedPlaceholder);

  const toggleReveal = (placeholder: string) => {
    setRevealedKeys((prev) => ({ ...prev, [placeholder]: !prev[placeholder] }));
  };

  return (
    <section className="space-y-2.5 rounded-xl border border-slate-800/90 bg-slate-900/60 p-3">
      {/* 3-Layer Visual Pipeline Cards */}
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
          2-Layer Local Firewall & Cloud Synthesis
        </h2>
        <span className="font-mono text-[10px] text-emerald-400">
          {vaultEntries.length} Active Vault Tokens
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto_1fr_auto_1fr] sm:items-center">
        {/* Layer 1 */}
        <div
          className={`rounded-lg border p-2.5 transition ${
            stages.layer1.status === 'done'
              ? 'border-emerald-500/40 bg-emerald-500/5'
              : stages.layer1.status === 'running'
                ? 'border-amber-400/60 bg-amber-500/10'
                : 'border-slate-800 bg-slate-950/70'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-300">
              <ShieldAlert className="h-3.5 w-3.5" />
              Layer 1 · Regex/Entropy
            </span>
            <span className="font-mono text-[10px] text-slate-400">
              {stages.layer1.durationMs}ms
            </span>
          </div>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="font-mono text-base font-bold text-slate-100">
              {stages.layer1.redactedCount}
            </span>
            <span className="text-[10px] text-slate-500">secrets blocked</span>
          </div>
        </div>

        <ArrowRight className="mx-auto hidden h-4 w-4 text-slate-600 sm:block" />

        {/* Layer 2 */}
        <div
          className={`rounded-lg border p-2.5 transition ${
            stages.layer2.status === 'done'
              ? 'border-cyan-500/40 bg-cyan-500/5'
              : stages.layer2.status === 'running'
                ? 'border-cyan-400/70 bg-cyan-500/15'
                : 'border-slate-800 bg-slate-950/70'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-cyan-300">
              <Cpu className="h-3.5 w-3.5" />
              Layer 2 · Nano 4 NER
            </span>
            <span className="font-mono text-[10px] text-slate-400">
              {stages.layer2.durationMs}ms
            </span>
          </div>
          <div className="mt-1 flex items-baseline justify-between gap-1">
            <span className="font-mono text-base font-bold text-slate-100">
              {stages.layer2.redactedCount}
            </span>
            <span className="truncate font-mono text-[9px] text-slate-400">
              Policy: {stages.layer2.modeLabel}
            </span>
          </div>
          {stages.layer2.status === 'done' && (
            <div className="mt-1.5">
              <ExecutedEngineBadge engine={stages.layer2.executedEngine} />
            </div>
          )}
        </div>

        <ArrowRight className="mx-auto hidden h-4 w-4 text-slate-600 sm:block" />

        {/* Layer 3 */}
        <div
          className={`rounded-lg border p-2.5 transition ${
            stages.layer3.status === 'done'
              ? 'border-indigo-500/40 bg-indigo-500/5'
              : stages.layer3.status === 'running'
                ? 'border-indigo-400/70 bg-indigo-500/15'
                : 'border-slate-800 bg-slate-950/70'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-300">
              <Cloud className="h-3.5 w-3.5" />
              Layer 3 · Synthesis
            </span>
            <span className="font-mono text-[10px] text-slate-400">
              {stages.layer3.durationMs}ms
            </span>
          </div>
          <div className="mt-1 flex items-baseline justify-between gap-1">
            <span className="truncate font-mono text-[11px] font-semibold text-slate-100">
              {stages.layer3.modelName}
            </span>
            <span className="shrink-0 font-mono text-[9px] text-indigo-300">
              {stages.layer3.route}
            </span>
          </div>
        </div>
      </div>

      {/* Interactive Volatile Session Vault Drawer */}
      <div className="min-w-0 rounded-lg border border-slate-800 bg-slate-950/80">
        <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-2">
          <button
            type="button"
            onClick={() => setVaultOpen((prev) => !prev)}
            className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-slate-200 hover:text-white"
          >
            <span className="relative inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center">
              {vaultEntries.length > 0 && (
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400/30" />
              )}
              <KeyRound className="relative h-3.5 w-3.5 text-amber-400" />
            </span>
            <span className="truncate">Volatile Session Vault (RAM-Only)</span>
            <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
              {vaultEntries.length}
            </span>
            {vaultOpen ? (
              <ChevronUp className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setRevealedKeys({});
              onPurgeVault();
            }}
            disabled={vaultEntries.length === 0}
            className="inline-flex items-center gap-1 rounded-md border border-rose-500/40 bg-rose-500/10 px-2 py-1 text-[10px] font-semibold text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-35"
          >
            <Trash2 className="h-3 w-3" />
            Purge Volatile Vault
          </button>
        </div>

        {isDrawerExpanded && (
          <div className="border-t border-slate-800/80">
            {vaultEntries.length === 0 ? (
              <p className="px-3 py-3 text-center text-[11px] text-slate-500">
                Vault is empty. Run an audit to inspect intercepted entities.
              </p>
            ) : (
              <div className="max-h-44 overflow-x-auto overflow-y-auto">
                <table className="w-full min-w-[290px] text-left text-[11px]">
                  <thead className="sticky top-0 bg-slate-900/95 font-mono text-[10px] uppercase text-slate-400">
                    <tr>
                      <th className="px-2.5 py-1.5">Placeholder</th>
                      <th className="px-2.5 py-1.5">Intercepted Value</th>
                      <th className="px-2.5 py-1.5">Sources</th>
                      <th className="px-2.5 py-1.5">Layer</th>
                      <th className="px-2.5 py-1.5 text-right">Reveal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {vaultEntries.map((entry) => {
                      const isRevealed = Boolean(revealedKeys[entry.placeholder]);
                      const isHighlighted = highlightedPlaceholder === entry.placeholder;
                      return (
                        <tr
                          key={entry.placeholder}
                          className={`transition ${
                            isHighlighted
                              ? 'bg-cyan-500/20 ring-1 ring-inset ring-cyan-400/70'
                              : 'hover:bg-slate-900/60'
                          }`}
                        >
                          <td className="px-2.5 py-1.5 font-mono font-medium text-emerald-300">
                            {entry.placeholder}
                          </td>
                          <td className="max-w-[140px] truncate px-2.5 py-1.5 font-mono text-slate-200">
                            {isRevealed ? (
                              <span className="text-amber-200">{entry.originalValue}</span>
                            ) : (
                              <span className="tracking-widest text-slate-500">••••••••••••</span>
                            )}
                          </td>
                          <td className="px-2.5 py-1.5 font-mono text-[10px] text-slate-400">
                            {entry.sourceTabIds.length} tab{entry.sourceTabIds.length === 1 ? '' : 's'}
                          </td>
                          <td className="px-2.5 py-1.5">
                            <span
                              className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-semibold ${
                                entry.layer === 'L1_REGEX'
                                  ? 'bg-emerald-500/15 text-emerald-300'
                                  : 'bg-cyan-500/15 text-cyan-300'
                              }`}
                            >
                              {entry.layer === 'L1_REGEX' ? 'L1 Regex' : 'L2 Nano 4'}
                            </span>
                          </td>
                          <td className="px-2.5 py-1.5 text-right">
                            <button
                              type="button"
                              onClick={() => toggleReveal(entry.placeholder)}
                              className="inline-flex items-center justify-center rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                              aria-label={
                                isRevealed
                                  ? `Hide ${entry.placeholder}`
                                  : `Reveal ${entry.placeholder}`
                              }
                            >
                              {isRevealed ? (
                                <EyeOff className="h-3.5 w-3.5 text-amber-300" />
                              ) : (
                                <Eye className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
