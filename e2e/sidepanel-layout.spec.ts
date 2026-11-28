import { test, expect } from '@playwright/test';

test.describe('Narrow Chrome SidePanel (360x860) Responsive Layout Audit', () => {
  test.use({ viewport: { width: 360, height: 860 } });

  test('renders SidePanel cleanly at 360px width with zero horizontal overflow or clipped buttons', async ({
    page,
  }) => {
    await page.goto('/?view=sidepanel');

    await expect(page.getByText('CloakBrief').first()).toBeVisible({ timeout: 15_000 });

    // Check initial scrollWidth <= 360
    const initialOverflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(initialOverflow.scrollWidth).toBeLessThanOrEqual(360);

    // Ensure key controls fit within 360px viewport bounds without clipping right edge
    const judgeBtn = page.getByRole('button', { name: /1-Click Judge Demo: Run Full Audit/i });
    await expect(judgeBtn).toBeVisible();
    const judgeBox = await judgeBtn.boundingBox();
    expect(judgeBox).not.toBeNull();
    expect(judgeBox!.x).toBeGreaterThanOrEqual(0);
    expect(judgeBox!.x + judgeBox!.width).toBeLessThanOrEqual(360);

    // Toggle Offline Mode for instant deterministic layout stress test with populated Vault & Brief
    await page.getByRole('button', { name: /Online/i }).click();
    await judgeBtn.click();

    await expect(page.getByText('ZERO-PII VERIFIED')).toBeVisible({ timeout: 20_000 });

    // Verify zero horizontal overflow AFTER Vault (40+ entries), Brief, Diff, Q&A & Telemetry populate
    const postAuditOverflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(postAuditOverflow.scrollWidth).toBeLessThanOrEqual(360);

    // Verify Proof-of-Privacy toggle buttons are visible and unclipped
    const rehydratedTab = page.getByRole('button', {
      name: /Rehydrated Executive Brief \(Local View\)/i,
    });
    const payloadTab = page.getByRole('button', {
      name: /Exact Sanitized Cloud Payload \(Zero-PII Proof\)/i,
    });
    const diffTab = page.getByRole('button', { name: /Source Sanitization Diff/i });

    for (const btn of [rehydratedTab, payloadTab, diffTab]) {
      await expect(btn).toBeVisible();
      const box = await btn.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.x + box!.width).toBeLessThanOrEqual(360);
    }

    // Verify Volatile Session Vault drawer and Purge button fit cleanly
    const purgeBtn = page.getByRole('button', { name: /Purge Volatile Vault/i });
    await expect(purgeBtn).toBeVisible();
    const purgeBox = await purgeBtn.boundingBox();
    expect(purgeBox).not.toBeNull();
    expect(purgeBox!.x + purgeBox!.width).toBeLessThanOrEqual(360);

    // Verify 4th multimodal screenshot source is listed and sanitized in Exact Sanitized Cloud Payload
    await payloadTab.click();
    const payloadText = await page
      .locator('section', { hasText: 'Executive Brief' })
      .locator('pre')
      .innerText();
    expect(payloadText).not.toContain('sk-live-99482a8f77c1b2e3d4f5a6b7');
    expect(payloadText).not.toContain('10.42.88.19');
    expect(payloadText).not.toContain('Elena Rostova');

    const payloadOverflow = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(payloadOverflow).toBeLessThanOrEqual(360);
  });
});
