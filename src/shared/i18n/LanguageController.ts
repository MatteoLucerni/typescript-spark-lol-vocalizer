import { setLanguage } from './index';
import { LanguageCode, LanguagePreference, isLanguageCode, resolveLanguage } from './languages';

const kCacheKey = 'spark.uiLanguage';

function browserLocales(): string[] {
  return typeof navigator === 'undefined' ? [] : [...(navigator.languages ?? []), navigator.language];
}

export class LanguageController {
  private preference: LanguagePreference = 'auto';
  private lastState = '';

  constructor(private readonly onResolved: () => void = () => undefined) {}

  public start(): void {
    const cached = localStorage.getItem(kCacheKey);
    if (isLanguageCode(cached)) {
      setLanguage(cached);
    }
    this.apply();
  }

  public setPreference(preference: LanguagePreference): void {
    this.preference = preference;
    this.apply();
  }

  public get systemLanguage(): LanguageCode {
    return resolveLanguage('auto', browserLocales());
  }

  private apply(): void {
    const language = resolveLanguage(this.preference, browserLocales());
    localStorage.setItem(kCacheKey, language);
    setLanguage(language);
    const state = `${language}|${this.systemLanguage}`;
    if (state !== this.lastState) {
      this.lastState = state;
      this.onResolved();
    }
  }
}
