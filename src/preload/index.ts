import { contextBridge, ipcRenderer } from 'electron';
import type { SparkBridge } from '../shared/bridge';
import { kIpc } from '../shared/ipc';

function listen<T>(channel: string, listener: (payload: T) => void): void {
  ipcRenderer.on(channel, (_event, payload: T) => listener(payload));
}

const api: SparkBridge = {
  sendMessage: (target, id, content) => ipcRenderer.send(kIpc.sendMessage, target, id, content),
  onMessage: listener => listen(kIpc.message, listener),
  appVersion: () => ipcRenderer.invoke(kIpc.appVersion),
  openExternal: url => ipcRenderer.send(kIpc.openExternal, url),
  quit: () => ipcRenderer.send(kIpc.quit),
  minimizeWindow: () => ipcRenderer.send(kIpc.minimizeWindow),
  toggleMaximizeWindow: () => ipcRenderer.send(kIpc.toggleMaximizeWindow),
  setWindowBounds: bounds => ipcRenderer.send(kIpc.setWindowBounds, bounds),
  startWindowDrag: () => ipcRenderer.send(kIpc.startWindowDrag),
  releaseFocus: () => ipcRenderer.send(kIpc.releaseFocus),
  onWindowDragEnd: listener => listen(kIpc.windowDragEnd, listener),
  showWindows: inGame => ipcRenderer.send(kIpc.showWindows, inGame),
  toggleDesktop: () => ipcRenderer.send(kIpc.toggleDesktop),
  readSettings: () => ipcRenderer.invoke(kIpc.readSettings),
  writeSettings: content => ipcRenderer.invoke(kIpc.writeSettings, content),
  processState: () => ipcRenderer.invoke(kIpc.processState),
  onProcessState: listener => listen(kIpc.processStateChanged, listener),
  setRequiredFeatures: features => ipcRenderer.invoke(kIpc.setRequiredFeatures, features),
  onGameEvent: listener => listen(kIpc.gameEvent, listener),
  onGameInfo: listener => listen(kIpc.gameInfo, listener),
  onGameflowPhase: listener => listen(kIpc.gameflowPhase, listener),
  onChampSelectSession: listener => listen(kIpc.champSelectSession, listener),
  lcuRequest: (method, path, body) => ipcRenderer.invoke(kIpc.lcuRequest, method, path, body),
  overlayArea: () => ipcRenderer.invoke(kIpc.overlayArea),
  onOverlayArea: listener => listen(kIpc.overlayAreaChanged, listener),
  displayScale: () => ipcRenderer.invoke(kIpc.displayScale),
  onDisplayScale: listener => listen(kIpc.displayScaleChanged, listener),
  onWindowShown: listener => listen(kIpc.windowShown, listener),
  hotkeys: () => ipcRenderer.invoke(kIpc.hotkeys),
  assignHotkey: (name, keys) => ipcRenderer.invoke(kIpc.assignHotkey, name, keys),
  unassignHotkey: name => ipcRenderer.invoke(kIpc.unassignHotkey, name),
  setHotkeysEnabled: enabled => ipcRenderer.invoke(kIpc.setHotkeysEnabled, enabled),
  resetHotkeys: () => ipcRenderer.invoke(kIpc.resetHotkeys),
  onHotkeysChanged: listener => listen(kIpc.hotkeysChanged, listener),
  onHotkeyPressed: listener => listen(kIpc.hotkeyPressed, listener),
};

contextBridge.exposeInMainWorld('spark', api);
