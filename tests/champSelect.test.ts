import { describe, expect, it } from 'vitest';
import { ChampSelectTurnTracker, chooseFavorite, hoverTarget, parseChampionIdList, parseLocalTurn, takenChampionIds } from '../src/background/champSelect/turns';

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

  it('skips the availability check when the list is unknown', () => {
    expect(chooseFavorite([157, 103], null, [157])).toBe(103);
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

describe('hoverTarget', () => {
  const planning = (overrides: { pickChampion?: number; intent?: number; pickInProgress?: boolean; ban?: object } = {}) => ({
    localPlayerCellId: 2,
    actions: [
      overrides.ban ? [overrides.ban] : [],
      [{ id: 20, actorCellId: 2, type: 'pick', isInProgress: overrides.pickInProgress ?? false, completed: false, championId: overrides.pickChampion ?? 0 }],
    ],
    myTeam: [{ cellId: 2, championId: 0, championPickIntent: overrides.intent ?? 0 }, { cellId: 1, championId: 0, championPickIntent: 51 }],
    theirTeam: [],
  });

  it('suggests the pick intent right away during planning', () => {
    expect(hoverTarget(planning(), new Set())).toEqual({ key: 'intent:20', actionId: 20, type: 'pick', taken: [51] });
  });

  it('never overwrites an intent or hover the player already has', () => {
    expect(hoverTarget(planning({ intent: 103 }), new Set())).toBeNull();
    expect(hoverTarget(planning({ pickChampion: 103, pickInProgress: true }), new Set())).toBeNull();
  });

  it('suggests each step only once', () => {
    expect(hoverTarget(planning(), new Set(['intent:20']))).toBeNull();
    expect(hoverTarget(planning({ pickInProgress: true }), new Set(['intent:20']))?.key).toBe('pick:20');
  });

  it('hovers the ban as soon as the ban turn starts, before the pick', () => {
    const ban = { id: 5, actorCellId: 2, type: 'ban', isInProgress: true, completed: false, championId: 0 };
    expect(hoverTarget(planning({ ban }), new Set())?.key).toBe('ban:5');
    expect(hoverTarget(planning({ ban: { ...ban, championId: 157 } }), new Set())).toBeNull();
    expect(hoverTarget(planning({ ban }), new Set(['ban:5']))).toBeNull();
  });

  it('waits for the ban turn instead of hovering a pending ban', () => {
    const ban = { id: 5, actorCellId: 2, type: 'ban', isInProgress: false, completed: false, championId: 0 };
    expect(hoverTarget(planning({ ban }), new Set())?.key).toBe('intent:20');
  });

  it('returns null for invalid sessions', () => {
    expect(hoverTarget(null, new Set())).toBeNull();
    expect(hoverTarget({ actions: [] }, new Set())).toBeNull();
  });
});

describe('planning phase', () => {
  const planningSession = {
    localPlayerCellId: 2,
    timer: { phase: 'PLANNING' },
    actions: [
      [{ id: 1, actorCellId: 2, type: 'ban', isInProgress: true, completed: false, championId: 0 }],
      [{ id: 20, actorCellId: 2, type: 'pick', isInProgress: false, completed: false, championId: 0 }],
    ],
    myTeam: [{ cellId: 2, championId: 0, championPickIntent: 0 }],
  };

  it('does not announce a turn before the ban and pick phase starts', () => {
    expect(parseLocalTurn(planningSession)).toBeNull();
    expect(new ChampSelectTurnTracker().update(planningSession)).toBeNull();
  });

  it('only declares the pick intent during planning, not the ban', () => {
    expect(hoverTarget(planningSession, new Set())?.key).toBe('intent:20');
  });

  it('announces the ban once the ban and pick phase starts', () => {
    const banPick = { ...planningSession, timer: { phase: 'BAN_PICK' } };
    expect(parseLocalTurn(banPick)?.type).toBe('ban');
    expect(hoverTarget(banPick, new Set())?.key).toBe('ban:1');
  });
});

describe('parseChampionIdList', () => {
  it('reads numbers, numeric strings and objects with an id', () => {
    expect([...(parseChampionIdList('[1, "2", {"id": 3}, {"championId": "4"}, 0, -1, "x"]') ?? [])]).toEqual([1, 2, 3, 4]);
  });

  it('returns null for empty or invalid lists', () => {
    expect(parseChampionIdList('[]')).toBeNull();
    expect(parseChampionIdList('[-1]')).toBeNull();
    expect(parseChampionIdList('')).toBeNull();
    expect(parseChampionIdList('{"a": 1}')).toBeNull();
  });
});
