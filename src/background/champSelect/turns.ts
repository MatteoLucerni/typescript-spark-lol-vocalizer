import { parseJson } from '../match/players';

export type TurnType = 'ban' | 'pick';

export interface ChampSelectTurn {
  actionId: number;
  type: TurnType;
}

interface ChampSelectAction {
  id?: unknown;
  actorCellId?: unknown;
  type?: unknown;
  isInProgress?: unknown;
  completed?: unknown;
}

interface ChampSelectSession {
  localPlayerCellId?: unknown;
  actions?: unknown;
}

function isTurnType(value: unknown): value is TurnType {
  return value === 'ban' || value === 'pick';
}

export function parseLocalTurn(raw: unknown): ChampSelectTurn | null {
  const session = parseJson<ChampSelectSession>(raw);
  if (!session || typeof session.localPlayerCellId !== 'number' || !Array.isArray(session.actions)) {
    return null;
  }
  for (const group of session.actions) {
    if (!Array.isArray(group)) {
      continue;
    }
    for (const action of group as ChampSelectAction[]) {
      if (
        action
        && action.actorCellId === session.localPlayerCellId
        && action.isInProgress === true
        && action.completed !== true
        && isTurnType(action.type)
        && typeof action.id === 'number'
      ) {
        return { actionId: action.id, type: action.type };
      }
    }
  }
  return null;
}

export class ChampSelectTurnTracker {
  private announced = new Set<number>();

  public reset(): void {
    this.announced.clear();
  }

  public update(raw: unknown): TurnType | null {
    const turn = parseLocalTurn(raw);
    if (!turn || this.announced.has(turn.actionId)) {
      return null;
    }
    this.announced.add(turn.actionId);
    return turn.type;
  }
}
