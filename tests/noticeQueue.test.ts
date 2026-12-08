import { describe, expect, it } from 'vitest';
import { NoticeQueue } from '../src/shared/notices/NoticeQueue';

const dragon = { text: 'Dragon in 60', priority: 3 };
const baron = { text: 'Baron up', priority: 3 };
const cannon = { text: 'Cannon wave', priority: 1 };
const scuttleBot = { text: 'Scuttle Bot up', priority: 2, mergeKey: 'scuttle', mergedText: 'Both Scuttles up' };
const scuttleTop = { text: 'Scuttle Top up', priority: 2, mergeKey: 'scuttle', mergedText: 'Both Scuttles up' };

const texts = (queue: NoticeQueue) => queue.visible.map(notice => notice.text);

describe('NoticeQueue', () => {
  it('shows a notice at once and hides it after the duration', () => {
    const queue = new NoticeQueue({ maxVisible: 3, durationMs: 3000 });
    queue.push(dragon, 0);
    expect(texts(queue)).toEqual(['Dragon in 60']);
    queue.tick(2999);
    expect(queue.visible).toHaveLength(1);
    queue.tick(3000);
    expect(queue.visible).toHaveLength(0);
  });

  it('limits visible notices and queues the rest by priority', () => {
    const queue = new NoticeQueue({ maxVisible: 1, durationMs: 3000 });
    queue.push(cannon, 0);
    queue.push(scuttleBot, 100);
    queue.push(baron, 200);
    expect(texts(queue)).toEqual(['Cannon wave']);
    expect(queue.pending).toBe(2);
    queue.tick(3000);
    expect(texts(queue)).toEqual(['Baron up']);
    queue.tick(6000);
    expect(texts(queue)).toEqual(['Scuttle Bot up']);
    queue.tick(9000);
    expect(texts(queue)).toEqual([]);
  });

  it('drops queued notices that became stale', () => {
    const queue = new NoticeQueue({ maxVisible: 1, durationMs: 5000, staleMs: 4000 });
    queue.push(dragon, 0);
    queue.push(cannon, 0);
    queue.tick(5000);
    expect(queue.visible).toHaveLength(0);
    expect(queue.pending).toBe(0);
  });

  it('keeps visible notices in arrival order', () => {
    const queue = new NoticeQueue({ maxVisible: 3, durationMs: 3000 });
    queue.push(cannon, 0);
    queue.push(baron, 10);
    queue.push(dragon, 20);
    expect(texts(queue)).toEqual(['Cannon wave', 'Baron up', 'Dragon in 60']);
  });

  it('merges notices of the same kind', () => {
    const queue = new NoticeQueue({ maxVisible: 3, durationMs: 3000 });
    queue.push(scuttleBot, 0);
    queue.push(scuttleTop, 1000);
    expect(texts(queue)).toEqual(['Both Scuttles up']);
    queue.tick(3500);
    expect(queue.visible).toHaveLength(1);
  });

  it('merges into a queued notice too', () => {
    const queue = new NoticeQueue({ maxVisible: 1, durationMs: 3000 });
    queue.push(dragon, 0);
    queue.push(scuttleBot, 0);
    queue.push(scuttleTop, 0);
    expect(queue.pending).toBe(1);
    queue.tick(3000);
    expect(texts(queue)).toEqual(['Both Scuttles up']);
  });

  it('applies new options on the next tick', () => {
    const queue = new NoticeQueue({ maxVisible: 1, durationMs: 3000 });
    queue.push(dragon, 0);
    queue.push(baron, 0);
    queue.configure({ maxVisible: 2 });
    queue.tick(1);
    expect(queue.visible).toHaveLength(2);
  });

  it('reports whether a tick changed what is shown', () => {
    const queue = new NoticeQueue({ maxVisible: 1, durationMs: 3000 });
    queue.push(dragon, 0);
    expect(queue.tick(100)).toBe(false);
    expect(queue.tick(3000)).toBe(true);
  });
});
