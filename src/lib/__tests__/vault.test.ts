import { describe, expect, it } from 'vitest';
import { VolatileVault } from '../vault';

describe('VolatileVault', () => {
  it('reuses deterministic placeholders across multiple tabs', () => {
    const vault = new VolatileVault();
    const p1 = vault.register('Elena Rostova', 'PERSON', 'L2_NANO', 'tab-1');
    const p2 = vault.register('Elena Rostova', 'PERSON', 'L2_NANO', 'tab-2');
    const p3 = vault.register('Devon Brooks', 'PERSON', 'L2_NANO', 'tab-2');

    expect(p1).toBe('[PERSON_1]');
    expect(p2).toBe('[PERSON_1]');
    expect(p3).toBe('[PERSON_2]');

    const entry = vault.getEntry('[PERSON_1]');
    expect(entry?.occurrences).toBe(2);
    expect(entry?.sourceTabIds).toEqual(['tab-1', 'tab-2']);
  });

  it('rehydrates placeholders accurately and verifies zero-PII payloads', () => {
    const vault = new VolatileVault();
    vault.register('sk_live_51NxChimera98aBcDeFgHiJkLmNoPqRsTuVwXyZ01', 'API_KEY', 'L1_REGEX', 'tab-1');
    vault.register('$48.6M', 'METRIC', 'L1_REGEX', 'tab-1');

    const sanitized = 'ARR reached [METRIC_1] while rotating [API_KEY_1].';
    expect(vault.verifyZeroPii(sanitized)).toBe(true);
    expect(vault.verifyZeroPii('Leaked $48.6M')).toBe(false);

    const rehydrated = vault.rehydrateText(sanitized);
    expect(rehydrated).toBe(
      'ARR reached $48.6M while rotating sk_live_51NxChimera98aBcDeFgHiJkLmNoPqRsTuVwXyZ01.'
    );
  });

  it('wipes all volatile mappings on purge()', () => {
    const vault = new VolatileVault();
    vault.register('482-91-7734', 'SSN', 'L1_REGEX', 'tab-3');
    expect(vault.size()).toBe(1);

    vault.purge();
    expect(vault.size()).toBe(0);
    expect(vault.getAllEntries()).toEqual([]);
  });
});
