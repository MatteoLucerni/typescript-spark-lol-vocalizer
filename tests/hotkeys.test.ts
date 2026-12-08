import { describe, expect, it } from 'vitest';
import { acceleratorKey, kDefaultHotkeys, normalizeStoredHotkeys, toAccelerator } from '../src/shared/hotkeys';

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
  it('falls back to the defaults', () => {
    expect(normalizeStoredHotkeys(null)).toEqual({ enabled: true, bindings: { ...kDefaultHotkeys } });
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
