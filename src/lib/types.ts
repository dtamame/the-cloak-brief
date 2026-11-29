export type PrivacyMode = 'strict' | 'balanced';

export type EntityCategory =
  | 'PERSON'
  | 'ORG'
  | 'CODENAME'
  | 'API_KEY'
  | 'JWT'
  | 'EMAIL'
  | 'METRIC'
  | 'SECRET'
  | 'IP'
  | 'PHONE'
  | 'FIN_ID';

export type RedactionLayer = 'L1_REGEX' | 'L2_NANO';

export type InferenceRoute =
  | 'LOCAL_NANO'
  | 'LOCAL_WEBGPU'
  | 'CLOUD_GEMINI'
  | 'OFFLINE_LOCAL'
  | 'DETERMINISTIC_L1';

export type ExecutedEngine =
  | 'ON_DEVICE_NANO'
  | 'ON_DEVICE_WEBGPU'
  | 'CLOUD_FALLBACK_GEMINI'
  | 'LOCAL_HEURISTIC_SHIELD';

export type NanoAvailability =
  | 'available'
  | 'downloadable'
  | 'downloading'
  | 'unavailable';

export type WebGpuStatus = 'unsupported' | 'idle' | 'loading' | 'ready' | 'error';

export interface WebGpuEngineState {
  supported: boolean;
  enabled: boolean;
  status: WebGpuStatus;
  modelId: string;
  progress: number;
  progressText: string;
  error?: string | null;
}

export interface NanoReadinessState {
  status: NanoAvailability;
  downloadProgress: number | null;
  isWarmingUp: boolean;
  isChecking: boolean;
  stalled: boolean;
  localShieldPreferred: boolean;
  error?: string | null;
}

export interface VaultEntry {
  placeholder: string;
  category: EntityCategory;
  originalValue: string;
  layer: RedactionLayer;
  occurrences: number;
  sourceTabIds: string[];
}

export interface RehydratedTokenMeta {
  placeholder: string;
  originalValue: string;
  category: EntityCategory;
  layer: RedactionLayer;
  startIndex: number;
  endIndex: number;
}

export interface RehydrationResult {
  rehydratedMarkdown: string;
  tokens: RehydratedTokenMeta[];
}

export interface DocumentSource {
  id: string;
  title: string;
  url: string;
  kind: 'tab' | 'pdf' | 'image' | 'custom';
  content: string;
  selected: boolean;
  isSample?: boolean;
  badge?: string;
  imageUrl?: string;
  imageData?: {
    mimeType: string;
    base64: string;
  };
}

export interface SanitizedSourceSnapshot {
  id: string;
  title: string;
  originalText: string;
  sanitizedText: string;
}

export interface TabTelemetry {
  tabId: string;
  tabTitle: string;
  route: InferenceRoute;
  executedEngine: ExecutedEngine;
  inferenceSource: 'ON_DEVICE' | 'IN_CLOUD' | 'NONE';
  l1Ms: number;
  l1Count: number;
  l2Ms: number;
  l2Count: number;
  ttftMs: number;
  totalLatencyMs: number;
  originalChars: number;
  entitiesRedacted: number;
  neutralizedTokenRatio: number;
}

export interface PipelineStageMetrics {
  layer1: {
    status: 'idle' | 'running' | 'done';
    durationMs: number;
    redactedCount: number;
  };
  layer2: {
    status: 'idle' | 'running' | 'done';
    durationMs: number;
    redactedCount: number;
    route: InferenceRoute;
    executedEngine: ExecutedEngine;
    inferenceSource: 'ON_DEVICE' | 'IN_CLOUD' | 'NONE';
    modeLabel: string;
  };
  layer3: {
    status: 'idle' | 'running' | 'done';
    durationMs: number;
    ttftMs: number;
    route: InferenceRoute;
    modelName: string;
  };
}

export interface ComplianceReceipt {
  id: string;
  payloadSha256: string;
  documentCount: number;
  layer1Redacted: number;
  layer2Redacted: number;
  totalVaultEntities: number;
  privacyMode: PrivacyMode;
  layer2Route: InferenceRoute;
  layer3Route: InferenceRoute;
  ttftMs: number;
  totalLatencyMs: number;
  zeroPiiVerified: boolean;
  createdAt: number;
  storage: 'firestore' | 'local';
}

export interface FollowUpExchange {
  id: string;
  originalQuestion: string;
  cloakedQuestion: string;
  sanitizedAnswer: string;
  rehydratedAnswer: string;
  route: InferenceRoute;
  ttftMs: number;
  totalMs: number;
  isStreaming: boolean;
}

export interface AuditResult {
  id: string;
  timestamp: number;
  sanitizedBrief: string;
  exactCloudPayload: string;
  rehydratedBrief: string;
  rehydrationTokens: RehydratedTokenMeta[];
  sanitizedSources: SanitizedSourceSnapshot[];
  vaultSnapshot: VaultEntry[];
  tabTelemetry: TabTelemetry[];
  stages: PipelineStageMetrics;
  zeroPiiVerified: boolean;
  offlineSimulated: boolean;
  privacyMode: PrivacyMode;
  neutralizedPercent: number;
  payloadSha256?: string;
  receiptId?: string;
  runtimeWarning?: string | null;
}

export interface RemoteConfigValues {
  privacy_mode: PrivacyMode;
  max_local_chars: number;
  cloud_synthesis_model: string;
}

export interface FirebaseRuntimeConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  appCheckSiteKey?: string;
  appCheckProvider?: 'enterprise' | 'v3';
  appCheckDebugToken?: string;
}

export interface FirebaseStatus {
  configured: boolean;
  initialized: boolean;
  authUid: string | null;
  appCheckActive: boolean;
  remoteConfigLoaded: boolean;
  firestoreReady: boolean;
  source: 'env' | 'session' | 'none';
  error: string | null;
}
