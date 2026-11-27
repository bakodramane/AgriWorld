import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';
import fr from './locales/fr.json';

// Supported now: en (British English), fr. Prepared: es, ar (RTL), pt, ru, zh — add a locale file and an entry here.
export const LANGUAGES = { en: { dir: 'ltr', locale: 'en-GB' }, fr: { dir: 'ltr', locale: 'fr-FR' } } as const;
export type Lang = keyof typeof LANGUAGES;

void i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, fr: { translation: fr } },
  lng: 'en',
  fallbackLng: 'en', // missing translations fall back to English, never to raw keys
  interpolation: { escapeValue: false }, // React escapes rendered text
  returnNull: false,
  parseMissingKeyHandler: (key) => key.split('.').pop()?.replace(/_/g, ' ') ?? key,
});

export const numberLocale = (lang: string) => LANGUAGES[(lang as Lang) in LANGUAGES ? (lang as Lang) : 'en'].locale;
export default i18n;
