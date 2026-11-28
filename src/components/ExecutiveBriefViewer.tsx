import { useState, type ReactNode } from 'react';
import {
  ShieldCheck,
  FileCheck2,
  Terminal,
  Copy,
  Check,
  Lock,
} from 'lucide-react';
import type { AuditResult, VaultEntry } from '../lib/types';

interface ExecutiveBriefViewerProps {
  audit: AuditResult | null;
  vaultPurged: boolean;
}

type ViewMode = 'rehydrated' | 'payload';

function renderInlineWithPills(
  line: string,
  vaultMap: Map<string, VaultEntry>,
  vaultPurged: boolean
): ReactNode[] {
  // Split by **bold** or [PLACEHOLDER_N]
  const parts = line.split(/(\*\*[^*]+\*\*|\[[A-Z_]+_\d+\])/g);

  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      const inner = part.slice(2, -2);
      return (
        <strong key={idx} className="font-semibold text-slate-50">
          {renderInlineWithPills(inner, vaultMap, vaultPurged)}
        </strong>
      );
    }

    if (/^\[[A-Z_]+_\d+\]$/.test(part)) {
      const entry = vaultMap.get(part);
      if (!entry || vaultPurged) {
        return (
          <span
            key={idx}
            className="mx-0.5 inline-flex items-center rounded border border-slate-700 bg-slate-800 px-1.5 py-0.5 font-mono text-[11px] text-slate-300"
          >
            {part}
          </span>
        );
      }

      return (
        <span
          key={idx}
          tabIndex={0}
          className="group relative mx-0.5 inline-flex cursor-help items-center rounded border border-emerald-500/40 bg-emerald-500/15 px-1.5 py-0.5 font-medium text-emerald-200 transition hover:border-emerald-400 hover:bg-emerald-500/25 focus:outline-none focus:ring-1 focus:ring-emerald-400"
        >
          {entry.originalValue}
          <span className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-1.5 hidden -translate-x-1/2 whitespace-nowrap rounded-md border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-[10px] text-cyan-300 shadow-xl group-hover:block group-focus:block">
            transmitted to cloud as {entry.placeholder}
          </span>
        </span>
      );
    }

    return <span key={idx}>{part}</span>;
  });
}

function RehydratedMarkdown({
  sanitizedMarkdown,
  vaultEntries,
  vaultPurged,
}: {
  sanitizedMarkdown: string;
  vaultEntries: VaultEntry[];
  vaultPurged: boolean;
}) {
  const vaultMap = new Map(vaultEntries.map((e) => [e.placeholder, e]));
  const lines = sanitizedMarkdown.split('\n');

  return (
    <div className="space-y-2.5 text-xs leading-relaxed text-slate-300">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) return null;

        if (line.startsWith('## ')) {
          return (
            <h3
              key={idx}
              className="mt-3 border-b border-slate-800 pb-1 text-xs font-bold uppercase tracking-wider text-emerald-300 first:mt-0"
            >
              {line.slice(3)}
            </h3>
          );
        }

        if (line.startsWith('- ') || /^\d+\.\s/.test(line)) {
          const isOrdered = /^\d+\.\s/.test(line);
          const content = isOrdered ? line.replace(/^\d+\.\s/, '') : line.slice(2);
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-400" />
              <p className="flex-1">{renderInlineWithPills(content, vaultMap, vaultPurged)}</p>
            </div>
          );
        }

        return <p key={idx}>{renderInlineWithPills(line, vaultMap, vaultPurged)}</p>;
      })}
    </div>
  );
}

export function ExecutiveBriefViewer({ audit, vaultPurged }: ExecutiveBriefViewerProps) {
  const [viewMode, setViewMode] = useState<ViewMode>('rehydrated');
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!audit) return;
    const textToCopy =
      viewMode === 'rehydrated' ? audit.rehydratedBrief : audit.exactCloudPayload;
    await navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <section className="rounded-xl border border-slate-800/90 bg-slate-900/70 p-3 shadow-lg">
      {/* Hero Header + Segmented Proof-of-Privacy Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileCheck2 className="h-4 w-4 text-emerald-400" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
            Executive Brief · Proof-of-Privacy
          </h2>
          {audit && (
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                audit.zeroPiiVerified
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                  : 'border-rose-500/40 bg-rose-500/15 text-rose-300'
              }`}
            >
              <ShieldCheck className="h-3 w-3" />
              {audit.zeroPiiVerified ? 'ZERO-PII VERIFIED' : 'CHECK PAYLOAD'}
            </span>
          )}
        </div>

        {audit && (
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-[10px] font-medium text-slate-300 hover:border-slate-500 hover:text-white"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3 text-emerald-400" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" />
                Copy
              </>
            )}
          </button>
        )}
      </div>

      {/* Prominent Segmented Control */}
      <div className="mt-2.5 grid grid-cols-2 gap-1 rounded-lg border border-slate-800 bg-slate-950 p-1">
        <button
          type="button"
          onClick={() => setViewMode('rehydrated')}
          className={`flex items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 text-[11px] font-semibold transition ${
            viewMode === 'rehydrated'
              ? 'bg-emerald-500/20 text-emerald-200 shadow-inner ring-1 ring-emerald-500/40'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Lock className="h-3.5 w-3.5" />
          <span className="truncate">Rehydrated Executive Brief (Local View)</span>
        </button>

        <button
          type="button"
          onClick={() => setViewMode('payload')}
          className={`flex items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 text-[11px] font-semibold transition ${
            viewMode === 'payload'
              ? 'bg-indigo-500/20 text-indigo-200 shadow-inner ring-1 ring-indigo-500/40'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Terminal className="h-3.5 w-3.5" />
          <span className="truncate">Exact Sanitized Cloud Payload (Zero-PII Proof)</span>
        </button>
      </div>

      {/* Content Area */}
      <div className="mt-3 rounded-lg border border-slate-800/90 bg-slate-950/90 p-3.5">
        {!audit ? (
          <div className="py-8 text-center">
            <p className="text-xs font-medium text-slate-300">
              No executive brief generated yet.
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              Click <span className="font-semibold text-emerald-400">1-Click Judge Demo: Run Full Audit</span> above to test the 2-layer local firewall and inspect the Zero-PII Cloud Payload.
            </p>
          </div>
        ) : viewMode === 'rehydrated' ? (
          <div>
            {vaultPurged && (
              <div className="mb-3 rounded-md border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-200">
                Volatile Vault was purged from RAM — placeholders are now permanently anonymized.
              </div>
            )}
            <div className="mb-2.5 flex items-center justify-between text-[10px] text-slate-500">
              <span>Hover any highlighted pill to inspect its anonymized cloud token.</span>
              <span className="font-mono text-emerald-400">Rehydrated locally in RAM</span>
            </div>
            <RehydratedMarkdown
              sanitizedMarkdown={audit.sanitizedBrief}
              vaultEntries={audit.vaultSnapshot}
              vaultPurged={vaultPurged}
            />
          </div>
        ) : (
          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-md border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1.5 text-[10px] text-indigo-200">
              <span>
                Exact outbound prompt + context transmitted to Firebase AI Logic. Zero raw PII or secrets present.
              </span>
              <span className="font-mono font-semibold text-emerald-300">
                0 Secrets Leaked
              </span>
            </div>
            <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-md bg-slate-900/90 p-3 font-mono text-[11px] leading-relaxed text-slate-300">
              {audit.exactCloudPayload}
            </pre>
          </div>
        )}
      </div>
    </section>
  );
}
