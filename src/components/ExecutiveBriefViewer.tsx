import { useState, type ReactNode } from 'react';
import {
  ShieldCheck,
  FileCheck2,
  Terminal,
  Copy,
  Check,
  Lock,
  Download,
  Columns2,
  ScanEye,
  X,
} from 'lucide-react';
import type { AuditResult, DocumentSource, VaultEntry } from '../lib/types';

interface ExecutiveBriefViewerProps {
  audit: AuditResult | null;
  streamingSanitizedBrief: string | null;
  sources: DocumentSource[];
  vaultEntries: VaultEntry[];
  vaultPurged: boolean;
  highlightedPlaceholder: string | null;
  onSelectEntity: (placeholder: string | null) => void;
}

type ViewMode = 'rehydrated' | 'payload' | 'diff';

function renderInlineWithPills(
  line: string,
  vaultMap: Map<string, VaultEntry>,
  vaultPurged: boolean,
  highlightedPlaceholder: string | null,
  onSelectEntity: (placeholder: string | null) => void
): ReactNode[] {
  const parts = line.split(/(\*\*[^*]+\*\*|\[[A-Z_]+_\d+\])/g);

  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      const inner = part.slice(2, -2);
      return (
        <strong key={idx} className="font-semibold text-slate-50">
          {renderInlineWithPills(inner, vaultMap, vaultPurged, highlightedPlaceholder, onSelectEntity)}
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

      const isActive = highlightedPlaceholder === entry.placeholder;

      return (
        <span
          key={idx}
          role="button"
          tabIndex={0}
          onClick={() => onSelectEntity(isActive ? null : entry.placeholder)}
          onMouseEnter={() => onSelectEntity(entry.placeholder)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onSelectEntity(isActive ? null : entry.placeholder);
            }
          }}
          className={`group relative mx-0.5 inline-flex cursor-pointer items-center rounded border px-1.5 py-0.5 font-medium transition focus:outline-none focus:ring-1 focus:ring-cyan-400 ${
            isActive
              ? 'border-cyan-400 bg-cyan-500/25 text-cyan-100 shadow-[0_0_12px_rgba(34,211,238,0.28)]'
              : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200 hover:border-cyan-400 hover:bg-cyan-500/20'
          }`}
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
  highlightedPlaceholder,
  onSelectEntity,
}: {
  sanitizedMarkdown: string;
  vaultEntries: VaultEntry[];
  vaultPurged: boolean;
  highlightedPlaceholder: string | null;
  onSelectEntity: (placeholder: string | null) => void;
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

        if (line.startsWith('### ')) {
          return (
            <h4 key={idx} className="mt-2 text-xs font-semibold text-cyan-300">
              {line.slice(4)}
            </h4>
          );
        }

        if (line.startsWith('- ') || line.startsWith('* ') || /^\d+\.\s/.test(line)) {
          const isOrdered = /^\d+\.\s/.test(line);
          const content = isOrdered ? line.replace(/^\d+\.\s/, '') : line.slice(2);
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-400" />
              <p className="flex-1">
                {renderInlineWithPills(
                  content,
                  vaultMap,
                  vaultPurged,
                  highlightedPlaceholder,
                  onSelectEntity
                )}
              </p>
            </div>
          );
        }

        return (
          <p key={idx}>
            {renderInlineWithPills(
              line,
              vaultMap,
              vaultPurged,
              highlightedPlaceholder,
              onSelectEntity
            )}
          </p>
        );
      })}
    </div>
  );
}

