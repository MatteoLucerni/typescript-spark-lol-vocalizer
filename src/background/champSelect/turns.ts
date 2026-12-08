import { parseJson } from '../match/players';

export type TurnType = 'ban' | 'pick';

export interface ChampSelectTurn {
  actionId: number;
  type: TurnType;
  championId: number;
  pickIntent: number;
  taken: number[];
}

interface ChampSelectAction {
  id?: unknown;
  actorCellId?: unknown;
  type?: unknown;
  isInProgress?: unknown;
  completed?: unknown;
  championId?: unknown;
}

interface ChampSelectMember {
  cellId?: unknown;
  championId?: unknown;
  championPickIntent?: unknown;
}

interface ChampSelectSession {
  localPlayerCellId?: unknown;
  actions?: unknown;
  bans?: { myTeamBans?: unknown; theirTeamBans?: unknown };
  myTeam?: unknown;
  theirTeam?: unknown;
  timer?: { phase?: unknown };
}

function isTurnPhase(session: ChampSelectSession): boolean {
  const phase = session.timer?.phase;
  return phase === undefined || phase === 'BAN_PICK';
}

function members(team: unknown): ChampSelectMember[] {
  return Array.isArray(team) ? (team as ChampSelectMember[]).filter(Boolean) : [];
}

function isTurnType(value: unknown): value is TurnType {
  return value === 'ban' || value === 'pick';
}

function isChampionId(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

function flatActions(session: ChampSelectSession): ChampSelectAction[] {
  if (!Array.isArray(session.actions)) {
    return [];
  }
  return session.actions.flatMap(group => (Array.isArray(group) ? group as ChampSelectAction[] : [])).filter(Boolean);
}

export function takenChampionIds(session: ChampSelectSession): number[] {
  const taken = new Set<number>();
  for (const action of flatActions(session)) {
    if (action.completed === true && isChampionId(action.championId)) {
      taken.add(action.championId);
    }
  }
  for (const list of [session.bans?.myTeamBans, session.bans?.theirTeamBans]) {
    if (Array.isArray(list)) {
      list.filter(isChampionId).forEach(id => taken.add(id));
    }
  }
  for (const member of [...members(session.myTeam), ...members(session.theirTeam)]) {
    if (isChampionId(member.championId)) {
      taken.add(member.championId);
    }
  }
  for (const member of members(session.myTeam)) {
    if (member.cellId !== session.localPlayerCellId && isChampionId(member.championPickIntent)) {
      taken.add(member.championPickIntent);
    }
  }
  return [...taken];
}

function localPickIntent(session: ChampSelectSession): number {
  const local = members(session.myTeam).find(member => member.cellId === session.localPlayerCellId);
  return isChampionId(local?.championPickIntent) ? local.championPickIntent : 0;
}

export function parseLocalTurn(raw: unknown): ChampSelectTurn | null {
  const session = parseJson<ChampSelectSession>(raw);
  if (!session || typeof session.localPlayerCellId !== 'number') {
    return null;
  }
  if (!isTurnPhase(session)) {
    return null;
  }
  const action = flatActions(session).find(candidate =>
    candidate.actorCellId === session.localPlayerCellId
    && candidate.isInProgress === true
    && candidate.completed !== true
    && isTurnType(candidate.type)
    && typeof candidate.id === 'number');
  if (!action || !isTurnType(action.type) || typeof action.id !== 'number') {
    return null;
  }
  return {
    actionId: action.id,
    type: action.type,
    championId: isChampionId(action.championId) ? action.championId : 0,
    pickIntent: localPickIntent(session),
    taken: takenChampionIds(session),
  };
}

export interface HoverTarget {
  key: string;
  actionId: number;
  type: TurnType;
  taken: number[];
}

function localOpenActions(session: ChampSelectSession): ChampSelectAction[] {
  return flatActions(session).filter(action =>
    action.actorCellId === session.localPlayerCellId
    && action.completed !== true
    && isTurnType(action.type)
    && typeof action.id === 'number');
}

export function hoverTarget(raw: unknown, done: ReadonlySet<string>): HoverTarget | null {
  const session = parseJson<ChampSelectSession>(raw);
  if (!session || typeof session.localPlayerCellId !== 'number') {
    return null;
  }
  const open = localOpenActions(session);
  const turnPhase = isTurnPhase(session);
  const ban = turnPhase ? open.find(action => action.type === 'ban' && action.isInProgress === true) : undefined;
  if (ban) {
    const key = `ban:${String(ban.id)}`;
    return isChampionId(ban.championId) || done.has(key)
      ? null
      : { key, actionId: ban.id as number, type: 'ban', taken: takenChampionIds(session) };
  }
  const pick = open.find(action => action.type === 'pick');
  if (!pick || isChampionId(pick.championId) || localPickIntent(session) !== 0) {
    return null;
  }
  const key = `${turnPhase && pick.isInProgress === true ? 'pick' : 'intent'}:${String(pick.id)}`;
  return done.has(key) ? null : { key, actionId: pick.id as number, type: 'pick', taken: takenChampionIds(session) };
}

export function parseChampionIdList(raw: unknown): Set<number> | null {
  const parsed = parseJson<unknown>(raw);
  if (!Array.isArray(parsed)) {
    return null;
  }
  const ids = new Set<number>();
  for (const entry of parsed) {
    const value = typeof entry === 'object' && entry !== null
      ? (entry as { id?: unknown; championId?: unknown }).id ?? (entry as { championId?: unknown }).championId
      : entry;
    const id = Number(value);
    if (Number.isInteger(id) && id > 0) {
      ids.add(id);
    }
  }
  return ids.size > 0 ? ids : null;
}

export function chooseFavorite(favorites: readonly number[], available: ReadonlySet<number> | null, taken: readonly number[]): number | null {
  return favorites.find(id => (available === null || available.has(id)) && !taken.includes(id)) ?? null;
}

export class ChampSelectTurnTracker {
  private announced = new Set<number>();

  public reset(): void {
    this.announced.clear();
  }

  public update(raw: unknown): ChampSelectTurn | null {
    const turn = parseLocalTurn(raw);
    if (!turn || this.announced.has(turn.actionId)) {
      return null;
    }
    this.announced.add(turn.actionId);
    return turn;
  }
}
