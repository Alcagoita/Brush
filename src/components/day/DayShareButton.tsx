/**
 * DayShareButton — KAN-531
 *
 * The send action in a memory card's footer: an icon button. Pressing it makes
 * the picture of the day off-screen, in the light theme, and opens the system
 * share sheet with the image. Nothing is uploaded; the picture goes from the
 * phone to wherever the user sends it. A failure is one toast and no sheet.
 */

import React, { useCallback, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { useTheme } from '../../theme';
import { COPY } from '../../constants/copy';
import { useToastStore } from '../../store/toastStore';
import { shareImage } from '../../services/shareImage';
import { ShareIcon } from '../AppIcon';
import DayShareCard, { SHARE_CARD_WIDTH, SHARE_IMAGE_WIDTH, type DayShareCardProps } from './DayShareCard';
import { reportHandledError } from '../../services/crashlytics';

const SCALE = SHARE_IMAGE_WIDTH / SHARE_CARD_WIDTH;

export default function DayShareButton(props: DayShareCardProps) {
  const { palette } = useTheme();
  const [making, setMaking] = useState(false);
  const shotRef = useRef<View>(null);
  // One picture at a time: a second tap while one is being made does nothing.
  const busy = useRef(false);
  // A capture is under way: repeated layout events start no second one.
  const capturing = useRef(false);

  const finish = useCallback(() => {
    busy.current = false;
    capturing.current = false;
    setMaking(false);
  }, []);

  const fail = useCallback((err: unknown) => {
    reportHandledError('[DayShareButton] share failed', err);
    useToastStore.getState().showToast(COPY.dayMemory.sendFailed);
    finish();
  }, [finish]);

  // The card is laid out: its height is known, so the picture is the card's
  // own proportions at SHARE_IMAGE_WIDTH pixels wide.
  const onLaidOut = useCallback((height: number) => {
    if (!shotRef.current || height <= 0 || capturing.current) { return; }
    capturing.current = true;
    captureRef(shotRef, {
      format: 'png',
      result: 'tmpfile',
      width:  SHARE_IMAGE_WIDTH,
      height: Math.round(height * SCALE),
    })
      .then(uri => shareImage(uri))
      .then(finish, fail);
  }, [fail, finish]);

  const onPress = useCallback(() => {
    if (busy.current) { return; }
    busy.current = true;
    setMaking(true);
  }, []);

  return (
    <View style={styles.wrap}>
      <Pressable
        testID="day-share"
        onPress={onPress}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={COPY.dayMemory.sendA11y}
        style={({ pressed }) => [styles.button, { opacity: pressed ? 0.6 : 1 }]}>
        <ShareIcon color={palette.muted} size={20} />
      </Pressable>
      {making ? (
        // Off-screen and unseen: it exists only to be photographed.
        <View
          testID="day-share-offscreen"
          ref={shotRef}
          collapsable={false}
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          onLayout={event => onLaidOut(event.nativeEvent.layout.height)}
          style={styles.offscreen}>
          <DayShareCard {...props} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap:   { marginLeft: 'auto' },
  button: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -12 },
  offscreen: { position: 'absolute', left: -2 * SHARE_CARD_WIDTH, top: 0, width: SHARE_CARD_WIDTH },
});
