/**
 * FavouriteNearSheet — KAN-620
 *
 * Opened from the Lantern's favourite line, or from the marked favourite in
 * Places I know. Follows TeachSheet's sheet: the place, one fact line, a route
 * to it in Maps and "Not today". No distance: inside 400 m it would be a
 * straight line (KAN-470). Closing it records nothing.
 */
import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';
import { radius, spacing } from '../theme/tokens';
import { CloseIcon, PoiIcon } from './AppIcon';
import { COPY } from '../constants/copy';
import { openMultiStopDirections } from '../services/maps';
import { useToastStore } from '../store/toastStore';
import { logTap } from '../services/analytics';
import type { FavouriteNear } from '../services/lanternCalls';

export default function FavouriteNearSheet({ favourite, onClose, onNotToday }: {
  /** The call to show; null keeps the sheet closed. */
  favourite: FavouriteNear | null;
  onClose: () => void;
  onNotToday: () => void;
}) {
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();
  const copy = COPY.favouriteNearSheet;

  const showTheWay = () => {
    if (!favourite) { return; }
    logTap('favourite_near_route');
    // From where the phone is now: Maps knows that better than our last search.
    openMultiStopDirections(null, [{ lat: favourite.lat, lng: favourite.lng }]).catch(() => {
      // The Modal sits over the app's toast: step aside so the message is seen.
      onClose();
      useToastStore.getState().showToast(COPY.itineraryOptionsScreen.mapsOpenFailed);
    });
  };

  return (
    <Modal visible={favourite != null} transparent animationType="slide" onRequestClose={onClose}>
      <View style={[styles.scrim, { backgroundColor: palette.scrim }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={copy.closeA11y} />
        {favourite && (
          <View testID="favourite-near-sheet" style={[styles.sheet, { backgroundColor: palette.bg, paddingBottom: spacing.page + insets.bottom }]}>
            <View style={styles.header}>
              <View style={[styles.tile, { backgroundColor: palette.surface2 }]}>
                <PoiIcon type={favourite.poiType} color={palette.muted} size={20} />
              </View>
              <View style={styles.headerText}>
                <Text style={[styles.title, { color: palette.text }]} numberOfLines={2}>{favourite.name}</Text>
                <Text style={[styles.fact, { color: palette.muted }]}>{copy.fact}</Text>
              </View>
              <Pressable onPress={onClose} hitSlop={8} style={styles.closeBtn} accessibilityRole="button" accessibilityLabel={copy.closeA11y}>
                <CloseIcon color={palette.muted} size={18} />
              </Pressable>
            </View>

            <Pressable
              testID="favourite-near-route"
              style={({ pressed }) => [styles.cta, { backgroundColor: palette.text, opacity: pressed ? 0.8 : 1 }]}
              onPress={showTheWay}
              accessibilityRole="button"
              accessibilityLabel={copy.routeA11y(favourite.name)}>
              <Text style={[styles.ctaLabel, { color: palette.bg }]}>{copy.route}</Text>
            </Pressable>

            <Pressable
              testID="favourite-near-not-today"
              style={({ pressed }) => [styles.notToday, { opacity: pressed ? 0.6 : 1 }]}
              onPress={() => { logTap('favourite_near_not_today'); onNotToday(); }}
              accessibilityRole="button"
              accessibilityLabel={copy.notTodayA11y(favourite.name)}>
              <Text style={[styles.notTodayLabel, { color: palette.muted }]}>{copy.notToday}</Text>
            </Pressable>
          </View>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: 20, borderTopRightRadius: 20, overflow: 'hidden',
    paddingTop: spacing.page, paddingHorizontal: spacing.page, gap: 12,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  tile: { width: 36, height: 36, borderRadius: radius.listIcon, alignItems: 'center', justifyContent: 'center' },
  headerText: { flex: 1, gap: 2 },
  title: { fontSize: 17, fontWeight: '600', fontFamily: 'Geist-SemiBold' },
  fact: { fontSize: 13, fontFamily: 'Geist-Regular' },
  closeBtn: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', marginRight: -12 },
  cta: { borderRadius: radius.ctaBtn, paddingVertical: 12, alignItems: 'center', marginTop: 4 },
  ctaLabel: { fontSize: 15, fontWeight: '600', fontFamily: 'Geist-SemiBold' },
  notToday: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  notTodayLabel: { fontSize: 15, fontWeight: '500', fontFamily: 'Geist-Medium' },
});
