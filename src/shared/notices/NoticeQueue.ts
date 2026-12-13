export interface NoticeInput {
  text: string;
  priority: number;
  mergeKey?: string;
  mergedText?: string;
}

export interface Notice {
  id: number;
  text: string;
  priority: number;
  mergeKey?: string;
  shownAt: number;
  expiresAt: number;
}

interface PendingNotice extends NoticeInput {
  id: number;
  queuedAt: number;
}

export interface NoticeQueueOptions {
  maxVisible: number;
  durationMs: number;
  staleMs?: number;
}

const kDefaultStaleMs = 6000;

export class NoticeQueue {
  private nextId = 1;
  private visibleList: Notice[] = [];
  private pendingList: PendingNotice[] = [];
  private options: Required<NoticeQueueOptions>;

  constructor(options: NoticeQueueOptions) {
    this.options = { staleMs: kDefaultStaleMs, ...options };
  }

  public get visible(): readonly Notice[] {
    return this.visibleList;
  }

  public get pending(): number {
    return this.pendingList.length;
  }

  public configure(options: Partial<NoticeQueueOptions>): void {
    this.options = { ...this.options, ...options };
  }

  public push(input: NoticeInput, now: number): void {
    if (input.mergeKey) {
      const shown = this.visibleList.find(notice => notice.mergeKey === input.mergeKey && notice.expiresAt > now);
      if (shown) {
        shown.text = input.mergedText ?? input.text;
        shown.expiresAt = now + this.options.durationMs;
        return;
      }
      const waiting = this.pendingList.find(notice => notice.mergeKey === input.mergeKey);
      if (waiting) {
        waiting.text = input.mergedText ?? input.text;
        return;
      }
    }
    this.pendingList.push({ ...input, id: this.nextId++, queuedAt: now });
    this.tick(now);
  }

  public tick(now: number): boolean {
    const before = this.signature();
    this.visibleList = this.visibleList.filter(notice => notice.expiresAt > now);
    this.pendingList = this.pendingList
      .filter(notice => now - notice.queuedAt < this.options.staleMs)
      .sort((a, b) => b.priority - a.priority || a.queuedAt - b.queuedAt || a.id - b.id);
    while (this.visibleList.length < this.options.maxVisible && this.pendingList.length > 0) {
      const next = this.pendingList.shift() as PendingNotice;
      this.visibleList.push({
        id: next.id,
        text: next.text,
        priority: next.priority,
        mergeKey: next.mergeKey,
        shownAt: now,
        expiresAt: now + this.options.durationMs,
      });
    }
    return before !== this.signature();
  }

  public nextDeadline(): number | null {
    const deadlines = [
      ...this.visibleList.map(notice => notice.expiresAt),
      ...this.pendingList.map(notice => notice.queuedAt + this.options.staleMs),
    ];
    return deadlines.length > 0 ? Math.min(...deadlines) : null;
  }

  public clear(): void {
    this.visibleList = [];
    this.pendingList = [];
  }

  private signature(): string {
    return this.visibleList.map(notice => `${notice.id}:${notice.text}`).join('|') + `#${this.pendingList.length}`;
  }
}
