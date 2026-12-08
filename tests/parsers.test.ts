import { describe, expect, it } from 'vitest';
import { GoldTracker, parseGold } from '../src/background/match/gold';
import { LiveEventDeduper, parseLiveEvents } from '../src/background/match/liveEvents';
import { findTeam, parseActivePlayerId, parsePlayers } from '../src/background/match/players';
import { lcuAuthHeader, parseLcuCredentials } from '../src/background/services/lcu';
import { kActivePlayerRaw, kAllPlayersRaw, eventsPayload } from './fixtures/gep';

describe('players', () => {
  it('finds the active player team from real GEP data', () => {
    const id = parseActivePlayerId(kActivePlayerRaw);
    expect(id).toBe('TeoHcs#EUW');
    expect(findTeam(id, parsePlayers(kAllPlayersRaw))).toBe('ORDER');
  });

  it('matches bots by summoner name for kill events', () => {
    expect(findTeam('Akali Bot', parsePlayers(kAllPlayersRaw))).toBe('CHAOS');
  });

  it('handles bad input', () => {
    expect(parsePlayers('oops')).toEqual([]);
    expect(findTeam(null, [])).toBeNull();
    expect(parseActivePlayerId('{}')).toBeNull();
  });
});

describe('live events', () => {
  it('parses the stringified Events wrapper', () => {
    const events = parseLiveEvents(eventsPayload([{ EventID: 1, EventName: 'MinionsSpawning', EventTime: 30 }]));
    expect(events.map(e => e.EventName)).toEqual(['GameStart', 'MinionsSpawning']);
  });

  it('accepts plain arrays and rejects garbage', () => {
    expect(parseLiveEvents([{ EventID: 1 }])).toHaveLength(1);
    expect(parseLiveEvents('nope')).toEqual([]);
  });

  it('returns each event only once', () => {
    const deduper = new LiveEventDeduper();
    const first = parseLiveEvents(eventsPayload([]));
    expect(deduper.takeNew(first)).toHaveLength(1);
    const second = parseLiveEvents(eventsPayload([{ EventID: 1, EventName: 'DragonKill', EventTime: 329 }]));
    expect(deduper.takeNew(second).map(e => e.EventID)).toEqual([1]);
  });
});

describe('gold', () => {
  it('parses plain numbers and documented JSON', () => {
    expect(parseGold('1559')).toBe(1559);
    expect(parseGold(JSON.stringify({ gold: 800, total_gold: 900 }))).toBe(800);
    expect(parseGold('')).toBeNull();
  });

  it('alerts once per threshold crossing', () => {
    const tracker = new GoldTracker();
    expect(tracker.update(1500, 2000)).toBe(false);
    expect(tracker.update(2100, 2000)).toBe(true);
    expect(tracker.update(2300, 2000)).toBe(false);
    expect(tracker.update(400, 2000)).toBe(false);
    expect(tracker.update(2000, 2000)).toBe(true);
  });
});

describe('lcu', () => {
  it('extracts credentials from the client command line', () => {
    const commandLine = '"LeagueClientUx.exe" "--remoting-auth-token=AbC_12-x" "--app-port=51234" "--locale=it_IT"';
    expect(parseLcuCredentials(commandLine)).toEqual({ port: '51234', token: 'AbC_12-x' });
    expect(parseLcuCredentials('"LeagueClientUx.exe"')).toBeNull();
  });

  it('builds the basic auth header', () => {
    expect(lcuAuthHeader('token')).toBe(`Basic ${btoa('riot:token')}`);
  });
});
