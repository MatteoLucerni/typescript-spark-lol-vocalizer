import { afterEach, describe, expect, it, vi } from 'vitest';
import { lanePositionOf, laneOfRole, findTeam, parsePlayers } from '../src/background/match/players';
import { campSubject } from '../src/background/match/reminders';
import { hasExactCallouts, withCalloutKeys } from '../src/shared/callouts';
import { joinBinding } from '../src/shared/hotkeys';
import { isRecord, parseJson } from '../src/shared/json';
import { kDefaultSettings } from '../src/shared/settings';
import { waitAtMost } from '../src/shared/time';

describe('json helpers', () => {
  it('parses strings and passes other values through', () => {
    expect(parseJson<{ a: number }>('{"a":1}')).toEqual({ a: 1 });
    expect(parseJson('not json')).toBeNull();
    expect(parseJson({ b: 2 })).toEqual({ b: 2 });
    expect(parseJson(undefined)).toBeNull();
  });

  it('accepts only plain objects as records', () => {
    expect(isRecord({})).toBe(true);
    expect(isRecord([])).toBe(false);
    expect(isRecord(null)).toBe(false);
    expect(isRecord('x')).toBe(false);
  });
});

describe('waitAtMost', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('resolves when the promise settles first', async () => {
    await expect(waitAtMost(Promise.resolve('done'), 1000)).resolves.toBeUndefined();
  });

  it('resolves after the timeout when the promise never settles', async () => {
    vi.useFakeTimers();
    let finished = false;
    void waitAtMost(new Promise(() => undefined), 500).then(() => {
      finished = true;
    });
    await vi.advanceTimersByTimeAsync(499);
    expect(finished).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(finished).toBe(true);
  });
});

describe('joinBinding', () => {
  it('orders modifiers as Ctrl, Alt, Shift', () => {
    expect(joinBinding({ ctrl: true, alt: true, shift: true }, 'M')).toBe('Ctrl+Alt+Shift+M');
    expect(joinBinding({ ctrl: false, alt: false, shift: true }, 'F2')).toBe('Shift+F2');
  });
});

describe('hasExactCallouts', () => {
  it('matches only the exact set of enabled callouts', () => {
    const settings = withCalloutKeys({ ...kDefaultSettings }, ['dragon', 'gold']);
    expect(hasExactCallouts(settings, ['gold', 'dragon'])).toBe(true);
    expect(hasExactCallouts(settings, ['dragon'])).toBe(false);
    expect(hasExactCallouts(settings, ['dragon', 'gold', 'baron'])).toBe(false);
  });
});

describe('player lanes', () => {
  it('reads lane positions from players and roles', () => {
    expect(lanePositionOf({ position: 'middle' })).toBe('MIDDLE');
    expect(lanePositionOf({ position: 'JUNGLE' })).toBeNull();
    expect(lanePositionOf(null)).toBeNull();
    expect(laneOfRole('UTILITY')).toBe('UTILITY');
    expect(laneOfRole('JUNGLE')).toBeNull();
    expect(laneOfRole(null)).toBeNull();
  });

  it('finds the team of a named player', () => {
    const players = parsePlayers([{ riotIdGameName: 'Ahri', team: 'CHAOS' }, { riotId: 'Garen#EUW', team: 'NEUTRAL' }]);
    expect(findTeam('Ahri', players)).toBe('CHAOS');
    expect(findTeam('Garen#EUW', players)).toBeNull();
    expect(findTeam('Nobody', players)).toBeNull();
  });
});

describe('campSubject', () => {
  it('maps only allied buff camps to reminder subjects', () => {
    expect(campSubject('Red West', 'ORDER')).toBe('allyRed');
    expect(campSubject('Blue East', 'CHAOS')).toBe('allyBlue');
    expect(campSubject('Red East', 'ORDER')).toBeNull();
    expect(campSubject('Blue West', null)).toBeNull();
    expect(campSubject('Dragon', 'ORDER')).toBe('dragon');
  });
});
