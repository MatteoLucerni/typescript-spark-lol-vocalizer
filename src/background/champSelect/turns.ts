import { parseJson } from '../match/players';

export type TurnType = 'ban' | 'pick';

export interface ChampSelectTurn {
  actionId: number;
  type: TurnType;
  championId: number;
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

interface ChampSelectSession {
  localPlayerCellId?: unknown;
  actions?: unknown;
  bans?: { myTeamBans?: unknown; theirTeamBans?: unknown };
  myTeam?: unknown;
  theirTeam?: unknown;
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
  for (const team of [session.myTeam, session.theirTeam]) {
    if (Array.isArray(team)) {
      for (const member of team as { championId?: unknown }[]) {
        if (isChampionId(member?.championId)) {
          taken.add(member.championId);
        }
      }
    }
  }
  return [...taken];
}

export function parseLocalTurn(raw: unknown): ChampSelectTurn | null {
  const session = parseJson<ChampSelectSession>(raw);
  if (!session || typeof session.localPlayerCellId !== 'number') {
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
    taken: takenChampionIds(session),
  };
}

export function chooseFavorite(favorites: readonly number[], available: ReadonlySet<number>, taken: readonly number[]): number | null {
  return favorites.find(id => available.has(id) && !taken.includes(id)) ?? null;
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
