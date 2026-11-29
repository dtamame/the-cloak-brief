import { afterEach, describe, expect, it, vi } from 'vitest';
import * as firebaseAi from 'firebase/ai';
import * as firebaseMod from '../firebase';

vi.mock('firebase/ai', async (importOriginal) => {
  const actual = await importOriginal<typeof import('firebase/ai')>();
  return {
    ...actual,
    getGenerativeModel: vi.fn(actual.getGenerativeModel),
  };
});

import {
  CHROME_158_ON_DEVICE_PARAMS,
  chunkTextForLocalModel,
  detectOnDeviceNanoAvailability,
  runExecutiveSynthesis,
  runHybridAuditPipeline,
  runSemanticFirewallPass,
  stripHallucinatedPlaceholders,
} from '../hybridAi';
import { DEFAULT_REMOTE_CONFIG } from '../firebase';
import { VaultAdapter } from '../vault';
import { PROJECT_CHIMERA_SAMPLES } from '../../data/sampleDocs';

describe('Hybrid AI Privacy Pipeline', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });
  it('chunks large documents cleanly within max_local_chars', () => {
    const paragraph = 'A'.repeat(400);
    const largeDoc = [paragraph, paragraph, paragraph].join('\n\n');
    const chunks = chunkTextForLocalModel(largeDoc, 600);
    expect(chunks.length).toBeGreaterThanOrEqual(2);
    for (const chunk of chunks) {
      expect(chunk.length).toBeLessThanOrEqual(600);
    }
  });

  it('redacts contextual people, organizations, and codenames in Layer 2 semantic pass', async () => {
    const vault = new VaultAdapter();
    const res = await runSemanticFirewallPass({
      sanitizedL1Text:
        'Project Chimera brief prepared by Elena Rostova (Chief Financial Officer) for Northstar Aerospace Defense Systems.',
      sourceTabId: 'tab-1',
      privacyMode: 'strict',
      offlineSimulated: true,
      remoteConfig: DEFAULT_REMOTE_CONFIG,
      vault,
    });

    expect(res.route).toBe('OFFLINE_LOCAL');
    expect(res.sanitizedText).not.toContain('Project Chimera');
    expect(res.sanitizedText).not.toContain('Elena Rostova');
    expect(res.sanitizedText).not.toContain('Northstar Aerospace Defense Systems');
    expect(res.sanitizedText).toContain('[CODENAME_1]');
    expect(res.sanitizedText).toContain('[PERSON_1]');
    expect(res.sanitizedText).toContain('[ORG_1]');
  });

  it('runs end-to-end 3-tab Project Chimera audit with zero PII in cloud payload and full rehydration', async () => {
    const vault = new VaultAdapter();
    const audit = await runHybridAuditPipeline({
      sources: PROJECT_CHIMERA_SAMPLES,
      privacyMode: 'balanced',
      offlineSimulated: true,
      remoteConfig: DEFAULT_REMOTE_CONFIG,
      vault,
    });

    expect(audit.zeroPiiVerified).toBe(true);
    expect(audit.tabTelemetry).toHaveLength(4);
    expect(audit.stages.layer3.route).toBe('OFFLINE_LOCAL');
    expect(audit.exactCloudPayload).not.toContain('Elena Rostova');
    expect(audit.exactCloudPayload).not.toContain('AIzaSyD9876543210ChimeraTelemetryKey99');
    expect(audit.exactCloudPayload).not.toContain('sk-live-99482a8f77c1b2e3d4f5a6b7');
    expect(audit.exactCloudPayload).not.toContain('10.42.88.19');
    expect(audit.exactCloudPayload).not.toContain('482-91-7734');
    expect(audit.sanitizedBrief).toContain('## Executive Summary');
    expect(audit.sanitizedBrief).toContain('## Risk Matrix');
    expect(audit.rehydratedBrief).toContain('Elena Rostova');
    expect(audit.rehydrationTokens.length).toBeGreaterThan(0);
    expect(audit.stages.layer2.executedEngine).toBe('LOCAL_HEURISTIC_SHIELD');
  });

  it('provides Chrome 158+ language attestation options and detects unavailable in Node', async () => {
    expect(CHROME_158_ON_DEVICE_PARAMS.createOptions?.expectedInputs).toEqual([
      { type: 'text', languages: ['en'] },
    ]);
    expect(CHROME_158_ON_DEVICE_PARAMS.createOptions?.expectedOutputs).toEqual([
      { type: 'text', languages: ['en'] },
    ]);
    expect(await detectOnDeviceNanoAvailability()).toBe('unavailable');
  });

  it('runs 100% local Layer 2 LOCAL_HEURISTIC_SHIELD when localShieldOverride is enabled', async () => {
    const vault = new VaultAdapter();
    const res = await runSemanticFirewallPass({
      sanitizedL1Text:
        'Project Chimera audit signed by Elena Rostova (Chief Financial Officer) for Vanguard Cloud Corp.',
      sourceTabId: 'local-shield-tab',
      privacyMode: 'balanced',
      offlineSimulated: false,
      localShieldOverride: true,
      remoteConfig: DEFAULT_REMOTE_CONFIG,
      vault,
    });

    expect(res.executedEngine).toBe('LOCAL_HEURISTIC_SHIELD');
    expect(res.inferenceSource).toBe('NONE');
    expect(res.sanitizedText).not.toContain('Elena Rostova');
    expect(res.sanitizedText).not.toContain('Vanguard Cloud Corp');
    expect(res.sanitizedText).not.toContain('Project Chimera');
  });

  it('never outputs fabricated [ORG_1] / [PERSON_1] placeholders when Vault is empty', async () => {
    const emptyVault = new VaultAdapter();

    // Direct post-processing guard check
    const rawHallucinated =
      '## Executive Summary\n[PERSON_1] reviewed [ORG_1] and rotated [API_KEY_1] for [CODENAME_1].';
    const cleaned = stripHallucinatedPlaceholders(rawHallucinated, emptyVault);
    expect(cleaned).not.toMatch(/\[[A-Z_]+_\d+\]/);
    expect(cleaned).toContain('the organization');
    expect(cleaned).toContain('the stakeholder');

    // End-to-end Layer 3 synthesis check with empty Vault
    const synth = await runExecutiveSynthesis({
      sanitizedDocs: [
        {
          id: 'plain-doc',
          title: 'Public Status Page',
          sanitizedText: 'All public web services operated normally with zero incidents.',
        },
      ],
      privacyMode: 'balanced',
      offlineSimulated: true,
      remoteConfig: DEFAULT_REMOTE_CONFIG,
      vault: emptyVault,
    });

    expect(synth.exactCloudPayload).toContain('VALID PLACEHOLDERS IN INPUT: NONE.');
    expect(synth.sanitizedBrief).not.toMatch(/\[[A-Z_]+_\d+\]/);
  });

  it('invokes firebase/ai CLOUD_FALLBACK_GEMINI in balanced mode when Nano 4 is downloading and WebGPU is unloaded', async () => {
    const fakeAi = {} as firebaseAi.AI;
    vi.spyOn(firebaseMod, 'getFirebaseAI').mockReturnValue(fakeAi);

    const generateContentMock = vi.fn().mockResolvedValue({
      response: {
        text: () =>
          JSON.stringify([
            { value: 'Aurelia Dynamics', category: 'ORG' },
            { value: 'Nadia Chen', category: 'PERSON' },
          ]),
        inferenceSource: firebaseAi.InferenceSource.IN_CLOUD,
      },
    });

    const getModelMock = vi.mocked(firebaseAi.getGenerativeModel);
    getModelMock.mockReturnValueOnce({
      generateContent: generateContentMock,
    } as unknown as firebaseAi.GenerativeModel);

    // Simulate Chrome LanguageModel stuck in 'downloading'
    const originalLM = (globalThis as Record<string, unknown>).LanguageModel;
    (globalThis as Record<string, unknown>).LanguageModel = {
      availability: vi.fn().mockResolvedValue('downloading'),
    };

    try {
      const vault = new VaultAdapter();
      const res = await runSemanticFirewallPass({
        sanitizedL1Text: 'Nadia Chen discussed Aurelia Dynamics roadmap.',
        sourceTabId: 'balanced-tab',
        privacyMode: 'balanced',
        offlineSimulated: false,
        localShieldOverride: false,
        useWebGpuFallback: false,
        remoteConfig: DEFAULT_REMOTE_CONFIG,
        vault,
      });

      expect(getModelMock).toHaveBeenCalledTimes(1);
      expect(generateContentMock).toHaveBeenCalledTimes(1);
      expect(res.route).toBe('CLOUD_GEMINI');
      expect(res.executedEngine).toBe('CLOUD_FALLBACK_GEMINI');
      expect(res.inferenceSource).toBe('IN_CLOUD');
      expect(res.sanitizedText).not.toContain('Nadia Chen');
      expect(res.sanitizedText).not.toContain('Aurelia Dynamics');
      expect(res.sanitizedText).toContain('[PERSON_1]');
      expect(res.sanitizedText).toContain('[ORG_1]');
    } finally {
      if (originalLM === undefined) {
        delete (globalThis as Record<string, unknown>).LanguageModel;
      } else {
        (globalThis as Record<string, unknown>).LanguageModel = originalLM;
      }
    }
  });
});
