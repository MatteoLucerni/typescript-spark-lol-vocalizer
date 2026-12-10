import { describe, expect, it } from 'vitest';
import { compareVersions, kChangelog, shouldAnnounce, sortedChanges } from '../src/shared/changelog';
import { isMessageKey } from '../src/shared/i18n';
import pkg from '../package.json';

describe('changelog data', () => {
  it('lists releases newest first with valid message keys', () => {
    for (let index = 1; index < kChangelog.length; index++) {
      expect(compareVersions(kChangelog[index - 1].version, kChangelog[index].version)).toBe(1);
    }
    for (const release of kChangelog) {
      expect(release.changes.length).toBeGreaterThan(0);
      expect(release.changes.length).toBeLessThanOrEqual(5);
      for (const change of release.changes) {
        expect(isMessageKey(change.text), change.text).toBe(true);
      }
    }
  });

  it('has an entry for the packaged app version', () => {
    expect(kChangelog[0].version).toBe(pkg.version);
  });

  it('orders changes as new, improved, fixed', () => {
    const kinds = sortedChanges({ version: '9.9.9', changes: [
      { kind: 'fixed', text: 'changelog.v1_2_0.volumeWrap' },
      { kind: 'new', text: 'changelog.v1_2_0.whatsNew' },
      { kind: 'improved', text: 'changelog.v1_1_0.firstBuffs' },
    ] }).map(change => change.kind);
    expect(kinds).toEqual(['new', 'improved', 'fixed']);
  });
});

describe('compareVersions', () => {
  it('compares numerically', () => {
    expect(compareVersions('1.10.0', '1.9.0')).toBe(1);
    expect(compareVersions('1.2.0', '1.2.0')).toBe(0);
    expect(compareVersions('1.0.9', '1.1.0')).toBe(-1);
  });
});

describe('shouldAnnounce', () => {
  it('stays quiet on a first install', () => {
    expect(shouldAnnounce(null, '1.2.0', false)).toBe(false);
  });

  it('announces to users updating from a version without the changelog', () => {
    expect(shouldAnnounce(null, '1.2.0', true)).toBe(true);
  });

  it('announces when a newer release was installed', () => {
    expect(shouldAnnounce('1.1.0', '1.2.0', true)).toBe(true);
  });

  it('stays quiet when the current release was already seen', () => {
    expect(shouldAnnounce('1.2.0', '1.2.0', true)).toBe(false);
  });

  it('stays quiet for a version with no changelog entry', () => {
    expect(shouldAnnounce('1.2.0', '1.2.1', true)).toBe(false);
  });

  it('ignores invalid versions', () => {
    expect(shouldAnnounce('1.1.0', 'dev', true)).toBe(false);
  });
});
