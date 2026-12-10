import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AlertKey } from '../src/shared/alerts';
import { AlertDispatcher, kMergeWindowMs } from '../src/background/services/AlertDispatcher';
import { kAlerts, kMergedAlerts, mergedAlertFor, mergedParts } from '../src/shared/alerts';
import { kCalloutNotices } from '../src/shared/callouts';
import { kDefaultSettings, SparkSettings } from '../src/shared/settings';

const sent: { target: string; id: string; content: { key?: AlertKey; text?: string; voice?: boolean } }[] = [];

vi.mock('../src/shared/messages', () => ({
  sendMessage: (target: string, id: string, content: { key?: AlertKey; text?: string; voice?: boolean }) => sent.push({ target, id, content }),
}));

const callouts = (): AlertKey[] => sent.filter(item => item.id === 'callout').map(item => item.content.key as AlertKey);
const spoken = (): AlertKey[] => sent.filter(item => item.id === 'callout' && item.content.voice).map(item => item.content.key as AlertKey);
const notices = (): string[] => sent.filter(item => item.id === 'show_notice').map(item => item.content.text as string);

function dispatcher(settings: Partial<SparkSettings> = {}, keep: (alert: AlertKey) => boolean = () => false) {
  return new AlertDispatcher(() => ({ ...kDefaultSettings, ...settings }), () => 210, alert => keep(alert));
}

