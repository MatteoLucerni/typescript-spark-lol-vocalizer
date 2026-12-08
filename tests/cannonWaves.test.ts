import { describe, expect, it } from 'vitest';
import { CannonWaveTracker, kSiegeWaveTimes } from '../src/background/match/cannonWaves';

const at = (m: number, s: number) => m * 60 + s;

describe('siege wave schedule (patch 26.1)', () => {
  it('starts at 1:30 and repeats every 3 waves until 14:00', () => {
    expect(kSiegeWaveTimes.slice(0, 3)).toEqual([at(1, 30), at(3, 0), at(4, 30)]);
    expect(kSiegeWaveTimes).toContain(at(13, 30));
    expect(kSiegeWaveTimes).not.toContain(at(14, 0));
  });

  it('follows the wiki sequence after 14:00 and 25:00', () => {
    expect(kSiegeWaveTimes).toEqual(expect.arrayContaining([at(14, 25), at(15, 15), at(24, 25), at(25, 15), at(25, 40)]));
    expect(kSiegeWaveTimes).not.toContain(at(24, 50));
  });

  it('switches to 20 second waves after 30:00', () => {
    expect(kSiegeWaveTimes).toEqual(expect.arrayContaining([at(29, 50), at(30, 10), at(30, 30)]));
  });
});

describe('CannonWaveTracker', () => {
  it('alerts once per siege wave', () => {
    const tracker = new CannonWaveTracker();
    const alerts: number[] = [];
    for (let clock = 0; clock <= at(5, 0); clock++) {
      if (tracker.tick(clock, 1200)) {
        alerts.push(clock);
      }
    }
    expect(alerts).toEqual([at(1, 30), at(3, 0), at(4, 30)]);
  });

  it('does not replay old waves when joining mid game', () => {
    const tracker = new CannonWaveTracker();
    expect(tracker.tick(at(10, 0), 1200)).toBe(false);
    expect(tracker.tick(at(10, 30), 1200)).toBe(true);
  });

  it('respects the stop time', () => {
    const tracker = new CannonWaveTracker();
    tracker.tick(at(19, 0), 1200);
    expect(tracker.tick(at(19, 25), 1200)).toBe(true);
    expect(tracker.tick(at(20, 15), 1200)).toBe(false);
    expect(tracker.next(at(19, 30), 1200)).toBeNull();
    expect(tracker.next(at(7, 0), 1200)).toBe(at(7, 30));
  });
});
