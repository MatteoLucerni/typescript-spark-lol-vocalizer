import { describe, expect, it } from 'vitest';
import { clampSetting, isSettingKey, kDefaultSettings, kMaxFavorites, normalizeSettings } from '../src/shared/settings';

describe('normalizeSettings', () => {
  it('returns defaults for invalid input', () => {
    expect(normalizeSettings(null)).toEqual(kDefaultSettings);
    expect(normalizeSettings('nope')).toEqual(kDefaultSettings);
  });

  it('migrates the legacy file format', () => {
    const legacy = { redBuff: false, blueBuff: true, scuttleBot: true, scuttleTop: false, cannonWave: true, volume: '35' };
    const settings = normalizeSettings(legacy);
    expect(settings.redBuff).toBe(false);
    expect(settings.scuttleTop).toBe(false);
    expect(settings.volume).toBe(35);
    expect(settings.baron).toBe(kDefaultSettings.baron);
  });

  it('ignores values with the wrong type', () => {
    const settings = normalizeSettings({ dragon: 'false', goldThreshold: 'abc', volume: '' });
    expect(settings.dragon).toBe(true);
    expect(settings.goldThreshold).toBe(kDefaultSettings.goldThreshold);
    expect(settings.volume).toBe(kDefaultSettings.volume);
  });

  it('clamps numeric values to their range', () => {
    const settings = normalizeSettings({ cannonStopMinute: 500, autoAcceptDelay: -3, volume: 42.6 });
    expect(settings.cannonStopMinute).toBe(60);
    expect(settings.autoAcceptDelay).toBe(0);
    expect(settings.volume).toBe(43);
  });

  it('keeps the Baron reminder off by default', () => {
    expect(kDefaultSettings.remindBaron).toBe(0);
  });

  it('drops unknown keys', () => {
    expect(normalizeSettings({ unknown: true })).not.toHaveProperty('unknown');
  });
});

describe('setting helpers', () => {
  it('recognizes setting keys', () => {
    expect(isSettingKey('gold')).toBe(true);
    expect(isSettingKey('toString')).toBe(false);
  });

  it('clamps by key', () => {
    expect(clampSetting('goldThreshold', 50)).toBe(100);
    expect(clampSetting('goldThreshold', 2500)).toBe(2500);
  });
});

describe('champion favorites', () => {
  it('keeps valid unique ids in order, up to the maximum', () => {
    const settings = normalizeSettings({ banFavorites: [157, 157, 'x', -1, 2.5, 103, 1, 2, 3, 4, 5], pickFavorites: 'nope' });
    expect(settings.banFavorites).toEqual([157, 103, 1, 2, 3].slice(0, kMaxFavorites));
    expect(settings.pickFavorites).toEqual([]);
  });

  it('never shares the default arrays', () => {
    const settings = normalizeSettings(null);
    settings.banFavorites.push(1);
    expect(kDefaultSettings.banFavorites).toEqual([]);
  });
});
