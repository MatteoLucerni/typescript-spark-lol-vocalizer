import { kCalloutKeys, kLegacyPresets, kPresets, LegacyPresetId, PresetId } from './callouts';
import { MessageKey, t } from './i18n';
import type { SettingKey, SparkSettings } from './settings';

export interface UserPreset {
  id: string;
  name: string;
  keys: SettingKey[];
}

export interface BuiltInPreset {
  id: PresetId;
  nameKey: MessageKey;
  hintKey: MessageKey;
}

export const kBuiltInPresets: readonly BuiltInPreset[] = [
  { id: 'lane', nameKey: 'presets.lane', hintKey: 'presets.laneHint' },
  { id: 'jungle', nameKey: 'presets.jungle', hintKey: 'presets.jungleHint' },
  { id: 'everything', nameKey: 'presets.everything', hintKey: 'presets.everythingHint' },
];

export const kMaxUserPresets = 10;
export const kMaxPresetNameLength = 24;
export const kCustomPresetId = 'custom';

export function enabledCalloutKeys(settings: SparkSettings): SettingKey[] {
  return kCalloutKeys.filter(key => settings[key] === true);
}

export function withCalloutKeys(settings: SparkSettings, keys: readonly SettingKey[]): SparkSettings {
  const next = { ...settings } as Record<SettingKey, unknown>;
  for (const key of kCalloutKeys) {
    next[key] = keys.includes(key);
  }
  return next as unknown as SparkSettings;
}

function sameKeys(keys: readonly SettingKey[], settings: SparkSettings): boolean {
  const enabled = enabledCalloutKeys(settings);
  return keys.length === enabled.length && keys.every(key => settings[key] === true);
}

export function activePresetId(settings: SparkSettings, userPresets: readonly UserPreset[]): string {
  const builtIn = kBuiltInPresets.find(preset => sameKeys(kPresets[preset.id], settings));
  if (builtIn) {
    return builtIn.id;
  }
  return userPresets.find(preset => sameKeys(preset.keys, settings))?.id ?? kCustomPresetId;
}

export function presetName(id: string, userPresets: readonly UserPreset[]): string | null {
  const builtIn = kBuiltInPresets.find(preset => preset.id === id);
  return builtIn ? t(builtIn.nameKey) : userPresets.find(preset => preset.id === id)?.name ?? null;
}

export function validatePresetName(raw: string, userPresets: readonly UserPreset[], exceptId: string | null = null): string | null {
  const name = raw.trim();
  if (name === '') {
    return t('presets.errorEmpty', { max: kMaxPresetNameLength });
  }
  if (name.length > kMaxPresetNameLength) {
    return t('presets.errorLong', { max: kMaxPresetNameLength });
  }
  const lower = name.toLowerCase();
  const reserved = [kCustomPresetId, t('presets.custom'), ...kBuiltInPresets.flatMap(preset => [preset.id, t(preset.nameKey)])];
  const taken = reserved.some(item => item.toLowerCase() === lower)
    || userPresets.some(preset => preset.id !== exceptId && preset.name.toLowerCase() === lower);
  return taken ? t('presets.errorTaken') : null;
}

export function canAddPreset(userPresets: readonly UserPreset[]): boolean {
  return userPresets.length < kMaxUserPresets;
}

export function parseUserPresets(raw: unknown): UserPreset[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const result: UserPreset[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') {
      continue;
    }
    const { id, name, keys } = item as Record<string, unknown>;
    if (typeof id !== 'string' || typeof name !== 'string' || !Array.isArray(keys)) {
      continue;
    }
    const trimmed = name.trim().slice(0, kMaxPresetNameLength);
    if (trimmed === '' || result.some(preset => preset.id === id || preset.name.toLowerCase() === trimmed.toLowerCase())) {
      continue;
    }
    const validKeys = kCalloutKeys.filter(key => keys.includes(key));
    result.push({ id, name: trimmed, keys: validKeys });
    if (result.length === kMaxUserPresets) {
      break;
    }
  }
  return result;
}

export function parseKeyList(raw: unknown): SettingKey[] | null {
  return Array.isArray(raw) ? kCalloutKeys.filter(key => raw.includes(key)) : null;
}

export interface PresetStore {
  presets: UserPreset[];
  customSlot: SettingKey[] | null;
  basedOn: string | null;
}

export const kPresetStorageKey = 'spark.calloutPresets';

export function parsePresetStore(raw: string | null): PresetStore {
  let data: unknown = null;
  try {
    data = raw === null ? null : JSON.parse(raw);
  } catch {
    data = null;
  }
  const record = data && typeof data === 'object' ? data as Record<string, unknown> : {};
  return {
    presets: parseUserPresets(record.presets),
    customSlot: parseKeyList(record.customSlot),
    basedOn: typeof record.basedOn === 'string' ? record.basedOn : null,
  };
}

export function createPresetId(now: number, userPresets: readonly UserPreset[]): string {
  let id = `u${now.toString(36)}`;
  let suffix = 0;
  while (userPresets.some(preset => preset.id === id)) {
    suffix += 1;
    id = `u${now.toString(36)}${suffix}`;
  }
  return id;
}

export function copyName(name: string): string {
  const room = kMaxPresetNameLength - t('presets.copyName', { name: '' }).length;
  return t('presets.copyName', { name: name.slice(0, Math.max(0, room)).trim() }).trim();
}

const kLegacyPresetNames: Readonly<Record<LegacyPresetId, MessageKey>> = {
  minimal: 'presets.legacyMinimal',
  standard: 'presets.legacyStandard',
};

function isLegacyPresetId(value: string | null): value is LegacyPresetId {
  return value !== null && Object.prototype.hasOwnProperty.call(kLegacyPresets, value);
}

export function migrateLegacyPreset(store: PresetStore, settings: SparkSettings, now: number): PresetStore {
  const legacy = store.basedOn;
  if (!isLegacyPresetId(legacy)) {
    return store;
  }
  const keys = kLegacyPresets[legacy];
  if (!sameKeys(keys, settings) || activePresetId(settings, store.presets) !== kCustomPresetId || !canAddPreset(store.presets)) {
    return { ...store, basedOn: null };
  }
  const base = t(kLegacyPresetNames[legacy]);
  let name = base;
  for (let index = 2; validatePresetName(name, store.presets) !== null; index += 1) {
    name = `${base.slice(0, kMaxPresetNameLength - String(index).length - 1)} ${index}`;
  }
  const id = createPresetId(now, store.presets);
  return { ...store, presets: [...store.presets, { id, name, keys: [...keys] }], basedOn: id };
}
