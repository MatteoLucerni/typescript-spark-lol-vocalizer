import { BrowserWindow, IpcMainEvent, IpcMainInvokeEvent, Menu, Tray, WebContents, app, ipcMain, screen, session, shell } from 'electron';
import { promises as fs, readFileSync } from 'fs';
import path from 'path';
import type { ProcessState } from '../shared/bridge';
import { WindowName, kWindowNames } from '../shared/constants';
import { kIpc } from '../shared/ipc';
import { GepService } from './GepService';
import { HotkeyService } from './HotkeyService';
import { isAllowedExternalUrl, isAllowedLcuBody, isAllowedSettings, parseBounds, parseHotkeyKeys } from './ipcGuards';
import { LcuService } from './LcuService';
import { isAllowedLcuRequest } from './lcuAllowlist';
import { OverlayService } from './OverlayService';
import { ProcessMonitor } from './ProcessMonitor';
import { appUrl, handleAppProtocol, isAppUrl, registerSchemePrivileges } from './protocol';
import { SettingsFile } from './settingsFile';
import { Rect, WindowState, fitSize, initialBounds, keepOnScreen, parseWindowState } from './windowFit';
import { ScaledRect, isWsl, readWestonScales, scaleForBounds } from './wslDisplays';

const kRoot = __dirname;
const kPreload = path.join(kRoot, 'preload.js');
const kIcon = path.join(kRoot, 'icons', 'spark.ico');
const kBackgroundColor = '#121212';
const kScaleCheckDelayMs = 300;
const kDesktopSize = { width: 1100, height: 700 };
const kDesktopMinSize = { width: 720, height: 560 };
const kWslScaling = isWsl();
const kWslScalesMaxAgeMs = 2000;
const kWindowStateSaveDelayMs = 500;
const kWindowStateFile = path.join(app.getPath('userData'), 'window-state.json');

const windows: Record<WindowName, BrowserWindow | null> = {
  background: null,
  desktop: null,
  notices: null,
};
let tray: Tray | null = null;
let quitting = false;
let desktopScale = 0;
let desktopDisplayId = -1;
let desktopSizeScale = 1;
let wslScalesCache: ScaledRect[] = [];
let wslScalesReadAt = 0;
let scaleTimer: NodeJS.Timeout | undefined;
let windowStateTimer: NodeJS.Timeout | undefined;

function send(target: WindowName, channel: string, ...args: unknown[]): void {
  const window = windows[target];
  if (window && !window.isDestroyed()) {
    window.webContents.send(channel, ...args);
  }
}

function sendAll(channel: string, ...args: unknown[]): void {
  for (const name of Object.values(kWindowNames)) {
    send(name, channel, ...args);
  }
}

const settingsFile = new SettingsFile(path.join(app.getPath('userData'), 'settings.json'));
const gep = new GepService(
  event => send(kWindowNames.background, kIpc.gameEvent, event),
  update => send(kWindowNames.background, kIpc.gameInfo, update),
);
const overlay = new OverlayService(
  kPreload,
  appUrl('notices.html'),
  window => {
    windows.notices = window ? secure(window) : null;
  },
  area => send(kWindowNames.notices, kIpc.overlayAreaChanged, area),
);
const lcu = new LcuService(
  phase => send(kWindowNames.background, kIpc.gameflowPhase, phase),
  raw => send(kWindowNames.background, kIpc.champSelectSession, raw),
);
const processes = new ProcessMonitor((state: ProcessState) => {
  console.log(`League client ${state.clientRunning ? 'running' : 'closed'}, game ${state.gameRunning ? 'running' : 'closed'}`);
  lcu.setClientRunning(state.clientRunning);
  send(kWindowNames.background, kIpc.processStateChanged, state);
});
const hotkeys = new HotkeyService(
  path.join(app.getPath('userData'), 'hotkeys.json'),
  name => send(kWindowNames.background, kIpc.hotkeyPressed, name),
  snapshot => sendAll(kIpc.hotkeysChanged, snapshot),
);

