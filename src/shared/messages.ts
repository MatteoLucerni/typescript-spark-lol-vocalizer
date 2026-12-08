import type { AlertSound } from './alerts';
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
}

export type Team = 'ORDER' | 'CHAOS';

export interface MessageMap {
  play_audio: AlertSound;
  timers_update: TimersSnapshot;
  settings_state: SparkSettings;
  settings_request: { from: WindowName };
  settings_update: SparkSettings;
  timers_request: { from: WindowName };
}

export type MessageId = keyof MessageMap;

export function sendMessage<K extends MessageId>(target: WindowName, id: K, content: MessageMap[K]): void {
  overwolf.windows.sendMessage(target, id, content, () => undefined);
}

export type IncomingMessage = { [K in MessageId]: { id: K; content: MessageMap[K] } }[MessageId];

export function onMessage(handler: (message: IncomingMessage) => void): void {
  overwolf.windows.onMessageReceived.addListener(message => {
    handler({ id: message.id, content: message.content } as IncomingMessage);
  });
}
