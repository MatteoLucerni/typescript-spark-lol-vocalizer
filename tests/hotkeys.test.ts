import { describe, expect, it } from 'vitest';
import { acceleratorKey, kDefaultHotkeys, normalizeStoredHotkeys, parseAccelerator, toAccelerator } from '../src/shared/hotkeys';

describe('acceleratorKey', () => {
  it('maps physical key codes to accelerator keys', () => {
    expect(acceleratorKey('KeyM')).toBe('M');
    expect(acceleratorKey('Digit5')).toBe('5');
    expect(acceleratorKey('Numpad3')).toBe('num3');
    expect(acceleratorKey('F12')).toBe('F12');
    expect(acceleratorKey('ArrowUp')).toBe('Up');
    expect(acceleratorKey('Backquote')).toBe('`');
  });

  it('rejects keys it cannot register', () => {
    expect(acceleratorKey('F25')).toBeNull();
    expect(acceleratorKey('ShiftLeft')).toBeNull();
    expect(acceleratorKey('Escape')).toBeNull();
  });
});

describe('toAccelerator', () => {
  it('orders modifiers and requires at least one', () => {
    expect(toAccelerator({ code: 'KeyM', ctrl: true, alt: false, shift: true })).toBe('Ctrl+Shift+M');
    expect(toAccelerator({ code: 'F5', ctrl: false, alt: true, shift: false })).toBe('Alt+F5');
    expect(toAccelerator({ code: 'KeyM', ctrl: false, alt: false, shift: false })).toBeNull();
    expect(toAccelerator({ code: 'Escape', ctrl: true, alt: false, shift: false })).toBeNull();
  });
});

describe('normalizeStoredHotkeys', () => {
  it('falls back to the defaults with hotkeys turned off', () => {
    expect(normalizeStoredHotkeys(null)).toEqual({ enabled: false, bindings: { ...kDefaultHotkeys } });
    expect(normalizeStoredHotkeys({ bindings: {} }).enabled).toBe(false);
  });

  it('keeps hotkeys on when the user turned them on', () => {
    expect(normalizeStoredHotkeys({ enabled: true, bindings: {} }).enabled).toBe(true);
  });

  it('keeps stored bindings and removals, and drops unknown or broken entries', () => {
    const stored = normalizeStoredHotkeys({
      enabled: false,
      bindings: { spark_mute: 'Alt+M', spark_notices: null, spark_acknowledge: 42, unknown: 'Ctrl+U' },
    });
    expect(stored.enabled).toBe(false);
    expect(stored.bindings).toEqual({
      spark_showhide: 'Ctrl+F',
      spark_mute: 'Alt+M',
      spark_notices: null,
      spark_acknowledge: 'Ctrl+Shift+A',
    });
  });
});

describe('parseAccelerator', () => {
  it('reads back every accelerator toAccelerator builds', () => {
    for (const code of ['KeyM', 'Digit5', 'Numpad3', 'F12', 'ArrowUp', 'Backquote', 'Minus', 'Space']) {
      const keys = { code, ctrl: true, alt: false, shift: true };
      expect(parseAccelerator(toAccelerator(keys) as string)).toEqual(keys);
    }
  });

  it('reads the default hotkeys', () => {
    expect(parseAccelerator('Ctrl+F')).toEqual({ code: 'KeyF', ctrl: true, alt: false, shift: false });
    expect(parseAccelerator('Ctrl+Shift+M')).toEqual({ code: 'KeyM', ctrl: true, alt: false, shift: true });
  });

  it('rejects accelerators Spark never stores', () => {
    expect(parseAccelerator('Super+M')).toBeNull();
    expect(parseAccelerator('M')).toBeNull();
    expect(parseAccelerator('Shift+Ctrl+M')).toBeNull();
  });
});
