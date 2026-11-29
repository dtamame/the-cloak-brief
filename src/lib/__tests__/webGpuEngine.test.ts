import { afterEach, describe, expect, it, vi } from 'vitest';
import * as webGpuEngine from '../webGpuEngine';
import { DEFAULT_REMOTE_CONFIG } from '../firebase';
import { runExecutiveSynthesis, runSemanticFirewallPass } from '../hybridAi';
import { VaultAdapter } from '../vault';

describe('Browser WebGPU Local Engine Fallback', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('reports WebGPU unsupported cleanly in Node test environment without crashing', async () => {
    const support = await webGpuEngine.detectWebGpuSupport();
    expect(support).toEqual({ supported: false, hasF16: false });
    expect(webGpuEngine.isWebGpuEngineReady()).toBe(false);
    await expect(webGpuEngine.runWebGpuCompletion('test')).rejects.toThrow(/not loaded/i);
  });

  it('routes Layer 2 NER to ON_DEVICE_WEBGPU (0 B egress) when Nano 4 is unavailable and WebGPU is ready', async () => {
    vi.spyOn(webGpuEngine, 'isWebGpuEngineReady').mockReturnValue(true);
    vi.spyOn(webGpuEngine, 'getLoadedWebGpuModelId').mockReturnValue(
      webGpuEngine.DEFAULT_WEBGPU_MODEL_ID
    );
    vi.spyOn(webGpuEngine, 'runWebGpuCompletion').mockResolvedValueOnce({
      text: JSON.stringify([
        { value: 'Elena Rostova', category: 'PERSON' },
        { value: 'Vanguard Cloud Corp', category: 'ORG' },
      ]),
      ttftMs: 42,
      durationMs: 118,
      modelId: webGpuEngine.DEFAULT_WEBGPU_MODEL_ID,
    });

    const vault = new VaultAdapter();
    const res = await runSemanticFirewallPass({
      sanitizedL1Text: 'Elena Rostova reviewed Vanguard Cloud Corp outage.',
      sourceTabId: 'gpu-tab-1',
      privacyMode: 'strict',
      offlineSimulated: false,
      useWebGpuFallback: true,
      remoteConfig: DEFAULT_REMOTE_CONFIG,
      vault,
    });

    expect(res.route).toBe('LOCAL_WEBGPU');
    expect(res.executedEngine).toBe('ON_DEVICE_WEBGPU');
    expect(res.inferenceSource).toBe('ON_DEVICE');
    expect(res.sanitizedText).not.toContain('Elena Rostova');
    expect(res.sanitizedText).not.toContain('Vanguard Cloud Corp');
  });

  it('streams Layer 3 synthesis locally via WebGPU in strict mode and falls back cleanly on error', async () => {
    vi.spyOn(webGpuEngine, 'isWebGpuEngineReady').mockReturnValue(true);
    vi.spyOn(webGpuEngine, 'getLoadedWebGpuModelId').mockReturnValue(
      webGpuEngine.DEFAULT_WEBGPU_MODEL_ID
    );
    vi.spyOn(webGpuEngine, 'runWebGpuCompletion').mockResolvedValueOnce({
      text: '## Executive Summary\n[PERSON_1] reviewed [ORG_1] incident locally.',
      ttftMs: 55,
      durationMs: 210,
      modelId: webGpuEngine.DEFAULT_WEBGPU_MODEL_ID,
    });

    const vault = new VaultAdapter();
    vault.register('Elena Rostova', 'PERSON', 'L2_NANO', 'gpu-tab-1');
    vault.register('Vanguard Cloud Corp', 'ORG', 'L2_NANO', 'gpu-tab-1');

    const synth = await runExecutiveSynthesis({
      sanitizedDocs: [
        { id: 'gpu-tab-1', title: 'Incident', sanitizedText: '[PERSON_1] audited [ORG_1].' },
      ],
      privacyMode: 'strict',
      offlineSimulated: false,
      useWebGpuFallback: true,
      remoteConfig: DEFAULT_REMOTE_CONFIG,
      vault,
    });

    expect(synth.route).toBe('LOCAL_WEBGPU');
    expect(synth.modelName).toContain('WebGPU');
    expect(synth.sanitizedBrief).toContain('[PERSON_1]');

    // Graceful fallback to deterministic shield if WebGPU throws
    vi.spyOn(webGpuEngine, 'runWebGpuCompletion').mockRejectedValueOnce(
      new Error('WebGPU device lost')
    );

    const fallback = await runSemanticFirewallPass({
      sanitizedL1Text: 'Project Chimera lead Elena Rostova (Chief Financial Officer).',
      sourceTabId: 'gpu-tab-2',
      privacyMode: 'strict',
      offlineSimulated: false,
      useWebGpuFallback: true,
      remoteConfig: DEFAULT_REMOTE_CONFIG,
      vault,
    });

    expect(fallback.executedEngine).toBe('LOCAL_HEURISTIC_SHIELD');
    expect(fallback.sanitizedText).not.toContain('Elena Rostova');
  });
});
