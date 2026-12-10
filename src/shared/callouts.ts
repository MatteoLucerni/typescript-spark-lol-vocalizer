import type { AlertKey } from './alerts';
import { MessageKey, t } from './i18n';
import type { SettingKey, SparkSettings } from './settings';

export type CalloutCategory = 'objective' | 'jungle' | 'scuttle' | 'wave' | 'economy' | 'system';

export interface CalloutNotice {
  text: string;
  priority: number;
  category: CalloutCategory;
  mergeKey?: string;
  mergedText?: string;
}

export interface CalloutNoticeSpec {
  textKey: MessageKey;
  priority: number;
  category: CalloutCategory;
  mergeKey?: string;
  mergedTextKey?: MessageKey;
}

export const kCalloutNotices: Readonly<Record<AlertKey, CalloutNoticeSpec | null>> = {
  appReady: null,
  cannonWave: { textKey: 'notice.cannonWave', priority: 1, category: 'wave' },
  redSpawn: { textKey: 'notice.redSpawn', priority: 2, category: 'jungle' },
  enemyRedSpawn: { textKey: 'notice.enemyRedSpawn', priority: 2, category: 'jungle' },
  blueSpawn: { textKey: 'notice.blueSpawn', priority: 2, category: 'jungle' },
  enemyBlueSpawn: { textKey: 'notice.enemyBlueSpawn', priority: 2, category: 'jungle' },
  scuttleBotSpawn: { textKey: 'notice.scuttleBotSpawn', priority: 2, category: 'scuttle', mergeKey: 'scuttle', mergedTextKey: 'notice.scuttleBoth' },
  scuttleTopSpawn: { textKey: 'notice.scuttleTopSpawn', priority: 2, category: 'scuttle', mergeKey: 'scuttle', mergedTextKey: 'notice.scuttleBoth' },
  scuttleBothSpawn: { textKey: 'notice.scuttleBoth', priority: 2, category: 'scuttle', mergeKey: 'scuttle', mergedTextKey: 'notice.scuttleBoth' },
  buffsSpawn: { textKey: 'notice.buffsBoth', priority: 2, category: 'jungle' },
  enemyBuffsSpawn: { textKey: 'notice.enemyBuffsBoth', priority: 2, category: 'jungle' },
  campsSpawn: null,
  dragonSpawn: { textKey: 'notice.dragonSpawn', priority: 3, category: 'objective' },
  dragonSlain: { textKey: 'notice.dragonSlain', priority: 3, category: 'objective' },
  dragonOneMinute: { textKey: 'notice.dragonOneMinute', priority: 3, category: 'objective' },
  baronSpawn: { textKey: 'notice.baronSpawn', priority: 3, category: 'objective' },
  baronSlain: { textKey: 'notice.baronSlain', priority: 3, category: 'objective' },
  baronOneMinute: { textKey: 'notice.baronOneMinute', priority: 3, category: 'objective' },
  voidgrubsSpawn: { textKey: 'notice.voidgrubsSpawn', priority: 3, category: 'objective' },
  riftHeraldSpawn: { textKey: 'notice.riftHeraldSpawn', priority: 3, category: 'objective' },
  gold: { textKey: 'notice.gold', priority: 1, category: 'economy' },
  redStillUp: null,
  blueStillUp: null,
  scuttleBotStillUp: null,
  scuttleTopStillUp: null,
  scuttleBothStillUp: null,
  buffsStillUp: null,
  dragonStillUp: null,
  baronStillUp: null,
  riftHeraldStillUp: null,
  voidgrubsStillUp: null,
  goldStillUp: null,
  banTurn: null,
  pickTurn: null,
  muted: { textKey: 'notice.muted', priority: 4, category: 'system' },
  unmuted: { textKey: 'notice.unmuted', priority: 4, category: 'system' },
};

