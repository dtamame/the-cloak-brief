import { describe, expect, it } from 'vitest';
import { computeSha256Hex } from '../complianceLedger';
import { cloakFollowUpPrompt, runProtectedFollowUp } from '../hybridAi';
import { DEFAULT_REMOTE_CONFIG } from '../firebase';
import { VaultAdapter } from '../vault';

describe('Bidirectional Prompt Cloaking & Compliance Ledger', () => {
  it('cloaks follow-up questions using existing VaultAdapter placeholders and redacts newly typed secrets', () => {
    const vault = new VaultAdapter();
    vault.register('Elena Rostova', 'PERSON', 'L2_NANO', '02-ma-executive-email-thread');
    vault.register('Vanguard Cloud Corp', 'ORG', 'L2_NANO', '01-devops-incident-report');
    vault.register('99.95%', 'METRIC', 'L2_NANO', '03-vanguard-master-sla');

    const question =
      'What financial exposure does Elena Rostova flag if Vanguard Cloud Corp misses the 99.95% SLA using key sk_live_NewFollowUpSecret9876543210?';
    const cloaked = cloakFollowUpPrompt(question, vault);

    expect(cloaked).toContain('[PERSON_1]');
    expect(cloaked).toContain('[ORG_1]');
    expect(cloaked).toContain('[METRIC_1]');
    expect(cloaked).toContain('[API_KEY_1]');
    expect(cloaked).not.toContain('Elena Rostova');
    expect(cloaked).not.toContain('Vanguard Cloud Corp');
    expect(cloaked).not.toContain('sk_live_NewFollowUpSecret9876543210');
  });

  it('executes a bidirectional follow-up exchange offline with zero raw PII in cloaked prompt', async () => {
    const vault = new VaultAdapter();
    vault.register('Elena Rostova', 'PERSON', 'L2_NANO', 'tab-1');
    vault.register('Vanguard Cloud Corp', 'ORG', 'L2_NANO', 'tab-1');

    const res = await runProtectedFollowUp({
      question: 'Summarize Elena Rostova concerns on Vanguard Cloud Corp.',
      exactCloudPayload: 'DOUBLE-SANITIZED CONTEXT: [PERSON_1] flagged [ORG_1] outage.',
      sanitizedBrief: '## Executive Summary\n[PERSON_1] reviewed [ORG_1].',
      privacyMode: 'balanced',
      offlineSimulated: true,
      remoteConfig: DEFAULT_REMOTE_CONFIG,
      vault,
    });

    expect(res.cloakedQuestion).toContain('[PERSON_1]');
    expect(res.cloakedQuestion).toContain('[ORG_1]');
    expect(res.cloakedQuestion).not.toContain('Elena Rostova');
    expect(res.rehydratedAnswer).toContain('Elena Rostova');
    expect(res.rehydratedAnswer).toContain('Vanguard Cloud Corp');
    expect(res.route).toBe('OFFLINE_LOCAL');
  });

  it('produces deterministic 64-char SHA-256 hex compliance receipt digests', async () => {
    const h1 = await computeSha256Hex('DOUBLE-SANITIZED PAYLOAD [PERSON_1]');
    const h2 = await computeSha256Hex('DOUBLE-SANITIZED PAYLOAD [PERSON_1]');
    const h3 = await computeSha256Hex('DIFFERENT PAYLOAD');

    expect(h1).toHaveLength(64);
    expect(h1).toMatch(/^[0-9a-f]{64}$/);
    expect(h1).toBe(h2);
    expect(h1).not.toBe(h3);
  });
});
