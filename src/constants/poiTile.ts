import { PixelRatio } from 'react-native';

/**
 * One size for the place type tiles, on the add sheet and the task screen
 * (KAN-675). Fits "Supermercado", the row's longest label, on one line at the
 * phone's text size (KAN-642).
 */
export const POI_TILE_WIDTH = Math.round(88 * Math.max(1, PixelRatio.getFontScale()));
