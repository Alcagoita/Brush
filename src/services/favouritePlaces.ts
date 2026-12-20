/**
 * favouritePlaces.ts — the brands the user picked as favourites, as the place
 * ordering reads them.
 *
 * KAN-627: the app learns no brand from brushes. It cannot know where a task
 * was brushed, so only what the user picked counts. A favourite is a
 * (POI type, brand name), never one building (KAN-304).
 */

export interface FavouriteBrand {
  poiType: string;
  name: string;
}

/** The newest favourite of a POI type, or null. `favourites` comes newest first. */
export function getFavouriteForPoiType(favourites: FavouriteBrand[], poiType: string): FavouriteBrand | null {
  return favourites.find(f => f.poiType === poiType) ?? null;
}
