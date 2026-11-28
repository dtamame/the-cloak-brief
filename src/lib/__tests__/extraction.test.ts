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
    expect(audit.tabTelemetry).toHaveLength(4);

    // Cross-tab deduplication: Elena Rostova & Vanguard Cloud Corp appear across docs + screenshot
    const elenaPlaceholder = vault.getPlaceholderForValue('Elena Rostova', 'PERSON');
    const elenaEntry = elenaPlaceholder ? vault.getEntry(elenaPlaceholder) : undefined;
    expect(elenaEntry).toBeDefined();
    expect(elenaEntry!.sourceTabIds.length).toBeGreaterThanOrEqual(3);

    const vanguardPlaceholder = vault.getPlaceholderForValue('Vanguard Cloud Corp', 'ORG');
    const vanguardEntry = vanguardPlaceholder ? vault.getEntry(vanguardPlaceholder) : undefined;
    expect(vanguardEntry).toBeDefined();
    expect(vanguardEntry!.sourceTabIds.length).toBe(4);

    // Zero raw secrets from docs OR multimodal incident screenshot in outbound payload
    expect(audit.exactCloudPayload).not.toContain('DE89370400440532013000');
    expect(audit.exactCloudPayload).not.toContain('sk_live_51NxChimera98aBcDeFgHiJkLmNoPqRsTuVwXyZ01');
    expect(audit.exactCloudPayload).not.toContain('sk-live-99482a8f77c1b2e3d4f5a6b7');
    expect(audit.exactCloudPayload).not.toContain('10.42.88.19');
    expect(audit.exactCloudPayload).not.toContain('AIzaSyD9876543210ChimeraTelemetryKey99');
    expect(audit.exactCloudPayload).not.toContain('$48.5M');
    expect(audit.exactCloudPayload).not.toContain('Vanguard Cloud Corp');
  });

  it('verifies bundled multimodal incident screenshot PNG asset exists on disk', () => {
    const imgPath = resolve(
      process.cwd(),
      'public/sample-docs/04-production-incident-screenshot.png'
    );
    const bytes = readFileSync(imgPath);
    // Valid PNG magic signature: 89 50 4E 47 0D 0A 1A 0A
    expect(bytes.length).toBeGreaterThan(5_000);
    expect(bytes[0]).toBe(0x89);
    expect(bytes[1]).toBe(0x50);
    expect(bytes[2]).toBe(0x4e);
    expect(bytes[3]).toBe(0x47);
  });
});