function secure(window: BrowserWindow): BrowserWindow {
  const contents = window.webContents;
  const blockForeign = (event: Electron.Event, url: string): void => {
    if (!isAppUrl(url)) {
      event.preventDefault();
    }
  };
  contents.setWindowOpenHandler(() => ({ action: 'deny' }));
  contents.on('will-navigate', blockForeign);
  contents.on('will-redirect', blockForeign);
  contents.on('will-frame-navigate', event => blockForeign(event, event.url));
  contents.on('will-attach-webview', event => event.preventDefault());
  return window;
}

function isAppOrigin(url: string | undefined): boolean {
  return typeof url === 'string' && isAppUrl(url.endsWith('/') ? url : `${url}/`);
}

function denyAppPermissions(): void {
  session.defaultSession.setPermissionRequestHandler((contents, _permission, callback, details) => {
    callback(!isAppOrigin(details.requestingUrl) && !isAppOrigin(contents?.getURL()));
  });
  session.defaultSession.setPermissionCheckHandler((contents, _permission, requestingOrigin) => (
    !isAppOrigin(requestingOrigin) && !isAppOrigin(contents?.getURL())
  ));
}

function webPreferences(): Electron.WebPreferences {
  return { preload: kPreload, contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false };
}

function createBackground(): void {
  const window = secure(new BrowserWindow({ show: false, webPreferences: webPreferences() }));
  windows.background = window;
  window.on('closed', () => {
    windows.background = null;
  });
  void window.loadURL(appUrl('background.html'));
}

function desktopDisplay(): Electron.Display {
  const window = windows.desktop;
  return window && !window.isDestroyed() ? screen.getDisplayMatching(window.getBounds()) : screen.getPrimaryDisplay();
}

// Electron reports the right scale on Windows. Under WSL every display reports 1, so the real
// Windows scaling comes from WSLg's log instead.
function wslScales(): ScaledRect[] {
  const now = Date.now();
  if (now - wslScalesReadAt > kWslScalesMaxAgeMs) {
    wslScalesCache = readWestonScales();
    wslScalesReadAt = now;
  }
  return wslScalesCache;
}

function displayScale(display: Electron.Display): number {
  return (kWslScaling ? scaleForBounds(wslScales(), display.bounds) : null) ?? (display.scaleFactor || 1);
}

function describeDisplay(display: Electron.Display): string {
  return `display ${display.id} at ${display.bounds.x},${display.bounds.y} size ${display.size.width}x${display.size.height} scale ${display.scaleFactor}`
    + (kWslScaling ? ` (Windows scale ${displayScale(display)})` : '');
}

function logDisplays(): void {
  console.log(`Displays: ${screen.getAllDisplays().map(describeDisplay).join('; ')}${kWslScaling ? ', running under WSL' : ''}`);
}

async function logDesktopDisplay(display: Electron.Display): Promise<void> {
  const window = windows.desktop;
  if (!window || window.isDestroyed()) {
    return;
  }
  const pixelRatio: unknown = await window.webContents.executeJavaScript('window.devicePixelRatio').catch(() => 'unknown');
  console.log(`Desktop window on ${describeDisplay(display)}, bounds ${JSON.stringify(window.getBounds())}, page renders at ${String(pixelRatio)}`);
}

function workAreas(): Rect[] {
  return screen.getAllDisplays().map(display => display.workArea);
}

function setBoundsExactly(window: BrowserWindow, bounds: Rect): void {
  window.setBounds(bounds);
  const applied = window.getBounds();
  if (applied.width !== bounds.width || applied.height !== bounds.height) {
    window.setBounds(bounds);
  }
}

function applyMinimumSize(window: BrowserWindow, display: Electron.Display): void {
  const minimum = fitSize(
    { width: kDesktopMinSize.width * desktopSizeScale, height: kDesktopMinSize.height * desktopSizeScale },
    display.workArea,
  );
  const [width, height] = window.getMinimumSize();
  if (width !== minimum.width || height !== minimum.height) {
    window.setMinimumSize(minimum.width, minimum.height);
  }
}

function ensureDesktopOnScreen(): void {
  const window = windows.desktop;
  if (!window || window.isDestroyed() || window.isMinimized() || window.isMaximized() || window.isFullScreen()) {
    return;
  }
  const bounds = window.getBounds();
  const target = keepOnScreen(bounds, workAreas());
  if (target.x !== bounds.x || target.y !== bounds.y || target.width !== bounds.width || target.height !== bounds.height) {
    console.log(`Desktop window moved back on screen: ${JSON.stringify(bounds)} to ${JSON.stringify(target)}`);
    setBoundsExactly(window, target);
  }
}

