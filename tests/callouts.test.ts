import { describe, expect, it } from 'vitest';
import { kAlerts } from '../src/shared/alerts';
import {
  applyPreset,
  countEnabled,
  kCalloutGroups,
  kCalloutKeys,
  kCalloutNotices,
  noticeFor,
  resetCallouts,
  toggleGroup,
} from '../src/shared/callouts';
import { translate } from '../src/shared/i18n';
import { kLanguages } from '../src/shared/i18n/languages';
import { kDefaultSettings, SparkSettings } from '../src/shared/settings';
import { activePresetId } from '../src/shared/userPresets';

const defaults = (): SparkSettings => ({ ...kDefaultSettings });

function detectedPreset(settings: SparkSettings): string {
  return activePresetId(settings, []);
}

describe('callout notices', () => {
  it('defines a notice entry for every alert', () => {
    expect(Object.keys(kCalloutNotices).sort()).toEqual(Object.keys(kAlerts).sort());
  });

  it('keeps notice text short in every language', () => {
    for (const language of kLanguages) {
      for (const notice of Object.values(kCalloutNotices)) {
        if (notice) {
          const text = translate(language, notice.textKey);
          const extra = notice.category === 'structure' ? 1 : 0;
          expect(text.split(' ').length, `${language} ${notice.textKey}`).toBeLessThanOrEqual((language === 'en' ? 3 : 4) + extra);
          expect(text.length).toBeLessThanOrEqual(28);
        }
      }
    }
  });

  it('ranks objectives above waves and scuttles', () => {
    expect(kCalloutNotices.baronOneMinute?.priority).toBeGreaterThan(kCalloutNotices.scuttleBotSpawn?.priority ?? 0);
    expect(kCalloutNotices.dragonSpawn?.priority).toBeGreaterThan(kCalloutNotices.cannonWave?.priority ?? 0);
  });

  it('returns no notice when notices are off', () => {
    expect(noticeFor('dragonSpawn', { ...defaults(), notices: false })).toBeNull();
  });

  it('returns the notice when notices are on', () => {
    expect(noticeFor('dragonSpawn', { ...defaults(), notices: true })?.text).toBe('Dragon up');
  });

  it('filters non objectives when objectives only is on', () => {
    const settings = { ...defaults(), notices: true, noticeObjectivesOnly: true };
    expect(noticeFor('cannonWave', settings)).toBeNull();
    expect(noticeFor('baronSpawn', settings)).not.toBeNull();
    expect(noticeFor('muted', settings)).not.toBeNull();
  });

  it('never shows a notice for the app ready sound', () => {
    expect(noticeFor('appReady', { ...defaults(), notices: true })).toBeNull();
  });
});

describe('presets', () => {
  it('detects the default settings as everything', () => {
    expect(detectedPreset(defaults())).toBe('everything');
  });

  it('applies lane', () => {
    const settings = applyPreset(defaults(), 'lane');
    expect(countEnabled(settings)).toBe(13);
    expect(settings.cannonWave).toBe(true);
    expect(settings.laneOpponentDeath).toBe(true);
    expect(settings.gankWarning).toBe(true);
    expect(settings.csCheck).toBe(true);
    expect(settings.enemyJunglerRespawn).toBe(false);
    expect(settings.gold).toBe(true);
    expect(settings.dragon).toBe(true);
    expect(settings.redBuff).toBe(false);
    expect(settings.scuttleTop).toBe(false);
    expect(detectedPreset(settings)).toBe('lane');
  });

  it('applies jungle', () => {
    const settings = applyPreset(defaults(), 'jungle');
    expect(countEnabled(settings)).toBe(14);
    expect(settings.redBuff).toBe(true);
    expect(settings.enemyJunglerDeath).toBe(true);
    expect(settings.enemyJunglerRespawn).toBe(true);
    expect(settings.gankWarning).toBe(false);
    expect(settings.csCheck).toBe(false);
    expect(settings.scuttleBot).toBe(true);
    expect(settings.baron).toBe(true);
    expect(settings.cannonWave).toBe(false);
    expect(settings.gold).toBe(true);
    expect(detectedPreset(settings)).toBe('jungle');
  });

  it('applies everything', () => {
    const settings = applyPreset(defaults(), 'everything');
    expect(countEnabled(settings)).toBe(kCalloutKeys.length);
    expect(detectedPreset(settings)).toBe('everything');
  });

  it('reports custom for other mixes', () => {
    expect(detectedPreset({ ...defaults(), scuttleTop: false })).toBe('custom');
  });

  it('leaves non callout settings untouched', () => {
    const settings = applyPreset({ ...defaults(), volume: 40, notices: true }, 'lane');
    expect(settings.volume).toBe(40);
    expect(settings.notices).toBe(true);
  });
});

describe('groups', () => {
  const jungle = kCalloutGroups.find(group => group.id === 'jungle');

  it('covers every callout key once', () => {
    const keys = kCalloutGroups.flatMap(group => group.keys);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.length).toBe(21);
  });

  it('turns a partly enabled group off', () => {
    const settings = toggleGroup({ ...defaults(), redBuff: false }, jungle!);
    expect(countEnabled(settings, jungle!.keys)).toBe(0);
  });

  it('turns a disabled group fully on', () => {
    const off = { ...defaults(), redBuff: false, blueBuff: false, enemyBuffs: false };
    expect(countEnabled(toggleGroup(off, jungle!), jungle!.keys)).toBe(3);
  });

  it('resets callouts and their thresholds only', () => {
    const changed = { ...applyPreset(defaults(), 'lane'), cannonStopMinute: 9, goldThreshold: 500, volume: 10, autoAccept: false };
    const reset = resetCallouts(changed, kDefaultSettings);
    expect(detectedPreset(reset)).toBe('everything');
    expect(reset.cannonStopMinute).toBe(kDefaultSettings.cannonStopMinute);
    expect(reset.goldThreshold).toBe(kDefaultSettings.goldThreshold);
    expect(reset.volume).toBe(10);
    expect(reset.autoAccept).toBe(false);
  });
});
