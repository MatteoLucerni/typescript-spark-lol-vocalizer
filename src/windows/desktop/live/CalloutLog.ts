import { t } from '../../../shared/i18n';
import type { MessageKey } from '../../../shared/i18n';
import { formatClock } from '../../../shared/time';

export interface LogEntry {
  clock: number;
  textKey: MessageKey;
}

export const kLogSize = 5;

export function pushLogEntry<T>(entries: readonly T[], entry: T, size = kLogSize): T[] {
  return [entry, ...entries].slice(0, size);
}

export class CalloutLog {
  private entries: LogEntry[] = [];

  constructor(private readonly list: HTMLElement | null) {}

  public add(entry: LogEntry): void {
    this.entries = pushLogEntry(this.entries, entry);
    this.render();
  }

  public render(): void {
    if (!this.list || this.entries.length === 0) {
      return;
    }
    this.list.replaceChildren(...this.entries.map(entry => {
      const item = document.createElement('li');
      const time = document.createElement('time');
      time.textContent = formatClock(entry.clock);
      const text = document.createElement('span');
      text.textContent = t(entry.textKey);
      item.append(time, text);
      return item;
    }));
  }
}
