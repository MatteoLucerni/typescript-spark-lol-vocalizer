import type { TimersSnapshot } from '../../../shared/messages';
import { MessageKey, t } from '../../../shared/i18n';
import { formatClock } from '../../../shared/time';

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

function row(id: TimerId, label: string, target: number | null, alive: boolean, clock: number, verb: MessageKey): TimerRow {
  if (alive) {
    return { id, label, state: 'up', value: t('timer.up'), detail: t('timer.onMap'), remaining: 0 };
  }
  if (target === null) {
    return { id, label, state: 'unknown', value: '-', detail: t('timer.waiting'), remaining: Number.POSITIVE_INFINITY };
  }
  const remaining = Math.max(0, target - clock);
  if (remaining === 0) {
    return { id, label, state: 'up', value: t('timer.up'), detail: t('timer.onMap'), remaining: 0 };
  }
  return {
    id,
    label,
    state: remaining <= kSoonSeconds ? 'soon' : 'waiting',
    value: formatClock(remaining),
    detail: t(verb, { time: formatClock(target) }),
    remaining,
  };
}

function syncingRow(id: TimerId, label: string): TimerRow {
  return { id, label, state: 'unknown', value: '-', detail: t('timer.waiting'), remaining: Number.POSITIVE_INFINITY };
}

export function buildTimerRows(snapshot: TimersSnapshot): TimerRow[] {
  if (!snapshot.synced) {
    return [syncingRow('dragon', t('timer.dragon')), syncingRow('baron', t('timer.baron')), syncingRow('cannon', t('timer.cannon'))];
  }
  const rows = [
    row('dragon', t(snapshot.nextDragonIsElder ? 'timer.elder' : 'timer.dragon'), snapshot.nextDragon, snapshot.dragonAlive, snapshot.clock, 'timer.spawnsAt'),
    row('baron', t('timer.baron'), snapshot.nextBaron, snapshot.baronAlive, snapshot.clock, 'timer.spawnsAt'),
    row('cannon', t('timer.cannon'), snapshot.nextCannon, false, snapshot.clock, 'timer.arrivesAt'),
  ];
  return rows.sort((a, b) => a.remaining - b.remaining);
}

export function sideLabel(team: TimersSnapshot['team']): string | null {
  if (team === 'ORDER') {
    return t('ingame.blueSide');
  }
  return team === 'CHAOS' ? t('ingame.redSide') : null;
}
