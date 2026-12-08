import { kCalloutKeys, kPresets, PresetId } from './callouts';
import type { SettingKey, SettingValue, SparkSettings } from './settings';

export interface UserPreset {
  id: string;
  name: string;
  keys: SettingKey[];
}

export interface BuiltInPreset {
  id: PresetId;
  name: string;
  hint: string;
}

export const kBuiltInPresets: readonly BuiltInPreset[] = [
  { id: 'minimal', name: 'Minimal', hint: 'Dragon and Baron' },
  { id: 'standard', name: 'Standard', hint: 'Recommended' },
  { id: 'everything', name: 'Everything', hint: 'All callouts' },
];

export const kMaxUserPresets = 10;
export const kMaxPresetNameLength = 24;
export const kCustomPresetId = 'custom';

export function enabledCalloutKeys(settings: SparkSettings): SettingKey[] {
  return kCalloutKeys.filter(key => settings[key] === true);
}

export function withCalloutKeys(settings: SparkSettings, keys: readonly SettingKey[]): SparkSettings {
  const next = { ...settings } as Record<SettingKey, SettingValue>;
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
  return kBuiltInPresets.find(preset => preset.id === id)?.name ?? userPresets.find(preset => preset.id === id)?.name ?? null;
}

export function validatePresetName(raw: string, userPresets: readonly UserPreset[], exceptId: string | null = null): string | null {
  const name = raw.trim();
  if (name === '') {
    return `Type a name, up to ${kMaxPresetNameLength} characters.`;
  }
  if (name.length > kMaxPresetNameLength) {
    return `Use at most ${kMaxPresetNameLength} characters.`;
  }
  const lower = name.toLowerCase();
  const taken = kBuiltInPresets.some(preset => preset.name.toLowerCase() === lower)
    || lower === kCustomPresetId
    || userPresets.some(preset => preset.id !== exceptId && preset.name.toLowerCase() === lower);
  return taken ? 'That name is already used.' : null;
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
  return `${name.slice(0, kMaxPresetNameLength - 5).trim()} copy`;
}
