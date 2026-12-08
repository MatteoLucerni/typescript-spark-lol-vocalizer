import { describe, expect, it } from 'vitest';
import { applyPreset, kCalloutKeys, kLegacyPresets } from '../src/shared/callouts';
import { kDefaultSettings, SparkSettings } from '../src/shared/settings';
import {
  UserPreset,
  activePresetId,
  canAddPreset,
  copyName,
  createPresetId,
  enabledCalloutKeys,
  kCustomPresetId,
  kMaxUserPresets,
  migrateLegacyPreset,
  parsePresetStore,
  parseUserPresets,
  presetName,
  validatePresetName,
  withCalloutKeys,
} from '../src/shared/userPresets';

const defaults = (): SparkSettings => ({ ...kDefaultSettings });
const ranked: UserPreset = { id: 'u1', name: 'Ranked solo', keys: ['dragon', 'baron', 'gold'] };

describe('withCalloutKeys', () => {
  it('turns on only the given callouts and keeps other settings', () => {
    const settings = withCalloutKeys({ ...defaults(), volume: 40, goldThreshold: 500 }, ['dragon', 'gold']);
    expect(enabledCalloutKeys(settings)).toEqual(kCalloutKeys.filter(key => key === 'dragon' || key === 'gold'));
    expect(settings.volume).toBe(40);
    expect(settings.goldThreshold).toBe(500);
  });
});

describe('activePresetId', () => {
  it('prefers a built-in preset', () => {
    expect(activePresetId(applyPreset(defaults(), 'jungle'), [ranked])).toBe('jungle');
  });

  it('finds a matching user preset', () => {
    expect(activePresetId(withCalloutKeys(defaults(), ranked.keys), [ranked])).toBe('u1');
  });

  it('falls back to custom', () => {
    expect(activePresetId(withCalloutKeys(defaults(), ['gold']), [ranked])).toBe(kCustomPresetId);
  });
});

describe('presetName', () => {
  it('names built-in and user presets', () => {
    expect(presetName('lane', [])).toBe('Lane');
    expect(presetName('u1', [ranked])).toBe('Ranked solo');
    expect(presetName('missing', [ranked])).toBeNull();
  });
});

describe('validatePresetName', () => {
  it('rejects empty and long names', () => {
    expect(validatePresetName('   ', [])).toMatch(/Type a name/);
    expect(validatePresetName('x'.repeat(25), [])).toMatch(/at most 24/);
  });

  it('rejects taken names ignoring case', () => {
    expect(validatePresetName('jungle', [])).toMatch(/already used/);
    expect(validatePresetName('Custom', [])).toMatch(/already used/);
    expect(validatePresetName(' ranked SOLO ', [ranked])).toMatch(/already used/);
  });

  it('allows keeping the same name on rename', () => {
    expect(validatePresetName('Ranked solo', [ranked], 'u1')).toBeNull();
    expect(validatePresetName('ARAM', [ranked])).toBeNull();
  });
});

describe('preset limits and ids', () => {
  it('caps the number of user presets', () => {
    const many = Array.from({ length: kMaxUserPresets }, (_, i) => ({ id: `u${i}`, name: `P${i}`, keys: [] }));
    expect(canAddPreset(many.slice(1))).toBe(true);
    expect(canAddPreset(many)).toBe(false);
  });

  it('creates unique ids', () => {
    const first = createPresetId(1000, []);
    expect(createPresetId(1000, [{ id: first, name: 'A', keys: [] }])).not.toBe(first);
  });

  it('builds copy names within the length limit', () => {
    expect(copyName('Minimal')).toBe('Minimal copy');
    expect(copyName('x'.repeat(24)).length).toBeLessThanOrEqual(24);
  });
});

describe('parseUserPresets', () => {
  it('drops invalid entries, duplicates and unknown keys', () => {
    const parsed = parseUserPresets([
      ranked,
      { id: 'u1', name: 'Other', keys: [] },
      { id: 'u2', name: 'RANKED SOLO', keys: [] },
      { id: 'u3', name: '  ', keys: [] },
      { id: 'u4', name: 'Flex', keys: ['dragon', 'volume', 'nope'] },
      null,
      'text',
    ]);
    expect(parsed).toEqual([ranked, { id: 'u4', name: 'Flex', keys: ['dragon'] }]);
  });

  it('caps the list', () => {
    const many = Array.from({ length: kMaxUserPresets + 3 }, (_, i) => ({ id: `u${i}`, name: `P${i}`, keys: [] }));
    expect(parseUserPresets(many)).toHaveLength(kMaxUserPresets);
    expect(parseUserPresets({})).toEqual([]);
  });
});

describe('parsePresetStore', () => {
  it('reads a stored value', () => {
    const raw = JSON.stringify({ presets: [ranked], customSlot: ['gold', 'bad'], basedOn: 'u1' });
    expect(parsePresetStore(raw)).toEqual({ presets: [ranked], customSlot: ['gold'], basedOn: 'u1' });
  });

  it('survives missing or broken data', () => {
    const empty = { presets: [], customSlot: null, basedOn: null };
    expect(parsePresetStore(null)).toEqual(empty);
    expect(parsePresetStore('{oops')).toEqual(empty);
    expect(parsePresetStore('42')).toEqual(empty);
  });
});

describe('migrateLegacyPreset', () => {
  const store = (basedOn: string | null, presets: UserPreset[] = []) => ({ presets, customSlot: null, basedOn });

  it('keeps a removed built-in preset as a user preset', () => {
    const settings = withCalloutKeys(defaults(), kLegacyPresets.standard);
    const next = migrateLegacyPreset(store('standard'), settings, 1000);
    expect(next.presets).toHaveLength(1);
    expect(next.presets[0].name).toBe('Standard');
    expect(next.presets[0].keys).toEqual([...kLegacyPresets.standard]);
    expect(next.basedOn).toBe(next.presets[0].id);
    expect(activePresetId(settings, next.presets)).toBe(next.presets[0].id);
  });

  it('picks a free name when the old name is taken', () => {
    const settings = withCalloutKeys(defaults(), kLegacyPresets.minimal);
    const next = migrateLegacyPreset(store('minimal', [ranked, { id: 'u2', name: 'Minimal', keys: ['gold'] }]), settings, 1000);
    expect(next.presets.map(preset => preset.name)).toEqual(['Ranked solo', 'Minimal', 'Minimal 2']);
  });

  it('only drops the old reference when the callouts changed since', () => {
    const next = migrateLegacyPreset(store('minimal'), withCalloutKeys(defaults(), ['gold']), 1000);
    expect(next).toEqual(store(null));
  });

  it('leaves other stores alone', () => {
    const current = store('lane');
    expect(migrateLegacyPreset(current, defaults(), 1000)).toBe(current);
  });
});
