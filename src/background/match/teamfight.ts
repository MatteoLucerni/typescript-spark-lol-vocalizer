import type { AlertKey } from '../../shared/alerts';
import { kCalloutNotices } from '../../shared/callouts';

export const kFightHoldSeconds = 10;
export const kMaxHoldSeconds = 25;
const kUrgentPriority = 3;

export function isHoldable(alert: AlertKey): boolean {
  const notice = kCalloutNotices[alert];
  return notice !== null && notice.priority < kUrgentPriority;
}

export class TeamfightGate {
  private fightUntil = -Infinity;
  private heldSince: number | null = null;
  private held: AlertKey[] = [];

  public reset(): void {
    this.fightUntil = -Infinity;
    this.heldSince = null;
    this.held = [];
  }

  private fighting(clock: number): boolean {
    return clock < this.fightUntil && clock >= this.fightUntil - kFightHoldSeconds;
  }

  public isHolding(clock: number, enabled: boolean): boolean {
    return enabled && this.fighting(clock);
  }

  public markCombat(clock: number): void {
    this.fightUntil = Math.max(this.fightUntil, clock + kFightHoldSeconds);
  }

  public filter(alerts: AlertKey[], clock: number, enabled: boolean): AlertKey[] {
    if (!enabled || !this.fighting(clock)) {
      return alerts;
    }
    const pass: AlertKey[] = [];
    for (const alert of alerts) {
      if (!isHoldable(alert)) {
        pass.push(alert);
      } else if (!this.held.includes(alert)) {
        this.held.push(alert);
        this.heldSince ??= clock;
      }
    }
    return pass;
  }

  public release(clock: number, enabled: boolean): AlertKey[] {
    if (this.held.length === 0 || this.heldSince === null) {
      return [];
    }
    const heldTooLong = clock - this.heldSince >= kMaxHoldSeconds || clock < this.heldSince;
    if (enabled && this.fighting(clock) && !heldTooLong) {
      return [];
    }
    const released = this.held;
    this.held = [];
    this.heldSince = null;
    return released;
  }
}
