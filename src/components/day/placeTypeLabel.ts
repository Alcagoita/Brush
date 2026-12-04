import { localPoiLabel } from '../../services/poiTypeCache';
import { isCatalogPoiType, poiCatalogLabel } from '../../types';

/** A place type's name, as the day's lines show it (KAN-414, KAN-415). */
export function placeTypeLabel(type: string): string {
  return isCatalogPoiType(type) ? poiCatalogLabel(type) : localPoiLabel(type);
}
