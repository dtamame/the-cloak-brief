import type { EntityCategory } from './types';
import type { VolatileVault } from './vault';

interface RedactionRule {
  category: EntityCategory;
  pattern: RegExp;
}

const LAYER1_RULES: RedactionRule[] = [
  // API Keys & Tokens (Stripe, AWS, GitHub, Google API, Bearer/JWT, DB URIs)
  {
    category: 'API_KEY',
    pattern: /\b(?:sk_live_|sk_test_|pk_live_|AKIA|ghp_|gho_|AIza)[A-Za-z0-9_-]{12,}\b/g,
  },
  {
    category: 'SECRET',
    pattern: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g,
  },
  {
    category: 'SECRET',
    pattern: /\b(?:postgres|postgresql|mysql|mongodb|redis):\/\/[^\s"'<>]+/gi,
  },
  // SSN / Tax IDs
  {
    category: 'SSN',
    pattern: /\b\d{3}-\d{2}-\d{4}\b/g,
  },
  // Bank Routing / Account numbers with prefix
  {
    category: 'ACCOUNT',
    pattern: /\b(?:ACCT|IBAN|ROUTING)[-\s:]?[A-Z0-9]{6,20}\b/g,
  },
  // Emails
  {
    category: 'EMAIL',
    pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
  },
  // Phone numbers (US/International)
  {
    category: 'PHONE',
    pattern: /(?:\+1[-.\s]?)?\(?\d{3}\)?[-.\s]\d{3}[-.\s]\d{4}\b/g,
  },
  // IPv4 addresses
  {
    category: 'IP',
    pattern: /\b(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\b/g,
  },
  // Sensitive financial metrics ($14.8M, $420,000, etc.)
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

export interface Layer1Result {
  sanitizedText: string;
  durationMs: number;
  redactedCount: number;
}

/**
 * Layer 1 Deterministic Privacy Firewall:
 * Sub-millisecond regex + Shannon entropy detection running 100% on-device.
 */
export function runLayer1Redaction(
  text: string,
  vault: VolatileVault,
  sourceTabId: string
): Layer1Result {
  const start = performance.now();
  let working = text;
  let redactedCount = 0;

  for (const rule of LAYER1_RULES) {
    working = working.replace(rule.pattern, (match) => {
      if (/^\[[A-Z_]+_\d+\]$/.test(match)) {
        return match;
      }
      redactedCount += 1;
      return vault.register(match, rule.category, 'L1_REGEX', sourceTabId);
    });
  }

  // High-entropy token detector for unlabeled secrets (length >= 24, mixed classes, entropy >= 4.0)
  working = working.replace(/\b[A-Za-z0-9+/=_-]{24,}\b/g, (token) => {
    if (/^\[[A-Z_]+_\d+\]$/.test(token)) return token;
    const hasLower = /[a-z]/.test(token);
    const hasUpper = /[A-Z]/.test(token);
    const hasDigit = /\d/.test(token);
    if (hasLower && hasUpper && hasDigit && computeShannonEntropy(token) >= 4.0) {
      redactedCount += 1;
      return vault.register(token, 'SECRET', 'L1_REGEX', sourceTabId);
    }
    return token;
  });

  const durationMs = Math.max(0.2, Number((performance.now() - start).toFixed(2)));
  return {
    sanitizedText: working,
    durationMs,
    redactedCount,
  };
}
