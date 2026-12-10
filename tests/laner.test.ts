import { describe, expect, it } from 'vitest';
import { MatchTracker } from '../src/background/match/MatchTracker';
import { deathAlertFor } from '../src/background/match/deaths';
import { CsTracker, GankWarning, UltimateTracker, csCheckMinutes, parseAbilitySlot } from '../src/background/match/laning';
import { PlayerInfo } from '../src/background/match/players';
import { laneOfPosition, parseStructure, structureAlert } from '../src/background/match/structures';
import { noticeFor } from '../src/shared/callouts';
import { setLanguage } from '../src/shared/i18n';
import { SparkSettings, kDefaultSettings } from '../src/shared/settings';
import { eventsPayload } from './fixtures/gep';

const smite = { summonerSpellOne: { rawDisplayName: 'GeneratedTip_SummonerSpell_SummonerSmite_DisplayName' } };

function player(name: string, team: 'ORDER' | 'CHAOS', position: string, extra: Partial<PlayerInfo> = {}): PlayerInfo {
  return { riotId: `${name}#EUW`, riotIdGameName: name, summonerName: `${name}#EUW`, team, position, ...extra };
}

function lobby(overrides: Record<string, Partial<PlayerInfo>> = {}): PlayerInfo[] {
  const base = [
    player('Me', 'ORDER', 'MIDDLE'),
    player('AllyJg', 'ORDER', 'JUNGLE'),
    player('AllyTop', 'ORDER', 'TOP'),
    player('EnemyMid', 'CHAOS', 'MIDDLE'),
    player('EnemyJg', 'CHAOS', 'JUNGLE'),
    player('EnemyTop', 'CHAOS', 'TOP'),
  ];
  return base.map(p => ({ ...p, ...(overrides[p.riotIdGameName ?? ''] ?? {}) }));
}

function tracker(settings: Partial<SparkSettings> = {}): { match: MatchTracker; settings: SparkSettings } {
  const all = { ...kDefaultSettings, ...settings };
  const match = new MatchTracker(() => all);
  match.onActivePlayer(JSON.stringify({ riotId: 'Me#EUW', level: 3 }));
  match.onAllPlayers(JSON.stringify(lobby()));
  return { match, settings: all };
}

let eventId = 0;
function kill(match: MatchTracker, victim: string, time: number): string[] {
  eventId += 1;
  return match.onLiveEvents(eventsPayload([{ EventID: eventId, EventName: 'ChampionKill', EventTime: time, VictimName: victim, KillerName: 'Me' }]));
}

describe('key deaths', () => {
  const players = lobby();
  const me = players[0];

  it('classifies the enemy jungler, the lane opponent and our jungler', () => {
    expect(deathAlertFor(players[4], me, 'ORDER')).toBe('enemyJunglerDead');
    expect(deathAlertFor(players[3], me, 'ORDER')).toBe('laneOpponentDead');
    expect(deathAlertFor(players[1], me, 'ORDER')).toBe('allyJunglerDead');
    expect(deathAlertFor(players[5], me, 'ORDER')).toBeNull();
    expect(deathAlertFor(players[2], me, 'ORDER')).toBeNull();
    expect(deathAlertFor(me, me, 'ORDER')).toBeNull();
  });

  it('finds junglers by Smite when the position is unknown', () => {
    const enemy = player('Blind', 'CHAOS', '', { summonerSpells: smite });
    expect(deathAlertFor(enemy, player('Me', 'ORDER', ''), 'ORDER')).toBe('enemyJunglerDead');
  });

  it('skips our jungler death when you are the jungler', () => {
    expect(deathAlertFor(players[1], player('Me', 'ORDER', 'JUNGLE'), 'ORDER')).toBeNull();
  });

  it('announces a death with the respawn time once League reports it', () => {
    const { match } = tracker();
    match.onClock(600);
    expect(kill(match, 'EnemyJg', 600)).toEqual([]);
    expect(match.onAllPlayers(JSON.stringify(lobby({ EnemyJg: { isDead: true, respawnTimer: 24.6 } })))).toEqual(['enemyJunglerDead']);
    expect(match.takeDetails()).toEqual({ enemyJunglerDead: { seconds: 25 } });
  });

  it('announces right away when the respawn time is already known', () => {
    const { match } = tracker();
    match.onAllPlayers(JSON.stringify(lobby({ EnemyMid: { isDead: true, respawnTimer: 12 } })));
    match.onClock(300);
    expect(kill(match, 'EnemyMid', 300)).toEqual(['laneOpponentDead']);
    expect(match.takeDetails()).toEqual({ laneOpponentDead: { seconds: 12 } });
  });

  it('announces without seconds when the respawn time never arrives', () => {
    const { match } = tracker();
    match.onClock(400);
    kill(match, 'AllyJg', 400);
    expect(match.onClock(401)).toEqual([]);
    expect(match.onClock(402)).toEqual(['allyJunglerDead']);
    expect(match.takeDetails()).toEqual({});
  });

  it('warns before the enemy jungler respawns', () => {
    const { match } = tracker();
    match.onClock(600);
    kill(match, 'EnemyJg', 600);
    match.onAllPlayers(JSON.stringify(lobby({ EnemyJg: { isDead: true, respawnTimer: 30 } })));
    expect(match.onClock(619)).toEqual([]);
    expect(match.onClock(620)).toEqual(['enemyJunglerRespawnSoon']);
    expect(match.onClock(621)).toEqual([]);
  });

  it('respects each death switch and still tracks the respawn', () => {
    const { match } = tracker({ enemyJunglerDeath: false });
    match.onClock(600);
    kill(match, 'EnemyJg', 600);
    expect(match.onAllPlayers(JSON.stringify(lobby({ EnemyJg: { isDead: true, respawnTimer: 15 } })))).toEqual([]);
    expect(match.onClock(605)).toEqual(['enemyJunglerRespawnSoon']);
  });

  it('shows the respawn time in the notice', () => {
    setLanguage('en');
    expect(noticeFor('enemyJunglerDead', kDefaultSettings, { seconds: 25 })?.text).toBe('Enemy jungler dead, 25 s');
    expect(noticeFor('enemyJunglerDead', kDefaultSettings)?.text).toBe('Enemy jungler dead');
  });
});

