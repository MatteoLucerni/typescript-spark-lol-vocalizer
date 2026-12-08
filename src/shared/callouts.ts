import type { AlertKey } from './alerts';
import type { SettingKey, SparkSettings } from './settings';

export type CalloutCategory = 'objective' | 'jungle' | 'scuttle' | 'wave' | 'economy' | 'system';

export interface CalloutNotice {
  text: string;
  priority: number;
  category: CalloutCategory;
  mergeKey?: string;
  mergedText?: string;
}

export const kCalloutNotices: Readonly<Record<AlertKey, CalloutNotice | null>> = {
  appReady: null,
  cannonWave: { text: 'Cannon wave', priority: 1, category: 'wave' },
  redSpawn: { text: 'Red Buff up', priority: 2, category: 'jungle' },
  enemyRedSpawn: { text: 'Enemy Red up', priority: 2, category: 'jungle' },
  blueSpawn: { text: 'Blue Buff up', priority: 2, category: 'jungle' },
  enemyBlueSpawn: { text: 'Enemy Blue up', priority: 2, category: 'jungle' },
  scuttleBotSpawn: { text: 'Scuttle Bot up', priority: 2, category: 'scuttle', mergeKey: 'scuttle', mergedText: 'Both Scuttles up' },
  scuttleTopSpawn: { text: 'Scuttle Top up', priority: 2, category: 'scuttle', mergeKey: 'scuttle', mergedText: 'Both Scuttles up' },
  dragonSpawn: { text: 'Dragon up', priority: 3, category: 'objective' },
  dragonSlain: { text: 'Dragon taken', priority: 3, category: 'objective' },
  dragonOneMinute: { text: 'Dragon in 60', priority: 3, category: 'objective' },
  baronSpawn: { text: 'Baron up', priority: 3, category: 'objective' },
  baronSlain: { text: 'Baron taken', priority: 3, category: 'objective' },
  baronOneMinute: { text: 'Baron in 60', priority: 3, category: 'objective' },
  voidgrubsSpawn: { text: 'Voidgrubs up', priority: 3, category: 'objective' },
  riftHeraldSpawn: { text: 'Herald up', priority: 3, category: 'objective' },
  gold: { text: 'Gold ready', priority: 1, category: 'economy' },
  banTurn: null,
  pickTurn: null,
  muted: { text: 'Callouts muted', priority: 4, category: 'system' },
  unmuted: { text: 'Callouts on', priority: 4, category: 'system' },
};

export function noticeFor(alert: AlertKey, settings: SparkSettings): CalloutNotice | null {
  const notice = kCalloutNotices[alert];
  if (!notice || !settings.notices) {
    return null;
  }
  if (settings.noticeObjectivesOnly && notice.category !== 'objective' && notice.category !== 'system') {
    return null;
  }
  return notice;
}

export interface CalloutGroup {
  id: string;
  title: string;
  keys: SettingKey[];
}

export const kCalloutGroups: readonly CalloutGroup[] = [
  { id: 'objectives', title: 'Objectives', keys: ['dragon', 'voidgrubs', 'riftHerald', 'baron'] },
  { id: 'jungle', title: 'Jungle camps', keys: ['redBuff', 'blueBuff', 'enemyBuffs'] },
  { id: 'scuttle', title: 'Scuttle', keys: ['scuttleBot', 'scuttleTop'] },
  { id: 'waves', title: 'Waves', keys: ['cannonWave'] },
  { id: 'economy', title: 'Economy', keys: ['gold'] },
];

export const kCalloutKeys: readonly SettingKey[] = kCalloutGroups.flatMap(group => group.keys);

export type PresetId = 'minimal' | 'standard' | 'everything';

export const kPresets: Readonly<Record<PresetId, readonly SettingKey[]>> = {
  minimal: ['dragon', 'baron'],
  standard: kCalloutKeys.filter(key => key !== 'gold'),
  everything: kCalloutKeys,
};

export function isPresetId(value: string): value is PresetId {
  return Object.prototype.hasOwnProperty.call(kPresets, value);
}

export function applyPreset(settings: SparkSettings, preset: PresetId): SparkSettings {
  const next = { ...settings } as Record<SettingKey, boolean | number>;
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
  const next = { ...settings } as Record<SettingKey, boolean | number>;
  for (const key of group.keys) {
    next[key] = value;
  }
  return next as unknown as SparkSettings;
}

export function resetCallouts(settings: SparkSettings, defaults: SparkSettings): SparkSettings {
  const next = { ...settings } as Record<SettingKey, boolean | number>;
  for (const key of [...kCalloutKeys, 'cannonStopMinute', 'goldThreshold'] as SettingKey[]) {
    next[key] = defaults[key];
  }
  return next as unknown as SparkSettings;
}
