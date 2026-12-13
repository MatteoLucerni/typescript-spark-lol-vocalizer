import type {
  BridgeMessage,
  FeaturesResult,
  GameEvent,
  GameInfoUpdate,
  HotkeysSnapshot,
  OverlayArea,
  ProcessState,
  SparkBridge,
} from '../../src/shared/bridge';
import type { WindowName } from '../../src/shared/constants';
import type { MessageId, MessageMap } from '../../src/shared/messages';

type Listener<T> = (payload: T) => void;

export interface SentMessage {
  target: WindowName;
  id: string;
  content: unknown;
}

class Channel<T> {
  private readonly listeners: Listener<T>[] = [];

  public add(listener: Listener<T>): void {
    this.listeners.push(listener);
  }

  public emit(payload: T): void {
    for (const listener of [...this.listeners]) {
      listener(payload);
    }
  }
}

export interface FakeBridgeOptions {
  settings?: string | null;
  process?: ProcessState;
  features?: FeaturesResult;
}

export class FakeBridge implements SparkBridge {
  public readonly sent: SentMessage[] = [];
  public readonly written: string[] = [];
  public readonly shownWindows: boolean[] = [];
  public readonly opened: string[] = [];
  public process: ProcessState;
  public settingsContent: string | null;
  public features: FeaturesResult;
  public featureRequests = 0;

  private readonly messages = new Channel<BridgeMessage>();
  private readonly gameEvents = new Channel<GameEvent>();
  private readonly gameInfo = new Channel<GameInfoUpdate>();
  private readonly processStates = new Channel<ProcessState>();
  private readonly phases = new Channel<string>();
  private readonly sessions = new Channel<string>();
  private readonly hotkeyPresses = new Channel<string>();

  constructor(options: FakeBridgeOptions = {}) {
    this.process = options.process ?? { clientRunning: false, gameRunning: false };
    this.settingsContent = options.settings ?? null;
    this.features = options.features ?? { success: true, supported: [] };
  }

  public sendMessage(target: WindowName, id: string, content: unknown): void {
    this.sent.push({ target, id, content: structuredClone(content) });
  }

  public onMessage(listener: Listener<BridgeMessage>): void {
    this.messages.add(listener);
  }

  public appVersion(): Promise<string> {
    return Promise.resolve('0.0.0-test');
  }

  public openExternal(url: string): void {
    this.opened.push(url);
  }

  public quit(): void {}

  public minimizeWindow(): void {}

  public toggleMaximizeWindow(): void {}

  public setWindowBounds(): void {}

  public startWindowDrag(): void {}

  public releaseFocus(): void {}

  public onWindowDragEnd(): void {}

  public showWindows(inGame: boolean): void {
    this.shownWindows.push(inGame);
  }

  public toggleDesktop(): void {}

  public readSettings(): Promise<string | null> {
    return Promise.resolve(this.settingsContent);
  }

  public writeSettings(content: string): Promise<boolean> {
    this.settingsContent = content;
    this.written.push(content);
    return Promise.resolve(true);
  }

  public processState(): Promise<ProcessState> {
    return Promise.resolve({ ...this.process });
  }

  public onProcessState(listener: Listener<ProcessState>): void {
    this.processStates.add(listener);
  }

  public setRequiredFeatures(): Promise<FeaturesResult> {
    this.featureRequests++;
    return Promise.resolve(this.features);
  }

  public onGameEvent(listener: Listener<GameEvent>): void {
    this.gameEvents.add(listener);
  }

  public onGameInfo(listener: Listener<GameInfoUpdate>): void {
    this.gameInfo.add(listener);
  }

  public onGameflowPhase(listener: Listener<string>): void {
    this.phases.add(listener);
  }

  public onChampSelectSession(listener: Listener<string>): void {
    this.sessions.add(listener);
  }

  public lcuRequest(): Promise<{ ok: boolean; data: string }> {
    return Promise.resolve({ ok: false, data: '' });
  }

  public overlayArea(): Promise<OverlayArea | null> {
    return Promise.resolve(null);
  }

  public onOverlayArea(): void {}

  public displayScale(): Promise<number> {
    return Promise.resolve(1);
  }

  public onDisplayScale(): void {}

  public onWindowShown(): void {}

  public hotkeys(): Promise<HotkeysSnapshot> {
    return Promise.resolve({ enabled: false, hotkeys: [] });
  }

  public assignHotkey(): Promise<'ok'> {
    return Promise.resolve('ok');
  }

  public unassignHotkey(): Promise<boolean> {
    return Promise.resolve(true);
  }

  public setHotkeysEnabled(enabled: boolean): Promise<HotkeysSnapshot> {
    return Promise.resolve({ enabled, hotkeys: [] });
  }

  public resetHotkeys(): Promise<HotkeysSnapshot> {
    return Promise.resolve({ enabled: false, hotkeys: [] });
  }

  public onHotkeysChanged(): void {}

  public onHotkeyPressed(listener: Listener<string>): void {
    this.hotkeyPresses.add(listener);
  }

  public deliver<K extends MessageId>(id: K, content: MessageMap[K]): void {
    this.messages.emit({ id, content });
  }

  public clock(seconds: number): void {
    this.gameEvents.emit({ key: 'match_clock', value: String(seconds) });
  }

  public gameEvent(key: string, value: unknown = ''): void {
    this.gameEvents.emit({ key, value });
  }

  public info(category: string, key: string, value: unknown): void {
    this.gameInfo.emit({ category, key, value });
  }

  public setProcess(state: ProcessState): void {
    this.process = { ...state };
    this.processStates.emit({ ...state });
  }

  public gameflowPhase(phase: string): void {
    this.phases.emit(phase);
  }

  public pressHotkey(name: string): void {
    this.hotkeyPresses.emit(name);
  }

  public messagesTo<K extends MessageId>(target: WindowName, id: K): MessageMap[K][] {
    return this.sent.filter(item => item.target === target && item.id === id).map(item => item.content as MessageMap[K]);
  }

  public clear(): void {
    this.sent.length = 0;
  }
}
