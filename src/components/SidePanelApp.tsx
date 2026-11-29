import { useEffect, useRef, useState } from 'react';
import { TopStatusBar } from './TopStatusBar';
import { SourceIngestionPanel } from './SourceIngestionPanel';
import { FirewallPipelineView } from './FirewallPipelineView';
import { ExecutiveBriefViewer } from './ExecutiveBriefViewer';
import { ProtectedFollowUp } from './ProtectedFollowUp';
import { TelemetryPanel } from './TelemetryPanel';
import { ComplianceAuditTrail } from './ComplianceAuditTrail';
import { FirebaseConfigModal } from './FirebaseConfigModal';
import {
  DEFAULT_REMOTE_CONFIG,
  getFirebaseStatus,
  initializeFirebaseServices,
} from '../lib/firebase';
import {
  detectOnDeviceNanoAvailability,
  runHybridAuditPipeline,
  runProtectedFollowUp,
  warmUpOnDeviceNano,
} from '../lib/hybridAi';
import {
  DEFAULT_WEBGPU_MODEL_ID,
  detectWebGpuSupport,
  loadWebGpuEngine,
} from '../lib/webGpuEngine';
import {
  recordComplianceReceipt,
  subscribeComplianceReceipts,
} from '../lib/complianceLedger';
import { extractPdfTextLocally } from '../lib/pdfExtractor';
import { fileToImageSourceData } from '../lib/imageExtractor';
import { ingestSelectableTabs } from '../lib/tabExtractor';
import { PROJECT_CHIMERA_SAMPLES } from '../data/sampleDocs';
import { VaultAdapter } from '../lib/vault';
import type {
  AuditResult,
  ComplianceReceipt,
  DocumentSource,
  FirebaseStatus,
  FollowUpExchange,
  NanoReadinessState,
  PipelineStageMetrics,
  PrivacyMode,
  RemoteConfigValues,
  VaultEntry,
  WebGpuEngineState,
} from '../lib/types';

interface SidePanelAppProps {
  isExtension: boolean;
  sources: DocumentSource[];
  onSourcesChange: (updater: (prev: DocumentSource[]) => DocumentSource[]) => void;
  onLockJudgeDemo?: () => void;
  onUnlockJudgeDemo?: () => void;
}

const INITIAL_STAGES: PipelineStageMetrics = {
  layer1: { status: 'idle', durationMs: 0, redactedCount: 0 },
  layer2: {
    status: 'idle',
    durationMs: 0,
    redactedCount: 0,
    route: 'DETERMINISTIC_L1',
    executedEngine: 'LOCAL_HEURISTIC_SHIELD',
    inferenceSource: 'NONE',
    modeLabel: 'PREFER_ON_DEVICE',
  },
  layer3: {
    status: 'idle',
    durationMs: 0,
    ttftMs: 0,
    route: 'DETERMINISTIC_L1',
    modelName: DEFAULT_REMOTE_CONFIG.cloud_synthesis_model,
  },
};

