import { setLanguage } from './index';
import { LanguageCode, LanguagePreference, isLanguageCode, resolveLanguage } from './languages';

const kCacheKey = 'spark.uiLanguage';

function browserLocales(): string[] {
  return typeof navigator === 'undefined' ? [] : [...(navigator.languages ?? []), navigator.language];
}

export class LanguageController {
  private preference: LanguagePreference = 'auto';
  private overwolfLocale: string | null = null;
  private lastState = '';

  constructor(private readonly onResolved: () => void = () => undefined) {}

  public start(): void {
    const cached = localStorage.getItem(kCacheKey);
    if (isLanguageCode(cached)) {
      setLanguage(cached);
    }
    if (typeof overwolf === 'undefined' || !overwolf.settings?.language) {
      this.apply();
      return;
    }
    overwolf.settings.language.get(result => {
      this.overwolfLocale = result?.language ?? null;
      this.apply();
    });
    overwolf.settings.language.onLanguageChanged.addListener(event => {
      this.overwolfLocale = event?.language ?? null;
      this.apply();
    });
  }

  public setPreference(preference: LanguagePreference): void {
    this.preference = preference;
    this.apply();
  }

  public get systemLanguage(): LanguageCode {
    return resolveLanguage('auto', [this.overwolfLocale, ...browserLocales()]);
  }

  private apply(): void {
    const language = resolveLanguage(this.preference, [this.overwolfLocale, ...browserLocales()]);
    localStorage.setItem(kCacheKey, language);
    setLanguage(language);
    const state = `${language}|${this.systemLanguage}`;
    if (state !== this.lastState) {
      this.lastState = state;
      this.onResolved();
    }
  }
}