describe('turrets and inhibitors', () => {
  it('parses turret and inhibitor names', () => {
    expect(parseStructure('Turret_T1_L_03_A')).toEqual({ kind: 'turret', lane: 'top', tier: 'outer', codeTeam: 'ORDER' });
    expect(parseStructure('Turret_T2_C_04_A')).toEqual({ kind: 'turret', lane: 'mid', tier: 'inner', codeTeam: 'CHAOS' });
    expect(parseStructure('Turret_T2_R_01_A')).toEqual({ kind: 'turret', lane: 'bot', tier: 'inhibitor', codeTeam: 'CHAOS' });
    expect(parseStructure('Turret_T1_C_01_A')).toEqual({ kind: 'turret', lane: 'nexus', tier: null, codeTeam: 'ORDER' });
    expect(parseStructure('Barracks_T2_C1')).toEqual({ kind: 'inhibitor', lane: 'mid', tier: null, codeTeam: 'CHAOS' });
    expect(parseStructure('Turret_T1_C_06_A')).toBeNull();
    expect(parseStructure(undefined)).toBeNull();
  });

  it('maps roles to lanes', () => {
    expect(laneOfPosition('UTILITY')).toBe('bot');
    expect(laneOfPosition('MIDDLE')).toBe('mid');
    expect(laneOfPosition(null)).toBeNull();
    expect(structureAlert({ kind: 'inhibitor', lane: 'top', tier: null, codeTeam: 'ORDER' }, true, true)).toBe('allyTopInhibitorSoon');
  });

  it('announces only your lane by default and uses the killer to tell the side', () => {
    const { match } = tracker();
    match.onClock(900);
    eventId += 1;
    expect(match.onLiveEvents(eventsPayload([{ EventID: eventId, EventName: 'TurretKilled', EventTime: 900, TurretKilled: 'Turret_T2_C_05_A', KillerName: 'Me' }]))).toEqual(['enemyMidTurret']);
    eventId += 1;
    expect(match.onLiveEvents(eventsPayload([{ EventID: eventId, EventName: 'TurretKilled', EventTime: 900, TurretKilled: 'Turret_T1_L_03_A', KillerName: 'EnemyTop' }]))).toEqual([]);
    eventId += 1;
    expect(match.onLiveEvents(eventsPayload([{ EventID: eventId, EventName: 'TurretKilled', EventTime: 900, TurretKilled: 'Turret_T1_C_05_A', KillerName: 'Minion_T2L0S10N0099' }]))).toEqual(['allyMidTurret']);
    eventId += 1;
    expect(match.onLiveEvents(eventsPayload([{ EventID: eventId, EventName: 'TurretKilled', EventTime: 900, TurretKilled: 'Turret_T1_C_06_A', KillerName: 'EnemyMid' }]))).toEqual([]);
  });

  it('follows the side and all lanes switches', () => {
    const { match } = tracker({ structuresAllLanes: true, structuresOurs: false });
    match.onClock(900);
    eventId += 1;
    expect(match.onLiveEvents(eventsPayload([{ EventID: eventId, EventName: 'TurretKilled', EventTime: 900, TurretKilled: 'Turret_T1_L_03_A', KillerName: 'EnemyTop' }]))).toEqual([]);
    eventId += 1;
    expect(match.onLiveEvents(eventsPayload([{ EventID: eventId, EventName: 'TurretKilled', EventTime: 900, TurretKilled: 'Turret_T2_L_03_A', KillerName: 'AllyTop' }]))).toEqual(['enemyTopTurret']);
  });

  it('announces inhibitors and their respawn when on', () => {
    const { match } = tracker();
    match.onClock(1500);
    eventId += 1;
    expect(match.onLiveEvents(eventsPayload([{ EventID: eventId, EventName: 'InhibKilled', EventTime: 1500, InhibKilled: 'Barracks_T2_C1', KillerName: 'Me' }]))).toEqual(['enemyMidInhibitor']);
    match.onClock(1780);
    eventId += 1;
    expect(match.onLiveEvents(eventsPayload([{ EventID: eventId, EventName: 'InhibRespawningSoon', EventTime: 1780, InhibRespawningSoon: 'Barracks_T2_C1' }]))).toEqual(['enemyMidInhibitorSoon']);
  });

  it('stays silent for inhibitors when they are off', () => {
    const { match } = tracker({ inhibitors: false, inhibitorRespawn: false });
    match.onClock(1500);
    eventId += 1;
    expect(match.onLiveEvents(eventsPayload([{ EventID: eventId, EventName: 'InhibKilled', EventTime: 1500, InhibKilled: 'Barracks_T2_C1', KillerName: 'Me' }]))).toEqual([]);
  });
});

