import { useCallback, useEffect, useRef, useState } from 'react';
import GoogleMobileAds, {
  AdsConsent,
  AdsConsentDebugGeography,
  AdsConsentStatus,
  TestIds,
  useInterstitialAd,
  useRewardedAd,
} from 'react-native-google-mobile-ads';

/**
 * Ad unit IDs.
 *
 * The publisher supplied a single rewarded ad unit:
 *   ca-app-pub-4687548663016677/6741754856
 *
 * In debug builds we swap in Google's test IDs so the real unit never serves
 * a real ad to a developer device.
 */
export const REWARDED_AD_UNIT_ID = __DEV__
  ? TestIds.REWARDED
  : 'ca-app-pub-4687548663016677/6741754856';

/**
 * Banner and Interstitial ad units (Fly Wings app in AdMob). Debug builds
 * always use Google's test IDs instead.
 */
const BANNER_AD_UNIT_ID_PROD = 'ca-app-pub-4687548663016677/5292031028';
const INTERSTITIAL_AD_UNIT_ID_PROD = 'ca-app-pub-4687548663016677/1545403884';

export const BANNER_AD_UNIT_ID: string | null = __DEV__
  ? TestIds.ADAPTIVE_BANNER
  : BANNER_AD_UNIT_ID_PROD || null;

export const INTERSTITIAL_AD_UNIT_ID: string | null = __DEV__
  ? TestIds.INTERSTITIAL
  : INTERSTITIAL_AD_UNIT_ID_PROD || null;

/**
 * Retry/Continue are free for the first N-1 lost runs; on every Nth loss an
 * interstitial plays first.
 */
export const CONTINUE_AD_EVERY_N_LOSSES = 3;

/* ----------------------------------------------------------------- state */

let isInitialized = false;

export function isAdMobReady(): boolean {
  return isInitialized;
}

let lossCount = 0;

/**
 * Records a lost run and returns `true` when an ad should play before the
 * player goes again (every {@link CONTINUE_AD_EVERY_N_LOSSES} losses).
 */
export function recordLoss(): boolean {
  lossCount += 1;
  return lossCount % CONTINUE_AD_EVERY_N_LOSSES === 0;
}

/* ------------------------------------------------------------- consent */

/**
 * Ask the user for consent before requesting ads. Uses the UMP SDK on both
 * platforms. In debug builds we force EEA geography so the consent form is
 * always visible during development.
 *
 * Consent is best-effort — if it fails the app still attempts to init AdMob.
 */
export async function requestConsent(): Promise<void> {
  try {
    const consentInfo = await AdsConsent.requestInfoUpdate({
      debugGeography: __DEV__
        ? AdsConsentDebugGeography.EEA
        : AdsConsentDebugGeography.DISABLED,
      testDeviceIdentifiers: __DEV__ ? ['EMULATOR'] : undefined,
    });

    if (
      consentInfo.isConsentFormAvailable &&
      (consentInfo.status === AdsConsentStatus.UNKNOWN ||
        consentInfo.status === AdsConsentStatus.REQUIRED)
    ) {
      await AdsConsent.showForm();
    }
  } catch (e) {
    console.warn('[AdService] Consent request failed:', e);
  }
}

/* ------------------------------------------------------------- init */

/**
 * Initialise the Google Mobile Ads SDK. Must be called once, ideally on app
 * launch (after consent). Safe to call multiple times — subsequent calls are
 * no-ops.
 */
export async function initAdMob(): Promise<void> {
  if (isInitialized) return;
  try {
    await GoogleMobileAds().setRequestConfiguration({
      testDeviceIdentifiers: __DEV__ ? ['EMULATOR'] : undefined,
      // This is a kids' game — tag for child-directed treatment.
      tagForChildDirectedTreatment: true,
      tagForUnderAgeOfConsent: true,
    });

    await GoogleMobileAds().initialize();
    isInitialized = true;
    console.log('[AdService] AdMob initialized');
  } catch (e) {
    console.warn('[AdService] AdMob init failed:', e);
  }
}

/* ----------------------------------------------------- rewarded hook */

/**
 * A Promise-based wrapper around the `useRewardedAd` hook.
 *
 * Returns:
 * - `isLoaded` — whether a rewarded ad is ready to show.
 * - `isShowing` — whether an ad is currently on screen.
 * - `load()` — explicitly load (or reload) an ad.
 * - `showAd()` — show the ad and resolve with `true` if the user earned the
 *   reward, `false` otherwise.
 *
 * Each component that calls this hook gets its own ad instance, which is fine
 * since the Game screen and Birds screen are never mounted at the same time.
 */
export function useRewardedAdFlow() {
  const ad = useRewardedAd(REWARDED_AD_UNIT_ID, {
    requestNonPersonalizedAdsOnly: true,
  });

  const [isShowing, setIsShowing] = useState(ad.isShowing);
  const resolveRef = useRef<((value: boolean) => void) | null>(null);

  // Keep local state in sync with the hook.
  useEffect(() => {
    setIsShowing(ad.isShowing);
  }, [ad.isShowing]);

  // When the ad closes, resolve the pending promise with the reward status.
  useEffect(() => {
    if (!ad.isShowing && resolveRef.current) {
      const earned = ad.isEarnedReward ?? false;
      const resolve = resolveRef.current;
      resolveRef.current = null;
      resolve(earned);
    }
  }, [ad.isShowing, ad.isEarnedReward]);

  // Auto-load on mount and whenever the ad is not loaded.
  useEffect(() => {
    if (!ad.isLoaded && !ad.isShowing) {
      ad.load();
    }
  }, [ad.isLoaded, ad.isShowing, ad.load]);

  const showAd = useCallback((): Promise<boolean> => {
    if (!ad.isLoaded) {
      // Kick off a load; the caller can retry shortly.
      ad.load();
      return Promise.resolve(false);
    }

    return new Promise<boolean>(resolve => {
      resolveRef.current = resolve;
      ad.show();
    });
  }, [ad]);

  return {
    isLoaded: ad.isLoaded,
    isShowing,
    load: ad.load,
    showAd,
  };
}

/* ------------------------------------------------- interstitial hook */

/**
 * Keeps an interstitial ad pre-loaded and exposes `showAd()`, which shows it
 * if one is loaded and resolves once it closes. It resolves immediately when
 * no ad is ready, so it never blocks the player waiting on a load.
 */
export function useInterstitialAdFlow() {
  const ad = useInterstitialAd(INTERSTITIAL_AD_UNIT_ID, {
    requestNonPersonalizedAdsOnly: true,
  });

  const resolveRef = useRef<(() => void) | null>(null);

  // Resolve the pending promise when the ad closes or fails to show.
  useEffect(() => {
    if ((!ad.isShowing || ad.error) && resolveRef.current) {
      const resolve = resolveRef.current;
      resolveRef.current = null;
      resolve();
    }
  }, [ad.isShowing, ad.error]);

  const { isLoaded, isShowing, load } = ad;
  useEffect(() => {
    if (INTERSTITIAL_AD_UNIT_ID && !isLoaded && !isShowing) {
      load();
    }
  }, [isLoaded, isShowing, load]);

  const showAd = useCallback((): Promise<void> => {
    if (!ad.isLoaded || ad.isShowing) return Promise.resolve();
    return new Promise<void>(resolve => {
      resolveRef.current = resolve;
      ad.show();
    });
  }, [ad]);

  return {
    isLoaded: ad.isLoaded,
    isShowing: ad.isShowing,
    showAd,
  };
}
