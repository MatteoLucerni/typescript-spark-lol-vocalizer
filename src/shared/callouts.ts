import type { AlertKey } from './alerts';
import { MessageKey, MessageParams, t } from './i18n';
import type { SettingKey, SparkSettings } from './settings';

export type CalloutCategory = 'objective' | 'jungle' | 'scuttle' | 'wave' | 'economy' | 'death' | 'structure' | 'laning' | 'system';

export interface CalloutNotice {
  text: string;
  priority: number;
  category: CalloutCategory;
  mergeKey?: string;
  mergedText?: string;
}

interface CalloutNoticeSpec {
  textKey: MessageKey;
  priority: number;
  category: CalloutCategory;
  mergeKey?: string;
  mergedTextKey?: MessageKey;
  detailTextKey?: MessageKey;
}

export type CalloutDetails = Partial<Record<AlertKey, MessageParams>>;

function structureSpec(textKey: MessageKey): CalloutNoticeSpec {
  return { textKey, priority: 3, category: 'structure' };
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
  enemyJunglerDead: { textKey: 'notice.enemyJunglerDead', detailTextKey: 'notice.enemyJunglerDeadFor', priority: 3, category: 'death' },
  laneOpponentDead: { textKey: 'notice.laneOpponentDead', detailTextKey: 'notice.laneOpponentDeadFor', priority: 3, category: 'death' },
  allyJunglerDead: { textKey: 'notice.allyJunglerDead', detailTextKey: 'notice.allyJunglerDeadFor', priority: 3, category: 'death' },
  enemyJunglerRespawnSoon: { textKey: 'notice.enemyJunglerRespawnSoon', priority: 3, category: 'death' },
  allyTopTurret: structureSpec('notice.allyTopTurret'),
  allyMidTurret: structureSpec('notice.allyMidTurret'),
  allyBotTurret: structureSpec('notice.allyBotTurret'),
  allyNexusTurret: structureSpec('notice.allyNexusTurret'),
  enemyTopTurret: structureSpec('notice.enemyTopTurret'),
  enemyMidTurret: structureSpec('notice.enemyMidTurret'),
  enemyBotTurret: structureSpec('notice.enemyBotTurret'),
  enemyNexusTurret: structureSpec('notice.enemyNexusTurret'),
  allyTopInhibitor: structureSpec('notice.allyTopInhibitor'),
  allyMidInhibitor: structureSpec('notice.allyMidInhibitor'),
  allyBotInhibitor: structureSpec('notice.allyBotInhibitor'),
  enemyTopInhibitor: structureSpec('notice.enemyTopInhibitor'),
  enemyMidInhibitor: structureSpec('notice.enemyMidInhibitor'),
  enemyBotInhibitor: structureSpec('notice.enemyBotInhibitor'),
  allyTopInhibitorSoon: structureSpec('notice.allyTopInhibitorSoon'),
  allyMidInhibitorSoon: structureSpec('notice.allyMidInhibitorSoon'),
  allyBotInhibitorSoon: structureSpec('notice.allyBotInhibitorSoon'),
  enemyTopInhibitorSoon: structureSpec('notice.enemyTopInhibitorSoon'),
  enemyMidInhibitorSoon: structureSpec('notice.enemyMidInhibitorSoon'),
  enemyBotInhibitorSoon: structureSpec('notice.enemyBotInhibitorSoon'),
  gankWindow: { textKey: 'notice.gankWindow', priority: 2, category: 'laning' },
  csOnTarget: { textKey: 'notice.csOnTarget', detailTextKey: 'notice.csOnTargetAt', priority: 1, category: 'laning' },
  csBelowTarget: { textKey: 'notice.csBelowTarget', detailTextKey: 'notice.csBelowTargetAt', priority: 1, category: 'laning' },
  ultimateReady: { textKey: 'notice.ultimateReady', priority: 3, category: 'laning' },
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

function localizeNotice(spec: CalloutNoticeSpec, params?: MessageParams): CalloutNotice {
  const text = params && spec.detailTextKey ? t(spec.detailTextKey, params) : t(spec.textKey);
  const notice: CalloutNotice = { text, priority: spec.priority, category: spec.category };
  if (spec.mergeKey) {
    notice.mergeKey = spec.mergeKey;
  }
  if (spec.mergedTextKey) {
    notice.mergedText = t(spec.mergedTextKey);
  }
  return notice;
}

export function noticeFor(alert: AlertKey, settings: SparkSettings, params?: MessageParams): CalloutNotice | null {
  const spec = kCalloutNotices[alert];
  if (!spec || !settings.notices) {
    return null;
  }
  if (settings.noticeObjectivesOnly && spec.category !== 'objective' && spec.category !== 'system') {
    return null;
  }
  return localizeNotice(spec, params);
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
  { id: 'deaths', titleKey: 'group.deaths', keys: ['enemyJunglerDeath', 'laneOpponentDeath', 'allyJunglerDeath', 'enemyJunglerRespawn'] },
  { id: 'structures', titleKey: 'group.structures', keys: ['turrets', 'inhibitors', 'inhibitorRespawn'] },
  { id: 'laning', titleKey: 'group.laning', keys: ['gankWarning', 'csCheck', 'ultimateReady'] },
];

export const kCalloutKeys: readonly SettingKey[] = kCalloutGroups.flatMap(group => group.keys);

const kCalloutOptionKeys: readonly SettingKey[] = [
  'cannonStopMinute',
  'goldThreshold',
  'respawnWarnSeconds',
  'structuresOurs',
  'structuresEnemy',
  'structuresAllLanes',
  'gankWarningSecond',
  'csTargetPerMinute',
  'csCheck1Minute',
  'csCheck2Minute',
  'csCheck3Minute',
  'ultimateMinCooldown',
];

export type PresetId = 'lane' | 'jungle' | 'everything';

export const kPresets: Readonly<Record<PresetId, readonly SettingKey[]>> = {
  lane: ['dragon', 'voidgrubs', 'riftHerald', 'baron', 'cannonWave', 'gold', 'enemyJunglerDeath', 'laneOpponentDeath', 'allyJunglerDeath', 'turrets', 'gankWarning', 'csCheck', 'ultimateReady'],
  jungle: ['dragon', 'voidgrubs', 'riftHerald', 'baron', 'redBuff', 'blueBuff', 'enemyBuffs', 'scuttleBot', 'scuttleTop', 'gold', 'enemyJunglerDeath', 'enemyJunglerRespawn', 'turrets', 'ultimateReady'],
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

function withValues(settings: SparkSettings, keys: readonly SettingKey[], valueOf: (key: SettingKey) => unknown): SparkSettings {
  const next = { ...settings } as Record<SettingKey, unknown>;
  for (const key of keys) {
    next[key] = valueOf(key);
  }
  return next as unknown as SparkSettings;
}

export function enabledCalloutKeys(settings: SparkSettings): SettingKey[] {
  return kCalloutKeys.filter(key => settings[key] === true);
}

export function hasExactCallouts(settings: SparkSettings, keys: readonly SettingKey[]): boolean {
  return keys.length === countEnabled(settings) && keys.every(key => settings[key] === true);
}

export function withCalloutKeys(settings: SparkSettings, keys: readonly SettingKey[]): SparkSettings {
  return withValues(settings, kCalloutKeys, key => keys.includes(key));
}

export function applyPreset(settings: SparkSettings, preset: PresetId): SparkSettings {
  return withCalloutKeys(settings, kPresets[preset]);
}

export function countEnabled(settings: SparkSettings, keys: readonly SettingKey[] = kCalloutKeys): number {
  return keys.filter(key => settings[key] === true).length;
}

export function toggleGroup(settings: SparkSettings, group: CalloutGroup): SparkSettings {
  const value = countEnabled(settings, group.keys) === 0;
  return withValues(settings, group.keys, () => value);
}

export function resetCallouts(settings: SparkSettings, defaults: SparkSettings): SparkSettings {
  const keys: readonly SettingKey[] = [...kCalloutKeys, ...kCalloutOptionKeys, 'lateGameQuiet', 'lateGameMinute', 'lateGameLevel'];
  return withValues(settings, keys, key => defaults[key]);
}
