import { LanguageCode, kDefaultLanguage } from './languages';
import { de } from './locales/de';
import { en, MessageKey, Messages } from './locales/en';
import { es } from './locales/es';
import { fr } from './locales/fr';
import { it } from './locales/it';
import { ko } from './locales/ko';
import { ptBR } from './locales/ptBR';

export type { MessageKey } from './locales/en';

export type MessageParams = Readonly<Record<string, string | number>>;

export const kCatalogs: Readonly<Record<LanguageCode, Messages>> = {
  en,
  it,
  es,
  fr,
  de,
  'pt-BR': ptBR,
  ko,
};

let current: LanguageCode = kDefaultLanguage;

export function currentLanguage(): LanguageCode {
  return current;
}

export function setLanguage(language: LanguageCode): void {
  current = language;
}

export function isMessageKey(key: string): key is MessageKey {
  return Object.prototype.hasOwnProperty.call(en, key);
}

export function formatNumber(value: number, language: LanguageCode = current): string {
  return new Intl.NumberFormat(language).format(value);
}

function format(template: string, params: MessageParams | undefined, language: LanguageCode): string {
  if (!params) {
    return template;
  }
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      return match;
    }
    return typeof value === 'number' ? formatNumber(value, language) : value;
  });
}

export function translate(language: LanguageCode, key: MessageKey, params?: MessageParams): string {
  const template = kCatalogs[language][key] || en[key];
  return format(template, params, language);
}

export function t(key: MessageKey, params?: MessageParams): string {
  return translate(current, key, params);
}
