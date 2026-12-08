export const kLanguages = ['en', 'it', 'es', 'fr', 'de', 'pt-BR', 'ko'] as const;

export type LanguageCode = typeof kLanguages[number];

export type LanguagePreference = 'auto' | LanguageCode;

export const kDefaultLanguage: LanguageCode = 'en';

export const kLanguageNames: Readonly<Record<LanguageCode, string>> = {
  en: 'English',
  it: 'Italiano',
  es: 'Español',
  fr: 'Français',
  de: 'Deutsch',
  'pt-BR': 'Português (Brasil)',
  ko: '한국어',
};

export function isLanguageCode(value: unknown): value is LanguageCode {
  return typeof value === 'string' && (kLanguages as readonly string[]).includes(value);
}

export function isLanguagePreference(value: unknown): value is LanguagePreference {
  return value === 'auto' || isLanguageCode(value);
}

export function matchLanguage(locale: string | null | undefined): LanguageCode | null {
  if (!locale) {
    return null;
  }
  const normalized = locale.trim().replace('_', '-').toLowerCase();
  const exact = kLanguages.find(code => code.toLowerCase() === normalized);
  if (exact) {
    return exact;
  }
  const base = normalized.split('-')[0];
  if (base === 'pt') {
    return 'pt-BR';
  }
  return kLanguages.find(code => code === base) ?? null;
}

export function resolveLanguage(preference: LanguagePreference, systemLocales: readonly (string | null | undefined)[]): LanguageCode {
  if (preference !== 'auto') {
    return preference;
  }
  for (const locale of systemLocales) {
    const match = matchLanguage(locale);
    if (match) {
      return match;
    }
  }
  return kDefaultLanguage;
}
