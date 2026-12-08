import type { TimersSnapshot } from '../../shared/messages';
import { formatClock } from '../../shared/time';

export type TimerState = 'up' | 'soon' | 'waiting' | 'unknown';
export type TimerId = 'dragon' | 'baron' | 'cannon';

export interface TimerRow {
  id: TimerId;
  label: string;
  state: TimerState;
  value: string;
  detail: string;
  remaining: number;
}

export const kSoonSeconds = 30;

function row(id: TimerId, label: string, target: number | null, alive: boolean, clock: number, verb: string): TimerRow {
  if (alive) {
    return { id, label, state: 'up', value: 'UP', detail: 'On the map now', remaining: 0 };
  }
  if (target === null) {
    return { id, label, state: 'unknown', value: '-', detail: 'Waiting for game data', remaining: Number.POSITIVE_INFINITY };
  }
  const remaining = Math.max(0, target - clock);
  if (remaining === 0) {
    return { id, label, state: 'up', value: 'UP', detail: 'On the map now', remaining: 0 };
  }
  return {
    id,
    label,
    state: remaining <= kSoonSeconds ? 'soon' : 'waiting',
    value: formatClock(remaining),
    detail: `${verb} ${formatClock(target)}`,
    remaining,
  };
}

export function buildTimerRows(snapshot: TimersSnapshot): TimerRow[] {
  const rows = [
    row('dragon', snapshot.nextDragonIsElder ? 'Elder Dragon' : 'Dragon', snapshot.nextDragon, snapshot.dragonAlive, snapshot.clock, 'Spawns at'),
    row('baron', 'Baron Nashor', snapshot.nextBaron, snapshot.baronAlive, snapshot.clock, 'Spawns at'),
    row('cannon', 'Cannon wave', snapshot.nextCannon, false, snapshot.clock, 'Arrives at'),
  ];
  return rows.sort((a, b) => a.remaining - b.remaining);
}

export function sideLabel(team: TimersSnapshot['team']): string | null {
  if (team === 'ORDER') {
    return 'Blue side';
  }
  return team === 'CHAOS' ? 'Red side' : null;
}
