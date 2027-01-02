/** The kinds of place people go to only to see. */
const VISIT_POI_TYPES: ReadonlySet<string> = new Set([
  'historical_landmark', 'heritage_landmark', 'tourist_attraction', 'viewpoint', 'bridge', 'lighthouse', 'plaza',
  'museum', 'art_gallery', 'church', 'mosque', 'synagogue', 'cemetery',
  'park', 'botanical_garden', 'nature_preserve', 'beach', 'waterfall', 'lake', 'river', 'mountain', 'island',
]);

export const asksAsYouGo = (poi: string | null | undefined): boolean => VISIT_POI_TYPES.has(poi ?? '');