describe('laning callouts', () => {
  it('warns about ganks once at the set time, never for junglers or late joins', () => {
    const settings = { ...kDefaultSettings };
    const gank = new GankWarning();
    expect(gank.tick(164, settings, false)).toBe(false);
    expect(gank.tick(165, settings, false)).toBe(true);
    expect(gank.tick(166, settings, false)).toBe(false);
    gank.reset();
    expect(gank.tick(165, settings, true)).toBe(false);
    gank.reset();
    expect(gank.tick(400, settings, false)).toBe(false);
  });

  it('checks CS against the target at each set minute', () => {
    const settings = { ...kDefaultSettings, csTargetPerMinute: 7 };
    const cs = new CsTracker();
    cs.setMinions('68');
    cs.setNeutral('4');
    expect(cs.tick(599, settings)).toEqual([]);
    expect(cs.tick(600, settings)).toEqual([{ alert: 'csOnTarget', params: { cs: 72, minute: 10, target: 70 } }]);
    cs.setMinions('90');
    expect(cs.tick(900, settings)).toEqual([{ alert: 'csBelowTarget', params: { cs: 94, minute: 15, target: 105 } }]);
    expect(cs.tick(901, settings)).toEqual([]);
  });

  it('orders the CS checks and drops the ones turned off', () => {
    expect(csCheckMinutes({ ...kDefaultSettings, csCheck1Minute: 20, csCheck2Minute: 0, csCheck3Minute: 12 })).toEqual([12, 20]);
  });

  it('skips the CS check without minion data', () => {
    expect(new CsTracker().tick(600, kDefaultSettings)).toEqual([]);
  });

  it('announces the ultimate only after a long enough cooldown and never when learned', () => {
    const settings = { ...kDefaultSettings, ultimateMinCooldown: 60 };
    const ultimate = new UltimateTracker();
    expect(ultimate.onReady('4', 360, settings)).toBe(false);
    ultimate.onUsed('{"type":"4"}', 400);
    expect(ultimate.onReady('4', 430, settings)).toBe(false);
    ultimate.onUsed('{"type":"4"}', 500);
    ultimate.onUsed('{"type":"2"}', 510);
    expect(ultimate.onReady('2', 520, settings)).toBe(false);
    expect(ultimate.onReady('4', 600, settings)).toBe(true);
  });

  it('reads ability slots from numbers and JSON', () => {
    expect(parseAbilitySlot('4')).toBe(4);
    expect(parseAbilitySlot(3)).toBe(3);
    expect(parseAbilitySlot('{"type":"1"}')).toBe(1);
    expect(parseAbilitySlot('nope')).toBeNull();
  });

  it('flows through the match tracker', () => {
    const { match } = tracker();
    match.onMinions('minionKills', '80');
    match.onMinions('neutralMinionKills', '0');
    expect(match.onClock(600)).toContain('csOnTarget');
    match.onAbilityUsed('{"type":"4"}');
    match.onClock(700);
    expect(match.onAbilityReady('4')).toEqual(['ultimateReady']);
  });
});
