import { formatClock } from '../../shared/time';

export interface LogEntry {
  clock: number;
  text: string;
}

export const kLogSize = 5;

export function pushLogEntry(entries: readonly LogEntry[], entry: LogEntry, size = kLogSize): LogEntry[] {
  return [entry, ...entries].slice(0, size);
}

export class CalloutLog {
  private entries: LogEntry[] = [];

  constructor(private readonly list: HTMLElement | null) {}

  public add(entry: LogEntry): void {
    this.entries = pushLogEntry(this.entries, entry);
    this.render();
  }

  private render(): void {
    if (!this.list) {
      return;
    }
    this.list.replaceChildren(...this.entries.map(entry => {
      const item = document.createElement('li');
      const time = document.createElement('time');
      time.textContent = formatClock(entry.clock);
      const text = document.createElement('span');
      text.textContent = entry.text;
      item.append(time, text);
      return item;
    }));
  }
}
