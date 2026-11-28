import { test, expect } from '@playwright/test';

const PROD_URL = 'https://fb-ailogic26vrt-3276.web.app';

test.describe('Production Firebase Hosting Audit', () => {
  test('verifies live web.app deployment, zip download, Auth, Remote Config, and cloud synthesis status', async ({
    page,
  }) => {
    // 1. Confirm HTTP 200 on live hosting URL (use domcontentloaded since Firestore onSnapshot keeps a live channel open)
    const response = await page.goto(PROD_URL, { waitUntil: 'domcontentloaded' });
    expect(response?.status()).toBe(200);

    // 2. Confirm clean UI render & Firebase AI Live badge
    await expect(page.getByText('CloakBrief').first()).toBeVisible();
    await expect(page.getByText('Firebase AI Live')).toBeVisible({ timeout: 20_000 });

    // 3. Confirm downloadable MV3 .zip, sample PDF, and sample multimodal PNG screenshot all return HTTP 200
    const zipRes = await page.request.get(`${PROD_URL}/cloak-brief-mv3-extension.zip`);
    expect(zipRes.status()).toBe(200);
    const zipBytes = (await zipRes.body()).byteLength;
    expect(zipBytes).toBeGreaterThan(100_000);

    const pdfRes = await page.request.get(`${PROD_URL}/sample-docs/03-vanguard-master-sla.pdf`);
    expect(pdfRes.status()).toBe(200);
    const pdfBytes = (await pdfRes.body()).byteLength;
    expect(pdfBytes).toBeGreaterThan(1_000);

    const pngRes = await page.request.get(
      `${PROD_URL}/sample-docs/04-production-incident-screenshot.png`
    );
    expect(pngRes.status()).toBe(200);
    const pngBytes = (await pngRes.body()).byteLength;
    expect(pngBytes).toBeGreaterThan(5_000);

    // 4. Confirm Anonymous Auth, App Check, and Remote Config on production
    const authBadge = page.locator('span', { hasText: /^Auth:/ }).first();
    await expect(authBadge).toContainText(/Anon \([A-Za-z0-9]{8}…\)/, { timeout: 20_000 });

    const appCheckBadge = page.locator('span', { hasText: /^App Check:/ }).first();
    await expect(appCheckBadge).toContainText('Enforced');

    const rcBadge = page.locator('span', { hasText: /^Remote Config:/ }).first();
    await expect(rcBadge).toContainText('Synced', { timeout: 20_000 });

    // 5. Run 1-Click Judge Demo on live production URL and report exact cloud synthesis outcome
    await page.getByRole('button', { name: /1-Click Judge Demo: Run Full Audit/i }).click();
    await expect(page.getByText('ZERO-PII VERIFIED')).toBeVisible({ timeout: 60_000 });

    const layer3Card = page
      .locator('section', { hasText: '2-Layer Local Firewall' })
      .locator('div', { hasText: 'Layer 3 · Synthesis' })
      .last();
    const layer3Text = await layer3Card.innerText();

    const diagNotice = page.getByTestId('diagnostics-notice');
    const noticeText = (await diagNotice.count()) > 0 ? await diagNotice.first().innerText() : null;

    // Confirm Exact Sanitized Cloud Payload still proves 0 secrets leaked
    await page
      .getByRole('button', { name: /Exact Sanitized Cloud Payload \(Zero-PII Proof\)/i })
      .click();
    const payloadText = await page.locator('section', { hasText: 'Executive Brief' }).locator('pre').innerText();
    expect(payloadText).not.toContain('sk_live_51NxChimera98aBcDeFgHiJkLmNoPqRsTuVwXyZ01');
    expect(payloadText).not.toContain('DE89370400440532013000');
    expect(payloadText).not.toContain('Elena Rostova');

    console.log(
      JSON.stringify(
        {
          prodUrl: PROD_URL,
          httpStatus: response?.status(),
          zipStatus: zipRes.status(),
          zipBytes,
          pdfStatus: pdfRes.status(),
          pdfBytes,
          pngStatus: pngRes.status(),
          pngBytes,
          authText: await authBadge.innerText(),
          appCheckText: await appCheckBadge.innerText(),
          remoteConfigText: await rcBadge.innerText(),
          layer3Summary: layer3Text.replace(/\s+/g, ' ').trim(),
          diagnosticsNotice: noticeText,
        },
        null,
        2
      )
    );
  });
});