beforeEach(() => {
  sent.length = 0;
  vi.useFakeTimers();
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('merged alerts table', () => {
  it('maps every pair to a merged alert with its own sound', () => {
    for (const entry of kMergedAlerts) {
      expect(kAlerts[entry.merged]).toBeDefined();
      expect(mergedParts(entry.merged)).toEqual(entry.parts);
      for (const part of entry.parts) {
        expect(mergedAlertFor(part)).toBe(entry);
      }
    }
  });

  it('gives every merged spawn a notice and every merged reminder none', () => {
    expect(kCalloutNotices.scuttleBothSpawn?.textKey).toBe('notice.scuttleBoth');
    expect(kCalloutNotices.buffsSpawn?.textKey).toBe('notice.buffsBoth');
    expect(kCalloutNotices.enemyBuffsSpawn?.textKey).toBe('notice.enemyBuffsBoth');
    expect(kCalloutNotices.scuttleBothStillUp).toBeNull();
    expect(kCalloutNotices.buffsStillUp).toBeNull();
  });
});

describe('AlertDispatcher merging', () => {
  it('plays alerts that never merge at once', () => {
    dispatcher().play(['dragonSpawn', 'cannonWave']);
    expect(callouts()).toEqual(['dragonSpawn', 'cannonWave']);
  });

  it('merges both scuttles from separate updates into one callout without waiting', () => {
    const alerts = dispatcher();
    alerts.play(['scuttleTopSpawn']);
    expect(callouts()).toEqual([]);
    vi.advanceTimersByTime(200);
    alerts.play(['scuttleBotSpawn']);
    expect(callouts()).toEqual(['scuttleBothSpawn']);
    expect(notices()).toEqual(['Both Scuttles up']);
    vi.advanceTimersByTime(kMergeWindowMs * 2);
    expect(callouts()).toEqual(['scuttleBothSpawn']);
  });

  it('merges a pair given in one call', () => {
    dispatcher().play(['enemyBlueSpawn', 'enemyRedSpawn']);
    expect(callouts()).toEqual(['enemyBuffsSpawn']);
  });

  it('plays a lone part once the window ends', () => {
    const alerts = dispatcher();
    alerts.play(['redSpawn']);
    vi.advanceTimersByTime(kMergeWindowMs - 1);
    expect(callouts()).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(callouts()).toEqual(['redSpawn']);
  });

  it('does not merge ally and enemy buffs', () => {
    const alerts = dispatcher();
    alerts.play(['redSpawn', 'enemyBlueSpawn']);
    vi.advanceTimersByTime(kMergeWindowMs);
    expect(callouts().sort()).toEqual(['enemyBlueSpawn', 'redSpawn']);
  });

  it('does not merge with a partner that arrives after the window', () => {
    const alerts = dispatcher();
    alerts.play(['scuttleTopSpawn']);
    vi.advanceTimersByTime(kMergeWindowMs);
    alerts.play(['scuttleBotSpawn']);
    vi.advanceTimersByTime(kMergeWindowMs);
    expect(callouts()).toEqual(['scuttleTopSpawn', 'scuttleBotSpawn']);
  });

  it('ignores a repeated part while it waits', () => {
    const alerts = dispatcher();
    alerts.play(['blueSpawn']);
    alerts.play(['blueSpawn']);
    vi.advanceTimersByTime(kMergeWindowMs);
    expect(callouts()).toEqual(['blueSpawn']);
  });

  it('merges reminders due together', () => {
    dispatcher().play(['scuttleBotStillUp', 'scuttleTopStillUp', 'dragonStillUp']);
    expect(callouts()).toEqual(['scuttleBothStillUp', 'dragonStillUp']);
  });

  it('drops waiting alerts on reset', () => {
    const alerts = dispatcher();
    alerts.play(['scuttleTopSpawn']);
    alerts.reset();
    vi.advanceTimersByTime(kMergeWindowMs);
    expect(callouts()).toEqual([]);
  });

  it('stays silent when muted before the window ends', () => {
    const alerts = dispatcher();
    alerts.play(['scuttleTopSpawn']);
    alerts.toggleMute();
    vi.advanceTimersByTime(kMergeWindowMs);
    expect(callouts()).toEqual(['muted']);
  });
});

describe('AlertDispatcher notices for merged alerts', () => {
  it('keeps one pending notice per camp when acknowledge mode keeps both', () => {
    const kept: AlertKey[] = [];
    dispatcher({}, alert => {
      kept.push(alert);
      return true;
    }).play(['redSpawn', 'blueSpawn']);
    expect(kept).toEqual(['redSpawn', 'blueSpawn']);
    expect(notices()).toEqual([]);
  });

  it('shows the single notice of a part that is not kept', () => {
    dispatcher({}, alert => alert === 'scuttleTopSpawn').play(['scuttleTopSpawn', 'scuttleBotSpawn']);
    expect(notices()).toEqual(['Scuttle Bot up']);
  });

  it('shows no notice when only objectives are shown', () => {
    dispatcher({ noticeObjectivesOnly: true }).play(['scuttleTopSpawn', 'scuttleBotSpawn']);
    expect(callouts()).toEqual(['scuttleBothSpawn']);
    expect(notices()).toEqual([]);
  });
});

describe('AlertDispatcher camp summary', () => {
  it('speaks one summary for three or more camps released together and keeps the details', () => {
    dispatcher().play(['cannonWave', 'redSpawn', 'scuttleTopSpawn', 'blueSpawn', 'gold']);
    expect(spoken()).toEqual(['campsSpawn', 'cannonWave', 'gold']);
    expect(callouts()).toEqual(['campsSpawn', 'buffsSpawn', 'scuttleTopSpawn', 'cannonWave', 'gold']);
    expect(notices()).toEqual(['Both Buffs up', 'Scuttle Top up', 'Cannon wave', 'Gold ready']);
  });

  it('counts a camp still waiting for its pair', () => {
    const alerts = dispatcher();
    alerts.play(['scuttleTopSpawn']);
    alerts.play(['enemyRedSpawn', 'redSpawn']);
    vi.advanceTimersByTime(kMergeWindowMs);
    expect(spoken()).toEqual(['campsSpawn']);
  });

  it('keeps pairs for two camps', () => {
    dispatcher().play(['redSpawn', 'blueSpawn']);
    expect(spoken()).toEqual(['buffsSpawn']);
  });

  it('stays silent when muted', () => {
    const alerts = dispatcher();
    alerts.toggleMute();
    alerts.play(['redSpawn', 'blueSpawn', 'scuttleTopSpawn']);
    expect(callouts()).toEqual(['muted']);
  });
});