export function localizeNotice(spec: CalloutNoticeSpec): CalloutNotice {
  const notice: CalloutNotice = { text: t(spec.textKey), priority: spec.priority, category: spec.category };
  if (spec.mergeKey) {
    notice.mergeKey = spec.mergeKey;
  }
  if (spec.mergedTextKey) {
    notice.mergedText = t(spec.mergedTextKey);
  }
  return notice;
}

export function noticeFor(alert: AlertKey, settings: SparkSettings): CalloutNotice | null {
  const spec = kCalloutNotices[alert];
  if (!spec || !settings.notices) {
    return null;
  }
  if (settings.noticeObjectivesOnly && spec.category !== 'objective' && spec.category !== 'system') {
    return null;
  }
  return localizeNotice(spec);
}

export interface CalloutGroup {
  id: string;
  titleKey: MessageKey;
  keys: SettingKey[];
}

export const kCalloutGroups: readonly CalloutGroup[] = [
  { id: 'objectives', titleKey: 'group.objectives', keys: ['dragon', 'voidgrubs', 'riftHerald', 'baron'] },
  { id: 'jungle', titleKey: 'group.jungle', keys: ['redBuff', 'blueBuff', 'enemyBuffs'] },
  { id: 'scuttle', titleKey: 'group.scuttle', keys: ['scuttleBot', 'scuttleTop'] },
  { id: 'waves', titleKey: 'group.waves', keys: ['cannonWave'] },
  { id: 'economy', titleKey: 'group.economy', keys: ['gold'] },
];

export const kCalloutKeys: readonly SettingKey[] = kCalloutGroups.flatMap(group => group.keys);

export type PresetId = 'lane' | 'jungle' | 'everything';

export const kPresets: Readonly<Record<PresetId, readonly SettingKey[]>> = {
  lane: ['dragon', 'voidgrubs', 'riftHerald', 'baron', 'cannonWave', 'gold'],
  jungle: ['dragon', 'voidgrubs', 'riftHerald', 'baron', 'redBuff', 'blueBuff', 'enemyBuffs', 'scuttleBot', 'scuttleTop'],
  everything: kCalloutKeys,
};

export type LegacyPresetId = 'minimal' | 'standard';

export const kLegacyPresets: Readonly<Record<LegacyPresetId, readonly SettingKey[]>> = {
  minimal: ['dragon', 'baron'],
  standard: kCalloutKeys.filter(key => key !== 'gold'),
};

export function isPresetId(value: string): value is PresetId {
  return Object.prototype.hasOwnProperty.call(kPresets, value);
}

export function applyPreset(settings: SparkSettings, preset: PresetId): SparkSettings {
  const next = { ...settings } as Record<SettingKey, unknown>;
  for (const key of kCalloutKeys) {
    next[key] = kPresets[preset].includes(key);
  }
  return next as unknown as SparkSettings;
}

export function detectPreset(settings: SparkSettings): PresetId | 'custom' {
  const enabled = kCalloutKeys.filter(key => settings[key] === true);
  const match = (Object.keys(kPresets) as PresetId[]).find(id => {
    const keys = kPresets[id];
    return keys.length === enabled.length && keys.every(key => settings[key] === true);
  });
  return match ?? 'custom';
}

export function countEnabled(settings: SparkSettings, keys: readonly SettingKey[] = kCalloutKeys): number {
  return keys.filter(key => settings[key] === true).length;
}

export function toggleGroup(settings: SparkSettings, group: CalloutGroup): SparkSettings {
  const value = countEnabled(settings, group.keys) === 0;
  const next = { ...settings } as Record<SettingKey, unknown>;
  for (const key of group.keys) {
    next[key] = value;
  }
  return next as unknown as SparkSettings;
}

export function resetCallouts(settings: SparkSettings, defaults: SparkSettings): SparkSettings {
  const next = { ...settings } as Record<SettingKey, unknown>;
  for (const key of [...kCalloutKeys, 'cannonStopMinute', 'goldThreshold', 'lateGameQuiet', 'lateGameMinute', 'lateGameLevel'] as SettingKey[]) {
    next[key] = defaults[key];
  }
  return next as unknown as SparkSettings;
}
