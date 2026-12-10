import type { AlertKey } from '../../shared/alerts';
import type { MessageParams } from '../../shared/i18n';
import type { SparkSettings } from '../../shared/settings';
import { parseJson } from './players';

const kLateWindowSeconds = 5;

export interface LaningCallout {
  alert: AlertKey;
  params?: MessageParams;
}

export class GankWarning {
  private done = false;

  public reset(): void {
    this.done = false;
  }

  public tick(clock: number, settings: SparkSettings, jungler: boolean): boolean {
    const at = settings.gankWarningSecond;
    if (this.done || clock < at) {
      return false;
    }
    this.done = true;
    return settings.gankWarning && !jungler && clock - at <= kLateWindowSeconds;
  }
}

export function csCheckMinutes(settings: SparkSettings): number[] {
  const minutes = [settings.csCheck1Minute, settings.csCheck2Minute, settings.csCheck3Minute].filter(minute => minute > 0);
  return [...new Set(minutes)].sort((a, b) => a - b);
}

export function parseCount(raw: unknown): number | null {
  const parsed = typeof raw === 'number' ? raw : Number(typeof raw === 'string' ? raw.trim() : NaN);
  return Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : null;
}

export class CsTracker {
  private minions: number | null = null;
  private neutral = 0;
  private checked = new Set<number>();

  public reset(): void {
    this.minions = null;
    this.neutral = 0;
    this.checked.clear();
  }

  public get creepScore(): number | null {
    return this.minions === null ? null : this.minions + this.neutral;
  }

  public setMinions(raw: unknown): void {
    this.minions = parseCount(raw) ?? this.minions;
  }

  public setNeutral(raw: unknown): void {
    this.neutral = parseCount(raw) ?? this.neutral;
  }

  public tick(clock: number, settings: SparkSettings): LaningCallout[] {
    const callouts: LaningCallout[] = [];
    for (const minute of csCheckMinutes(settings)) {
      const at = minute * 60;
      if (clock < at || this.checked.has(minute)) {
        continue;
      }
      this.checked.add(minute);
      const cs = this.creepScore;
      if (!settings.csCheck || cs === null || clock - at > kLateWindowSeconds) {
        continue;
      }
      const target = settings.csTargetPerMinute * minute;
      callouts.push({ alert: cs >= target ? 'csOnTarget' : 'csBelowTarget', params: { cs, minute, target } });
    }
    return callouts;
  }
}

export function parseAbilitySlot(raw: unknown): number | null {
  const direct = parseCount(raw);
  if (direct !== null) {
    return direct;
  }
  const parsed = parseJson<{ type?: unknown; ability?: unknown }>(raw);
  if (parsed && typeof parsed === 'object') {
    return parseCount(parsed.type ?? parsed.ability);
  }
  return null;
}

export const kUltimateSlot = 4;

export class UltimateTracker {
  private castAt: number | null = null;

  public reset(): void {
    this.castAt = null;
  }

  public onUsed(raw: unknown, clock: number): void {
    if (parseAbilitySlot(raw) === kUltimateSlot) {
      this.castAt = clock;
    }
  }

  public onReady(raw: unknown, clock: number, settings: SparkSettings): boolean {
    if (parseAbilitySlot(raw) !== kUltimateSlot) {
      return false;
    }
    const castAt = this.castAt;
    this.castAt = null;
    if (castAt === null) {
      return false;
    }
    return settings.ultimateReady && clock - castAt >= settings.ultimateMinCooldown;
  }
}
