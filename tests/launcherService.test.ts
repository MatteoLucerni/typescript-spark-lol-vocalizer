import { describe, expect, it, vi, beforeEach } from 'vitest';

const calls: string[] = [];
let bannable = [1, 2, 3, 4];
let pickable = [10, 11, 12];
vi.mock('../src/background/services/LcuClient', () => ({
  lcuRequest: vi.fn(async (method: string, path: string, body?: unknown) => {
    calls.push(`${method} ${path}${body ? ' ' + JSON.stringify(body) : ''}`);
    if (path.includes('bannable')) return { ok: true, data: JSON.stringify(bannable) };
    if (path.includes('pickable')) return { ok: true, data: JSON.stringify(pickable) };
    return { ok: true, data: '' };
  }),
}));

let infoListener: (u: unknown) => void = () => undefined;
(globalThis as any).overwolf = {
  games: { launchers: {
    events: { onInfoUpdates: { addListener: (f: any) => { infoListener = f; } }, setRequiredFeatures: (_: any, __: any, cb: any) => cb({ success: true }) },
    onLaunched: { addListener: () => undefined }, onTerminated: { addListener: () => undefined },
    getRunningLaunchersInfo: (cb: any) => cb({ launchers: [] }),
  } },
};

import { LauncherService } from '../src/background/services/LauncherService';
import { kDefaultSettings } from '../src/shared/settings';

const flush = () => new Promise(r => setTimeout(r, 0));
const lcuCalls = () => calls.filter(call => call !== 'GET /lol-champ-select/v1/session');
function session(actions: object[][], extra: object = {}) {
  return { info: { champ_select: { raw: JSON.stringify({ localPlayerCellId: 2, actions, ...extra }) } } };
}