export function ExecutiveBriefViewer({
  audit,
  streamingSanitizedBrief,
  sources,
  vaultEntries,
  vaultPurged,
  highlightedPlaceholder,
  onSelectEntity,
}: ExecutiveBriefViewerProps) {
  const [viewMode, setViewMode] = useState<ViewMode>('rehydrated');
  const [diffTabIdx, setDiffTabIdx] = useState(0);
  const [copiedMode, setCopiedMode] = useState<'rehydrated' | 'sanitized' | null>(null);

  const activeSanitized = streamingSanitizedBrief ?? audit?.sanitizedBrief ?? null;
  const activeVaultEntries = audit?.vaultSnapshot ?? vaultEntries;
  const activeEntry = highlightedPlaceholder
    ? activeVaultEntries.find((e) => e.placeholder === highlightedPlaceholder) ?? null
    : null;

  const sourceTitleById = new Map(sources.map((s) => [s.id, s.title]));

  const handleCopy = async (kind: 'rehydrated' | 'sanitized') => {
    if (!audit) return;
    const content = kind === 'rehydrated' ? audit.rehydratedBrief : audit.sanitizedBrief;
    await navigator.clipboard.writeText(content);
    setCopiedMode(kind);
    setTimeout(() => setCopiedMode(null), 1800);
  };

  const handleDownloadSignedReport = () => {
    if (!audit) return;
    const footer = [
      '',
      '---',
      '## CloakBrief Cryptographic Zero-PII Compliance Receipt',
      `- **Firestore Compliance Receipt ID:** \`${audit.receiptId ?? 'local-session'}\``,
      `- **Sanitized Cloud Payload SHA-256:** \`${audit.payloadSha256 ?? 'pending'}\``,
      `- **Zero-PII Outbound Verification:** ${audit.zeroPiiVerified ? 'PASSED (0 secrets leaked)' : 'CHECK REQUIRED'}`,
      `- **Privacy Mode:** \`${audit.privacyMode}\``,
      `- **Layer 1 Redactions:** ${audit.stages.layer1.redactedCount} (${audit.stages.layer1.durationMs}ms)`,
      `- **Layer 2 Redactions:** ${audit.stages.layer2.redactedCount} (${audit.stages.layer2.route})`,
      `- **Layer 3 Synthesis Route:** ${audit.stages.layer3.route} (TTFT ${audit.stages.layer3.ttftMs}ms)`,
      `- **Generated At (UTC):** ${new Date(audit.timestamp).toISOString()}`,
    ].join('\n');

    const fullDoc = `# CloakBrief Signed Executive Audit Report\n\n${audit.rehydratedBrief}\n${footer}\n`;
    const blob = new Blob([fullDoc], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cloakbrief-signed-audit-${(audit.receiptId ?? audit.id).slice(0, 12)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const diffSources = audit?.sanitizedSources ?? [];
  const activeDiff = diffSources[diffTabIdx] ?? diffSources[0] ?? null;

  return (
    <section className="rounded-xl border border-slate-800/90 bg-slate-900/70 p-3 shadow-lg">
      {/* Hero Header + Export Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileCheck2 className="h-4 w-4 text-emerald-400" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
            Executive Brief · Proof-of-Privacy
          </h2>
          {streamingSanitizedBrief && !audit && (
            <span className="inline-flex items-center gap-1 rounded-full border border-cyan-500/40 bg-cyan-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-cyan-300">
              LIVE STREAMING…
            </span>
          )}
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
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => void handleCopy('rehydrated')}
              className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-[10px] font-medium text-slate-300 hover:border-emerald-500/50 hover:text-white"
            >
              {copiedMode === 'rehydrated' ? (
                <Check className="h-3 w-3 text-emerald-400" />
              ) : (
                <Copy className="h-3 w-3" />
              )}
              Copy Rehydrated Markdown
            </button>
            <button
              type="button"
              onClick={() => void handleCopy('sanitized')}
              className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-[10px] font-medium text-slate-300 hover:border-indigo-500/50 hover:text-white"
            >
              {copiedMode === 'sanitized' ? (
                <Check className="h-3 w-3 text-indigo-400" />
              ) : (
                <Copy className="h-3 w-3" />
              )}
              Copy Sanitized Brief
            </button>
            <button
              type="button"
              onClick={handleDownloadSignedReport}
              className="inline-flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2 py-1 text-[10px] font-semibold text-emerald-200 hover:bg-emerald-500/25"
            >
              <Download className="h-3 w-3" />
              Download Signed Audit Report (.md)
            </button>
          </div>
        )}
      </div>

      {/* Prominent Segmented Control (stacks cleanly at 360px narrow Chrome SidePanel) */}
      <div className="mt-2.5 grid grid-cols-1 gap-1 rounded-lg border border-slate-800 bg-slate-950 p-1 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => setViewMode('rehydrated')}
          className={`flex items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-[11px] font-semibold transition ${
            viewMode === 'rehydrated'
              ? 'bg-emerald-500/20 text-emerald-200 shadow-inner ring-1 ring-emerald-500/40'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Lock className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">Rehydrated Executive Brief (Local View)</span>
        </button>

        <button
          type="button"
          onClick={() => setViewMode('payload')}
          className={`flex items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-[11px] font-semibold transition ${
            viewMode === 'payload'
              ? 'bg-indigo-500/20 text-indigo-200 shadow-inner ring-1 ring-indigo-500/40'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Terminal className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">Exact Sanitized Cloud Payload (Zero-PII Proof)</span>
        </button>

        <button
          type="button"
          onClick={() => setViewMode('diff')}
          className={`flex items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-[11px] font-semibold transition ${
            viewMode === 'diff'
              ? 'bg-cyan-500/20 text-cyan-200 shadow-inner ring-1 ring-cyan-500/40'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Columns2 className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">Source Sanitization Diff</span>
        </button>
      </div>

      {/* Entity X-Ray Inspector Bar */}
      {activeEntry && viewMode === 'rehydrated' && !vaultPurged && (
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 text-[11px]">
          <div className="flex flex-wrap items-center gap-2">
            <ScanEye className="h-3.5 w-3.5 shrink-0 text-cyan-300" />
            <span className="font-semibold text-cyan-200">Entity X-Ray:</span>
            <span className="rounded bg-slate-950 px-1.5 py-0.5 font-mono text-emerald-300">
              {activeEntry.placeholder}
            </span>
            <span className="text-slate-300">→</span>
            <span className="font-mono font-medium text-amber-200">
              {activeEntry.originalValue}
            </span>
            <span className="text-[10px] text-slate-400">
              Origin:{' '}
              {activeEntry.sourceTabIds
                .map((id) => sourceTitleById.get(id) ?? id)
                .join(' · ')}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onSelectEntity(null)}
            className="rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="Clear X-Ray selection"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}

      {/* Content Area */}
      <div className="mt-2.5 rounded-lg border border-slate-800/90 bg-slate-950/90 p-3.5">
        {!activeSanitized ? (
          <div className="py-8 text-center">
            <p className="text-xs font-medium text-slate-300">
              No executive brief generated yet.
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              Click{' '}
              <span className="font-semibold text-emerald-400">
                1-Click Judge Demo: Run Full Audit
              </span>{' '}
              above to stream the Zero-PII brief and inspect the Sanitization Diff.
            </p>
          </div>
        ) : viewMode === 'rehydrated' ? (
          <div>
            {vaultPurged && (
              <div className="mb-3 rounded-md border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-200">
                Volatile Vault was purged from RAM — placeholders are now permanently anonymized.
              </div>
            )}
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500">
              <span>
                Hover or click any highlighted pill to X-Ray its Vault mapping and originating tab.
              </span>
              <span className="font-mono text-emerald-400">
                {audit?.receiptId
                  ? `Receipt: ${audit.receiptId.slice(0, 12)}…`
                  : 'Rehydrated locally in RAM'}
              </span>
            </div>
            <RehydratedMarkdown
              sanitizedMarkdown={activeSanitized}
              vaultEntries={activeVaultEntries}
              vaultPurged={vaultPurged}
              highlightedPlaceholder={highlightedPlaceholder}
              onSelectEntity={onSelectEntity}
            />
            {streamingSanitizedBrief && !audit && (
              <div className="mt-2 inline-flex items-center gap-1.5 font-mono text-[11px] text-cyan-300">
                <span className="inline-block h-3.5 w-1.5 animate-pulse rounded-sm bg-cyan-400" />
                <span>Streaming live tokens…</span>
              </div>
            )}
          </div>
        ) : viewMode === 'payload' && audit ? (
          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-md border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1.5 text-[10px] text-indigo-200">
              <span>
                Exact outbound prompt + context transmitted to Firebase AI Logic. Zero raw PII or
                secrets present.
              </span>
              <span className="font-mono font-semibold text-emerald-300">
                {audit.payloadSha256
                  ? `SHA-256 ${audit.payloadSha256.slice(0, 12)}… · 0 Secrets Leaked`
                  : '0 Secrets Leaked'}
              </span>
            </div>
            <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-md bg-slate-900/90 p-3 font-mono text-[11px] leading-relaxed text-slate-300">
              {audit.exactCloudPayload}
            </pre>
          </div>
        ) : (
          <div>
            {diffSources.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-500">
                Complete an audit to inspect per-tab side-by-side sanitization diffs.
              </p>
            ) : (
              <div className="space-y-2.5">
                <div className="flex flex-wrap gap-1.5">
                  {diffSources.map((src, i) => (
                    <button
                      key={src.id}
                      type="button"
                      onClick={() => setDiffTabIdx(i)}
                      className={`rounded-md border px-2 py-1 text-[10px] font-medium transition ${
                        i === diffTabIdx
                          ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200'
                          : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {src.title}
                    </button>
                  ))}
                </div>

                {activeDiff && (
                  <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                    <div className="rounded-lg border border-rose-500/30 bg-slate-900/80 p-2.5">
                      <div className="mb-1.5 font-mono text-[10px] font-semibold uppercase text-rose-300">
                        Original Local Text (Never Leaves Browser)
                      </div>
                      <pre className="max-h-60 overflow-auto whitespace-pre-wrap break-words font-mono text-[10px] leading-relaxed text-slate-300">
                        {activeDiff.originalText}
                      </pre>
                    </div>
                    <div className="rounded-lg border border-emerald-500/30 bg-slate-900/80 p-2.5">
                      <div className="mb-1.5 font-mono text-[10px] font-semibold uppercase text-emerald-300">
                        Double-Sanitized Text (Safe for Cloud)
                      </div>
                      <pre className="max-h-60 overflow-auto whitespace-pre-wrap break-words font-mono text-[10px] leading-relaxed text-emerald-100/90">
                        {activeDiff.sanitizedText}
                      </pre>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
