import type { AlertKey } from '../../shared/alerts';
import { kAlerts } from '../../shared/alerts';

export function isAlertKey(value: string): value is AlertKey {
  return Object.prototype.hasOwnProperty.call(kAlerts, value);
}

export const kPreviewAlert: AlertKey = 'dragonOneMinute';