describe('champ select flow', () => {
  beforeEach(() => { calls.length = 0; });
  it('announces turns and hovers favorites, skipping banned/picked/unowned', async () => {
    const svc = new LauncherService();
    const turns: string[] = [];
    svc.onChampSelectTurn(t => turns.push(t));
    svc.configure({ ...kDefaultSettings, champSelectHover: true, banFavorites: [99, 2, 3], pickFavorites: [12, 50, 11, 10] });
    svc.start();
    infoListener({ info: { game_flow: { phase: 'ChampSelect' } } });
    infoListener(session([[{ id: 1, actorCellId: 2, type: 'ban', isInProgress: true, completed: false, championId: 0 }]], { bans: { theirTeamBans: [2] } }));
    await flush(); await flush();
    infoListener(session([[{ id: 1, actorCellId: 2, type: 'ban', isInProgress: true, completed: false, championId: 3 }]]));
    await flush();
    infoListener(session([[{ id: 1, actorCellId: 2, type: 'ban', completed: true, championId: 3 }], [{ id: 7, actorCellId: 2, type: 'pick', isInProgress: true, completed: false, championId: 0 }]], { theirTeam: [{ championId: 12 }] }));
    await flush(); await flush();
    expect(turns).toEqual(['ban', 'pick']);
    expect(calls).toContain('PATCH /lol-champ-select/v1/session/actions/1 {"championId":3}');
    expect(calls).toContain('PATCH /lol-champ-select/v1/session/actions/7 {"championId":11}');
  });
  it('does not hover over a declared pick intent', async () => {
    const svc = new LauncherService();
    svc.configure({ ...kDefaultSettings, champSelectHover: true, pickFavorites: [10] });
    svc.start();
    infoListener({ info: { game_flow: { phase: 'ChampSelect' } } });
    infoListener(session([[{ id: 7, actorCellId: 2, type: 'pick', isInProgress: true, completed: false, championId: 0 }]], { myTeam: [{ cellId: 2, championId: 0, championPickIntent: 11 }] }));
    await flush(); await flush();
    expect(lcuCalls()).toEqual([]);
  });

  it('declares the favorite pick intent as soon as planning starts, then leaves a changed intent alone', async () => {
    const svc = new LauncherService();
    svc.configure({ ...kDefaultSettings, champSelectHover: true, pickFavorites: [10] });
    svc.start();
    infoListener({ info: { game_flow: { phase: 'ChampSelect' } } });
    const pickAction = (inProgress: boolean, championId: number) => [[{ id: 7, actorCellId: 2, type: 'pick', isInProgress: inProgress, completed: false, championId }]];
    infoListener(session(pickAction(false, 0), { timer: { phase: 'PLANNING' }, myTeam: [{ cellId: 2, championId: 0, championPickIntent: 0 }] }));
    await flush(); await flush();
    expect(lcuCalls()).toContain('PATCH /lol-champ-select/v1/session/actions/7 {"championId":10}');
    calls.length = 0;
    infoListener(session(pickAction(false, 11), { myTeam: [{ cellId: 2, championId: 0, championPickIntent: 11 }] }));
    infoListener(session(pickAction(true, 11), { myTeam: [{ cellId: 2, championId: 0, championPickIntent: 11 }] }));
    await flush(); await flush();
    expect(lcuCalls()).toEqual([]);
  });

  it('hovers the favorite ban when the ban turn starts after planning', async () => {
    const svc = new LauncherService();
    svc.configure({ ...kDefaultSettings, champSelectHover: true, banFavorites: [2], pickFavorites: [10] });
    svc.start();
    infoListener({ info: { game_flow: { phase: 'ChampSelect' } } });
    const actions = (banInProgress: boolean) => [
      [{ id: 1, actorCellId: 2, type: 'ban', isInProgress: banInProgress, completed: false, championId: 0 }],
      [{ id: 7, actorCellId: 2, type: 'pick', isInProgress: false, completed: false, championId: 0 }],
    ];
    infoListener(session(actions(true), { timer: { phase: 'PLANNING' }, myTeam: [{ cellId: 2, championId: 0, championPickIntent: 0 }] }));
    await flush(); await flush();
    expect(lcuCalls()).toContain('PATCH /lol-champ-select/v1/session/actions/7 {"championId":10}');
    expect(lcuCalls().some(call => call.startsWith('PATCH /lol-champ-select/v1/session/actions/1'))).toBe(false);
    calls.length = 0;
    infoListener(session(actions(true), { timer: { phase: 'BAN_PICK' }, myTeam: [{ cellId: 2, championId: 0, championPickIntent: 10 }] }));
    await flush(); await flush();
    expect(lcuCalls()).toContain('PATCH /lol-champ-select/v1/session/actions/1 {"championId":2}');
  });

  it('still hovers a ban when the availability list cannot be read', async () => {
    const previous = bannable;
    bannable = [];
    const svc = new LauncherService();
    svc.configure({ ...kDefaultSettings, champSelectHover: true, banFavorites: [2] });
    svc.start();
    infoListener({ info: { game_flow: { phase: 'ChampSelect' } } });
    infoListener(session([[{ id: 1, actorCellId: 2, type: 'ban', isInProgress: true, completed: false, championId: 0 }]], { timer: { phase: 'BAN_PICK' } }));
    await flush(); await flush();
    bannable = previous;
    expect(lcuCalls()).toContain('PATCH /lol-champ-select/v1/session/actions/1 {"championId":2}');
  });

  it('hovers a ban favorite when the bannable list has none of the favorites, using action id 0', async () => {
    const previous = bannable;
    bannable = [500, 501];
    const svc = new LauncherService();
    svc.configure({ ...kDefaultSettings, champSelectHover: true, banFavorites: [154, 33, 11] });
    svc.start();
    infoListener({ info: { game_flow: { phase: 'ChampSelect' } } });
    infoListener(session([[{ id: 0, actorCellId: 2, type: 'ban', isInProgress: true, completed: false, championId: 0 }]], { timer: { phase: 'BAN_PICK' } }));
    await flush(); await flush();
    bannable = previous;
    expect(lcuCalls()).toContain('PATCH /lol-champ-select/v1/session/actions/0 {"championId":154}');
  });

  it('hovers the ban favorite when the client answers the bannable list with [-1]', async () => {
    const previous = bannable;
    bannable = [-1];
    const svc = new LauncherService();
    svc.configure({ ...kDefaultSettings, champSelectHover: true, banFavorites: [154, 33, 11] });
    svc.start();
    infoListener({ info: { game_flow: { phase: 'ChampSelect' } } });
    infoListener(session(
      [[{ id: 0, actorCellId: 2, type: 'ban', isInProgress: true, completed: false, championId: 0 }], [{ id: 10, actorCellId: 2, type: 'pick', isInProgress: false, completed: false, championId: 203 }]],
      { timer: { phase: 'BAN_PICK' }, isCustomGame: true, hasSimultaneousBans: true, bans: { myTeamBans: [], theirTeamBans: [], numBans: 0 } },
    ));
    await flush(); await flush();
    bannable = previous;
    expect(lcuCalls()).toContain('PATCH /lol-champ-select/v1/session/actions/0 {"championId":154}');
  });

  it('does not override a champion the player hovered while favorites were loading', async () => {
    const svc = new LauncherService();
    svc.configure({ ...kDefaultSettings, champSelectHover: true, pickFavorites: [10] });
    svc.start();
    infoListener({ info: { game_flow: { phase: 'ChampSelect' } } });
    infoListener(session([[{ id: 7, actorCellId: 2, type: 'pick', isInProgress: true, completed: false, championId: 0 }]]));
    infoListener(session([[{ id: 7, actorCellId: 2, type: 'pick', isInProgress: true, completed: false, championId: 11 }]]));
    await flush(); await flush();
    expect(lcuCalls()).toEqual(['GET /lol-champ-select/v1/pickable-champion-ids']);
  });
});
