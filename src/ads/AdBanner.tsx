import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BannerAd, BannerAdSize } from 'react-native-google-mobile-ads';

import { BANNER_AD_UNIT_ID } from './AdService';

/**
 * Anchored adaptive banner. Collapses to nothing when there's no unit ID or
 * the ad fails to load, so it never leaves an empty gap in the layout.
 */
export function AdBanner() {
  const [failed, setFailed] = useState(false);

  if (!BANNER_AD_UNIT_ID || failed) return null;

  return (
    <View style={styles.wrap}>
      <BannerAd
        unitId={BANNER_AD_UNIT_ID}
        size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
        requestOptions={{ requestNonPersonalizedAdsOnly: true }}
        onAdFailedToLoad={e => {
          console.warn('[AdBanner] failed to load:', e);
          setFailed(true);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
  },
});
