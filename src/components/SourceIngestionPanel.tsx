import { useRef, useState, type DragEvent, type ChangeEvent } from 'react';
import {
  FileText,
  Globe,
  Play,
  Sparkles,
  Upload,
  CheckSquare,
  Square,
  RefreshCw,
  Loader2,
} from 'lucide-react';
import type { DocumentSource } from '../lib/types';

interface SourceIngestionPanelProps {
  sources: DocumentSource[];
  isExtension: boolean;
  isRunning: boolean;
  isParsingPdf: boolean;
  onToggleSource: (id: string) => void;
  onUploadPdf: (file: File) => Promise<void>;
  onRunAudit: () => void;
  onRunJudgeDemo: () => void;
  onRefreshChromeTabs?: () => void;
}

export function SourceIngestionPanel({
  sources,
  isExtension,
  isRunning,
  isParsingPdf,
  onToggleSource,
  onUploadPdf,
  onRunAudit,
  onRunJudgeDemo,
  onRefreshChromeTabs,
}: SourceIngestionPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const selectedCount = sources.filter((s) => s.selected).length;

  const handleDrop = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type === 'application/pdf') {
      await onUploadPdf(file);
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      await onUploadPdf(file);
      e.target.value = '';
    }
  };

  return (
    <section className="rounded-xl border border-slate-800/90 bg-slate-900/60 p-3">
      {/* Header & 1-Click Judge Demo CTA */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Source Ingestion ({selectedCount}/{Math.min(sources.length, 10)} Selected)
          </h2>
          <p className="text-[11px] text-slate-500">
            Select up to 10 tabs or drop local PDFs — extracted 100% in-browser.
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          {isExtension && onRefreshChromeTabs && (
            <button
              type="button"
              onClick={onRefreshChromeTabs}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-[11px] font-medium text-slate-300 hover:border-slate-600 hover:text-white"
              title="Refresh Open Chrome Tabs"
            >
              <RefreshCw className="h-3 w-3" />
              Sync Tabs
            </button>
          )}
          <button
            type="button"
            onClick={onRunJudgeDemo}
            disabled={isRunning}
            className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-emerald-500 to-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 shadow-[0_0_20px_rgba(16,185,129,0.28)] transition hover:brightness-110 disabled:opacity-50"
          >
            {isRunning ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            1-Click Judge Demo: Run Full Audit
          </button>
        </div>
      </div>

      {/* Multi-Tab Checklist */}
      <div className="mt-2.5 max-h-36 space-y-1.5 overflow-y-auto pr-1">
        {sources.slice(0, 10).map((source) => (
          <button
            key={source.id}
            type="button"
            onClick={() => onToggleSource(source.id)}
            className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left transition ${
              source.selected
                ? 'border-emerald-500/40 bg-emerald-500/10 text-slate-100'
                : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-700 hover:text-slate-200'
            }`}
          >
            <div className="flex min-w-0 items-center gap-2">
              {source.selected ? (
                <CheckSquare className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
              ) : (
                <Square className="h-3.5 w-3.5 shrink-0 text-slate-600" />
              )}
              {source.kind === 'pdf' ? (
                <FileText className="h-3.5 w-3.5 shrink-0 text-rose-400" />
              ) : (
                <Globe className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
              )}
              <div className="min-w-0">
                <div className="truncate text-xs font-medium">{source.title}</div>
                <div className="truncate font-mono text-[10px] text-slate-500">
                  {source.url}
                </div>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              {source.badge && (
                <span className="rounded border border-slate-700/80 bg-slate-900 px-1.5 py-0.5 font-mono text-[9px] text-slate-300">
                  {source.badge}
                </span>
              )}
              <span className="font-mono text-[10px] text-slate-500">
                {source.content.length.toLocaleString()} ch
              </span>
            </div>
          </button>
        ))}
      </div>

      {/* Bottom Row: PDF Drop Zone + Run Selected Button */}
      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
          }}
          className={`flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed px-3 py-2 text-[11px] transition ${
            isDragging
              ? 'border-cyan-400 bg-cyan-500/10 text-cyan-200'
              : 'border-slate-700 bg-slate-950/60 text-slate-400 hover:border-slate-500 hover:text-slate-200'
          }`}
        >
          {isParsingPdf ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-400" />
              <span>Extracting PDF locally via pdf.js...</span>
            </>
          ) : (
            <>
              <Upload className="h-3.5 w-3.5 text-slate-400" />
              <span>Drop PDF here or click to extract locally (pdf.js)</span>
            </>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>

        <button
          type="button"
          onClick={onRunAudit}
          disabled={isRunning || selectedCount === 0}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-100 transition hover:border-emerald-500/60 hover:bg-slate-800/80 disabled:opacity-40"
        >
          <Play className="h-3.5 w-3.5 text-emerald-400" />
          Run Selected ({selectedCount})
        </button>
      </div>
    </section>
  );
}
