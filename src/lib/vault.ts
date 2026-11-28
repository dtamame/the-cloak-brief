import type {
  EntityCategory,
  RedactionLayer,
  RehydratedTokenMeta,
  RehydrationResult,
  VaultEntry,
} from './types';

const VOLATILE_STORAGE_KEY = 'cloakbrief_volatile_vault_v1';

interface SerializedVaultPayload {
  entries: VaultEntry[];
  counters: Array<[EntityCategory, number]>;
}

function hasChromeSessionStorage(): boolean {
  return (
    typeof chrome !== 'undefined' &&
    Boolean(chrome.runtime?.id) &&
    Boolean(chrome.storage?.session)
  );
}

function hasWebSessionStorage(): boolean {
  try {
    return typeof window !== 'undefined' && Boolean(window.sessionStorage);
  } catch {
    return false;
  }
}

/**
 * VaultAdapter: Volatile bidirectional token vault.
 * - Chrome Extension MV3: syncs exclusively to `chrome.storage.session` (RAM-only).
 * - Web Playground: keeps an in-memory Map synced to `sessionStorage` (tab-scoped).
 * - NEVER writes to `localStorage`, IndexedDB, or any cloud database.
 */
export class VaultAdapter {
  private readonly valueToPlaceholder = new Map<string, string>();
  private readonly placeholderToEntry = new Map<string, VaultEntry>();
  private readonly categoryCounters = new Map<EntityCategory, number>();

  constructor(hydrateFromSession = false) {
    if (hydrateFromSession) {
      this.hydrateSyncFromWebSession();
    }
  }

  /**
   * Registers an entity and returns its deterministic placeholder.
   * Deduplicates identical values across multiple tabs (case-normalized key for emails/people).
   */
  register(
    originalValue: string,
    category: EntityCategory,
    layer: RedactionLayer,
    sourceTabId: string
  ): string {
    const trimmed = originalValue.trim();
    if (!trimmed) return originalValue;

    const dedupKey = this.makeDedupKey(trimmed, category);
    const existingPlaceholder = this.valueToPlaceholder.get(dedupKey);
    if (existingPlaceholder) {
      const entry = this.placeholderToEntry.get(existingPlaceholder);
      if (entry) {
        entry.occurrences += 1;
        if (!entry.sourceTabIds.includes(sourceTabId)) {
          entry.sourceTabIds.push(sourceTabId);
        }
        this.persistVolatile();
      }
      return existingPlaceholder;
    }

    const nextIndex = (this.categoryCounters.get(category) ?? 0) + 1;
    this.categoryCounters.set(category, nextIndex);
    const placeholder = `[${category}_${nextIndex}]`;

    const entry: VaultEntry = {
      placeholder,
      category,
      originalValue: trimmed,
      layer,
      occurrences: 1,
      sourceTabIds: [sourceTabId],
    };

    this.valueToPlaceholder.set(dedupKey, placeholder);
    this.placeholderToEntry.set(placeholder, entry);
    this.persistVolatile();

    return placeholder;
  }

  getEntry(placeholder: string): VaultEntry | undefined {
    return this.placeholderToEntry.get(placeholder);
  }

  getPlaceholderForValue(originalValue: string, category?: EntityCategory): string | undefined {
    const trimmed = originalValue.trim();
    if (category) {
      return this.valueToPlaceholder.get(this.makeDedupKey(trimmed, category));
    }
    for (const entry of this.placeholderToEntry.values()) {
      if (entry.originalValue === trimmed) {
        return entry.placeholder;
      }
    }
    return undefined;
  }

  getAllEntries(): VaultEntry[] {
    return Array.from(this.placeholderToEntry.values());
  }

  size(): number {
    return this.placeholderToEntry.size;
  }

