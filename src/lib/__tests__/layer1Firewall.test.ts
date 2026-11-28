import { describe, expect, it } from 'vitest';
import { computeShannonEntropy, runLayer1Firewall } from '../layer1Firewall';
import { VaultAdapter } from '../vault';
import { PROJECT_CHIMERA_SAMPLES } from '../../data/sampleDocs';

describe('Layer 1 Deterministic Firewall', () => {
  it('computes high Shannon entropy for random secret tokens', () => {
    const low = computeShannonEntropy('aaaaaaaaaaaaaaaaaaaaaaaa');
    const high = computeShannonEntropy('aB9kL2mP7qR4sT8vW1xY6zC3');
    expect(low).toBe(0);
    expect(high).toBeGreaterThan(4.2);
  });

  it('intercepts API keys, JWT/Bearer tokens, emails, phones, IPv4/IPv6/CIDR, IBAN, credit cards, and SSNs', () => {
    const vault = new VaultAdapter();
    const raw = [
      'OpenAI key: sk-proj-9a8b7c6d5e4f3g2h1i0jKLMNOP',
      'Google key: AIzaSyD9876543210abcdefghijklm',
      'GitHub PAT: ghp_ChimeraDeployToken9876543210abcdef1234',
      'AWS key: AKIAIOSFODNN7CHIMERA9',
      'Auth header: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U',
      'Email: ops@chimera-labs.io | Phone: +1-415-890-4421',
      'CIDR: 10.42.0.0/16 | IPv6: 2001:db8:85a3::8a2e:370:7334',
      'IBAN: DE89370400440532013000 | Card: 4532-1188-9922-4411 | SSN: 482-91-7734',
    ].join('\n');

    const result = runLayer1Firewall(raw, vault, 'sec-test-tab');

    expect(result.redactedCount).toBeGreaterThanOrEqual(11);
    expect(result.countsByCategory.API_KEY).toBe(4);
    expect(result.countsByCategory.JWT).toBe(1);
    expect(result.countsByCategory.EMAIL).toBe(1);
    expect(result.countsByCategory.PHONE).toBe(1);
    expect(result.countsByCategory.IP).toBe(2);
    expect(result.countsByCategory.FIN_ID).toBe(3);

    expect(result.sanitizedText).toContain('[API_KEY_1]');
    expect(result.sanitizedText).toContain('[JWT_1]');
    expect(result.sanitizedText).toContain('[EMAIL_1]');
    expect(result.sanitizedText).toContain('[IP_1]');
    expect(result.sanitizedText).toContain('[FIN_ID_1]');
    expect(vault.verifyZeroPii(result.sanitizedText)).toBe(true);
  });

  it('neutralizes all sensitive secrets across all 3 Project Chimera sample docs', () => {
    const vault = new VaultAdapter();
    const combined = PROJECT_CHIMERA_SAMPLES.map((doc) => {
      const res = runLayer1Firewall(doc.content, vault, doc.id);
      expect(res.redactedCount).toBeGreaterThan(0);
      return res.sanitizedText;
    }).join('\n');

    const forbidden = [
      'sk_live_51NxChimera98aBcDeFgHiJkLmNoPqRsTuVwXyZ01',
      'AIzaSyD9876543210ChimeraTelemetryKey99',
      'ghp_ChimeraDeployToken9876543210abcdef1234',
      'elena.rostova@chimera-labs.io',
      '482-91-7734',
      '10.42.18.204',
      '$48.5M',
      'DE89370400440532013000',
      'ACCT-9948201184',
    ];

    for (const secret of forbidden) {
      expect(combined).not.toContain(secret);
    }
    expect(vault.verifyZeroPii(combined)).toBe(true);
  });
});
