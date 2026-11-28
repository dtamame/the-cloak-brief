import { useState, type FormEvent, type ReactNode } from 'react';
import {
  MessageSquareLock,
  Send,
  ShieldCheck,
  Sparkles,
  Loader2,
  Cpu,
  Cloud,
} from 'lucide-react';
import type { FollowUpExchange, VaultEntry } from '../lib/types';

interface ProtectedFollowUpProps {
  disabled: boolean;
  isSubmitting: boolean;
  exchanges: FollowUpExchange[];
  vaultEntries: VaultEntry[];
  vaultPurged: boolean;
  onSubmitQuestion: (question: string) => Promise<void>;
  onSelectEntity?: (placeholder: string) => void;
}

const SUGGESTED_JUDGE_PROMPTS = [
  'What financial exposure does Elena Rostova flag if Vanguard Cloud Corp misses the 99.95% SLA?',
  'Which credentials leaked during the Project Chimera incident and how fast did Devon Brooks rotate them?',
  'What contractual penalty applies if Marcus Vance sends raw IBAN wire details to a cloud LLM?',
];

function renderRehydratedInline(
  text: string,
  vaultMap: Map<string, VaultEntry>,
  vaultPurged: boolean,
  onSelectEntity?: (placeholder: string) => void
): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|\[[A-Z_]+_\d+\])/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-slate-50">
          {renderRehydratedInline(part.slice(2, -2), vaultMap, vaultPurged, onSelectEntity)}
        </strong>
      );
    }
    if (/^\[[A-Z_]+_\d+\]$/.test(part)) {
      const entry = vaultMap.get(part);
      if (!entry || vaultPurged) {
        return (
          <span
            key={idx}
            className="mx-0.5 rounded border border-slate-700 bg-slate-800 px-1 py-0.5 font-mono text-[10px] text-slate-300"
          >
            {part}
          </span>
        );
      }
      return (
        <button
          key={idx}
          type="button"
          onClick={() => onSelectEntity?.(entry.placeholder)}
          title={`Transmitted to cloud as ${entry.placeholder} — click to X-Ray in Vault`}
          className="mx-0.5 inline-flex items-center rounded border border-emerald-500/40 bg-emerald-500/15 px-1.5 py-0.5 text-[11px] font-medium text-emerald-200 transition hover:border-cyan-400 hover:bg-cyan-500/20"
        >
          {entry.originalValue}
        </button>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function ProtectedFollowUp({
  disabled,
  isSubmitting,
  exchanges,
  vaultEntries,
  vaultPurged,
  onSubmitQuestion,
  onSelectEntity,
}: ProtectedFollowUpProps) {
  const [question, setQuestion] = useState('');
  const vaultMap = new Map(vaultEntries.map((e) => [e.placeholder, e]));

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = question.trim();
    if (!trimmed || disabled || isSubmitting) return;
    setQuestion('');
    await onSubmitQuestion(trimmed);
  };

  const handleSuggestionClick = async (prompt: string) => {
    if (disabled || isSubmitting) return;
    setQuestion('');
    await onSubmitQuestion(prompt);
  };

  return (
    <section className="rounded-xl border border-slate-800/90 bg-slate-900/70 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MessageSquareLock className="h-4 w-4 text-cyan-400" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
            Bidirectional Protected Follow-Up Q&amp;A
          </h2>
        </div>
        <span className="font-mono text-[10px] text-emerald-400">
          Questions Cloaked Locally → Streamed &amp; Rehydrated
        </span>
      </div>

      {/* Suggested Judge Prompts */}
      <div className="mt-2 flex flex-wrap gap-1.5">
        {SUGGESTED_JUDGE_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={disabled || isSubmitting}
            onClick={() => void handleSuggestionClick(prompt)}
            className="inline-flex items-center gap-1 rounded-full border border-slate-700/80 bg-slate-950/80 px-2.5 py-1 text-left text-[10px] text-slate-300 transition hover:border-cyan-500/50 hover:bg-cyan-500/10 hover:text-cyan-200 disabled:opacity-40"
          >
            <Sparkles className="h-2.5 w-2.5 shrink-0 text-cyan-400" />
            <span className="line-clamp-1">{prompt}</span>
          </button>
        ))}
      </div>

      {/* Follow-Up Input Form */}
      <form onSubmit={handleSubmit} className="mt-2.5 flex items-center gap-2">
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          disabled={disabled || isSubmitting}
          placeholder={
            disabled
              ? 'Run an audit above to unlock protected Q&A...'
              : 'Ask anything with real names, amounts, or keys — cloaked locally before send...'
          }
          className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={disabled || isSubmitting || !question.trim()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-2 text-xs font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:opacity-40"
        >
          {isSubmitting ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Send className="h-3.5 w-3.5" />
          )}
          Ask
        </button>
      </form>

      {/* Conversation History */}
      {exchanges.length > 0 && (
        <div className="mt-3 space-y-2.5">
          {exchanges.map((ex) => (
            <div
              key={ex.id}
              className="space-y-2 rounded-lg border border-slate-800 bg-slate-950/90 p-3 text-xs"
            >
              {/* User Question + Live Cloaked Badge */}
              <div className="space-y-1">
                <div className="font-medium text-slate-100">{ex.originalQuestion}</div>
                <div className="flex flex-wrap items-center gap-1.5 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 font-mono text-[10px] text-emerald-200">
                  <ShieldCheck className="h-3 w-3 shrink-0 text-emerald-400" />
                  <span className="font-semibold text-emerald-300">Cloaked to Cloud:</span>
                  <span className="break-all text-slate-200">{ex.cloakedQuestion}</span>
                </div>
              </div>

              {/* Streamed & Live-Rehydrated Answer */}
              <div className="space-y-1.5 border-t border-slate-800/80 pt-2 text-slate-300">
                <div className="flex items-center justify-between text-[10px] text-slate-500">
                  <span className="inline-flex items-center gap-1 font-mono text-indigo-300">
                    {ex.route === 'CLOUD_GEMINI' ? (
                      <Cloud className="h-3 w-3" />
                    ) : (
                      <Cpu className="h-3 w-3" />
                    )}
                    {ex.route}
                    {ex.isStreaming && ' · streaming…'}
                  </span>
                  <span className="font-mono">
                    TTFT {ex.ttftMs}ms · Total {ex.totalMs}ms
                  </span>
                </div>
                <div className="space-y-1.5 leading-relaxed">
                  {ex.sanitizedAnswer
                    .split('\n')
                    .filter((l) => l.trim().length > 0)
                    .map((line, i) => (
                      <p key={i}>
                        {renderRehydratedInline(
                          line.replace(/^[-*]\s+/, '• '),
                          vaultMap,
                          vaultPurged,
                          onSelectEntity
                        )}
                      </p>
                    ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
