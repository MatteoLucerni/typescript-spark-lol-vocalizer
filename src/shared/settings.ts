import { LanguagePreference, isLanguagePreference } from './i18n/languages';
import { VoiceLanguage, isVoiceLanguage, kDefaultVoiceLanguage } from './voices';

export interface SparkSettings {
  redBuff: boolean;
  blueBuff: boolean;
  enemyBuffs: boolean;
  scuttleBot: boolean;
  scuttleTop: boolean;
  dragon: boolean;
  voidgrubs: boolean;
  riftHerald: boolean;
  baron: boolean;
  cannonWave: boolean;
  cannonStopMinute: number;
  gold: boolean;
  goldThreshold: number;
  autoAccept: boolean;
  autoAcceptDelay: number;
  volume: number;
  voiceOutput: boolean;
  uiLanguage: LanguagePreference;
  notices: boolean;
  noticeDuration: number;
  noticeMaxVisible: number;
  noticeObjectivesOnly: boolean;
  voiceLanguage: VoiceLanguage;
}

export type SettingKey = keyof SparkSettings;

export const kDefaultSettings: Readonly<SparkSettings> = {
  redBuff: true,
  blueBuff: true,
  enemyBuffs: true,
  scuttleBot: true,
  scuttleTop: true,
  dragon: true,
  voidgrubs: true,
  riftHerald: true,
  baron: true,
  cannonWave: true,
  cannonStopMinute: 20,
  gold: false,
  goldThreshold: 3000,
  autoAccept: true,
  autoAcceptDelay: 5,
  volume: 100,
  voiceOutput: true,
  uiLanguage: 'auto',
  notices: false,
  noticeDuration: 3,
  noticeMaxVisible: 3,
  noticeObjectivesOnly: false,
  voiceLanguage: kDefaultVoiceLanguage,
};

export const kNumericRanges: Readonly<Partial<Record<SettingKey, [number, number]>>> = {
  cannonStopMinute: [1, 60],
  goldThreshold: [100, 10000],
  autoAcceptDelay: [0, 10],
  volume: [0, 100],
  noticeDuration: [2, 5],
  noticeMaxVisible: [1, 3],
};

export const kChoiceSettings: Readonly<Partial<Record<SettingKey, (value: unknown) => boolean>>> = {
  uiLanguage: isLanguagePreference,
};

export function isSettingKey(key: string): key is SettingKey {
  return Object.prototype.hasOwnProperty.call(kDefaultSettings, key);
}

export function clampSetting(key: SettingKey, value: number): number {
  const range = kNumericRanges[key];
  const rounded = Math.round(value);
  return range ? Math.min(range[1], Math.max(range[0], rounded)) : rounded;
}

export function normalizeSettings(raw: unknown): SparkSettings {
  const settings: SparkSettings = { ...kDefaultSettings };
  if (!raw || typeof raw !== 'object') {
    return settings;
  }
  const source = raw as Record<string, unknown>;
  const target = settings as unknown as Record<string, boolean | number | string>;
  for (const key of Object.keys(kDefaultSettings) as SettingKey[]) {
    const fallback = kDefaultSettings[key];
    const value = source[key];
    const isValidChoice = kChoiceSettings[key];
    if (isValidChoice) {
      if (isValidChoice(value)) {
        target[key] = value as string;
      }
    } else if (typeof fallback === 'boolean') {
      if (typeof value === 'boolean') {
        target[key] = value;
      }
    } else if (value !== undefined && value !== null && value !== '' && Number.isFinite(Number(value))) {
      target[key] = clampSetting(key, Number(value));
    }
  }
  settings.voiceLanguage = isVoiceLanguage(source.voiceLanguage) ? source.voiceLanguage : kDefaultVoiceLanguage;
  return settings;
}
