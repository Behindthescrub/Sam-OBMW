import React from 'react';
import { Image, StyleSheet, View, ImageSourcePropType } from 'react-native';

/* Logo watermark — brand mark rendered at low opacity behind content.
   Place inside a screen's root view with pointerEvents="none". */
export function Watermark({
  source,
  size = 170,
  opacity = 1, // baked into the PNG (7%); extra opacity if ever needed
  style,
}: {
  source?: ImageSourcePropType;
  size?: number;
  opacity?: number;
  style?: any;
}) {
  return (
    <View pointerEvents="none" style={[styles.fill, style]}>
      <Image
        source={source ?? require('../../assets/watermark.png')}
        style={{ width: size, height: size * 0.673, opacity, alignSelf: 'center' }}
        resizeMode="contain"
      />
    </View>
  );
}

/* Centered logo + wordmark + tagline lockup (splash/login header). */
export function BrandLockup({ compact = false }: { compact?: boolean }) {
  return (
    <View style={styles.lockup}>
      <Image
        source={require('../../assets/logo.png')}
        style={{ width: compact ? 84 : 118, height: (compact ? 84 : 118) * 0.673 }}
        resizeMode="contain"
      />
      <Image
        source={require('../../assets/wordmark.png')}
        style={{ width: compact ? 190 : 240, height: (compact ? 190 : 240) * 0.151 }}
        resizeMode="contain"
      />
      <Image
        source={require('../../assets/tagline.png')}
        style={{ width: compact ? 168 : 210, height: (compact ? 168 : 210) * 0.0434 }}
        resizeMode="contain"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockup: {
    alignItems: 'center',
    gap: 6,
  },
});
