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
  enemyJunglerDeath: boolean;
  laneOpponentDeath: boolean;
  allyJunglerDeath: boolean;
  enemyJunglerRespawn: boolean;
  respawnWarnSeconds: number;
  turrets: boolean;
  inhibitors: boolean;
  inhibitorRespawn: boolean;
  structuresOurs: boolean;
  structuresEnemy: boolean;
  structuresAllLanes: boolean;
  gankWarning: boolean;
  gankWarningSecond: number;
  csCheck: boolean;
  csTargetPerMinute: number;
  csCheck1Minute: number;
  csCheck2Minute: number;
  csCheck3Minute: number;
  ultimateReady: boolean;
  ultimateMinCooldown: number;
  lateGameQuiet: boolean;
  lateGameMinute: number;
  lateGameLevel: number;
  autoAccept: boolean;
  champSelectTurn: boolean;
  champSelectHover: boolean;
  banFavorites: number[];
  pickFavorites: number[];
  autoAcceptDelay: number;
  volume: number;
  voiceOutput: boolean;
  uiLanguage: LanguagePreference;
  teamfightHold: boolean;
  notices: boolean;
  noticeDuration: number;
  noticeMaxVisible: number;
  noticeObjectivesOnly: boolean;
  acknowledgeMode: boolean;
  remindBuffs: number;
  remindScuttle: number;
  remindDragon: number;
  remindBaron: number;
  remindHerald: number;
  remindVoidgrubs: number;
  remindGold: number;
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
  gold: true,
  goldThreshold: 3000,
  enemyJunglerDeath: true,
  laneOpponentDeath: true,
  allyJunglerDeath: true,
  enemyJunglerRespawn: true,
  respawnWarnSeconds: 10,
  turrets: true,
  inhibitors: true,
  inhibitorRespawn: true,
  structuresOurs: true,
  structuresEnemy: true,
  structuresAllLanes: false,
  gankWarning: true,
  gankWarningSecond: 165,
  csCheck: true,
  csTargetPerMinute: 7,
  csCheck1Minute: 10,
  csCheck2Minute: 15,
  csCheck3Minute: 20,
  ultimateReady: true,
  ultimateMinCooldown: 60,
  lateGameQuiet: false,
  lateGameMinute: 20,
  lateGameLevel: 13,
  autoAccept: false,
  champSelectTurn: true,
  champSelectHover: false,
  banFavorites: [],
  pickFavorites: [],
  autoAcceptDelay: 5,
  volume: 100,
  voiceOutput: true,
  uiLanguage: 'auto',
  teamfightHold: true,
  notices: true,
  noticeDuration: 3,
  noticeMaxVisible: 3,
  noticeObjectivesOnly: false,
  acknowledgeMode: false,
  remindBuffs: 60,
  remindScuttle: 90,
  remindDragon: 45,
  remindBaron: 45,
  remindHerald: 60,
  remindVoidgrubs: 60,
  remindGold: 60,
  voiceLanguage: kDefaultVoiceLanguage,
};

export const kNumericRanges: Readonly<Partial<Record<SettingKey, [number, number]>>> = {
  cannonStopMinute: [1, 60],
  goldThreshold: [100, 10000],
  respawnWarnSeconds: [5, 30],
  gankWarningSecond: [90, 360],
  csTargetPerMinute: [1, 12],
  csCheck1Minute: [0, 40],
  csCheck2Minute: [0, 40],
  csCheck3Minute: [0, 40],
  ultimateMinCooldown: [0, 180],
  lateGameMinute: [5, 60],
  lateGameLevel: [2, 18],
  autoAcceptDelay: [0, 10],
  volume: [0, 100],
  noticeDuration: [2, 5],
  noticeMaxVisible: [1, 3],
  remindBuffs: [0, 300],
  remindScuttle: [0, 300],
  remindDragon: [0, 300],
  remindBaron: [0, 300],
  remindHerald: [0, 300],
  remindVoidgrubs: [0, 300],
  remindGold: [0, 300],
};

export const kChoiceSettings: Readonly<Partial<Record<SettingKey, (value: unknown) => boolean>>> = {
  uiLanguage: isLanguagePreference,
};

export const kMaxFavorites = 5;

export function normalizeFavorites(value: unknown): number[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const ids = value.filter((id): id is number => typeof id === 'number' && Number.isInteger(id) && id > 0);
  return [...new Set(ids)].slice(0, kMaxFavorites);
}

export function isSettingKey(key: string): key is SettingKey {
  return Object.prototype.hasOwnProperty.call(kDefaultSettings, key);
}

export function clampSetting(key: SettingKey, value: number): number {
  const range = kNumericRanges[key];
  const rounded = Math.round(value);
  return range ? Math.min(range[1], Math.max(range[0], rounded)) : rounded;
}

export function normalizeSettings(raw: unknown): SparkSettings {
  const settings: SparkSettings = { ...kDefaultSettings, banFavorites: [], pickFavorites: [] };
  if (!raw || typeof raw !== 'object') {
    return settings;
  }
  const source = raw as Record<string, unknown>;
  const target = settings as unknown as Record<string, boolean | number | number[] | string>;
  for (const key of Object.keys(kDefaultSettings) as SettingKey[]) {
    const fallback = kDefaultSettings[key];
    const value = source[key];
    const isValidChoice = kChoiceSettings[key];
    if (isValidChoice) {
      if (isValidChoice(value)) {
        target[key] = value as string;
      }
    } else if (Array.isArray(fallback)) {
      target[key] = normalizeFavorites(value);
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
