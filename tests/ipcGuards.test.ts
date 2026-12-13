import { describe, expect, it } from 'vitest';
import { isAllowedExternalUrl, isAllowedLcuBody, isAllowedSettings, kMaxSettingsLength, parseBounds, parseHotkeyKeys } from '../src/main/ipcGuards';

describe('isAllowedExternalUrl', () => {
  it('allows the Spark website, the GitHub repository and the Ko-fi page', () => {
    expect(isAllowedExternalUrl('https://sparklol.com/')).toBe(true);
    expect(isAllowedExternalUrl('https://sparklol.com/guides/')).toBe(true);
    expect(isAllowedExternalUrl('https://github.com/MatteoLucerni/typescript-spark-lol-vocalizer/issues')).toBe(true);
    expect(isAllowedExternalUrl('https://github.com/MatteoLucerni/typescript-spark-lol-vocalizer')).toBe(true);
    expect(isAllowedExternalUrl('https://ko-fi.com/slivehcs')).toBe(true);
  });

  it('rejects other hosts, schemes and credentials', () => {
    expect(isAllowedExternalUrl('https://example.com/')).toBe(false);
    expect(isAllowedExternalUrl('https://sparklol.com.example.com/')).toBe(false);
    expect(isAllowedExternalUrl('http://sparklol.com/')).toBe(false);
    expect(isAllowedExternalUrl('file:///C:/Windows/System32/calc.exe')).toBe(false);
    expect(isAllowedExternalUrl('https://user:pass@sparklol.com/')).toBe(false);
    expect(isAllowedExternalUrl('https://sparklol.com:8443/')).toBe(false);
    expect(isAllowedExternalUrl('not a url')).toBe(false);
    expect(isAllowedExternalUrl(42)).toBe(false);
  });
});

describe('parseBounds', () => {
  it('accepts finite bounds', () => {
    expect(parseBounds({ x: -1920, y: 10.5, width: 300, height: 80 })).toEqual({ x: -1920, y: 10.5, width: 300, height: 80 });
  });

  it('rejects missing, non-finite or huge values', () => {
    expect(parseBounds(null)).toBeNull();
    expect(parseBounds({ x: 0, y: 0, width: 100 })).toBeNull();
    expect(parseBounds({ x: Number.NaN, y: 0, width: 100, height: 100 })).toBeNull();
    expect(parseBounds({ x: 0, y: 0, width: Number.POSITIVE_INFINITY, height: 100 })).toBeNull();
    expect(parseBounds({ x: 0, y: 0, width: 100000, height: 100 })).toBeNull();
    expect(parseBounds({ x: 0, y: 0, width: -5, height: 100 })).toBeNull();
    expect(parseBounds({ x: '0', y: 0, width: 100, height: 100 })).toBeNull();
  });
});

describe('parseHotkeyKeys', () => {
  it('accepts a well formed key combination', () => {
    expect(parseHotkeyKeys({ code: 'KeyF', ctrl: true, alt: false, shift: false, extra: 1 })).toEqual({ code: 'KeyF', ctrl: true, alt: false, shift: false });
  });

  it('rejects malformed input', () => {
    expect(parseHotkeyKeys(null)).toBeNull();
    expect(parseHotkeyKeys('Ctrl+F')).toBeNull();
    expect(parseHotkeyKeys({ code: 'KeyF', ctrl: 1, alt: false, shift: false })).toBeNull();
    expect(parseHotkeyKeys({ ctrl: true, alt: false, shift: false })).toBeNull();
  });
});

describe('isAllowedLcuBody', () => {
  it('allows no body or a small JSON body', () => {
    expect(isAllowedLcuBody(null)).toBe(true);
    expect(isAllowedLcuBody(undefined)).toBe(true);
    expect(isAllowedLcuBody('{"championId":157}')).toBe(true);
  });

  it('rejects invalid or oversized bodies', () => {
    expect(isAllowedLcuBody('{not json')).toBe(false);
    expect(isAllowedLcuBody(`"${'a'.repeat(20000)}"`)).toBe(false);
    expect(isAllowedLcuBody({ championId: 157 })).toBe(false);
  });
});

describe('isAllowedSettings', () => {
  it('limits settings to a string of reasonable size', () => {
    expect(isAllowedSettings('{"volume":80}')).toBe(true);
    expect(isAllowedSettings('a'.repeat(kMaxSettingsLength + 1))).toBe(false);
    expect(isAllowedSettings({ volume: 80 })).toBe(false);
  });
});
