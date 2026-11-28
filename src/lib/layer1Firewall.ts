import type { EntityCategory } from './types';
import type { VaultAdapter } from './vault';

interface Layer1Rule {
  category: EntityCategory;
  pattern: RegExp;
}

const LAYER1_RULES: Layer1Rule[] = [
  // Bearer & JWT tokens
  {
    category: 'JWT',
    pattern: /\bBearer\s+[A-Za-z0-9._-]{20,}\b/g,
  },
  {
    category: 'JWT',
    pattern: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g,
  },
  // API keys (OpenAI/Stripe sk-..., Google AIza..., GitHub ghp_/gho_, AWS AKIA...)
  {
    category: 'API_KEY',
    pattern:
      /\b(?:sk_live_|sk_test_|pk_live_|sk-proj-|sk-[A-Za-z0-9]|AIza|ghp_|gho_|AKIA)[A-Za-z0-9_-]{12,}\b/g,
  },
  // Database connection URIs containing credentials
  {
    category: 'SECRET',
    pattern: /\b(?:postgres|postgresql|mysql|mongodb|redis):\/\/[^\s"'<>]+/gi,
  },
  // IBANs (e.g., DE89370400440532013000 or spaced format)
  {
    category: 'FIN_ID',
    pattern: /\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){3,7}(?:\s?[A-Z0-9]{1,3})?\b/g,
  },
  // Credit Card numbers (13–19 digits with optional spaces or hyphens)
  {
    category: 'FIN_ID',
    pattern: /\b(?:4\d{3}|5[1-5]\d{2}|3[47]\d{2}|6(?:011|5\d{2}))(?:[-\s]?\d{4}){2,3}(?:[-\s]?\d{1,4})?\b/g,
  },
  // US SSN & National/Tax IDs
  {
    category: 'FIN_ID',
    pattern: /\b\d{3}-\d{2}-\d{4}\b/g,
  },
  // Bank Account & Routing identifiers
  {
    category: 'FIN_ID',
    pattern: /\b(?:ACCT|ROUTING|EIN|TIN)[-\s:]?[A-Z0-9-]{6,20}\b/g,
  },
  // Emails
  {
    category: 'EMAIL',
    pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
  },
  // Phone numbers (US/International)
  {
    category: 'PHONE',
    pattern: /(?:\+\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]\d{3}[-.\s]\d{4}\b/g,
  },
  // IPv4 addresses & internal CIDRs
  {
    category: 'IP',
    pattern:
      /\b(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)(?:\/(?:3[0-2]|[12]?\d))?\b/g,
  },
  // IPv6 addresses & CIDRs (full or compressed :: notation, e.g. fe80::1, 2001:db8:85a3::8a2e:370:7334/64)
  {
    category: 'IP',
    pattern:
      /\b(?:(?:[0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|(?:[0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}(?::[0-9a-fA-F]{1,4}){0,5}|(?:[0-9a-fA-F]{1,4}:){1,7}:)(?:\/(?:12[0-8]|1[01]\d|[1-9]?\d))?\b/g,
  },
  // Sensitive financial currency metrics ($48.6M, $420,000, etc.)
  {
    category: 'METRIC',
    pattern: /\$\d{1,3}(?:,\d{3})*(?:\.\d+)?(?:\s?[MBK]\b)?|\$\d+(?:\.\d+)?[MBK]\b/g,
  },
];

/**
 * Computes Shannon entropy (bits per character) to catch unlabeled high-entropy secrets.
 */
export function computeShannonEntropy(input: string): number {
  if (!input.length) return 0;
  const freq = new Map<string, number>();
  for (const ch of input) {
    freq.set(ch, (freq.get(ch) ?? 0) + 1);
  }
  let entropy = 0;
  const len = input.length;
  for (const count of freq.values()) {
    const p = count / len;
    entropy -= p * Math.log2(p);
  }
  return entropy;
}

export interface Layer1FirewallResult {
  sanitizedText: string;
  durationMs: number;
  redactedCount: number;
  countsByCategory: Partial<Record<EntityCategory, number>>;
}

/**
 * Layer 1 Deterministic Sub-5ms Local Filter:
 * Pure TypeScript regex + Shannon entropy scanner executing 100% on-device BEFORE any AI model runs.
 */
export function runLayer1Firewall(
  text: string,
  vault: VaultAdapter,
  sourceTabId: string
): Layer1FirewallResult {
  const start = performance.now();
  let working = text;
  let redactedCount = 0;
  const countsByCategory: Partial<Record<EntityCategory, number>> = {};

  const recordMatch = (match: string, category: EntityCategory): string => {
    if (/^\[[A-Z_]+_\d+\]$/.test(match)) {
      return match;
    }
    redactedCount += 1;
    countsByCategory[category] = (countsByCategory[category] ?? 0) + 1;
    return vault.register(match, category, 'L1_REGEX', sourceTabId);
  };

  for (const rule of LAYER1_RULES) {
    working = working.replace(rule.pattern, (match) => recordMatch(match, rule.category));
  }

  // High-entropy unlabeled secret scanner (length >= 24, mixed character classes, entropy >= 4.0)
  working = working.replace(/\b[A-Za-z0-9+/=_-]{24,}\b/g, (token) => {
    if (/^\[[A-Z_]+_\d+\]$/.test(token)) return token;
    const hasLower = /[a-z]/.test(token);
    const hasUpper = /[A-Z]/.test(token);
    const hasDigit = /\d/.test(token);
    if (hasLower && hasUpper && hasDigit && computeShannonEntropy(token) >= 4.0) {
      return recordMatch(token, 'SECRET');
    }
    return token;
  });

  const durationMs = Math.max(0.1, Number((performance.now() - start).toFixed(2)));

  return {
    sanitizedText: working,
    durationMs,
    redactedCount,
    countsByCategory,
  };
}
