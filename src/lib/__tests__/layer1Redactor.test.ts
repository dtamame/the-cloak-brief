import { describe, expect, it } from 'vitest';
import { computeShannonEntropy, runLayer1Redaction } from '../layer1Redactor';
import { VolatileVault } from '../vault';
import { PROJECT_CHIMERA_SAMPLES } from '../../data/sampleDocs';

describe('Layer 1 Deterministic Redactor', () => {
  it('computes high entropy for random-like secret strings', () => {
    const low = computeShannonEntropy('aaaaaaaaaaaaaaaaaaaaaaaa');
    const high = computeShannonEntropy('aB9kL2mP7qR4sT8vW1xY6zC3');
    expect(low).toBe(0);
    expect(high).toBeGreaterThan(4.2);
  });

  it('neutralizes all credentials, PII, and financial metrics across Project Chimera samples', () => {
    const vault = new VolatileVault();
    const combinedSanitized = PROJECT_CHIMERA_SAMPLES.map((doc) => {
      const res = runLayer1Redaction(doc.content, vault, doc.id);
      expect(res.redactedCount).toBeGreaterThan(0);
      return res.sanitizedText;
    }).join('\n');

    const forbiddenSecrets = [
      'sk_live_51NxChimera98aBcDeFgHiJkLmNoPqRsTuVwXyZ01',
      'AKIAIOSFODNN7CHIMERA9',
      'ghp_ChimeraDeployToken9876543210abcdef1234',
      'elena.rostova@chimera-labs.io',
      '482-91-7734',
      '10.42.18.204',
      '$48.6M',
      '$14.8M',
      'ACCT-9948201184',
    ];

    for (const secret of forbiddenSecrets) {
      expect(combinedSanitized).not.toContain(secret);
    }

    expect(vault.verifyZeroPii(combinedSanitized)).toBe(true);
    expect(vault.size()).toBeGreaterThanOrEqual(15);
  });
});
