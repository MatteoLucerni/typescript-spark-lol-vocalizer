import { describe, expect, it } from 'vitest';
import { ChampSelectTurnTracker, chooseFavorite, parseLocalTurn, takenChampionIds } from '../src/background/champSelect/turns';

function session(actions: unknown[][], localPlayerCellId = 2): string {
  return JSON.stringify({ localPlayerCellId, actions });
}

const banPhase = [
  [
    { id: 1, actorCellId: 0, type: 'ban', isInProgress: true, completed: false },
    { id: 2, actorCellId: 2, type: 'ban', isInProgress: true, completed: false },
    { id: 3, actorCellId: 7, type: 'ban', isInProgress: true, completed: false },
  ],
];

describe('parseLocalTurn', () => {
  it('finds the local player action in progress', () => {
    expect(parseLocalTurn(session(banPhase))).toMatchObject({ actionId: 2, type: 'ban', championId: 0 });
  });

  it('accepts an already parsed object', () => {
    expect(parseLocalTurn(JSON.parse(session(banPhase)))).toMatchObject({ actionId: 2, type: 'ban', championId: 0 });
  });

  it('ignores other players, completed or pending actions and reveals', () => {
    expect(parseLocalTurn(session([[{ id: 2, actorCellId: 2, type: 'ban', isInProgress: false, completed: false }]]))).toBeNull();
    expect(parseLocalTurn(session([[{ id: 2, actorCellId: 2, type: 'ban', isInProgress: true, completed: true }]]))).toBeNull();
    expect(parseLocalTurn(session([[{ id: 9, actorCellId: 2, type: 'ten_bans_reveal', isInProgress: true, completed: false }]]))).toBeNull();
    expect(parseLocalTurn(session(banPhase, 4))).toBeNull();
  });

  it('returns null for invalid payloads', () => {
    expect(parseLocalTurn(null)).toBeNull();
    expect(parseLocalTurn('not json')).toBeNull();
    expect(parseLocalTurn(JSON.stringify({ localPlayerCellId: 2, actions: [] }))).toBeNull();
    expect(parseLocalTurn(JSON.stringify({ actions: banPhase }))).toBeNull();
  });
});

describe('ChampSelectTurnTracker', () => {
  it('announces each turn once', () => {
    const tracker = new ChampSelectTurnTracker();
    expect(tracker.update(session(banPhase))?.type).toBe('ban');
    expect(tracker.update(session(banPhase))).toBeNull();
    const pick = [[{ id: 12, actorCellId: 2, type: 'pick', isInProgress: true, completed: false }]];
    expect(tracker.update(session(pick))?.type).toBe('pick');
    expect(tracker.update(session(pick))).toBeNull();
  });

  it('announces again after a reset', () => {
    const tracker = new ChampSelectTurnTracker();
    expect(tracker.update(session(banPhase))?.type).toBe('ban');
    tracker.reset();
    expect(tracker.update(session(banPhase))?.type).toBe('ban');
  });
});

describe('takenChampionIds', () => {
  it('collects completed actions, bans and locked champions', () => {
    const raw = {
      localPlayerCellId: 2,
      actions: [[
        { id: 1, actorCellId: 0, type: 'ban', isInProgress: false, completed: true, championId: 157 },
        { id: 2, actorCellId: 2, type: 'ban', isInProgress: true, completed: false, championId: 103 },
      ]],
      bans: { myTeamBans: [64], theirTeamBans: [0, 238] },
      myTeam: [{ cellId: 0, championId: 0 }, { cellId: 1, championId: 51 }],
      theirTeam: [{ cellId: 5, championId: 99 }],
    };
    expect(takenChampionIds(raw).sort((a, b) => a - b)).toEqual([51, 64, 99, 157, 238]);
  });
});

describe('parseLocalTurn with a hover', () => {
  it('reports the champion already hovered by the player', () => {
    const raw = session([[{ id: 2, actorCellId: 2, type: 'pick', isInProgress: true, completed: false, championId: 103 }]]);
    expect(parseLocalTurn(raw)?.championId).toBe(103);
  });
});

describe('chooseFavorite', () => {
  it('returns the first favorite that is available and not taken', () => {
    expect(chooseFavorite([157, 103, 64], new Set([103, 64]), [])).toBe(103);
    expect(chooseFavorite([157, 103, 64], new Set([157, 103, 64]), [157])).toBe(103);
  });

  it('returns null when no favorite fits', () => {
    expect(chooseFavorite([], new Set([1]), [])).toBeNull();
    expect(chooseFavorite([157], new Set([103]), [])).toBeNull();
    expect(chooseFavorite([157], new Set([157]), [157])).toBeNull();
  });
});

describe('declared pick intents', () => {
  const raw = {
    localPlayerCellId: 2,
    actions: [[{ id: 7, actorCellId: 2, type: 'pick', isInProgress: true, completed: false, championId: 0 }]],
    myTeam: [{ cellId: 1, championId: 0, championPickIntent: 51 }, { cellId: 2, championId: 0, championPickIntent: 103 }],
  };

  it('reports the local player pick intent', () => {
    expect(parseLocalTurn(raw)?.pickIntent).toBe(103);
    expect(parseLocalTurn(session([[{ id: 2, actorCellId: 2, type: 'ban', isInProgress: true, completed: false }]]))?.pickIntent).toBe(0);
  });

  it('treats teammates pick intents as taken, but not the local one', () => {
    expect(takenChampionIds(raw)).toEqual([51]);
  });
});
