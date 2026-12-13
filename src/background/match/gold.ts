import { parseJson } from '../../shared/json';

export function parseGold(raw: unknown): number | null {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : null;
  }
  const parsed = parseJson<unknown>(raw);
  if (typeof parsed === 'number') {
    return Number.isFinite(parsed) ? parsed : null;
  }
  const gold = (parsed as { gold?: unknown } | null)?.gold;
  return gold !== undefined && Number.isFinite(Number(gold)) ? Number(gold) : null;
}

export class GoldTracker {
  private alerted = false;
  private current: number | null = null;

  public get gold(): number | null {
    return this.current;
  }

  public reset(): void {
    this.alerted = false;
    this.current = null;
  }

  public update(gold: number, threshold: number): boolean {
    this.current = gold;
    if (gold < threshold) {
      this.alerted = false;
      return false;
    }
    if (this.alerted) {
      return false;
    }
    this.alerted = true;
    return true;
  }
}
