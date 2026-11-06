import { useEffect } from 'react';
import { AdMob, BannerAdPosition, BannerAdSize, BannerAdPluginEvents } from '@capacitor-community/admob';
import { adsEnabled, bannerId, prepareAds, testAds } from '../../utils/ads';

// Only mounted in the signed-in customer directory. The native banner occupies
// its own bottom strip; HTML navigation is raised by the same reserved height.
export function AndroidBannerAds() {
  useEffect(() => {
    if (!adsEnabled || !bannerId) return;
    let disposed = false;
    let showing = false;
    let bannerHeight = 50;
    let queue = Promise.resolve();
    const reserve = (height: number) => document.documentElement.style.setProperty('--ad-banner-height', `${height}px`);
    const update = async () => {
      const keyboard = document.activeElement?.matches('input, textarea, select');
      const blocked = document.querySelector('[role="dialog"], dialog[open]');
      const wanted = !disposed && !document.hidden && !keyboard && !blocked;
      if (!wanted) {
        if (showing) await AdMob.removeBanner();
        showing = false;
        reserve(0);
        return;
      }
      if (showing || !(await prepareAds()) || disposed) return;
      // Consent may have displayed native UI while awaiting preparation.
      if (document.hidden || document.querySelector('[role="dialog"], dialog[open]')) return;
      reserve(66); // 50dp banner plus a 16dp buffer from tappable app controls.
      try {
        await AdMob.showBanner({ adId: bannerId, adSize: BannerAdSize.BANNER, position: BannerAdPosition.BOTTOM_CENTER, margin: 0, isTesting: testAds });
        showing = true;
        reserve(bannerHeight + 16);
      } catch { reserve(0); }
    };
    const listeners = [
      AdMob.addListener(BannerAdPluginEvents.FailedToLoad, () => { showing = false; reserve(0); }),
      AdMob.addListener(BannerAdPluginEvents.SizeChanged, ({ height }) => { if (height > 0) bannerHeight = height; reserve(showing && height > 0 ? height + 16 : 0); }),
    ];
    const privacyUpdated = () => { showing = false; schedule(); };
    const schedule = () => { queue = queue.then(update).catch(() => { showing = false; reserve(0); }); };
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['open'] });
    document.addEventListener('focusin', schedule);
    document.addEventListener('focusout', schedule);
    document.addEventListener('visibilitychange', schedule);
    window.addEventListener('homeserv:ad-privacy-updated', privacyUpdated);
    schedule();
    return () => {
      disposed = true;
      observer.disconnect();
      for (const listener of listeners) void listener.then((handle) => handle.remove()).catch(() => {});
      document.removeEventListener('focusin', schedule);
      document.removeEventListener('focusout', schedule);
      document.removeEventListener('visibilitychange', schedule);
      window.removeEventListener('homeserv:ad-privacy-updated', privacyUpdated);
      queue = queue.then(async () => { await AdMob.removeBanner(); }).catch(() => {}).finally(() => reserve(0));
    };
  }, []);
  return null;
}
