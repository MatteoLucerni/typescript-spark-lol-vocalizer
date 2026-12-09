import { describe, expect, it } from 'vitest';
import type { AlertKey } from '../src/shared/alerts';
import { isQuietedLate, kQuietedLateSubjects } from '../src/background/match/lateGame';

describe('late game quiet', () => {
  it('keeps objectives and system callouts', () => {
    const kept: AlertKey[] = ['dragonSpawn', 'dragonSlain', 'dragonOneMinute', 'baronSpawn', 'baronOneMinute', 'riftHeraldSpawn', 'voidgrubsSpawn', 'dragonStillUp', 'baronStillUp', 'muted', 'unmuted', 'appReady'];
    expect(kept.filter(isQuietedLate)).toEqual([]);
  });

  it('silences camps, scuttles, waves, gold and their reminders', () => {
    const quieted: AlertKey[] = ['redSpawn', 'enemyRedSpawn', 'blueSpawn', 'enemyBlueSpawn', 'scuttleBotSpawn', 'scuttleTopSpawn', 'cannonWave', 'gold', 'redStillUp', 'scuttleTopStillUp', 'goldStillUp'];
    expect(quieted.every(isQuietedLate)).toBe(true);
    expect([...kQuietedLateSubjects].sort()).toEqual(['allyBlue', 'allyRed', 'gold', 'scuttleBot', 'scuttleTop']);
  });
});
