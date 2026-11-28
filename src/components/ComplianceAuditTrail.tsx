import { useState } from 'react';
import {
  Database,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  Fingerprint,
  Clock,
} from 'lucide-react';
import type { ComplianceReceipt } from '../lib/types';

interface ComplianceAuditTrailProps {
  receipts: ComplianceReceipt[];
  firestoreReady: boolean;
}

export function ComplianceAuditTrail({
  receipts,
  firestoreReady,
}: ComplianceAuditTrailProps) {
  const [open, setOpen] = useState(false);

  return (
    <section className="rounded-xl border border-slate-800/90 bg-slate-900/60">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between px-3 py-2.5 text-left"
      >
        <div className="flex items-center gap-2">
          <Database className="h-3.5 w-3.5 text-emerald-400" />
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-200">
            Zero-PII Firestore Audit Trail
          </span>
          <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">
            {receipts.length} {receipts.length === 1 ? 'Receipt' : 'Receipts'}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-mono text-[10px] text-slate-500">
            {firestoreReady ? 'Cloud Firestore onSnapshot' : 'Local Ledger Fallback'}
          </span>
          {open ? (
            <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          )}
        </div>
      </button>

      {open && (
        <div className="border-t border-slate-800/80 p-3">
          {receipts.length === 0 ? (
            <p className="py-2 text-center text-[11px] text-slate-500">
              No cryptographic compliance receipts yet. Run an audit to record a SHA-256 Zero-PII receipt.
            </p>
          ) : (
            <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
              {receipts.map((receipt) => (
                <div
                  key={receipt.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/80 px-2.5 py-2 text-[11px]"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <Fingerprint className="h-3 w-3 shrink-0 text-cyan-400" />
                      <span className="font-mono font-semibold text-slate-200">
                        SHA-256: {receipt.payloadSha256.slice(0, 12)}…
                        {receipt.payloadSha256.slice(-6)}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-semibold ${
                          receipt.storage === 'firestore'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-amber-500/15 text-amber-300'
                        }`}
                      >
                        {receipt.storage === 'firestore' ? 'FIRESTORE' : 'LOCAL'}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] text-slate-400">
                      <span>{receipt.documentCount} docs</span>
                      <span>
                        L1:{receipt.layer1Redacted} / L2:{receipt.layer2Redacted}
                      </span>
                      <span>{receipt.layer3Route}</span>
                      <span>TTFT {receipt.ttftMs}ms</span>
                      <span className="inline-flex items-center gap-0.5">
                        <Clock className="h-2.5 w-2.5" />
                        {new Date(receipt.createdAt).toLocaleTimeString()}
                      </span>
                    </div>
                  </div>

                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[9px] font-semibold text-emerald-300">
                    <ShieldCheck className="h-2.5 w-2.5" />
                    {receipt.zeroPiiVerified ? 'ZERO-PII' : 'FLAGGED'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
