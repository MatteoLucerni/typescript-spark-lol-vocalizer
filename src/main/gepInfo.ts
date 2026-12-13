import type { GameInfoUpdate } from '../shared/bridge';
import { isRecord } from '../shared/json';

const kReplayedCategories: ReadonlySet<string> = new Set(['live_client_data', 'jungle_camps', 'game_info']);

function categoriesOf(info: unknown): Record<string, unknown> | null {
  if (!isRecord(info)) {
    return null;
  }
  for (const key of ['res', 'info']) {
    const nested = info[key];
    if (isRecord(nested)) {
      return nested;
    }
  }
  return info;
}

export function infoUpdatesFrom(info: unknown): GameInfoUpdate[] {
  const categories = categoriesOf(info);
  if (!categories) {
    return [];
  }
  const updates: GameInfoUpdate[] = [];
  for (const [category, values] of Object.entries(categories)) {
    if (!kReplayedCategories.has(category) || !isRecord(values)) {
      continue;
    }
    for (const [key, value] of Object.entries(values)) {
      if (value !== undefined && value !== null) {
        updates.push({ category, key, value });
      }
    }
  }
  return updates;
}
