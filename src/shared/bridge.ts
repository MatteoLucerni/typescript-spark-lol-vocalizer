import type { WindowName } from './constants';

export interface Size {
  width: number;
  height: number;
}

export interface Bounds extends Size {
  x: number;
  y: number;
}

export interface OverlayArea extends Size {
  scale: number;
}

export interface BridgeMessage {
  id: string;
  content: unknown;
}

export interface GameEvent {
  key: string;
  value: unknown;
}

export interface GameInfoUpdate {
  category: string;
  key: string;
  value: unknown;
}

export interface FeaturesResult {
  success: boolean;
  supported: string[];
}

export interface ProcessState {
  clientRunning: boolean;
  gameRunning: boolean;
}

export interface LcuResponse {
  ok: boolean;
  data: string;
}

export type LcuMethod = 'GET' | 'POST' | 'PATCH';

export interface HotkeyKeys {
  code: string;
  ctrl: boolean;
  alt: boolean;
  shift: boolean;
}

export interface HotkeyState {
  name: string;
  binding: string | null;
}

export interface HotkeysSnapshot {
  enabled: boolean;
  hotkeys: HotkeyState[];
}

export type HotkeyResult = 'ok' | 'invalid' | 'taken';

export interface SparkBridge {
  sendMessage(target: WindowName, id: string, content: unknown): void;
  onMessage(listener: (message: BridgeMessage) => void): void;
  appVersion(): Promise<string>;
  openExternal(url: string): void;
  quit(): void;
  minimizeWindow(): void;
  toggleMaximizeWindow(): void;
  setWindowBounds(bounds: Bounds): void;
  startWindowDrag(): void;
  releaseFocus(): void;
  onWindowDragEnd(listener: (bounds: Bounds) => void): void;
  showWindows(inGame: boolean): void;
  toggleDesktop(): void;
  readSettings(): Promise<string | null>;
  writeSettings(content: string): Promise<boolean>;
  processState(): Promise<ProcessState>;
  onProcessState(listener: (state: ProcessState) => void): void;
  setRequiredFeatures(features: string[]): Promise<FeaturesResult>;
  onGameEvent(listener: (event: GameEvent) => void): void;
  onGameInfo(listener: (update: GameInfoUpdate) => void): void;
  onGameflowPhase(listener: (phase: string) => void): void;
  onChampSelectSession(listener: (raw: string) => void): void;
  lcuRequest(method: LcuMethod, path: string, body: string | null): Promise<LcuResponse>;
  overlayArea(): Promise<OverlayArea | null>;
  onOverlayArea(listener: (area: OverlayArea) => void): void;
  displayScale(): Promise<number>;
  onDisplayScale(listener: (scale: number) => void): void;
  onWindowShown(listener: (shown: boolean) => void): void;
  hotkeys(): Promise<HotkeysSnapshot>;
  assignHotkey(name: string, keys: HotkeyKeys): Promise<HotkeyResult>;
  unassignHotkey(name: string): Promise<boolean>;
  setHotkeysEnabled(enabled: boolean): Promise<HotkeysSnapshot>;
  resetHotkeys(): Promise<HotkeysSnapshot>;
  onHotkeysChanged(listener: (snapshot: HotkeysSnapshot) => void): void;
  onHotkeyPressed(listener: (name: string) => void): void;
}

declare global {
  interface Window {
    spark: SparkBridge;
  }
}

export function bridge(): SparkBridge {
  return window.spark;
}
