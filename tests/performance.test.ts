import { mkdtemp, readFile, rm } from 'fs/promises';
import { promises as fs } from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { lcuPollDelay, lookupDelay } from '../src/main/LcuService';
import { processPollDelay } from '../src/main/ProcessMonitor';
import { SettingsFile } from '../src/main/settingsFile';
import { NoticeQueue } from '../src/shared/notices/NoticeQueue';

describe('process polling', () => {
  it('polls less often while a match runs or League is closed', () => {
    const client = processPollDelay({ clientRunning: true, gameRunning: false });
    expect(processPollDelay({ clientRunning: true, gameRunning: true })).toBeGreaterThan(client);
    expect(processPollDelay({ clientRunning: false, gameRunning: false })).toBeGreaterThan(client);
  });
});

describe('client polling', () => {
  it('slows down during a match and stays fast in the lobby and champ select', () => {
    expect(lcuPollDelay('InProgress')).toBeGreaterThan(lcuPollDelay('ChampSelect'));
    expect(lcuPollDelay('ReadyCheck')).toBe(lcuPollDelay(null));
  });

  it('backs off the client lookup after each failure, up to a limit', () => {
    expect(lookupDelay(0)).toBe(5000);
    expect(lookupDelay(1)).toBe(10000);
    expect(lookupDelay(2)).toBe(20000);
    expect(lookupDelay(10)).toBe(30000);
  });
});

describe('SettingsFile', () => {
  let folder = '';

  afterEach(async () => {
    vi.restoreAllMocks();
    if (folder) {
      await rm(folder, { recursive: true, force: true });
    }
  });

  it('writes a burst of changes once or twice and keeps the latest', async () => {
    folder = await mkdtemp(path.join(os.tmpdir(), 'spark-settings-'));
    const file = new SettingsFile(path.join(folder, 'settings.json'));
    const writes = vi.spyOn(fs, 'writeFile');
    const results = Array.from({ length: 60 }, (_, index) => file.write(JSON.stringify({ volume: index })));
    expect(await Promise.all(results)).toEqual(Array(60).fill(true));
    expect(writes.mock.calls.length).toBeLessThanOrEqual(2);
    expect(JSON.parse(await readFile(path.join(folder, 'settings.json'), 'utf8'))).toEqual({ volume: 59 });
  });
});

describe('NoticeQueue deadline', () => {
  it('reports when the next notice expires or goes stale', () => {
    const queue = new NoticeQueue({ maxVisible: 1, durationMs: 3000, staleMs: 6000 });
    expect(queue.nextDeadline()).toBeNull();
    queue.push({ text: 'Dragon', priority: 3 }, 0);
    expect(queue.nextDeadline()).toBe(3000);
    queue.push({ text: 'Baron', priority: 3 }, 1000);
    expect(queue.nextDeadline()).toBe(3000);
    queue.tick(3000);
    expect(queue.nextDeadline()).toBe(6000);
    queue.tick(6000);
    expect(queue.nextDeadline()).toBeNull();
  });
});
