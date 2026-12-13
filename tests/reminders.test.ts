import { describe, expect, it } from 'vitest';
import { MatchTracker } from '../src/background/match/MatchTracker';
import {
  ReminderTracker,
  acknowledgeActive,
  campSubject,
  kMaxPendingReminders,
  kMaxVoiceReminders,
  kReminderSpecs,
  killEventSubject,
  reminderInterval,
  subjectCamp,
} from '../src/background/match/reminders';
import { TeamfightGate } from '../src/background/match/teamfight';
import { kAlerts } from '../src/shared/alerts';
import { kCalloutNotices } from '../src/shared/callouts';
import { SparkSettings, kDefaultSettings } from '../src/shared/settings';
import { campPayload, eventsPayload, kActivePlayerRaw, kAllPlayersRaw } from './fixtures/gep';

const ackOn = (overrides: Partial<SparkSettings> = {}): SparkSettings => ({ ...kDefaultSettings, acknowledgeMode: true, ...overrides });

describe('acknowledge mode availability', () => {
  it('needs on-screen notices', () => {
    expect(acknowledgeActive(ackOn())).toBe(true);
    expect(acknowledgeActive(ackOn({ notices: false }))).toBe(false);
    expect(acknowledgeActive(ackOn({ voiceOutput: false }))).toBe(true);
    expect(acknowledgeActive(kDefaultSettings)).toBe(false);
  });

  it('only keeps camps and objectives with a gone signal', () => {
    expect(Object.keys(kReminderSpecs).sort()).toEqual([
      'baronSpawn', 'blueSpawn', 'dragonSpawn', 'gold', 'redSpawn', 'riftHeraldSpawn', 'scuttleBotSpawn', 'scuttleTopSpawn', 'voidgrubsSpawn',
    ]);
    for (const transient of ['cannonWave', 'enemyRedSpawn', 'enemyBlueSpawn', 'dragonSlain', 'dragonOneMinute'] as const) {
      expect(reminderInterval(transient, ackOn())).toBe(0);
    }
  });

  it('uses per-type intervals where 0 means a normal notice', () => {
    expect(reminderInterval('dragonSpawn', ackOn())).toBe(45);
    expect(reminderInterval('blueSpawn', ackOn())).toBe(60);
    expect(reminderInterval('scuttleTopSpawn', ackOn({ remindScuttle: 0 }))).toBe(0);
    expect(reminderInterval('dragonSpawn', ackOn({ notices: false }))).toBe(0);
  });

  it('has a voice clip and no new notice for every reminder', () => {
    for (const spec of Object.values(kReminderSpecs)) {
      expect(kAlerts[spec.voice]).toBeDefined();
      expect(kCalloutNotices[spec.voice]).toBeNull();
    }
  });
});

describe('camp subjects', () => {
  it('maps only allied buffs and neutral camps', () => {
    expect(campSubject('Red West', 'ORDER')).toBe('allyRed');
    expect(campSubject('Blue East', 'CHAOS')).toBe('allyBlue');
    expect(campSubject('Red East', 'ORDER')).toBeNull();
    expect(campSubject('Red West', null)).toBeNull();
    expect(campSubject('Dragon', null)).toBe('dragon');
    expect(campSubject('Krug West', 'ORDER')).toBeNull();
    expect(subjectCamp('allyBlue', 'CHAOS')).toBe('Blue East');
    expect(subjectCamp('voidgrubs', null)).toBe('VoidGrubs');
    expect(killEventSubject('HeraldKill')).toBe('riftHerald');
    expect(killEventSubject('ChampionKill')).toBeNull();
  });
});