function readWindowState(): WindowState | null {
  try {
    return parseWindowState(readFileSync(kWindowStateFile, 'utf8'));
  } catch {
    return null;
  }
}

function saveWindowState(): void {
  clearTimeout(windowStateTimer);
  const window = windows.desktop;
  if (!window || window.isDestroyed() || window.isMinimized() || window.isFullScreen()) {
    return;
  }
  const bounds = window.getNormalBounds();
  const state: WindowState = {
    x: bounds.x,
    y: bounds.y,
    width: Math.round(bounds.width / desktopSizeScale),
    height: Math.round(bounds.height / desktopSizeScale),
    maximized: window.isMaximized(),
  };
  const temporary = `${kWindowStateFile}.tmp`;
  void fs.writeFile(temporary, JSON.stringify(state), 'utf8')
    .then(() => fs.rename(temporary, kWindowStateFile))
    .catch(error => console.error('Could not save the window position', error));
}

function scheduleWindowStateSave(): void {
  clearTimeout(windowStateTimer);
  windowStateTimer = setTimeout(saveWindowState, kWindowStateSaveDelayMs);
}

// Under WSL Chromium sizes the window in physical pixels, so the window is grown or shrunk by the
// change in scale to keep the same room for its zoomed content, and kept inside the display.
function fitDesktopToScale(window: BrowserWindow, display: Electron.Display, scale: number): void {
  if (!kWslScaling || scale === desktopSizeScale) {
    return;
  }
  const ratio = scale / desktopSizeScale;
  desktopSizeScale = scale;
  if (window.isMaximized() || window.isFullScreen()) {
    return;
  }
  const bounds = window.getBounds();
  setBoundsExactly(window, keepOnScreen({ ...bounds, width: Math.round(bounds.width * ratio), height: Math.round(bounds.height * ratio) }, [display.workArea]));
}

// Tells the desktop page the scale of the display it is on, so it can zoom its content when
// Chromium does not render at that scale itself. Resizing the window is left for when it has
// stopped moving, so it never fights a drag in progress.
function syncDesktopScale(resize = true): void {
  const window = windows.desktop;
  if (!window || window.isDestroyed()) {
    return;
  }
  const display = desktopDisplay();
  const scale = displayScale(display);
  if (display.id !== desktopDisplayId) {
    desktopDisplayId = display.id;
    void logDesktopDisplay(display);
  }
  if (resize) {
    fitDesktopToScale(window, display, scale);
    applyMinimumSize(window, display);
  }
  if (scale !== desktopScale) {
    desktopScale = scale;
    send(kWindowNames.desktop, kIpc.displayScaleChanged, scale);
  }
}

function scheduleScaleSync(): void {
  syncDesktopScale(false);
  clearTimeout(scaleTimer);
  scaleTimer = setTimeout(syncDesktopScale, kScaleCheckDelayMs);
}

function onDisplaysChanged(): void {
  scheduleScaleSync();
  ensureDesktopOnScreen();
  overlay.refreshArea();
}

function createDesktop(): void {
  const saved = readWindowState();
  const primary = screen.getPrimaryDisplay();
  const bounds = initialBounds(saved, kDesktopSize, workAreas(), primary.workArea);
  const minimum = fitSize(kDesktopMinSize, screen.getDisplayMatching(bounds).workArea);
  const window = secure(new BrowserWindow({
    ...bounds,
    minWidth: minimum.width,
    minHeight: minimum.height,
    show: false,
    frame: false,
    title: 'Spark',
    icon: kIcon,
    backgroundColor: kBackgroundColor,
    webPreferences: webPreferences(),
  }));
  windows.desktop = window;
  window.once('ready-to-show', () => {
    syncDesktopScale();
    ensureDesktopOnScreen();
    if (saved?.maximized) {
      window.maximize();
    }
    window.show();
  });
  window.on('move', () => {
    scheduleScaleSync();
    scheduleWindowStateSave();
  });
  window.on('resize', () => {
    scheduleScaleSync();
    scheduleWindowStateSave();
  });
  const sendShown = (shown: boolean) => send(kWindowNames.desktop, kIpc.windowShown, shown);
  window.on('show', () => sendShown(!window.isMinimized()));
  window.on('restore', () => sendShown(window.isVisible()));
  window.on('hide', () => sendShown(false));
  window.on('minimize', () => sendShown(false));
  window.on('maximize', scheduleWindowStateSave);
  window.on('unmaximize', scheduleWindowStateSave);
  window.on('restore', ensureDesktopOnScreen);
  window.on('close', event => {
    saveWindowState();
    if (!quitting) {
      event.preventDefault();
      app.quit();
    }
  });
  window.on('closed', () => {
    windows.desktop = null;
  });
  void window.loadURL(appUrl('desktop.html'));
}

