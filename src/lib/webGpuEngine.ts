import type { InitProgressReport, MLCEngineInterface } from '@mlc-ai/web-llm';

export const DEFAULT_WEBGPU_MODEL_ID = 'SmolLM2-360M-Instruct-q4f16_1-MLC';
export const FALLBACK_WEBGPU_MODEL_ID = 'SmolLM2-360M-Instruct-q4f32_1-MLC';

interface WebGpuAdapterLike {
  features?: { has?: (feature: string) => boolean };
}

interface NavigatorWithGpu {
  gpu?: {
    requestAdapter?: () => Promise<WebGpuAdapterLike | null>;
  };
}

let activeEngine: MLCEngineInterface | null = null;
let loadedModelId: string | null = null;
let inFlightLoad: Promise<MLCEngineInterface> | null = null;

/**
 * Checks whether the current browser exposes a working WebGPU adapter (`navigator.gpu`)
 * and whether `shader-f16` is supported for selecting the smallest quantized model.
 */
export async function detectWebGpuSupport(): Promise<{
  supported: boolean;
  hasF16: boolean;
}> {
  if (typeof navigator === 'undefined') {
    return { supported: false, hasF16: false };
  }
  const nav = navigator as unknown as NavigatorWithGpu;
  if (!nav.gpu || typeof nav.gpu.requestAdapter !== 'function') {
    return { supported: false, hasF16: false };
  }
  try {
    const adapter = await nav.gpu.requestAdapter();
    if (!adapter) {
      return { supported: false, hasF16: false };
    }
    const hasF16 = Boolean(adapter.features?.has?.('shader-f16'));
    return { supported: true, hasF16 };
  } catch {
    return { supported: false, hasF16: false };
  }
}

export function isWebGpuEngineReady(): boolean {
  return activeEngine !== null;
}

export function getLoadedWebGpuModelId(): string | null {
  return loadedModelId;
}

/**
 * Lazily loads `@mlc-ai/web-llm` in a separate async chunk and initializes a lightweight
 * browser-side WebGPU LLM (SmolLM2-360M quantized) with live download/shader progress reporting.
 * Weights are cached in the browser Cache API for fast reloads and offline execution.
 */
export async function loadWebGpuEngine(
  onProgress?: (percent: number, text: string) => void
): Promise<{ modelId: string }> {
  if (activeEngine && loadedModelId) {
    onProgress?.(100, `Loaded ${loadedModelId}`);
    return { modelId: loadedModelId };
  }

  const support = await detectWebGpuSupport();
  if (!support.supported) {
    throw new Error('WebGPU (navigator.gpu) is not available in this browser.');
  }

  const targetModel = support.hasF16 ? DEFAULT_WEBGPU_MODEL_ID : FALLBACK_WEBGPU_MODEL_ID;

  if (!inFlightLoad) {
    inFlightLoad = (async () => {
      onProgress?.(2, 'Loading WebGPU runtime…');
      const webllm = await import('@mlc-ai/web-llm');
      const engine = await webllm.CreateMLCEngine(targetModel, {
        initProgressCallback: (report: InitProgressReport) => {
          const pct = Math.max(0, Math.min(100, Math.round((report.progress ?? 0) * 100)));
          onProgress?.(pct, report.text || `Loading ${targetModel}…`);
        },
      });
      activeEngine = engine;
      loadedModelId = targetModel;
      return engine;
    })();
  }

  try {
    await inFlightLoad;
    onProgress?.(100, `Ready (${loadedModelId ?? targetModel})`);
    return { modelId: loadedModelId ?? targetModel };
  } finally {
    inFlightLoad = null;
  }
}

export async function unloadWebGpuEngine(): Promise<void> {
  if (activeEngine) {
    try {
      await activeEngine.unload();
    } catch {
      // Ignore cleanup errors
    }
  }
  activeEngine = null;
  loadedModelId = null;
}

export interface WebGpuCompletionOptions {
  systemPrompt?: string;
  maxTokens?: number;
  onStreamChunk?: (accumulatedText: string, ttftMs: number) => void;
}

export interface WebGpuCompletionResult {
  text: string;
  ttftMs: number;
  durationMs: number;
  modelId: string;
}

/**
 * Executes a streaming chat completion 100% locally on the browser's WebGPU device
 * (0 bytes sent to any cloud endpoint).
 */
export async function runWebGpuCompletion(
  userPrompt: string,
  options: WebGpuCompletionOptions = {}
): Promise<WebGpuCompletionResult> {
  if (!activeEngine || !loadedModelId) {
    throw new Error('Local WebGPU engine is not loaded.');
  }

  const start = performance.now();
  let ttftMs = 0;
  let accumulated = '';

  const messages: Array<{ role: 'system' | 'user'; content: string }> = [];
  if (options.systemPrompt) {
    messages.push({ role: 'system', content: options.systemPrompt });
  }
  messages.push({ role: 'user', content: userPrompt });

  const stream = await activeEngine.chat.completions.create({
    messages,
    temperature: 0.1,
    max_tokens: options.maxTokens ?? 512,
    stream: true,
  });

  for await (const chunk of stream) {
    const delta = chunk.choices[0]?.delta?.content ?? '';
    if (delta) {
      if (ttftMs === 0) {
        ttftMs = Math.max(1, Math.round(performance.now() - start));
      }
      accumulated += delta;
      options.onStreamChunk?.(accumulated, ttftMs);
    }
  }

  const durationMs = Math.max(1, Number((performance.now() - start).toFixed(1)));
  if (ttftMs === 0) {
    ttftMs = Math.max(1, Math.round(durationMs * 0.5));
  }

  return {
    text: accumulated.trim(),
    ttftMs,
    durationMs,
    modelId: loadedModelId,
  };
}
