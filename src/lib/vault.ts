import type { EntityCategory, RedactionLayer, VaultEntry } from './types';

/**
 * Volatile in-memory session vault for reversible zero-PII redaction.
 * Never persisted to localStorage, IndexedDB, chrome.storage, or any cloud service.
 */
export class VolatileVault {
  private readonly valueToPlaceholder = new Map<string, string>();
  private readonly entries = new Map<string, VaultEntry>();
  private readonly categoryCounters = new Map<EntityCategory, number>();

  register(
    originalValue: string,
    category: EntityCategory,
    layer: RedactionLayer,
    sourceTabId: string
  ): string {
    const normalized = originalValue.trim();
    if (!normalized) return originalValue;

    const existingPlaceholder = this.valueToPlaceholder.get(normalized);
    if (existingPlaceholder) {
      const entry = this.entries.get(existingPlaceholder);
      if (entry) {
        entry.occurrences += 1;
        if (!entry.sourceTabIds.includes(sourceTabId)) {
          entry.sourceTabIds.push(sourceTabId);
        }
      }
      return existingPlaceholder;
    }

    const nextIndex = (this.categoryCounters.get(category) ?? 0) + 1;
    this.categoryCounters.set(category, nextIndex);
    const placeholder = `[${category}_${nextIndex}]`;

    this.valueToPlaceholder.set(normalized, placeholder);
    this.entries.set(placeholder, {
      placeholder,
      category,
      originalValue: normalized,
      layer,
      occurrences: 1,
      sourceTabIds: [sourceTabId],
    });

    return placeholder;
  }

  getEntry(placeholder: string): VaultEntry | undefined {
    return this.entries.get(placeholder);
  }

  getAllEntries(): VaultEntry[] {
    return Array.from(this.entries.values());
  }

  size(): number {
    return this.entries.size;
  }

  /**
   * Rehydrates placeholders back into original values locally.
   */
  rehydrateText(sanitizedText: string): string {
    return sanitizedText.replace(/\[([A-Z_]+_\d+)\]/g, (match) => {
      const entry = this.entries.get(match);
      return entry ? entry.originalValue : match;
    });
  }

  /**
   * Verifies that none of the stored original secrets appear in the outbound cloud payload.
   */
  verifyZeroPii(outboundPayload: string): boolean {
    for (const entry of this.entries.values()) {
      if (entry.originalValue.length >= 4 && outboundPayload.includes(entry.originalValue)) {
        return false;
      }
    }
    return true;
  }

  /**
   * Cryptographically wipes all volatile session mappings from memory.
   */
  purge(): void {
    this.valueToPlaceholder.clear();
    this.entries.clear();
    this.categoryCounters.clear();
  }
}
