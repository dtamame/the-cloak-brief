import { describe, expect, it } from 'vitest';
import { VaultAdapter } from '../vault';

describe('VaultAdapter', () => {
  it('deduplicates identical entities across multiple tabs with consistent placeholders', () => {
    const vault = new VaultAdapter();
    const p1 = vault.register('Elena Rostova', 'PERSON', 'L2_NANO', 'tab-1');
    const p2 = vault.register('elena rostova', 'PERSON', 'L2_NANO', 'tab-2');
    const p3 = vault.register('Devon Brooks', 'PERSON', 'L2_NANO', 'tab-2');
    const e1 = vault.register('elena.rostova@chimera-labs.io', 'EMAIL', 'L1_REGEX', 'tab-1');
    const e2 = vault.register('ELENA.ROSTOVA@CHIMERA-LABS.IO', 'EMAIL', 'L1_REGEX', 'tab-3');

    expect(p1).toBe('[PERSON_1]');
    expect(p2).toBe('[PERSON_1]');
    expect(p3).toBe('[PERSON_2]');
    expect(e1).toBe('[EMAIL_1]');
    expect(e2).toBe('[EMAIL_1]');

    const entry = vault.getEntry('[PERSON_1]');
    expect(entry?.occurrences).toBe(2);
    expect(entry?.sourceTabIds).toEqual(['tab-1', 'tab-2']);
    expect(vault.getPlaceholderForValue('Elena Rostova', 'PERSON')).toBe('[PERSON_1]');
  });

  it('rehydrates Markdown and returns structured token metadata for UI tooltips', () => {
    const vault = new VaultAdapter();
    vault.register('Elena Rostova', 'PERSON', 'L2_NANO', 'tab-1');
    vault.register('$48.6M', 'METRIC', 'L1_REGEX', 'tab-1');
    vault.register('sk_live_51NxChimera98aBcDeFgHiJkLmNoPqRsTuVwXyZ01', 'API_KEY', 'L1_REGEX', 'tab-1');

    const sanitized = 'CFO **[PERSON_1]** reported [METRIC_1] ARR and rotated [API_KEY_1].';
    expect(vault.verifyZeroPii(sanitized)).toBe(true);
    expect(vault.verifyZeroPii('Leaked $48.6M in prompt')).toBe(false);

    const { rehydratedMarkdown, tokens } = vault.rehydrateText(sanitized);

    expect(rehydratedMarkdown).toBe(
      'CFO **Elena Rostova** reported $48.6M ARR and rotated sk_live_51NxChimera98aBcDeFgHiJkLmNoPqRsTuVwXyZ01.'
    );
    expect(tokens).toHaveLength(3);
    expect(tokens[0]).toMatchObject({
      placeholder: '[PERSON_1]',
      originalValue: 'Elena Rostova',
      category: 'PERSON',
      layer: 'L2_NANO',
    });
    expect(rehydratedMarkdown.slice(tokens[0].startIndex, tokens[0].endIndex)).toBe('Elena Rostova');
    expect(rehydratedMarkdown.slice(tokens[1].startIndex, tokens[1].endIndex)).toBe('$48.6M');
    expect(rehydratedMarkdown.slice(tokens[2].startIndex, tokens[2].endIndex)).toBe(
      'sk_live_51NxChimera98aBcDeFgHiJkLmNoPqRsTuVwXyZ01'
    );
  });

  it('purges all volatile mappings on clearVault()', () => {
    const vault = new VaultAdapter();
    vault.register('482-91-7734', 'FIN_ID', 'L1_REGEX', 'tab-3');
    expect(vault.size()).toBe(1);

    vault.clearVault();
    expect(vault.size()).toBe(0);
    expect(vault.getAllEntries()).toEqual([]);
    expect(vault.getEntry('[FIN_ID_1]')).toBeUndefined();
  });
});
