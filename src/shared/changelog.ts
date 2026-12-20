import type { MessageKey } from './i18n';

export type ChangeKind = 'new' | 'improved' | 'fixed';

export interface ChangelogEntry {
  kind: ChangeKind;
  text: MessageKey;
}

export interface ChangelogRelease {
  version: string;
  changes: readonly ChangelogEntry[];
}

const kChangeKinds: readonly ChangeKind[] = ['new', 'improved', 'fixed'];

export const kChangelog: readonly ChangelogRelease[] = [
  {
    version: '1.5.1',
    changes: [
      { kind: 'improved', text: 'changelog.v1_5_1.reorderFavorites' },
      { kind: 'fixed', text: 'changelog.v1_5_1.overlayTextSelection' },
    ],
  },
  {
    version: '1.5.0',
    changes: [
      { kind: 'new', text: 'changelog.v1_5_0.supportPage' },
    ],
  },
  {
    version: '1.4.3',
    changes: [
      { kind: 'improved', text: 'changelog.v1_4_3.performance' },
      { kind: 'improved', text: 'changelog.v1_4_3.security' },
    ],
  },
  {
    version: '1.4.2',
    changes: [
      { kind: 'improved', text: 'changelog.v1_4_2.midGameCatchUp' },
      { kind: 'fixed', text: 'changelog.v1_4_2.midGameQuiet' },
    ],
  },
  {
    version: '1.4.1',
    changes: [
      { kind: 'improved', text: 'changelog.v1_4_1.baronReminderOff' },
      { kind: 'improved', text: 'changelog.v1_4_1.presetButtons' },
      { kind: 'fixed', text: 'changelog.v1_4_1.campsGone' },
    ],
  },
  {
    version: '1.4.0',
    changes: [
      { kind: 'new', text: 'changelog.v1_4_0.livePresets' },
    ],
  },
  {
    version: '1.3.1',
    changes: [
      { kind: 'improved', text: 'changelog.v1_3_1.italianVoice' },
      { kind: 'improved', text: 'changelog.v1_3_1.italianTerms' },
    ],
  },
  {
    version: '1.3.0',
    changes: [
      { kind: 'new', text: 'changelog.v1_3_0.lanerCallouts' },
      { kind: 'new', text: 'changelog.v1_3_0.roleOverride' },
      { kind: 'improved', text: 'changelog.v1_3_0.lanerPresets' },
      { kind: 'improved', text: 'changelog.v1_3_0.hotkeysOff' },
      { kind: 'improved', text: 'changelog.v1_3_0.displayScaling' },
    ],
  },
  {
    version: '1.2.0',
    changes: [
      { kind: 'new', text: 'changelog.v1_2_0.whatsNew' },
      { kind: 'improved', text: 'changelog.v1_2_0.mergedCallouts' },
      { kind: 'improved', text: 'changelog.v1_2_0.fightHoldText' },
      { kind: 'fixed', text: 'changelog.v1_2_0.noticeJump' },
      { kind: 'fixed', text: 'changelog.v1_2_0.volumeWrap' },
    ],
  },
  {
    version: '1.1.0',
    changes: [
      { kind: 'new', text: 'changelog.v1_1_0.standalone' },
      { kind: 'new', text: 'changelog.v1_1_0.lateGame' },
      { kind: 'new', text: 'changelog.v1_1_0.goldReminder' },
      { kind: 'improved', text: 'changelog.v1_1_0.firstBuffs' },
      { kind: 'fixed', text: 'changelog.v1_1_0.jungleCamps' },
    ],
  },
  {
    version: '1.0.0',
    changes: [
      { kind: 'new', text: 'changelog.v1_0_0.redesign' },
      { kind: 'new', text: 'changelog.v1_0_0.liveTimers' },
      { kind: 'new', text: 'changelog.v1_0_0.acknowledge' },
      { kind: 'new', text: 'changelog.v1_0_0.presets' },
      { kind: 'new', text: 'changelog.v1_0_0.champSelect' },
    ],
  },
];

export const kChangelogSeenKey = 'spark.changelogSeen';

function parts(version: string): number[] {
  return version.split('.').map(part => Number.parseInt(part, 10) || 0);
}

export function compareVersions(a: string, b: string): number {
  const left = parts(a);
  const right = parts(b);
  for (let index = 0; index < Math.max(left.length, right.length); index++) {
    const diff = (left[index] ?? 0) - (right[index] ?? 0);
    if (diff !== 0) {
      return Math.sign(diff);
    }
  }
  return 0;
}

export function isVersion(value: unknown): value is string {
  return typeof value === 'string' && /^\d+\.\d+\.\d+$/.test(value);
}

export function sortedChanges(release: ChangelogRelease): ChangelogEntry[] {
  return [...release.changes].sort((a, b) => kChangeKinds.indexOf(a.kind) - kChangeKinds.indexOf(b.kind));
}

export function shouldAnnounce(lastSeen: string | null, current: string, existingUser: boolean, changelog: readonly ChangelogRelease[] = kChangelog): boolean {
  if (!isVersion(current)) {
    return false;
  }
  if (!isVersion(lastSeen)) {
    return existingUser && changelog.some(release => compareVersions(release.version, current) <= 0);
  }
  return changelog.some(release => compareVersions(release.version, lastSeen) > 0 && compareVersions(release.version, current) <= 0);
}
