import { describe, expect, it } from 'vitest';
import type { TimersSnapshot } from '../src/shared/messages';
import { buildTimerRows, sideLabel } from '../src/windows/desktop/live/timerRows';
import { pushLogEntry } from '../src/windows/desktop/live/CalloutLog';

const base: TimersSnapshot = {
  clock: 870,
  team: 'ORDER',
  nextDragon: 905,
  nextDragonIsElder: false,
  dragonAlive: false,
  nextBaron: 1200,
  baronAlive: false,
  nextCannon: 950,
  gold: 1500,
  muted: false,
  eventsAvailable: true,
  synced: true,
  detectedRole: null,
  roleOverride: null,
};

describe('buildTimerRows', () => {
  it('shows no countdown until the match clock arrives', () => {
    const rows = buildTimerRows({ ...base, clock: 0, synced: false });
    expect(rows.map(row => row.state)).toEqual(['unknown', 'unknown', 'unknown']);
    expect(rows.map(row => row.value)).toEqual(['-', '-', '-']);
  });

  it('orders timers soonest first', () => {
    expect(buildTimerRows(base).map(row => row.id)).toEqual(['dragon', 'cannon', 'baron']);
  });

  it('marks timers under 30 seconds as soon', () => {
    const rows = buildTimerRows({ ...base, clock: 880 });
    expect(rows[0]).toMatchObject({ id: 'dragon', state: 'soon', value: '0:25' });
    expect(rows.find(row => row.id === 'baron')?.state).toBe('waiting');
  });

  it('shows objectives on the map first', () => {
    const rows = buildTimerRows({ ...base, nextBaron: null, baronAlive: true });
    expect(rows[0]).toMatchObject({ id: 'baron', state: 'up', value: 'UP' });
  });

  it('puts unknown timers last', () => {
    const rows = buildTimerRows({ ...base, nextCannon: null });
    expect(rows[rows.length - 1]).toMatchObject({ id: 'cannon', state: 'unknown' });
  });

  it('labels the Elder Dragon', () => {
    expect(buildTimerRows({ ...base, nextDragonIsElder: true }).find(row => row.id === 'dragon')?.label).toBe('Elder Dragon');
  });

  it('names the side in words', () => {
    expect(sideLabel('ORDER')).toBe('Blue side');
    expect(sideLabel('CHAOS')).toBe('Red side');
    expect(sideLabel(null)).toBeNull();
  });
});

describe('callout log', () => {
  it('keeps the newest entries first and caps the size', () => {
    let entries = pushLogEntry([], { clock: 1, text: 'a' }, 2);
    entries = pushLogEntry(entries, { clock: 2, text: 'b' }, 2);
    entries = pushLogEntry(entries, { clock: 3, text: 'c' }, 2);
    expect(entries.map(entry => entry.text)).toEqual(['c', 'b']);
  });
});
