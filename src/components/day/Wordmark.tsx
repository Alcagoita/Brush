/**
 * Wordmark — KAN-531
 *
 * The splash screen's mark, still: "brus", the lifted-leg "h" and the amber
 * dot. Drawn from the light palette, as the splash is, so a picture of a day
 * carries the same mark whatever the phone's theme.
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { lightPalette } from '../../theme/tokens';

const INK = lightPalette.text;
const DOT = lightPalette.accent;

export default function Wordmark({ size = 40 }: { size?: number }) {
  const stroke = size * 0.153;
  const dot = Math.round(size * 0.115);
  return (
    <View testID="wordmark" accessible accessibilityLabel="brush" style={styles.wrap}>
      <View style={styles.row}>
        <Text
          style={{
            fontFamily: 'Geist-SemiBold',
            fontSize: size,
            fontWeight: '600',
            letterSpacing: size * -0.06,
            lineHeight: size * 1.1,
            color: INK,
            includeFontPadding: false,
          }}>
          brus
        </Text>
        <Svg
          width={size * 0.64}
          height={size}
          viewBox="0 0 72 100"
          style={{ overflow: 'visible', marginLeft: -(size * 0.085) }}>
          <Path d="M 9 6 L 9 76" stroke={INK} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <Path
            d="M 9 40 C 9 30 18 24 30 24 C 42 24 49 31 49 42 L 49 68 C 49 74.5 53.5 77 60 74 C 64 72 66.5 68.5 68 64"
            stroke={INK}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </Svg>
      </View>
      <View
        style={{
          position: 'absolute',
          right: -(size * 0.05),
          top: size * 0.3,
          width: dot,
          height: dot,
          borderRadius: dot / 2,
          backgroundColor: DOT,
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignSelf: 'flex-start' },
  row:  { flexDirection: 'row', alignItems: 'flex-end' },
});
