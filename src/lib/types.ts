export type PrivacyMode = 'strict' | 'balanced';

export type EntityCategory =
  | 'PERSON'
  | 'API_KEY'
  | 'EMAIL'
  | 'METRIC'
  | 'SECRET'
  | 'IP'
  | 'PHONE'
  | 'SSN'
  | 'ORG'
  | 'ACCOUNT';

export type RedactionLayer = 'L1_REGEX' | 'L2_NANO';

export type InferenceRoute = 'LOCAL_NANO' | 'CLOUD_GEMINI' | 'DETERMINISTIC_L1';

export interface VaultEntry {
  placeholder: string;
  category: EntityCategory;
  originalValue: string;
  layer: RedactionLayer;
  occurrences: number;
  sourceTabIds: string[];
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
  vaultSnapshot: VaultEntry[];
  tabTelemetry: TabTelemetry[];
  stages: PipelineStageMetrics;
  zeroPiiVerified: boolean;
  offlineSimulated: boolean;
  privacyMode: PrivacyMode;
  neutralizedPercent: number;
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
