import type { AlertKey, AlertSound } from './alerts';
import { bridge } from './bridge';
import type { CalloutNotice } from './callouts';
import type { Role } from './roles';
import type { SparkSettings } from './settings';
import type { WindowName } from './constants';

export interface TimersSnapshot {
  clock: number;
  team: Team | null;
  nextDragon: number | null;
  nextDragonIsElder: boolean;
  dragonAlive: boolean;
  nextBaron: number | null;
  baronAlive: boolean;
  nextCannon: number | null;
  gold: number | null;
  muted: boolean;
  eventsAvailable: boolean;
  synced: boolean;
  detectedRole: Role | null;
  roleOverride: Role | null;
}

export type Team = 'ORDER' | 'CHAOS';

export interface CalloutMessage {
  key: AlertKey;
  sound: AlertSound;
  notice: CalloutNotice | null;
  voice: boolean;
  clock: number;
}

export interface PendingNotice {
  id: number;
  alert: AlertKey;
}

export interface ClientStatus {
  leagueClient: boolean;
}

export interface MessageMap {
  callout: CalloutMessage;
  show_notice: CalloutNotice;
  mute_state: { muted: boolean };
  pending_notices: { items: PendingNotice[] };
  pending_request: { from: WindowName };
  notice_remind: { id: number };
  notice_acknowledge: { from: WindowName; id: number };
  notice_preview: { from: WindowName };
  mute_toggle: { from: WindowName };
  client_status: ClientStatus;
  match_state: { inMatch: boolean };
  client_status_request: { from: WindowName };
  timers_update: TimersSnapshot;
  settings_state: SparkSettings;
  settings_request: { from: WindowName };
  settings_update: { from: WindowName; settings: SparkSettings };
  timers_request: { from: WindowName };
  role_override: { from: WindowName; role: Role | null };
}

export type MessageId = keyof MessageMap;

export function sendMessage<K extends MessageId>(target: WindowName, id: K, content: MessageMap[K]): void {
  bridge().sendMessage(target, id, content);
}

export type IncomingMessage = { [K in MessageId]: { id: K; content: MessageMap[K] } }[MessageId];

export function onMessage(handler: (message: IncomingMessage) => void): void {
  bridge().onMessage(message => {
    handler({ id: message.id, content: message.content } as IncomingMessage);
  });
}
