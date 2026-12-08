import { describe, expect, it } from 'vitest';
import { bindingModifiers, parseSavedBindings } from '../src/windows/common/hotkeyBindings';

describe('bindingModifiers', () => {
  it('reads modifiers from an Overwolf binding label', () => {
    expect(bindingModifiers('Ctrl+Shift+M')).toEqual({ ctrl: true, alt: false, shift: true });
    expect(bindingModifiers('Alt+F')).toEqual({ ctrl: false, alt: true, shift: false });
    expect(bindingModifiers('F')).toEqual({ ctrl: false, alt: false, shift: false });
  });
});

describe('parseSavedBindings', () => {
  it('returns null when hotkeys were never turned off', () => {
    expect(parseSavedBindings(null)).toBeNull();
  });

  it('keeps valid entries only', () => {
    const raw = JSON.stringify({
      spark_mute: { virtualKey: 77, modifiers: { ctrl: true, alt: false, shift: true } },
      broken: { virtualKey: 'x' },
    });
    expect(parseSavedBindings(raw)).toEqual({ spark_mute: { virtualKey: 77, modifiers: { ctrl: true, alt: false, shift: true } } });
  });

  it('treats corrupt data as an empty saved set', () => {
    expect(parseSavedBindings('nope')).toEqual({});
    expect(parseSavedBindings('[1]')).toEqual({});
  });
});
