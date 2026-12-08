import type { TimersSnapshot } from '../../shared/messages';
import { formatClock } from '../../shared/time';

function countdown(target: number | null, alive: boolean, clock: number): string {
  if (alive) {
    return 'Alive';
  }
  if (target === null) {
    return '-';
  }
  const remaining = target - clock;
  return remaining > 0 ? `${formatClock(target)} (in ${formatClock(remaining)})` : formatClock(target);
}

function sideLabel(team: TimersSnapshot['team']): string {
  if (team === 'ORDER') {
    return 'Blue side';
  }
  return team === 'CHAOS' ? 'Red side' : '-';
}

export function renderTimers(timers: TimersSnapshot): void {
  const values: Record<string, string> = {
    timerClock: formatClock(timers.clock),
    timerTeam: sideLabel(timers.team),
    timerDragonLabel: timers.nextDragonIsElder ? 'Elder Dragon' : 'Dragon',
    timerDragon: countdown(timers.nextDragon, timers.dragonAlive, timers.clock),
    timerBaron: countdown(timers.nextBaron, timers.baronAlive, timers.clock),
    timerCannon: countdown(timers.nextCannon, false, timers.clock),
    timerGold: timers.gold === null ? '-' : String(Math.floor(timers.gold)),
    timerMuted: timers.muted ? 'Muted' : 'On',
  };
  for (const [id, value] of Object.entries(values)) {
    const element = document.getElementById(id);
    if (element) {
      element.textContent = value;
    }
  }
}
