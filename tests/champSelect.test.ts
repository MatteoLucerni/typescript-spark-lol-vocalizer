import { describe, expect, it } from 'vitest';
import { ChampSelectTurnTracker, parseLocalTurn } from '../src/background/champSelect/turns';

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
    expect(parseLocalTurn(session(banPhase))).toEqual({ actionId: 2, type: 'ban' });
  });

  it('accepts an already parsed object', () => {
    expect(parseLocalTurn(JSON.parse(session(banPhase)))).toEqual({ actionId: 2, type: 'ban' });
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
    expect(tracker.update(session(banPhase))).toBe('ban');
    expect(tracker.update(session(banPhase))).toBeNull();
    const pick = [[{ id: 12, actorCellId: 2, type: 'pick', isInProgress: true, completed: false }]];
    expect(tracker.update(session(pick))).toBe('pick');
    expect(tracker.update(session(pick))).toBeNull();
  });

  it('announces again after a reset', () => {
    const tracker = new ChampSelectTurnTracker();
    expect(tracker.update(session(banPhase))).toBe('ban');
    tracker.reset();
    expect(tracker.update(session(banPhase))).toBe('ban');
  });
});
