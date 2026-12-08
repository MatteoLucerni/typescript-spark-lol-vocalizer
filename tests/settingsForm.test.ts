import { describe, expect, it } from 'vitest';
import { outputModeOf, withOutputMode } from '../src/windows/common/SettingsForm';
import { formatBinding } from '../src/windows/common/HotkeyEditor';
import { kDefaultSettings, normalizeSettings } from '../src/shared/settings';

describe('output mode', () => {
  it('defaults to voice only', () => {
    expect(outputModeOf(kDefaultSettings)).toBe('voice');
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
  it('keeps notices off by default', () => {
    expect(kDefaultSettings.notices).toBe(false);
    expect(kDefaultSettings.voiceOutput).toBe(true);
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
