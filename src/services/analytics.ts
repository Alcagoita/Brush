import analytics from '@react-native-firebase/analytics';
import { logBreadcrumb } from './crashlytics';

export type AnalyticsEvent =
  | 'task_complete'
  | 'task_create'
  | 'task_edit'
  | 'task_delete'
  | 'poi_chip_tap'
  | 'nearby_open_maps'
  | 'nearby_seen_it'
  | 'nearby_refresh'
  | 'login'
  | 'logout'
  | 'share_task'
  | 'share_profile'
  | 'calendar_import'
  | 'challenge_create'
  | 'achievement_unlocked'
  | 'settings_theme_toggle'
  | 'settings_language_change'
  | 'errand_bundle_open_sheet'
  | 'errand_bundle_open_all_stops'
  | 'errand_bundle_toggle_stop'
  | 'errand_bundle_dismiss'
  | 'errand_bundle_leisure_keep'
  | 'errand_bundle_leisure_tickets'
  | 'trip_suggestion_open'
  | 'trip_suggestion_dismiss'
  // KAN-528: never a place name or a coordinate.
  | 'find_place_started'
  | 'find_place_answered'
  | 'find_place_chosen'
  // KAN-508: `via` = lantern | settings | profile | trip_row, and KAN-509's
  // lantern_call (the light was calling when tapped). No place names.
  | 'places_open'
  // KAN-509: `kind` = favourite_near | new_usual. No place names, no coordinates.
  | 'lantern_call_shown'
  // KAN-620: the favourite's sheet. `from` = lantern | places. No place names, no coordinates.
  | 'favourite_near_open'
  | 'favourite_near_route'
  | 'favourite_near_not_today'
  // KAN-524: `answer` = trip | today | notNow | notHere. No place names, no coordinates.
  | 'trip_offer_shown'
  | 'trip_offer_answer';

type EventParams = Record<string, string | number | boolean>;

export function logTap(event: AnalyticsEvent, params?: EventParams): void {
  // KAN-634: the trail before an error. The action's name only, never its details.
  logBreadcrumb(`Action: ${event}`);
  try {
    void analytics().logEvent(event, params).catch(() => {}); // a lost count is not a failure of the app
  } catch {
    // analytics must never break app flows
  }
}
