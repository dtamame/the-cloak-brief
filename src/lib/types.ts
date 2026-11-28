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
  | 'CLOUD_GEMINI'
  | 'OFFLINE_LOCAL'
  | 'DETERMINISTIC_L1';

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
  kind: 'tab' | 'pdf' | 'custom';
  content: string;
  selected: boolean;
  isSample?: boolean;
  badge?: string;
}

export interface TabTelemetry {
  tabId: string;
  tabTitle: string;
  route: InferenceRoute;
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

export interface AuditResult {
  id: string;
  timestamp: number;
  sanitizedBrief: string;
  exactCloudPayload: string;
  rehydratedBrief: string;
  rehydrationTokens: RehydratedTokenMeta[];
  vaultSnapshot: VaultEntry[];
  tabTelemetry: TabTelemetry[];
  stages: PipelineStageMetrics;
  zeroPiiVerified: boolean;
  offlineSimulated: boolean;
  privacyMode: PrivacyMode;
  neutralizedPercent: number;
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
  source: 'env' | 'session' | 'none';
  error: string | null;
}