  /**
   * Rehydrates sanitized Markdown back into real values locally, returning both
   * the plain rehydrated Markdown and structured token span metadata for tooltips.
   */
  rehydrateText(sanitizedMarkdown: string): RehydrationResult {
    const tokens: RehydratedTokenMeta[] = [];
    const placeholderRegex = /\[([A-Z_]+_\d+)\]/g;

    let result = '';
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = placeholderRegex.exec(sanitizedMarkdown)) !== null) {
      const placeholder = match[0];
      const matchStart = match.index;
      result += sanitizedMarkdown.slice(lastIndex, matchStart);

      const entry = this.placeholderToEntry.get(placeholder);
      if (entry) {
        const startIndex = result.length;
        result += entry.originalValue;
        const endIndex = result.length;
        tokens.push({
          placeholder: entry.placeholder,
          originalValue: entry.originalValue,
          category: entry.category,
          layer: entry.layer,
          startIndex,
          endIndex,
        });
      } else {
        result += placeholder;
      }

      lastIndex = matchStart + placeholder.length;
    }

    result += sanitizedMarkdown.slice(lastIndex);

    return {
      rehydratedMarkdown: result,
      tokens,
    };
  }

  /**
   * Verifies that zero stored secrets or PII appear in an outbound cloud payload.
   */
  verifyZeroPii(outboundPayload: string): boolean {
    for (const entry of this.placeholderToEntry.values()) {
      if (entry.originalValue.length >= 4 && outboundPayload.includes(entry.originalValue)) {
        return false;
      }
    }
    return true;
  }

  /**
   * 1-click volatile memory purge across in-memory Map, sessionStorage, and chrome.storage.session.
   */
  clearVault(): void {
    this.valueToPlaceholder.clear();
    this.placeholderToEntry.clear();
    this.categoryCounters.clear();

    if (hasChromeSessionStorage()) {
      void chrome.storage.session.remove(VOLATILE_STORAGE_KEY).catch(() => {});
    }
    if (hasWebSessionStorage()) {
      try {
        window.sessionStorage.removeItem(VOLATILE_STORAGE_KEY);
      } catch {
        // Ignore storage errors in restricted contexts
      }
    }
  }

  /**
   * Loads any volatile session mappings from chrome.storage.session (MV3) or sessionStorage.
   */
  async hydrateFromVolatileSession(): Promise<void> {
    if (hasChromeSessionStorage()) {
      try {
        const stored = await chrome.storage.session.get(VOLATILE_STORAGE_KEY);
        const payload = stored[VOLATILE_STORAGE_KEY] as SerializedVaultPayload | undefined;
        if (payload) {
          this.loadPayload(payload);
        }
      } catch {
        // Ignore if session storage unavailable
      }
      return;
    }
    this.hydrateSyncFromWebSession();
  }

  private hydrateSyncFromWebSession(): void {
    if (!hasWebSessionStorage()) return;
    try {
      const raw = window.sessionStorage.getItem(VOLATILE_STORAGE_KEY);
      if (!raw) return;
      const payload = JSON.parse(raw) as SerializedVaultPayload;
      this.loadPayload(payload);
    } catch {
      // Ignore malformed session data
    }
  }

  private loadPayload(payload: SerializedVaultPayload): void {
    this.valueToPlaceholder.clear();
    this.placeholderToEntry.clear();
    this.categoryCounters.clear();

    for (const entry of payload.entries ?? []) {
      this.placeholderToEntry.set(entry.placeholder, entry);
      this.valueToPlaceholder.set(
        this.makeDedupKey(entry.originalValue, entry.category),
        entry.placeholder
      );
    }
    for (const [category, count] of payload.counters ?? []) {
      this.categoryCounters.set(category, count);
    }
  }

  private persistVolatile(): void {
    const payload: SerializedVaultPayload = {
      entries: Array.from(this.placeholderToEntry.values()),
      counters: Array.from(this.categoryCounters.entries()),
    };

    if (hasChromeSessionStorage()) {
      void chrome.storage.session.set({ [VOLATILE_STORAGE_KEY]: payload }).catch(() => {});
    } else if (hasWebSessionStorage()) {
      try {
        window.sessionStorage.setItem(VOLATILE_STORAGE_KEY, JSON.stringify(payload));
      } catch {
        // Ignore quota errors
      }
    }
  }

  private makeDedupKey(value: string, category: EntityCategory): string {
    if (category === 'EMAIL' || category === 'PERSON' || category === 'ORG') {
      return `${category}:${value.toLowerCase()}`;
    }
    return `${category}:${value}`;
  }
}