function showDesktop(): void {
  const window = windows.desktop;
  if (!window || window.isDestroyed()) {
    return;
  }
  if (window.isMinimized()) {
    window.restore();
  }
  ensureDesktopOnScreen();
  window.show();
  window.focus();
}

function revealDesktop(): void {
  const window = windows.desktop;
  if (!window || window.isDestroyed()) {
    return;
  }
  if (window.isMinimized()) {
    window.restore();
  } else if (!window.isVisible()) {
    ensureDesktopOnScreen();
    window.showInactive();
  }
}

function toggleDesktop(): void {
  const window = windows.desktop;
  if (!window || window.isDestroyed()) {
    return;
  }
  if (window.isVisible() && !window.isMinimized()) {
    window.minimize();
  } else {
    showDesktop();
  }
}

function createTray(): void {
  tray = new Tray(kIcon);
  tray.setToolTip('Spark');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Show Spark', click: showDesktop },
    { type: 'separator' },
    { label: 'Quit Spark', click: () => app.quit() },
  ]));
  tray.on('click', showDesktop);
}

function attachPackages(): void {
  const packages = app.overwolf?.packages;
  if (!packages) {
    console.error('Overwolf packages are not available: start Spark with ow-electron');
    return;
  }
  packages.on('ready', (_event, name) => {
    if (name === 'gep') {
      gep.attach(packages.gep);
    } else if (name === 'overlay') {
      overlay.attach(packages.overlay);
      hotkeys.attachOverlay(packages.overlay.hotkeys);
    }
  });
  packages.on('failed-to-initialize', (_event, name) => {
    console.error(`Overwolf package ${name} failed to load. Check OW_CLI_EMAIL and OW_CLI_API_KEY.`);
  });
  packages.on('crashed', (_event, canRecover) => {
    console.error(`Overwolf packages crashed${canRecover ? ', restarting' : ''}`);
    gep.detach();
    overlay.detach();
    hotkeys.attachOverlay(null);
  });
}

function senderWindow(event: IpcMainEvent): BrowserWindow | null {
  return BrowserWindow.fromWebContents(event.sender);
}

function isWindowName(value: unknown): value is WindowName {
  return Object.values(kWindowNames).includes(value as WindowName);
}

function isOwnWindow(contents: WebContents, only?: WindowName): boolean {
  const names = only ? [only] : Object.values(kWindowNames);
  return names.some(name => {
    const window = windows[name];
    return window !== null && !window.isDestroyed() && window.webContents === contents;
  });
}

function isTrustedSender(event: IpcMainEvent | IpcMainInvokeEvent, only?: WindowName): boolean {
  const frame = event.senderFrame;
  const trusted = frame !== null && frame === event.sender.mainFrame && isAppUrl(frame.url) && isOwnWindow(event.sender, only);
  if (!trusted) {
    console.error(`Blocked an IPC message from ${frame?.url ?? 'an unknown frame'}`);
  }
  return trusted;
}

function on(channel: string, listener: (event: IpcMainEvent, ...args: unknown[]) => void, only?: WindowName): void {
  ipcMain.on(channel, (event, ...args: unknown[]) => {
    if (isTrustedSender(event, only)) {
      listener(event, ...args);
    }
  });
}

function handle(channel: string, handler: (event: IpcMainInvokeEvent, ...args: unknown[]) => unknown, only?: WindowName): void {
  ipcMain.handle(channel, (event, ...args: unknown[]) => {
    if (!isTrustedSender(event, only)) {
      throw new Error('Blocked IPC call');
    }
    return handler(event, ...args);
  });
}

