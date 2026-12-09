import type { AlertKey } from '../../shared/alerts';
import type { PendingNotice, Team } from '../../shared/messages';
import type { SettingKey, SparkSettings } from '../../shared/settings';

export type ReminderSubject =
  | 'allyRed'
  | 'allyBlue'
  | 'scuttleBot'
  | 'scuttleTop'
  | 'dragon'
  | 'baron'
  | 'riftHerald'
  | 'voidgrubs'
  | 'gold';

export interface ReminderSpec {
  subject: ReminderSubject;
  interval: SettingKey;
  voice: AlertKey;
}

export const kReminderSpecs: Readonly<Partial<Record<AlertKey, ReminderSpec>>> = {
  redSpawn: { subject: 'allyRed', interval: 'remindBuffs', voice: 'redStillUp' },
  blueSpawn: { subject: 'allyBlue', interval: 'remindBuffs', voice: 'blueStillUp' },
  scuttleBotSpawn: { subject: 'scuttleBot', interval: 'remindScuttle', voice: 'scuttleBotStillUp' },
  scuttleTopSpawn: { subject: 'scuttleTop', interval: 'remindScuttle', voice: 'scuttleTopStillUp' },
  dragonSpawn: { subject: 'dragon', interval: 'remindDragon', voice: 'dragonStillUp' },
  baronSpawn: { subject: 'baron', interval: 'remindBaron', voice: 'baronStillUp' },
  riftHeraldSpawn: { subject: 'riftHerald', interval: 'remindHerald', voice: 'riftHeraldStillUp' },
  voidgrubsSpawn: { subject: 'voidgrubs', interval: 'remindVoidgrubs', voice: 'voidgrubsStillUp' },
  gold: { subject: 'gold', interval: 'remindGold', voice: 'goldStillUp' },
};

export const kMaxPendingReminders = 4;
export const kMaxVoiceReminders = 5;

const kNeutralCampSubjects: Readonly<Record<string, ReminderSubject>> = {
  'Scuttle Crab River Bot side': 'scuttleBot',
  'Scuttle Crab River Top side': 'scuttleTop',
  Dragon: 'dragon',
  Baron: 'baron',
  'Rift Herald': 'riftHerald',
  VoidGrubs: 'voidgrubs',
};

const kKillEventSubjects: Readonly<Record<string, ReminderSubject>> = {
  DragonKill: 'dragon',
  BaronKill: 'baron',
  HeraldKill: 'riftHerald',
};

export function campSubject(name: string, team: Team | null): ReminderSubject | null {
  const isRed = name.startsWith('Red ');
  if (isRed || name.startsWith('Blue ')) {
    const ally = (team === 'ORDER' && name.includes('West')) || (team === 'CHAOS' && name.includes('East'));
    if (!ally) {
      return null;
    }
    return isRed ? 'allyRed' : 'allyBlue';
  }
  return kNeutralCampSubjects[name] ?? null;
}

export function subjectCamp(subject: ReminderSubject, team: Team | null): string | null {
  if (subject === 'allyRed' || subject === 'allyBlue') {
    if (!team) {
      return null;
    }
    return `${subject === 'allyRed' ? 'Red' : 'Blue'} ${team === 'ORDER' ? 'West' : 'East'}`;
  }
  return Object.keys(kNeutralCampSubjects).find(name => kNeutralCampSubjects[name] === subject) ?? null;
}

export function killEventSubject(eventName: string): ReminderSubject | null {
  return kKillEventSubjects[eventName] ?? null;
}

export function acknowledgeActive(settings: SparkSettings): boolean {
  return settings.notices && settings.acknowledgeMode;
}

export function reminderInterval(alert: AlertKey, settings: SparkSettings): number {
  const spec = kReminderSpecs[alert];
  if (!spec || !acknowledgeActive(settings)) {
    return 0;
  }
  const value = settings[spec.interval];
  return typeof value === 'number' && value > 0 ? value : 0;
}

export interface Reminder {
  id: number;
  alert: AlertKey;
  subject: ReminderSubject;
  priority: number;
  since: number;
  nextAt: number | null;
  spoken: number;
}

export class ReminderTracker {
  private nextId = 1;
  private items: Reminder[] = [];
  private lastClock = 0;

  public get pending(): readonly Reminder[] {
    return this.items;
  }

  public clear(): boolean {
    const changed = this.items.length > 0;
    this.items = [];
    this.lastClock = 0;
    return changed;
  }

  public add(alert: AlertKey, priority: number, clock: number, settings: SparkSettings): boolean {
    const spec = kReminderSpecs[alert];
    const interval = reminderInterval(alert, settings);
    if (!spec || interval === 0) {
      return false;
    }
    this.items = this.items.filter(item => item.subject !== spec.subject);
    this.items.push({ id: this.nextId++, alert, subject: spec.subject, priority, since: clock, nextAt: clock + interval, spoken: 0 });
    while (this.items.length > kMaxPendingReminders) {
      const drop = [...this.items].sort((a, b) => a.priority - b.priority || a.since - b.since || a.id - b.id)[0];
      this.items = this.items.filter(item => item !== drop);
    }
    return true;
  }

  public acknowledge(id: number): boolean {
    const before = this.items.length;
    this.items = this.items.filter(item => item.id !== id);
    return this.items.length !== before;
  }

  public acknowledgeOldest(): boolean {
    const oldest = this.items[0];
    return oldest ? this.acknowledge(oldest.id) : false;
  }

  public resolve(subjects: readonly ReminderSubject[]): boolean {
    if (subjects.length === 0) {
      return false;
    }
    const before = this.items.length;
    this.items = this.items.filter(item => !subjects.includes(item.subject));
    return this.items.length !== before;
  }

  public due(clock: number, settings: SparkSettings): Reminder[] {
    if (clock < this.lastClock - 5) {
      this.clear();
    }
    this.lastClock = clock;
    const due: Reminder[] = [];
    for (const item of this.items) {
      if (item.nextAt === null || item.nextAt > clock) {
        continue;
      }
      const interval = reminderInterval(item.alert, settings);
      item.spoken += 1;
      item.nextAt = interval > 0 && item.spoken < kMaxVoiceReminders ? clock + interval : null;
      due.push(item);
    }
    return due;
  }

  public snapshot(): PendingNotice[] {
    return this.items.map(item => ({ id: item.id, alert: item.alert }));
  }
}

export function reminderVoice(alert: AlertKey): AlertKey | null {
  return kReminderSpecs[alert]?.voice ?? null;
}