export function SidePanelApp({
  isExtension,
  sources,
  onSourcesChange,
  onLockJudgeDemo,
  onUnlockJudgeDemo,
}: SidePanelAppProps) {
  const vaultRef = useRef<VaultAdapter>(new VaultAdapter());

  const [firebaseStatus, setFirebaseStatus] = useState<FirebaseStatus>(getFirebaseStatus());
  const [remoteConfig, setRemoteConfig] = useState<RemoteConfigValues>(DEFAULT_REMOTE_CONFIG);
  const [privacyMode, setPrivacyMode] = useState<PrivacyMode>(DEFAULT_REMOTE_CONFIG.privacy_mode);
  const [offlineSimulated, setOfflineSimulated] = useState(false);
  const [configModalOpen, setConfigModalOpen] = useState(false);

  const [isRunning, setIsRunning] = useState(false);
  const [isParsingPdf, setIsParsingPdf] = useState(false);
  const [isFollowUpRunning, setIsFollowUpRunning] = useState(false);
  const [stages, setStages] = useState<PipelineStageMetrics>(INITIAL_STAGES);
  const [vaultEntries, setVaultEntries] = useState<VaultEntry[]>([]);
  const [vaultPurged, setVaultPurged] = useState(false);
  const [streamingBrief, setStreamingBrief] = useState<string | null>(null);
  const [audit, setAudit] = useState<AuditResult | null>(null);
  const [followUps, setFollowUps] = useState<FollowUpExchange[]>([]);
  const [receipts, setReceipts] = useState<ComplianceReceipt[]>([]);
  const [highlightedPlaceholder, setHighlightedPlaceholder] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [nanoReadiness, setNanoReadiness] = useState<NanoReadinessState>({
    status: 'unavailable',
    downloadProgress: null,
    isWarmingUp: false,
    isChecking: false,
    stalled: false,
    localShieldPreferred: false,
    error: null,
  });
  const [webGpuState, setWebGpuState] = useState<WebGpuEngineState>({
    supported: false,
    enabled: false,
    status: 'unsupported',
    modelId: DEFAULT_WEBGPU_MODEL_ID,
    progress: 0,
    progressText: '',
    error: null,
  });

  const refreshFirebase = async (forceReinit = false) => {
    if (forceReinit) {
      setStatusBanner(null);
    }
    const { status, remoteConfig: fetchedRemote } = await initializeFirebaseServices(forceReinit);
    setFirebaseStatus(status);
    setRemoteConfig(fetchedRemote);
    setPrivacyMode(fetchedRemote.privacy_mode);
  };

  const handleCheckNanoStatus = async () => {
    setNanoReadiness((prev) => ({ ...prev, isChecking: true, error: null }));
    const nextStatus = await detectOnDeviceNanoAvailability();
    setNanoReadiness((prev) => ({
      ...prev,
      status: nextStatus,
      isChecking: false,
      isWarmingUp: false,
      stalled: nextStatus === 'downloading' && (prev.downloadProgress ?? 0) === 0 && prev.stalled,
      downloadProgress: nextStatus === 'available' ? 100 : prev.downloadProgress,
    }));
  };

  useEffect(() => {
    void refreshFirebase(false);
    void detectOnDeviceNanoAvailability().then((status) => {
      setNanoReadiness((prev) => ({
        ...prev,
        status,
        stalled: status === 'downloading',
      }));
    });
    void detectWebGpuSupport().then((gpu) => {
      setWebGpuState((prev) => ({
        ...prev,
        supported: gpu.supported,
        status: gpu.supported ? 'idle' : 'unsupported',
      }));
    });
  }, []);

  const handleLoadWebGpu = async () => {
    if (!webGpuState.supported || webGpuState.status === 'loading') return;
    setWebGpuState((prev) => ({
      ...prev,
      status: 'loading',
      progress: 0,
      progressText: 'Initializing WebGPU…',
      error: null,
    }));
    try {
      const { modelId } = await loadWebGpuEngine((percent, text) => {
        setWebGpuState((prev) => ({
          ...prev,
          status: percent >= 100 ? 'ready' : 'loading',
          progress: percent,
          progressText: text,
        }));
      });
      setWebGpuState({
        supported: true,
        enabled: true,
        status: 'ready',
        modelId,
        progress: 100,
        progressText: `Ready (${modelId})`,
        error: null,
      });
      setNanoReadiness((prev) => ({ ...prev, localShieldPreferred: false }));
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'WebGPU local model load failed — falling back to Local Heuristic Shield.';
      setWebGpuState((prev) => ({
        ...prev,
        status: 'error',
        enabled: false,
        error: msg,
      }));
      setStatusBanner(`WebGPU fallback notice: ${msg} Deterministic Local Shield remains active.`);
    }
  };

  const handleWarmUpNano = async () => {
    if (nanoReadiness.isWarmingUp) return;
    setNanoReadiness((prev) => ({
      ...prev,
      status: 'downloading',
      downloadProgress: 0,
      isWarmingUp: true,
      stalled: false,
      error: null,
    }));
    try {
      const result = await warmUpOnDeviceNano(
        (percent) => {
          setNanoReadiness((prev) => ({
            ...prev,
            status: percent >= 100 ? 'available' : 'downloading',
            downloadProgress: percent,
            stalled: false,
          }));
        },
        remoteConfig.cloud_synthesis_model
      );
      setNanoReadiness((prev) => ({
        ...prev,
        status: result.status,
        downloadProgress: result.status === 'available' ? 100 : prev.downloadProgress,
        isWarmingUp: false,
        stalled: result.stalled,
        error: null,
      }));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to warm up on-device Gemini Nano 4';
      setNanoReadiness((prev) => ({
        ...prev,
        isWarmingUp: false,
        stalled: true,
        error: msg,
      }));
      setStatusBanner(msg);
    }
  };

  useEffect(() => {
    const unsubscribe = subscribeComplianceReceipts(
      firebaseStatus.authUid,
      offlineSimulated,
      (liveReceipts) => {
        setReceipts(liveReceipts);
      }
    );
    return unsubscribe;
  }, [firebaseStatus.authUid, offlineSimulated]);

  const handleToggleSource = (id: string) => {
    onSourcesChange((prev) =>
      prev.map((s) => (s.id === id ? { ...s, selected: !s.selected } : s))
    );
  };

  const handleUploadFile = async (file: File) => {
    setIsParsingPdf(true);
    setStatusBanner(null);
    try {
      if (file.type.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(file.name)) {
        const img = await fileToImageSourceData(file);
        const newImgDoc: DocumentSource = {
          id: `img-${Date.now()}`,
          title: `${file.name} (Incident Screenshot)`,
          url: `local-image://${file.name}`,
          kind: 'image',
          content: `Uploaded incident screenshot: ${file.name}. Visible text will be extracted via firebase/ai multimodal inlineData and sanitized before cloud synthesis.`,
          selected: true,
          badge: 'IMG · MULTIMODAL',
          imageUrl: img.previewUrl,
          imageData: {
            mimeType: img.mimeType,
            base64: img.base64,
          },
        };
        onSourcesChange((prev) => [newImgDoc, ...prev].slice(0, 10));
      } else {
        const extracted = await extractPdfTextLocally(file);
        const newDoc: DocumentSource = {
          id: `pdf-${Date.now()}`,
          title: `${extracted.fileName} (${extracted.pageCount}p)`,
          url: `local-pdf://${extracted.fileName}`,
          kind: 'pdf',
          content: extracted.text,
          selected: true,
          badge: 'LOCAL PDF',
        };
        onSourcesChange((prev) => [newDoc, ...prev].slice(0, 10));
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Asset extraction failed';
      setStatusBanner(`Asset extraction error: ${msg}`);
    } finally {
      setIsParsingPdf(false);
    }
  };

  const handleRefreshChromeTabs = async () => {
    onUnlockJudgeDemo?.();
    const tabs = await ingestSelectableTabs(sources, 10);
    if (tabs.length > 0) {
      onSourcesChange(() => tabs);
    }
  };

  const executePipeline = async (targetSources: DocumentSource[]) => {
    if (isRunning) return;
    if (!targetSources.some((s) => s.selected)) {
      setStatusBanner('Select at least 1 source tab, PDF, or screenshot before running an audit.');
      return;
    }
    setIsRunning(true);
    setVaultPurged(false);
    setStatusBanner(null);
    setStreamingBrief(null);
    setAudit(null);
    setFollowUps([]);
    setHighlightedPlaceholder(null);

    try {
      const result = await runHybridAuditPipeline({
        sources: targetSources,
        privacyMode,
        offlineSimulated,
        localShieldOverride: nanoReadiness.localShieldPreferred,
        useWebGpuFallback: webGpuState.enabled && webGpuState.status === 'ready',
        remoteConfig: { ...remoteConfig, privacy_mode: privacyMode },
        vault: vaultRef.current,
        onStageUpdate: (nextStages) => {
          setStages({ ...nextStages });
          setVaultEntries(vaultRef.current.getAllEntries());
        },
        onStreamChunk: (partialSanitized) => {
          setStreamingBrief(partialSanitized);
        },
      });

      const receipt = await recordComplianceReceipt(
        result,
        firebaseStatus.authUid,
        offlineSimulated
      );

      const enrichedAudit: AuditResult = {
        ...result,
        payloadSha256: receipt.payloadSha256,
        receiptId: receipt.id,
      };

      setStreamingBrief(null);
      setAudit(enrichedAudit);
      setVaultEntries(enrichedAudit.vaultSnapshot);
      setStages(enrichedAudit.stages);

      if (receipt.storage === 'local') {
        setReceipts((prev) => [receipt, ...prev].slice(0, 15));
      }
      if (enrichedAudit.runtimeWarning) {
        setStatusBanner(enrichedAudit.runtimeWarning);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Pipeline execution error';
      setStatusBanner(msg);
    } finally {
      setIsRunning(false);
    }
  };

  const handleSubmitFollowUp = async (question: string) => {
    if (!audit || isFollowUpRunning) return;
    setIsFollowUpRunning(true);

    const exchangeId = `qa-${Date.now()}`;
    setFollowUps((prev) => [
      {
        id: exchangeId,
        originalQuestion: question,
        cloakedQuestion: 'Cloaking locally…',
        sanitizedAnswer: '',
        rehydratedAnswer: '',
        route: offlineSimulated ? 'OFFLINE_LOCAL' : 'CLOUD_GEMINI',
        ttftMs: 0,
        totalMs: 0,
        isStreaming: true,
      },
      ...prev,
    ]);

    try {
      const result = await runProtectedFollowUp({
        question,
        exactCloudPayload: audit.exactCloudPayload,
        sanitizedBrief: audit.sanitizedBrief,
        privacyMode,
        offlineSimulated,
        useWebGpuFallback: webGpuState.enabled && webGpuState.status === 'ready',
        remoteConfig: { ...remoteConfig, privacy_mode: privacyMode },
        vault: vaultRef.current,
        onCloakedQuestion: (cloaked) => {
          setVaultEntries(vaultRef.current.getAllEntries());
          setFollowUps((prev) =>
            prev.map((item) =>
              item.id === exchangeId ? { ...item, cloakedQuestion: cloaked } : item
            )
          );
        },
        onStreamChunk: (partialAnswer, ttftMs) => {
          setFollowUps((prev) =>
            prev.map((item) =>
              item.id === exchangeId
                ? {
                    ...item,
                    sanitizedAnswer: partialAnswer,
                    ttftMs,
                  }
                : item
            )
          );
        },
      });

      setVaultEntries(vaultRef.current.getAllEntries());
      setFollowUps((prev) =>
        prev.map((item) =>
          item.id === exchangeId
            ? {
                ...item,
                cloakedQuestion: result.cloakedQuestion,
                sanitizedAnswer: result.sanitizedAnswer,
                rehydratedAnswer: result.rehydratedAnswer,
                route: result.route,
                ttftMs: result.ttftMs,
                totalMs: result.totalMs,
                isStreaming: false,
              }
            : item
        )
      );
      if (result.runtimeWarning) {
        setStatusBanner(result.runtimeWarning);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Follow-up error';
      setStatusBanner(msg);
      setFollowUps((prev) =>
        prev.map((item) => (item.id === exchangeId ? { ...item, isStreaming: false } : item))
      );
    } finally {
      setIsFollowUpRunning(false);
    }
  };

  const handleRunAudit = () => {
    void executePipeline(sources);
  };

  const handleRunJudgeDemo = () => {
    onLockJudgeDemo?.();
    const lockedDemoSources = PROJECT_CHIMERA_SAMPLES.map((s) => ({
      ...s,
      selected: true,
    }));
    onSourcesChange(() => lockedDemoSources);
    void executePipeline(lockedDemoSources);
  };

  const handlePurgeVault = () => {
    vaultRef.current.clearVault();
    setVaultEntries([]);
    setVaultPurged(true);
    setHighlightedPlaceholder(null);
  };

  return (
    <div className="flex h-full min-w-0 flex-col overflow-x-hidden bg-slate-950 text-slate-100">
      <TopStatusBar
        isExtension={isExtension}
        firebaseStatus={firebaseStatus}
        nanoReadiness={nanoReadiness}
        webGpuState={webGpuState}
        onWarmUpNano={() => void handleWarmUpNano()}
        onCheckNanoStatus={() => void handleCheckNanoStatus()}
        onToggleLocalShield={() =>
          setNanoReadiness((prev) => ({
            ...prev,
            localShieldPreferred: !prev.localShieldPreferred,
          }))
        }
        onLoadWebGpu={() => void handleLoadWebGpu()}
        onToggleWebGpuEnabled={() =>
          setWebGpuState((prev) => ({ ...prev, enabled: !prev.enabled }))
        }
        privacyMode={privacyMode}
        onPrivacyModeChange={(mode) => {
          setPrivacyMode(mode);
          setRemoteConfig((prev) => ({ ...prev, privacy_mode: mode }));
        }}
        offlineSimulated={offlineSimulated}
        onToggleOffline={() => setOfflineSimulated((prev) => !prev)}
        onOpenConfigModal={() => setConfigModalOpen(true)}
      />

      <main className="flex-1 min-w-0 space-y-3 overflow-y-auto overflow-x-hidden p-2.5 sm:p-3">
        {!firebaseStatus.initialized && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
            <span>
              <strong>Local Judge Demo Mode active:</strong> Deterministic L1/L2 firewall &amp;
              Zero-PII proof run 100% locally. Add Firebase keys anytime for live cloud synthesis.
            </span>
            <button
              type="button"
              onClick={() => setConfigModalOpen(true)}
              className="shrink-0 rounded border border-amber-400/50 bg-amber-500/20 px-2 py-0.5 font-semibold text-amber-100 hover:bg-amber-500/30"
            >
              Configure Firebase
            </button>
          </div>
        )}

        {nanoReadiness.stalled && !offlineSimulated && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-2 text-[11px] text-cyan-100">
            <span>
              <strong>Chrome Nano 4 download is still at {nanoReadiness.downloadProgress ?? 0}%:</strong>{' '}
              CloakBrief will never block. In{' '}
              <code className="font-mono text-emerald-300">balanced (PREFER_ON_DEVICE)</code>, Layer
              2 seamlessly routes to <code className="font-mono">CLOUD_FALLBACK · GEMINI</code>; or
              enable <strong>Local Shield</strong> /{' '}
              <code className="font-mono text-emerald-300">strict (ONLY_ON_DEVICE)</code> for 100%
              local redaction with 0 B cloud egress.
            </span>
            <div className="flex flex-wrap shrink-0 items-center gap-1.5">
              {webGpuState.supported && webGpuState.status !== 'ready' && (
                <button
                  type="button"
                  onClick={() => void handleLoadWebGpu()}
                  disabled={webGpuState.status === 'loading'}
                  className="rounded border border-fuchsia-400/60 bg-fuchsia-500/20 px-2 py-0.5 font-semibold text-fuchsia-100 hover:bg-fuchsia-500/30 disabled:opacity-60"
                >
                  {webGpuState.status === 'loading'
                    ? `Loading WebGPU (${webGpuState.progress}%)`
                    : 'Load Local WebGPU AI'}
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  setNanoReadiness((prev) => ({
                    ...prev,
                    localShieldPreferred: !prev.localShieldPreferred,
                  }))
                }
                className="rounded border border-cyan-400/50 bg-cyan-500/20 px-2 py-0.5 font-semibold text-cyan-100 hover:bg-cyan-500/30"
              >
                {nanoReadiness.localShieldPreferred
                  ? 'Switch to Cloud Fallback'
                  : 'Use Local Shield (0 B)'}
              </button>
              <button
                type="button"
                onClick={() => void handleCheckNanoStatus()}
                className="rounded border border-slate-600 bg-slate-900 px-2 py-0.5 font-medium text-slate-200 hover:border-slate-500"
              >
                Re-check Nano
              </button>
            </div>
          </div>
        )}

        {(statusBanner || firebaseStatus.error) && (
          <div
            data-testid="diagnostics-notice"
            className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
          >
            <strong className="font-semibold text-rose-100">Diagnostics Notice: </strong>
            {statusBanner ?? firebaseStatus.error}
          </div>
        )}

        <SourceIngestionPanel
          sources={sources}
          isExtension={isExtension}
          isRunning={isRunning}
          isParsingFile={isParsingPdf}
          onToggleSource={handleToggleSource}
          onUploadFile={handleUploadFile}
          onRunAudit={handleRunAudit}
          onRunJudgeDemo={handleRunJudgeDemo}
          onRefreshChromeTabs={isExtension ? handleRefreshChromeTabs : undefined}
        />

        <FirewallPipelineView
          stages={stages}
          vaultEntries={vaultEntries}
          highlightedPlaceholder={highlightedPlaceholder}
          onPurgeVault={handlePurgeVault}
        />

        <ExecutiveBriefViewer
          audit={audit}
          streamingSanitizedBrief={streamingBrief}
          sources={sources}
          vaultEntries={vaultEntries}
          vaultPurged={vaultPurged}
          highlightedPlaceholder={highlightedPlaceholder}
          onSelectEntity={setHighlightedPlaceholder}
        />

        <ProtectedFollowUp
          disabled={!audit || isRunning}
          isSubmitting={isFollowUpRunning}
          exchanges={followUps}
          vaultEntries={vaultEntries}
          vaultPurged={vaultPurged}
          onSubmitQuestion={handleSubmitFollowUp}
          onSelectEntity={setHighlightedPlaceholder}
        />

        <ComplianceAuditTrail
          receipts={receipts}
          firestoreReady={firebaseStatus.firestoreReady && !offlineSimulated}
        />

        <TelemetryPanel
          audit={audit}
          remoteConfig={{ ...remoteConfig, privacy_mode: privacyMode }}
          firebaseStatus={firebaseStatus}
        />
      </main>

      <FirebaseConfigModal
        open={configModalOpen}
        firebaseStatus={firebaseStatus}
        onClose={() => setConfigModalOpen(false)}
        onConfigUpdated={() => refreshFirebase(true)}
      />
    </div>
  );
}
