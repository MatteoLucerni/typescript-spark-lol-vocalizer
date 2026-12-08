import { afterEach, describe, expect, it } from 'vitest';
import { kCatalogs, setLanguage, t, translate } from '../src/shared/i18n';
import { kLanguageNames, kLanguages, matchLanguage, resolveLanguage } from '../src/shared/i18n/languages';
import { en, MessageKey } from '../src/shared/i18n/locales/en';
import { kDefaultSettings, normalizeSettings } from '../src/shared/settings';
import { copyName, presetName, validatePresetName } from '../src/shared/userPresets';

const placeholders = (text: string): string[] => (text.match(/\{\w+\}/g) ?? []).sort();

afterEach(() => setLanguage('en'));

describe('catalogs', () => {
  it('translates every key in every language', () => {
    for (const language of kLanguages) {
      for (const key of Object.keys(en) as MessageKey[]) {
        expect(kCatalogs[language][key].trim(), `${language} ${key}`).not.toBe('');
      }
    }
  });

  it('keeps the same placeholders as English', () => {
    for (const language of kLanguages) {
      for (const key of Object.keys(en) as MessageKey[]) {
        expect(placeholders(kCatalogs[language][key]), `${language} ${key}`).toEqual(placeholders(en[key]));
      }
    }
  });

  it('names every language in its own language', () => {
    expect(Object.keys(kLanguageNames).sort()).toEqual([...kLanguages].sort());
  });
});

describe('translate', () => {
  it('fills placeholders and formats numbers for the language', () => {
    expect(translate('en', 'ingame.goldCalloutAt', { value: 3000 })).toBe('Callout at 3,000');
    expect(translate('de', 'ingame.goldCalloutAt', { value: 3000 })).toBe('Ansage bei 3.000');
    expect(translate('ko', 'common.countOf', { count: 9, total: 11 })).toBe('11개 중 9개');
  });

  it('follows the current language', () => {
    setLanguage('it');
    expect(t('notice.riftHeraldSpawn')).toBe('Herald spawnato');
    expect(presetName('lane', [])).toBe('Lane');
    expect(presetName('jungle', [])).toBe('Jungla');
  });

  it('localizes preset names and checks', () => {
    setLanguage('it');
    expect(copyName('Minimal')).toBe('Minimal copia');
    expect(validatePresetName('jungla', [])).toBe('Questo nome è già usato.');
    expect(validatePresetName('jungle', [])).toBe('Questo nome è già usato.');
    expect(validatePresetName('Essenziale', [])).toBeNull();
    expect(copyName('x'.repeat(24)).length).toBeLessThanOrEqual(24);
  });
});

describe('language resolution', () => {
  it('matches system locales to supported languages', () => {
    expect(matchLanguage('it-IT')).toBe('it');
    expect(matchLanguage('pt')).toBe('pt-BR');
    expect(matchLanguage('pt_PT')).toBe('pt-BR');
    expect(matchLanguage('ko-KR')).toBe('ko');
    expect(matchLanguage('ja')).toBeNull();
    expect(matchLanguage('')).toBeNull();
  });

  it('uses the first supported system locale for auto', () => {
    expect(resolveLanguage('auto', [null, 'ja-JP', 'fr-CA'])).toBe('fr');
    expect(resolveLanguage('auto', ['ja'])).toBe('en');
    expect(resolveLanguage('de', ['it'])).toBe('de');
  });

  it('stores the interface language apart from the voice language', () => {
    expect(kDefaultSettings.uiLanguage).toBe('auto');
    const settings = normalizeSettings({ uiLanguage: 'ko', voiceLanguage: 'it' });
    expect(settings.uiLanguage).toBe('ko');
    expect(settings.voiceLanguage).toBe('it');
    expect(normalizeSettings({ uiLanguage: 'xx' }).uiLanguage).toBe('auto');
  });
});
