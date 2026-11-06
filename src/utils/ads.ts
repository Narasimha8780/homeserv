import { Capacitor } from '@capacitor/core';
import { AdMob, AdmobConsentStatus } from '@capacitor-community/admob';

export const adsEnabled = Capacitor.getPlatform() === 'android' && import.meta.env.VITE_ADMOB_ENABLED === 'true';
export const testAds = import.meta.env.VITE_ADMOB_TEST_MODE !== 'false';
export const bannerId = testAds ? 'ca-app-pub-3940256099942544/6300978111' : (import.meta.env.VITE_ADMOB_BANNER_ID || 'ca-app-pub-6834916350431747/1992769672');
let initialization: Promise<boolean> | undefined;

export function prepareAds(): Promise<boolean> {
  if (!adsEnabled || !bannerId) return Promise.resolve(false);
  if (!initialization) initialization = (async () => {
    let consent = await AdMob.requestConsentInfo();
    if (consent.isConsentFormAvailable && consent.status === AdmobConsentStatus.REQUIRED) {
      consent = await AdMob.showConsentForm();
    }
    if (!consent.canRequestAds) return false;
    await AdMob.initialize({ initializeForTesting: testAds });
    return true;
  })().catch(() => { initialization = undefined; return false; });
  return initialization;
}

export async function openAdPrivacyChoices(): Promise<string> {
  if (!adsEnabled) return 'Advertising is not enabled in this build.';
  const consent = await AdMob.requestConsentInfo();
  if (consent.privacyOptionsRequirementStatus !== 'REQUIRED') {
    return 'No additional ad privacy options are required for your current region.';
  }
  await AdMob.removeBanner();
  await AdMob.showPrivacyOptionsForm();
  initialization = undefined;
  window.dispatchEvent(new Event('homeserv:ad-privacy-updated'));
  return 'Your advertising privacy choices have been updated.';
}
