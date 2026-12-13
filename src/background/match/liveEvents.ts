import { parseJson } from '../../shared/json';

export interface LiveEvent {
  EventID: number;
  EventName: string;
  EventTime: number;
  KillerName?: string;
  VictimName?: string;
  TurretKilled?: string;
  InhibKilled?: string;
  InhibRespawningSoon?: string;
  DragonType?: string;
  Stolen?: string;
}

export function parseLiveEvents(raw: unknown): LiveEvent[] {
  const parsed = parseJson<unknown>(raw);
  if (Array.isArray(parsed)) {
    return parsed as LiveEvent[];
  }
  const events = (parsed as { Events?: unknown } | null)?.Events;
  return Array.isArray(events) ? events as LiveEvent[] : [];
}

export class LiveEventDeduper {
  private seen = new Set<number>();

  public reset(): void {
    this.seen.clear();
  }

  public takeNew(events: LiveEvent[]): LiveEvent[] {
    const fresh: LiveEvent[] = [];
    for (const event of events) {
      if (typeof event?.EventID !== 'number' || this.seen.has(event.EventID)) {
        continue;
      }
      this.seen.add(event.EventID);
      fresh.push(event);
    }
    return fresh;
  }
}
