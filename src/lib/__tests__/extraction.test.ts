import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PROJECT_CHIMERA_SAMPLES } from '../../data/sampleDocs';
import { DEFAULT_REMOTE_CONFIG } from '../firebase';
import { runHybridAuditPipeline } from '../hybridAi';
import { extractPdfTextFromBytes } from '../pdfExtractor';
import { stripHtmlToCleanText } from '../tabExtractor';
import { VaultAdapter } from '../vault';

describe('Document Extraction & Sanitization Integration', () => {
  it('strips scripts, styles, and nav from HTML email thread while preserving body text', () => {
    const htmlPath = resolve(
      process.cwd(),
      'public/sample-docs/02-ma-executive-email-thread.html'
    );
    const rawHtml = readFileSync(htmlPath, 'utf8');
    const cleanText = stripHtmlToCleanText(rawHtml);

    expect(cleanText).not.toContain('internal-mail-client-telemetry');
    expect(cleanText).not.toContain('Inbox | Board Confidential');
    expect(cleanText).toContain('Elena Rostova');
    expect(cleanText).toContain('$48.5M');
    expect(cleanText).toContain('Vanguard Cloud Corp');
  });

  it('extracts text 100% locally from the bundled sample PDF using pdfjs-dist', async () => {
    const pdfPath = resolve(
      process.cwd(),
      'public/sample-docs/03-vanguard-master-sla.pdf'
    );
    const bytes = new Uint8Array(readFileSync(pdfPath));
    const extracted = await extractPdfTextFromBytes(bytes, '03-vanguard-master-sla.pdf');

    expect(extracted.pageCount).toBe(1);
    expect(extracted.text).toContain('VANGUARD CLOUD CORP');
    expect(extracted.text).toContain('99.95%');
    expect(extracted.text).toContain('DE89370400440532013000');
    expect(extracted.text).toContain('Priya Nair');
  });

  it('deduplicates shared entities across all 3 Project Chimera docs and guarantees zero-PII cloud payload', async () => {
    const vault = new VaultAdapter();
    const audit = await runHybridAuditPipeline({
      sources: PROJECT_CHIMERA_SAMPLES,
      privacyMode: 'balanced',
      offlineSimulated: true,
      remoteConfig: DEFAULT_REMOTE_CONFIG,
      vault,
    });

    expect(audit.zeroPiiVerified).toBe(true);
    expect(audit.tabTelemetry).toHaveLength(3);

    // Cross-tab deduplication: Elena Rostova & Vanguard Cloud Corp & Project Chimera appear across multiple docs
    const elenaPlaceholder = vault.getPlaceholderForValue('Elena Rostova', 'PERSON');
    const elenaEntry = elenaPlaceholder ? vault.getEntry(elenaPlaceholder) : undefined;
    expect(elenaEntry).toBeDefined();
    expect(elenaEntry!.sourceTabIds.length).toBeGreaterThanOrEqual(2);

    const vanguardPlaceholder = vault.getPlaceholderForValue('Vanguard Cloud Corp', 'ORG');
    const vanguardEntry = vanguardPlaceholder ? vault.getEntry(vanguardPlaceholder) : undefined;
    expect(vanguardEntry).toBeDefined();
    expect(vanguardEntry!.sourceTabIds.length).toBe(3);

    // Zero raw secrets in outbound payload
    expect(audit.exactCloudPayload).not.toContain('DE89370400440532013000');
    expect(audit.exactCloudPayload).not.toContain('sk_live_51NxChimera98aBcDeFgHiJkLmNoPqRsTuVwXyZ01');
    expect(audit.exactCloudPayload).not.toContain('AIzaSyD9876543210ChimeraTelemetryKey99');
    expect(audit.exactCloudPayload).not.toContain('$48.5M');
    expect(audit.exactCloudPayload).not.toContain('Vanguard Cloud Corp');
  });
});