describe('ReminderTracker', () => {
  it('repeats at the interval until acknowledged', () => {
    const tracker = new ReminderTracker();
    const settings = ackOn();
    expect(tracker.add('dragonSpawn', 3, 300, settings)).toBe(true);
    expect(tracker.due(344, settings)).toEqual([]);
    expect(tracker.due(345, settings).map(item => item.alert)).toEqual(['dragonSpawn']);
    expect(tracker.due(389, settings)).toEqual([]);
    expect(tracker.due(390, settings)).toHaveLength(1);
    const id = tracker.pending[0].id;
    expect(tracker.acknowledge(id)).toBe(true);
    expect(tracker.due(500, settings)).toEqual([]);
    expect(tracker.snapshot()).toEqual([]);
  });

  it('stops speaking after the voice limit but keeps the card', () => {
    const tracker = new ReminderTracker();
    const settings = ackOn();
    tracker.add('blueSpawn', 2, 0, settings);
    let spoken = 0;
    for (let clock = 0; clock <= 3600; clock++) {
      spoken += tracker.due(clock, settings).length;
    }
    expect(spoken).toBe(kMaxVoiceReminders);
    expect(tracker.pending).toHaveLength(1);
  });

  it('does not keep alerts that are off or transient', () => {
    const tracker = new ReminderTracker();
    expect(tracker.add('cannonWave', 1, 90, ackOn())).toBe(false);
    expect(tracker.add('dragonSpawn', 3, 300, ackOn({ remindDragon: 0 }))).toBe(false);
    expect(tracker.add('dragonSpawn', 3, 300, kDefaultSettings)).toBe(false);
    expect(tracker.pending).toHaveLength(0);
  });

  it('resolves cards when the camp is gone and replaces duplicates', () => {
    const tracker = new ReminderTracker();
    const settings = ackOn();
    tracker.add('scuttleTopSpawn', 2, 210, settings);
    tracker.add('scuttleTopSpawn', 2, 400, settings);
    tracker.add('dragonSpawn', 3, 400, settings);
    expect(tracker.pending.map(item => item.subject)).toEqual(['scuttleTop', 'dragon']);
    expect(tracker.resolve(['dragon'])).toBe(true);
    expect(tracker.resolve(['baron'])).toBe(false);
    expect(tracker.snapshot().map(item => item.alert)).toEqual(['scuttleTopSpawn']);
  });

  it('caps pending cards and drops the least important first', () => {
    const tracker = new ReminderTracker();
    const settings = ackOn({ remindBaron: 45 });
    tracker.add('dragonSpawn', 3, 300, settings);
    tracker.add('scuttleBotSpawn', 2, 310, settings);
    tracker.add('redSpawn', 2, 320, settings);
    tracker.add('baronSpawn', 3, 1200, settings);
    tracker.add('riftHeraldSpawn', 3, 1210, settings);
    expect(tracker.pending).toHaveLength(kMaxPendingReminders);
    expect(tracker.pending.map(item => item.alert)).toEqual(['dragonSpawn', 'redSpawn', 'baronSpawn', 'riftHeraldSpawn']);
  });

  it('acknowledges the oldest card first and clears on a new game', () => {
    const tracker = new ReminderTracker();
    const settings = ackOn();
    tracker.add('dragonSpawn', 3, 300, settings);
    tracker.add('blueSpawn', 2, 310, settings);
    expect(tracker.acknowledgeOldest()).toBe(true);
    expect(tracker.pending.map(item => item.alert)).toEqual(['blueSpawn']);
    tracker.due(400, settings);
    tracker.due(10, settings);
    expect(tracker.pending).toHaveLength(0);
    expect(tracker.acknowledgeOldest()).toBe(false);
  });
});

describe('gone signals from game data', () => {
  function tracker(): MatchTracker {
    const match = new MatchTracker(() => kDefaultSettings);
    match.onClock(5);
    match.onActivePlayer(kActivePlayerRaw);
    match.onAllPlayers(kAllPlayersRaw);
    return match;
  }

  it('reports allied buffs and neutral camps taken, never enemy buffs', () => {
    const match = tracker();
    match.onJungleCamps({ a: campPayload('Blue West', true), b: campPayload('Blue East', true), c: campPayload('Scuttle Crab River Bot side', true) });
    expect(match.takeGone()).toEqual([]);
    match.onJungleCamps({ a: campPayload('Blue West', false), b: campPayload('Blue East', false), c: campPayload('Scuttle Crab River Bot side', false) });
    expect(match.takeGone()).toEqual(['allyBlue', 'scuttleBot']);
    expect(match.takeGone()).toEqual([]);
    expect(match.isGone('allyBlue')).toBe(true);
    expect(match.isGone('dragon')).toBe(false);
  });

  it('reports camps taken without vision so their reminders clear', () => {
    const match = tracker();
    match.onJungleCamps({ a: campPayload('Red West', true), b: campPayload('Scuttle Crab River Top side', true), c: campPayload('Scuttle Crab River Bot side', true) });
    match.onJungleCamps({ a: campPayload('Red West', false, '0', false), b: campPayload('Scuttle Crab River Top side', false, '0', false), c: campPayload('Scuttle Crab River Bot side', false, '0', false) });
    expect(match.takeGone()).toEqual(['allyRed', 'scuttleTop', 'scuttleBot']);
    expect(match.isGone('scuttleBot')).toBe(true);
  });

  it('reports kills from live events and grubs gone when Herald spawns', () => {
    const match = tracker();
    match.onClock(900);
    match.onLiveEvents(eventsPayload([{ EventID: 1, EventName: 'DragonKill', EventTime: 899, DragonType: 'Fire', KillerName: 'Akali' }]));
    match.onJungleCamps({ h: campPayload('Rift Herald', true) });
    expect(match.takeGone()).toEqual(['dragon', 'voidgrubs']);
  });
});

describe('teamfight hold for reminders', () => {
  it('holds while fighting and only when enabled', () => {
    const gate = new TeamfightGate();
    gate.markCombat(100);
    expect(gate.isHolding(105, true)).toBe(true);
    expect(gate.isHolding(105, false)).toBe(false);
    expect(gate.isHolding(111, true)).toBe(false);
  });
});
