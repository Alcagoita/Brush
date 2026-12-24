import { searchPlaceTypesLocal } from '../../services/poiTypeCache';
import { isCatalogPoiType, poiCatalogLabel } from '../../types';
import { inferPoiFromRules, normalize } from '../../services/poiInference';
import { inferStoreSubtype } from '../../services/storeSubtypes';

export function getTypeSuggestions(q: string): { type: string; label: string }[] {
  const trimmed = q.trim();
  if (!trimmed) { return []; }

  const normalized = normalize(trimmed);
  const haystack = ` ${normalized} `;
  const shouldOfferStore = normalized === 'store'
    || normalized === 'shop'
    || haystack.includes(' store ')
    || haystack.includes(' shop ')
    || inferStoreSubtype(trimmed) != null;
  const suggestions = new Map<string, { type: string; label: string }>();
  for (const item of searchPlaceTypesLocal(trimmed)) {
    suggestions.set(item.type, item);
  }
  const rule = inferPoiFromRules(trimmed, 'both');
  const items = Array.isArray(rule) ? rule : [rule];
  if (shouldOfferStore) { items.unshift('store'); }
  for (const type of items) {
    if (isCatalogPoiType(type) && !suggestions.has(type)) {
      suggestions.set(type, { type, label: poiCatalogLabel(type) });
    }
  }
  return [...suggestions.values()];
}
