import type { AlertKey } from '../../shared/alerts';
import { CalloutCategory, kCalloutNotices } from '../../shared/callouts';
import { ReminderSubject, kReminderSpecs } from './reminders';

const kAlwaysOnCategories: ReadonlySet<CalloutCategory> = new Set(['objective', 'death', 'structure', 'system']);

function spawnAlertFor(alert: AlertKey): AlertKey {
  const spawn = (Object.keys(kReminderSpecs) as AlertKey[]).find(key => kReminderSpecs[key]?.voice === alert);
  return spawn ?? alert;
}

export function isQuietedLate(alert: AlertKey): boolean {
  const notice = kCalloutNotices[spawnAlertFor(alert)];
  return notice !== null && !kAlwaysOnCategories.has(notice.category);
}

export const kQuietedLateSubjects: readonly ReminderSubject[] = Object.entries(kReminderSpecs)
  .filter(([key]) => isQuietedLate(key as AlertKey))
  .flatMap(([, spec]) => spec ? [spec.subject] : []);
