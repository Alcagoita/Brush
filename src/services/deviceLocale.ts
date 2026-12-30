import { I18nManager, Platform, Settings } from 'react-native';
import type { SupportedLanguage } from '../constants/copy';

/** Read the phone's language before the first render, without a native dependency. */
export function rawDeviceLocale(): string {
  try {
    if (Platform.OS === 'ios') {
      // The preferred language can differ from the locale used for formatting.
      const languages: unknown = Settings.get('AppleLanguages');
      const first = Array.isArray(languages) ? languages[0] : undefined;
      if (typeof first === 'string' && first) { return first; }
      const locale: unknown = Settings.get('AppleLocale');
      return typeof locale === 'string' ? locale : '';
    }
    const locale = I18nManager.getConstants().localeIdentifier;
    return typeof locale === 'string' ? locale : '';
  } catch {
    // Locale lookup is optional at startup. An empty locale lets Brush open in English.
    return '';
  }
}

/** All Portuguese variants use Brush's pt-PT copy. Other languages default to English. */
export function detectDeviceLanguage(): SupportedLanguage {
  return /^pt(?:[-_]|$)/i.test(rawDeviceLocale()) ? 'pt-PT' : 'en';
}
