import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

async function load(t, { platform = 'android', enabled = true, testMode = true, consent, formConsent, fail = false } = {}) {
  const previous = process.env.VITE_ADMOB_ENABLED;
  const previousTestMode = process.env.VITE_ADMOB_TEST_MODE;
  process.env.VITE_ADMOB_TEST_MODE = String(testMode);
  t.after(() => { if (previousTestMode === undefined) delete process.env.VITE_ADMOB_TEST_MODE; else process.env.VITE_ADMOB_TEST_MODE = previousTestMode; });
  process.env.VITE_ADMOB_ENABLED = String(enabled);
  t.after(() => { if (previous === undefined) delete process.env.VITE_ADMOB_ENABLED; else process.env.VITE_ADMOB_ENABLED = previous; });
  const calls = [];
  globalThis.__homeServAdMock = {
    requestConsentInfo: async () => { calls.push('consent'); if (fail) throw new Error('network'); return consent; },
    showConsentForm: async () => { calls.push('form'); return formConsent; },
    initialize: async (options) => calls.push(['initialize', options]),
  };
  const server = await createServer({
    configFile: false, ssr: { noExternal: ['@capacitor/core', '@capacitor-community/admob'] }, server: { middlewareMode: true, hmr: false }, appType: 'custom',
    define: { 'import.meta.env.VITE_ADMOB_ENABLED': JSON.stringify(String(enabled)), 'import.meta.env.VITE_ADMOB_TEST_MODE': JSON.stringify(String(testMode)) },
    plugins: [{ name: 'ad-sdk-test-adapter', enforce: 'pre',
      resolveId(id) { if (id === '@capacitor/core' || id === '@capacitor-community/admob') return '\0mock:' + id; },
      load(id) {
        if (id === '\0mock:@capacitor/core') return `export const Capacitor = { getPlatform: () => ${JSON.stringify(platform)} };`;
        if (id === '\0mock:@capacitor-community/admob') return `export const AdMob = globalThis.__homeServAdMock; export const AdmobConsentStatus = { REQUIRED: 'REQUIRED' };`;
      },
    }],
  });
  t.after(async () => { await server.close(); delete globalThis.__homeServAdMock; });
  return { ...(await server.ssrLoadModule('/src/utils/ads.ts')), calls };
}

test('ad SDK is not initialized on web or when ads are off', async (t) => {
  const ads = await load(t, { platform: 'web' });
  assert.equal(await ads.prepareAds(), false);
  assert.deepEqual(ads.calls, []);
});
test('consent must allow requests before SDK initialization', async (t) => {
  const ads = await load(t, { consent: { canRequestAds: false } });
  assert.equal(await ads.prepareAds(), false);
  assert.deepEqual(ads.calls, ['consent']);
});
test('required consent form precedes initialization; initialization is reused', async (t) => {
  const ads = await load(t, { consent: { status: 'REQUIRED', isConsentFormAvailable: true }, formConsent: { canRequestAds: true } });
  assert.equal(await ads.prepareAds(), true);
  assert.equal(await ads.prepareAds(), true);
  assert.deepEqual(ads.calls, ['consent', 'form', ['initialize', { initializeForTesting: true }]]);
  assert.equal(ads.bannerId, 'ca-app-pub-3940256099942544/6300978111');
});
test('consent outage leaves app ad-free and does not initialize SDK', async (t) => {
  const ads = await load(t, { fail: true });
  assert.equal(await ads.prepareAds(), false);
  assert.deepEqual(ads.calls, ['consent']);
});
test('explicitly disabled Android build never requests consent or initializes', async (t) => {
  const ads = await load(t, { enabled: false });
  assert.equal(await ads.prepareAds(), false);
  assert.deepEqual(ads.calls, []);
});


test('live mode selects the configured HomeServ banner while retaining consent gating', async (t) => {
  const ads = await load(t, { testMode: false, consent: { canRequestAds: true } });
  assert.equal(ads.bannerId, 'ca-app-pub-6834916350431747/1992769672');
  assert.equal(await ads.prepareAds(), true);
  assert.deepEqual(ads.calls, ['consent', ['initialize', { initializeForTesting: false }]]);
});
