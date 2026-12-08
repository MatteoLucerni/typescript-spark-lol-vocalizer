import { describe, expect, it } from 'vitest';
import { outputModeOf, withOutputMode } from '../src/windows/common/SettingsForm';
import { formatBinding } from '../src/windows/common/HotkeyEditor';
import { kDefaultSettings, normalizeSettings } from '../src/shared/settings';

describe('output mode', () => {
  it('defaults to voice and notices', () => {
    expect(outputModeOf(kDefaultSettings)).toBe('both');
  });

  it('maps each mode to voice and notice flags', () => {
    expect(withOutputMode(kDefaultSettings, 'visual')).toMatchObject({ voiceOutput: false, notices: true });
    expect(withOutputMode(kDefaultSettings, 'both')).toMatchObject({ voiceOutput: true, notices: true });
    expect(withOutputMode(kDefaultSettings, 'voice')).toMatchObject({ voiceOutput: true, notices: false });
  });

  it('round trips every mode', () => {
    for (const mode of ['voice', 'visual', 'both'] as const) {
      expect(outputModeOf(withOutputMode(kDefaultSettings, mode))).toBe(mode);
    }
  });
});

describe('notice settings', () => {
  it('turns voice and notices on by default', () => {
    expect(kDefaultSettings.notices).toBe(true);
    expect(kDefaultSettings.voiceOutput).toBe(true);
  });

  it('keeps acknowledge mode opt-in with clamped reminder intervals', () => {
    expect(kDefaultSettings.acknowledgeMode).toBe(false);
    const settings = normalizeSettings({ remindDragon: 900, remindBuffs: -5, remindScuttle: 0 });
    expect(settings.remindDragon).toBe(300);
    expect(settings.remindBuffs).toBe(0);
    expect(settings.remindScuttle).toBe(0);
  });

  it('clamps notice duration and visible count', () => {
    const settings = normalizeSettings({ noticeDuration: 30, noticeMaxVisible: 0 });
    expect(settings.noticeDuration).toBe(5);
    expect(settings.noticeMaxVisible).toBe(1);
  });
});

describe('formatBinding', () => {
  it('formats modifiers and keys', () => {
    expect(formatBinding({ ctrlKey: true, shiftKey: true, altKey: false, key: 'm' })).toBe('Ctrl+Shift+M');
    expect(formatBinding({ ctrlKey: false, shiftKey: false, altKey: true, key: 'F5' })).toBe('Alt+F5');
  });
});
