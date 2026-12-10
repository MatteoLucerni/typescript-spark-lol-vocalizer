import { describe, expect, it } from 'vitest';
import { MatchTracker } from '../src/background/match/MatchTracker';
import { PlayerInfo, roleOf } from '../src/background/match/players';
import { setLanguage } from '../src/shared/i18n';
import { isRole } from '../src/shared/roles';
import { kDefaultSettings } from '../src/shared/settings';
import { effectiveRole, overrideFor, roleStatusText } from '../src/windows/desktop/live/RolePicker';
import { eventsPayload } from './fixtures/gep';

const smite = { summonerSpellOne: { rawDisplayName: 'GeneratedTip_SummonerSpell_SummonerSmite_DisplayName' } };

function player(name: string, team: 'ORDER' | 'CHAOS', position: string, extra: Partial<PlayerInfo> = {}): PlayerInfo {
  return { riotId: `${name}#EUW`, riotIdGameName: name, summonerName: `${name}#EUW`, team, position, ...extra };
}

const lobby = [
  player('Me', 'ORDER', 'MIDDLE'),
  player('AllyJg', 'ORDER', 'JUNGLE'),
  player('EnemyMid', 'CHAOS', 'MIDDLE'),
  player('EnemyTop', 'CHAOS', 'TOP'),
];

let eventId = 0;
function event(match: MatchTracker, fields: Record<string, unknown>): string[] {
  eventId += 1;
  return match.onLiveEvents(eventsPayload([{ EventID: eventId, EventTime: 900, ...fields }]));
}

function tracker(): MatchTracker {
  const match = new MatchTracker(() => kDefaultSettings);
  match.onActivePlayer(JSON.stringify({ riotId: 'Me#EUW', level: 3 }));
  match.onAllPlayers(JSON.stringify(lobby.map(p => ({ ...p, isDead: true, respawnTimer: 20 }))));
  match.onClock(900);
  return match;
}

describe('detected role', () => {
  it('reads the role from the position, or Smite when the position is missing', () => {
    expect(roleOf(player('A', 'ORDER', 'UTILITY'))).toBe('UTILITY');
    expect(roleOf(player('A', 'ORDER', 'JUNGLE'))).toBe('JUNGLE');
    expect(roleOf(player('A', 'ORDER', '', { summonerSpells: smite }))).toBe('JUNGLE');
    expect(roleOf(player('A', 'ORDER', ''))).toBeNull();
    expect(roleOf(null)).toBeNull();
  });

  it('accepts only known roles', () => {
    expect(isRole('MIDDLE')).toBe(true);
    expect(isRole('NONE')).toBe(false);
    expect(isRole(null)).toBe(false);
  });
});

describe('role override', () => {
  it('reports the detected role and the override in the snapshot', () => {
    const match = tracker();
    expect(match.snapshot(false)).toMatchObject({ detectedRole: 'MIDDLE', roleOverride: null });
    match.setRoleOverride('TOP');
    expect(match.role).toBe('TOP');
    expect(match.snapshot(false)).toMatchObject({ detectedRole: 'MIDDLE', roleOverride: 'TOP' });
  });

  it('uses the override for the lane opponent death', () => {
    const match = tracker();
    match.setRoleOverride('TOP');
    expect(event(match, { EventName: 'ChampionKill', VictimName: 'EnemyMid#EUW', KillerName: 'Me#EUW' })).toEqual([]);
    expect(event(match, { EventName: 'ChampionKill', VictimName: 'EnemyTop#EUW', KillerName: 'Me#EUW' })).toEqual(['laneOpponentDead']);
  });

  it('uses the override for your lane structures', () => {
    const match = tracker();
    match.setRoleOverride('TOP');
    expect(event(match, { EventName: 'TurretKilled', TurretKilled: 'Turret_T2_C_05_A', KillerName: 'Me#EUW' })).toEqual([]);
    expect(event(match, { EventName: 'TurretKilled', TurretKilled: 'Turret_T2_L_03_A', KillerName: 'Me#EUW' })).toEqual(['enemyTopTurret']);
  });

  it('treats a jungle override as the jungler', () => {
    const match = tracker();
    match.setRoleOverride('JUNGLE');
    expect(event(match, { EventName: 'ChampionKill', VictimName: 'AllyJg#EUW', KillerName: 'EnemyMid#EUW' })).toEqual([]);
    match.setRoleOverride(null);
    expect(event(match, { EventName: 'ChampionKill', VictimName: 'AllyJg#EUW', KillerName: 'EnemyMid#EUW' })).toEqual(['allyJunglerDead']);
  });

  it('clears the override for the next match', () => {
    const match = tracker();
    match.setRoleOverride('BOTTOM');
    match.reset();
    expect(match.snapshot(false).roleOverride).toBeNull();
  });
});

describe('role picker', () => {
  it('clears the override when you pick the detected role', () => {
    expect(overrideFor('MIDDLE', 'MIDDLE')).toBeNull();
    expect(overrideFor('TOP', 'MIDDLE')).toBe('TOP');
    expect(overrideFor('TOP', null)).toBe('TOP');
    expect(effectiveRole({ detected: 'MIDDLE', override: 'TOP' })).toBe('TOP');
    expect(effectiveRole({ detected: 'MIDDLE', override: null })).toBe('MIDDLE');
  });

  it('describes where the role comes from', () => {
    setLanguage('en');
    expect(roleStatusText({ detected: 'MIDDLE', override: null })).toBe('Detected: Mid');
    expect(roleStatusText({ detected: 'MIDDLE', override: 'TOP' })).toBe('Set by you, detected: Mid');
    expect(roleStatusText({ detected: null, override: 'TOP' })).toBe('Set by you');
    expect(roleStatusText({ detected: null, override: null })).toBe('Not detected yet');
  });
});
