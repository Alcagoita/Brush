import { COPY } from '../../constants/copy';
import { localPoiLabel } from '../../services/poiTypeCache';
import { isCatalogPoiType, poiCatalogLabel } from '../../types';

/** A place type's name, as the day's lines show it (KAN-414, KAN-415). */
export function placeTypeLabel(type: string): string {
  return isCatalogPoiType(type) ? poiCatalogLabel(type) : localPoiLabel(type);
}

/** The same name for one place, for a sentence ("I don't know a landmark around ..."); chips keep the plural (KAN-578). */
export function placeTypeLabelSingular(type: string): string {
  return COPY.poiCatalogSingular[type] ?? placeTypeLabel(type);
}
