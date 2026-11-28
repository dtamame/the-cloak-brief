import { test, expect } from '@playwright/test';

test.describe('CloakBrief Live Firebase E2E Verification', () => {
  test('connects to live Firebase Auth, App Check, Remote Config, and runs real Gemini AI Logic audit', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    await page.goto('/');

    // 1. Verify live Firebase AI Logic connection
    await expect(page.getByText('Firebase AI Live')).toBeVisible({ timeout: 20_000 });

    // 2. Verify live Anonymous Auth UID (not "Local Demo")
    const authBadge = page.locator('span', { hasText: /^Auth:/ }).first();
    await expect(authBadge).toContainText(/Anon \([A-Za-z0-9]{8}…\)/, { timeout: 20_000 });

    // 3. Verify App Check Enforced & Remote Config Synced with live parameters
    await expect(page.locator('span', { hasText: /^App Check:/ }).first()).toContainText('Enforced');
    await expect(page.locator('span', { hasText: /^Remote Config:/ }).first()).toContainText(
      'Synced',
      { timeout: 20_000 }
    );
    await expect(page.getByText('privacy_mode=balanced')).toBeVisible();
    await expect(page.getByText('max_local_chars=3500')).toBeVisible();
    await expect(page.getByText('cloud_synthesis_model=gemini-3.5-flash-lite')).toBeVisible();

    // 4. Trigger 1-Click Judge Demo: Run Full Audit
    const judgeBtn = page.getByRole('button', {
      name: /1-Click Judge Demo: Run Full Audit/i,
    });
    await judgeBtn.click();

    // Wait for Executive Brief ZERO-PII VERIFIED badge
    await expect(page.getByText('ZERO-PII VERIFIED')).toBeVisible({ timeout: 60_000 });

    // Check if any runtime diagnostics banner appeared (capture for clear debugging if it fails)
    const diagNotice = page.getByTestId('diagnostics-notice');
    if ((await diagNotice.count()) > 0) {
      const noticeText = await diagNotice.first().innerText();
      throw new Error(`Unexpected Firebase Diagnostics Notice during live run: ${noticeText}`);
    }

    // 5. Verify Layer 3 executed a real live CLOUD_GEMINI call (not local fallback)
    const layer3Card = page.locator('div', { hasText: 'Layer 3 · Synthesis' }).first();
    await expect(layer3Card).toContainText('CLOUD_GEMINI');

    // 6. Verify Rehydrated Executive Brief renders real entities + tooltip metadata
    const briefSection = page.locator('section', {
      hasText: 'Executive Brief · Proof-of-Privacy',
    });
    await expect(briefSection).toContainText(/Executive Summary/i);

    const tooltipPills = briefSection.locator('span', {
      hasText: /transmitted to cloud as \[/,
    });
    expect(await tooltipPills.count()).toBeGreaterThan(0);

    // 7. Switch to Exact Sanitized Cloud Payload (Zero-PII Proof) and assert zero raw secrets
    await page
      .getByRole('button', { name: /Exact Sanitized Cloud Payload \(Zero-PII Proof\)/i })
      .click();

    const payloadPre = briefSection.locator('pre');
    await expect(payloadPre).toBeVisible();
    const payloadText = await payloadPre.innerText();

    expect(payloadText).toContain('DOUBLE-SANITIZED CONTEXT (ZERO-PII VERIFIED):');
    expect(payloadText).not.toContain('sk_live_51NxChimera98aBcDeFgHiJkLmNoPqRsTuVwXyZ01');
    expect(payloadText).not.toContain('AIzaSyD9876543210ChimeraTelemetryKey99');
    expect(payloadText).not.toContain('ghp_ChimeraDeployToken9876543210abcdef1234');
    expect(payloadText).not.toContain('DE89370400440532013000');
    expect(payloadText).not.toContain('482-91-7734');
    expect(payloadText).not.toContain('Elena Rostova');
    expect(payloadText).not.toContain('Vanguard Cloud Corp');

    // 8. Verify Source Sanitization Diff tab renders Original vs Double-Sanitized side-by-side
    await page.getByRole('button', { name: /Source Sanitization Diff/i }).click();
    await expect(page.getByText('Original Local Text (Never Leaves Browser)')).toBeVisible();
    await expect(page.getByText('Double-Sanitized Text (Safe for Cloud)')).toBeVisible();

    // 9. Verify Bidirectional Protected Follow-Up Q&A cloaks prompt locally and streams live answer
    const suggestedPromptBtn = page.getByRole('button', {
      name: /What financial exposure does Elena Rostova flag if Vanguard Cloud Corp misses/i,
    });
    await suggestedPromptBtn.click();

    await expect(page.getByText('Cloaked to Cloud:')).toBeVisible({ timeout: 20_000 });
    const cloakedBadge = page
      .locator('div', { hasText: 'Cloaked to Cloud:' })
      .filter({ has: page.locator('span', { hasText: 'Cloaked to Cloud:' }) })
      .last();
    await expect(cloakedBadge).not.toContainText('Elena Rostova');
    await expect(cloakedBadge).not.toContainText('Vanguard Cloud Corp');
    await expect(cloakedBadge).toContainText(/\[[A-Z_]+_\d+\]/);

    // Wait for follow-up streaming to complete
    await expect(page.getByText(/· streaming…/)).toHaveCount(0, { timeout: 40_000 });

    // 10. Verify 1-Click Chrome MV3 Extension (.zip) popover and asset availability
    await page.getByRole('button', { name: /Install Chrome MV3 Extension \(\.zip\)/i }).click();
    await expect(
      page.getByRole('link', { name: /Download cloak-brief-mv3-extension\.zip/i })
    ).toBeVisible();
    const zipResponse = await page.request.get('/cloak-brief-mv3-extension.zip');
    expect(zipResponse.status()).toBe(200);

    // Ensure no severe console errors broke execution
    expect(consoleErrors.filter((e) => e.includes('403') || e.includes('404'))).toEqual([]);
  });
});
