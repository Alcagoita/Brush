/**
 * ClusterRow — KAN-504. Nearby means here, now; this row means out there,
 * when you go. Neutral on purpose: no near* tint, no amber, no dismiss — it
 * leaves by itself when it stops being true.
 *
 *   cluster form → "Three of these are close together · about 900 m",
 *                  opens One trip for exactly the tasks it counted
 *   nearest form → "Nearest is a pharmacy · about 600 m",
 *                  opens that place in Maps (never a search: the row named it)
 */

import React from 'react';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTheme } from '../theme';
import { COPY } from '../constants/copy';
import { formatApproxDistance, openInMaps, placeTypeLabel } from '../services/maps';
import { displayPlaceName } from '../services/poiName';
import type { ClusterRow as ClusterRowData } from '../services/clusterRow';
import type { RootStackParamList } from '../navigation/AppNavigator';
import { ChevronRightIcon, NavigateIcon, PinIcon } from './AppIcon';
import QuietRow from './QuietRow';
import { useToastStore } from '../store/toastStore';
import { reportHandledError } from '../services/crashlytics';

interface ClusterRowProps {
  row: ClusterRowData;
  origin: { lat: number; lng: number };
}

export default function ClusterRow({ row, origin }: ClusterRowProps) {
  const { palette } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const distance = formatApproxDistance(row.distanceM);

  if (row.kind === 'cluster') {
    const n = row.tasks.length;
    return (
      <QuietRow
        testID="cluster-row"
        icon={<NavigateIcon color={palette.muted} size={16} />}
        title={COPY.clusterRow.clusterTitle(n)}
        subtitle={COPY.clusterRow.about(distance)}
        trailing={<ChevronRightIcon color={palette.faint} size={14} strokeWidth={1.8} />}
        a11yLabel={COPY.clusterRow.clusterA11y(n, distance)}
        onPress={() => navigation.navigate('ItineraryOptions', {
          tasks: row.tasks,
          origin,
          farTaskIds: row.tasks.map(task => task.id),
        })}
      />
    );
  }

  const { place } = row;
  // One place: the singular of a kind, as notifications name it (KAN-578).
  const kindLabel = COPY.poiCatalogSingular[row.task.poi!] ?? placeTypeLabel(row.task.poi!);
  return (
    <QuietRow
      testID="cluster-row"
      icon={<PinIcon color={palette.muted} size={16} />}
      title={COPY.clusterRow.nearestTitle(kindLabel)}
      subtitle={COPY.clusterRow.about(distance)}
      trailing={<NavigateIcon color={palette.faint} size={13} />}
      a11yLabel={COPY.clusterRow.nearestA11y(kindLabel, distance)}
      onPress={() => { openInMaps(place.lat, place.lng, displayPlaceName(place)).catch(err => {
        reportHandledError('[ClusterRow] opening maps failed', err);
        useToastStore.getState().showToast(COPY.itineraryOptionsScreen.mapsOpenFailed);
      }); }}
    />
  );
}
