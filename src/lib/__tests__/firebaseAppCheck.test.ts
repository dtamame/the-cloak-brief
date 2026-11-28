import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  exchangeExtensionDebugToken,
  isChromeExtensionRuntime,
  parseProtobufTtlMs,
} from '../firebase';

describe('Chrome Extension MV3 App Check CustomProvider Helpers', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('detects standard Node/web test runtime as non-extension', () => {
    expect(isChromeExtensionRuntime()).toBe(false);
  });

  it('parses Protobuf TTL strings into milliseconds safely', () => {
    expect(parseProtobufTtlMs('3600s')).toBe(3_600_000);
    expect(parseProtobufTtlMs('1800.5s')).toBe(1_800_500);
    expect(parseProtobufTtlMs(undefined)).toBe(3_600_000);
    expect(parseProtobufTtlMs('invalid')).toBe(3_600_000);
  });

  it('exchanges a debug token via Firebase App Check REST endpoint without loading reCAPTCHA scripts', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ token: 'eyJ.mock.appcheck', ttl: '3600s' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    const token = await exchangeExtensionDebugToken(
      {
        projectId: 'fb-ailogic26vrt-3276',
        appId: '1:169133783264:web:2d02a371188f2b9c08f885',
        apiKey: 'AIzaTestKey',
      },
      '11111111-2222-4333-8444-555555555555'
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain(
      'https://firebaseappcheck.googleapis.com/v1beta/projects/fb-ailogic26vrt-3276/apps/'
    );
    expect(String(url)).toContain(':exchangeDebugToken?key=AIzaTestKey');
    expect(init?.method).toBe('POST');
    expect(init?.body).toBe(
      JSON.stringify({ debugToken: '11111111-2222-4333-8444-555555555555' })
    );
    expect(token.token).toBe('eyJ.mock.appcheck');
    expect(token.expireTimeMillis).toBeGreaterThan(Date.now() + 3_500_000);
  });

  it('surfaces clear registration guidance on HTTP 403 during extension debug exchange', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response('Forbidden', { status: 403 })
    );

    await expect(
      exchangeExtensionDebugToken(
        {
          projectId: 'fb-ailogic26vrt-3276',
          appId: '1:169133783264:web:2d02a371188f2b9c08f885',
          apiKey: 'AIzaTestKey',
        },
        '11111111-2222-4333-8444-555555555555'
      )
    ).rejects.toThrow(/Register token "11111111-2222-4333-8444-555555555555"/);
  });

  it('rejects non-JWT raw UUID responses from debug exchange to prevent 401 errors', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({ token: '11111111-2222-4333-8444-555555555555', ttl: '3600s' }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }
      )
    );

    await expect(
      exchangeExtensionDebugToken(
        {
          projectId: 'fb-ailogic26vrt-3276',
          appId: '1:169133783264:web:2d02a371188f2b9c08f885',
          apiKey: 'AIzaTestKey',
        },
        '11111111-2222-4333-8444-555555555555'
      )
    ).rejects.toThrow(/invalid non-JWT token/i);
  });
});