function registerIpc(): void {
  on(kIpc.sendMessage, (_event, target: unknown, id: unknown, content: unknown) => {
    if (isWindowName(target) && typeof id === 'string') {
      send(target, kIpc.message, { id, content });
    }
  });
  handle(kIpc.appVersion, () => app.getVersion());
  on(kIpc.openExternal, (_event, url: unknown) => {
    if (isAllowedExternalUrl(url)) {
      void shell.openExternal(url);
    }
  });
  on(kIpc.quit, () => app.quit());
  on(kIpc.minimizeWindow, event => senderWindow(event)?.minimize());
  on(kIpc.toggleMaximizeWindow, event => {
    const window = senderWindow(event);
    if (window?.isMaximized()) {
      window.unmaximize();
    } else {
      window?.maximize();
    }
  });
  on(kIpc.setWindowBounds, (_event, value: unknown) => {
    const bounds = parseBounds(value);
    if (bounds) {
      overlay.setNoticeBounds(bounds);
    }
  }, kWindowNames.notices);
  on(kIpc.startWindowDrag, () => {
    overlay.startNoticeDrag(bounds => send(kWindowNames.notices, kIpc.windowDragEnd, bounds));
  }, kWindowNames.notices);
  on(kIpc.releaseFocus, () => overlay.releaseFocus(), kWindowNames.notices);
  on(kIpc.showWindows, (_event, inGame: unknown) => {
    if (inGame !== true) {
      revealDesktop();
    }
    overlay.setNoticesWanted(inGame === true);
  });
  on(kIpc.toggleDesktop, () => toggleDesktop());
  handle(kIpc.readSettings, () => settingsFile.read());
  handle(kIpc.writeSettings, (_event, content: unknown) => isAllowedSettings(content) ? settingsFile.write(content) : false);
  handle(kIpc.processState, () => processes.checkedState());
  handle(kIpc.setRequiredFeatures, (_event, features: unknown) => (
    Array.isArray(features) ? gep.setRequiredFeatures(features.filter((f): f is string => typeof f === 'string')) : { success: false, supported: [] }
  ), kWindowNames.background);
  handle(kIpc.lcuRequest, (_event, method: unknown, requestPath: unknown, body: unknown) => {
    if (!isAllowedLcuRequest(method, requestPath) || !isAllowedLcuBody(body)) {
      return { ok: false, data: '' };
    }
    return lcu.request(method, requestPath as string, typeof body === 'string' ? body : null);
  }, kWindowNames.background);
  handle(kIpc.overlayArea, () => overlay.area());
  handle(kIpc.displayScale, () => {
    syncDesktopScale();
    return desktopScale || 1;
  });
  handle(kIpc.hotkeys, () => hotkeys.snapshot());
  handle(kIpc.assignHotkey, (_event, name: unknown, value: unknown) => {
    const keys = parseHotkeyKeys(value);
    return typeof name === 'string' && keys ? hotkeys.assign(name, keys) : 'invalid';
  });
  handle(kIpc.unassignHotkey, (_event, name: unknown) => typeof name === 'string' && hotkeys.unassign(name));
  handle(kIpc.setHotkeysEnabled, (_event, enabled: unknown) => hotkeys.setEnabled(enabled === true));
  handle(kIpc.resetHotkeys, () => hotkeys.reset());
}

registerSchemePrivileges();
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', showDesktop);
  app.on('before-quit', () => {
    quitting = true;
  });
  app.on('will-quit', () => {
    hotkeys.dispose();
    tray?.destroy();
    processes.stop();
    lcu.setClientRunning(false);
  });
  app.on('window-all-closed', () => app.quit());
  attachPackages();
  void app.whenReady().then(async () => {
    handleAppProtocol(kRoot);
    denyAppPermissions();
    registerIpc();
    await hotkeys.load();
    createBackground();
    createDesktop();
    logDisplays();
    screen.on('display-metrics-changed', onDisplaysChanged);
    screen.on('display-added', onDisplaysChanged);
    screen.on('display-removed', onDisplaysChanged);
    createTray();
    processes.start();
  });
}
