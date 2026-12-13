export interface HarnessConfig {
  gameRunning: boolean;
  clientRunning: boolean;
  settings: string | null;
  version: string;
}

export function installFakeBridge(config: HarnessConfig): void {
  type Listener = (payload: unknown) => void;
  const windowName = location.pathname.replace(/^.*\//, '').replace(/\.html$/, '');
  const channel = new BroadcastChannel('spark-e2e');
  const listeners = new Map<string, Listener[]>();
  const settingsKey = 'e2e.settings';
  const process = { clientRunning: config.clientRunning, gameRunning: config.gameRunning };
  const kDefaultBindings: Record<string, string> = {
    spark_showhide: 'Ctrl+F',
    spark_mute: 'Ctrl+Shift+M',
    spark_notices: 'Ctrl+Shift+N',
    spark_acknowledge: 'Ctrl+Shift+A',
  };
  const hotkeys = { enabled: false, bindings: { ...kDefaultBindings } as Record<string, string | null> };
  const log = { sent: [] as { target: string; id: string; content: unknown }[], opened: [] as string[], bounds: [] as { x: number; y: number; width: number; height: number }[], quit: 0 };

  if (config.settings !== null && localStorage.getItem(settingsKey) === null) {
    localStorage.setItem(settingsKey, config.settings);
  }

  const on = (name: string) => (listener: Listener) => {
    listeners.set(name, [...(listeners.get(name) ?? []), listener]);
  };
  const emit = (name: string, payload: unknown) => {
    for (const listener of listeners.get(name) ?? []) {
      listener(payload);
    }
  };
  const snapshot = () => ({
    enabled: hotkeys.enabled,
    hotkeys: Object.keys(kDefaultBindings).map(name => ({ name, binding: hotkeys.bindings[name] ?? null })),
  });
  const hotkeysChanged = () => {
    const value = snapshot();
    channel.postMessage({ kind: 'hotkeys', value });
    emit('hotkeysChanged', value);
    return value;
  };

  channel.addEventListener('message', event => {
    const data = event.data as { kind: string; target?: string; id?: string; content?: unknown; value?: unknown };
    if (data.kind === 'message' && data.target === windowName) {
      emit('message', { id: data.id, content: data.content });
    } else if (data.kind === 'hotkeys') {
      emit('hotkeysChanged', data.value);
    }
  });

  const spark = {
    sendMessage: (target: string, id: string, content: unknown) => {
      log.sent.push({ target, id, content });
      channel.postMessage({ kind: 'message', target, id, content });
    },
    onMessage: on('message'),
    appVersion: () => Promise.resolve(config.version),
    openExternal: (url: string) => { log.opened.push(url); },
    quit: () => { log.quit++; },
    minimizeWindow: () => undefined,
    toggleMaximizeWindow: () => undefined,
    setWindowBounds: (bounds: { x: number; y: number; width: number; height: number }) => { log.bounds.push(bounds); },
    startWindowDrag: () => undefined,
    releaseFocus: () => undefined,
    onWindowDragEnd: on('windowDragEnd'),
    showWindows: () => undefined,
    toggleDesktop: () => undefined,
    readSettings: () => Promise.resolve(localStorage.getItem(settingsKey)),
    writeSettings: (content: string) => {
      localStorage.setItem(settingsKey, content);
      return Promise.resolve(true);
    },
    processState: () => Promise.resolve({ ...process }),
    onProcessState: on('processState'),
    setRequiredFeatures: (features: string[]) => Promise.resolve({ success: true, supported: features }),
    onGameEvent: on('gameEvent'),
    onGameInfo: on('gameInfo'),
    onGameflowPhase: on('gameflowPhase'),
    onChampSelectSession: on('champSelectSession'),
    lcuRequest: () => Promise.resolve({ ok: false, data: '' }),
    overlayArea: () => Promise.resolve({ width: 1920, height: 1080, scale: 1 }),
    onOverlayArea: on('overlayArea'),
    displayScale: () => Promise.resolve(window.devicePixelRatio),
    onDisplayScale: on('displayScale'),
    onWindowShown: on('windowShown'),
    hotkeys: () => Promise.resolve(snapshot()),
    assignHotkey: (name: string, keys: { code: string; ctrl: boolean; alt: boolean; shift: boolean }) => {
      if (!keys.ctrl && !keys.alt) {
        return Promise.resolve('invalid');
      }
      const key = keys.code.replace(/^Key|^Digit/, '');
      const binding = [keys.ctrl ? 'Ctrl' : '', keys.alt ? 'Alt' : '', keys.shift ? 'Shift' : '', key].filter(Boolean).join('+');
      if (Object.entries(hotkeys.bindings).some(([other, value]) => other !== name && value === binding)) {
        return Promise.resolve('taken');
      }
      hotkeys.bindings[name] = binding;
      hotkeysChanged();
      return Promise.resolve('ok');
    },
    unassignHotkey: (name: string) => {
      hotkeys.bindings[name] = null;
      hotkeysChanged();
      return Promise.resolve(true);
    },
    setHotkeysEnabled: (enabled: boolean) => {
      hotkeys.enabled = enabled;
      return Promise.resolve(hotkeysChanged());
    },
    resetHotkeys: () => {
      hotkeys.bindings = { ...kDefaultBindings };
      return Promise.resolve(hotkeysChanged());
    },
    onHotkeysChanged: on('hotkeysChanged'),
    onHotkeyPressed: on('hotkeyPressed'),
  };

  Object.defineProperty(window, 'spark', { value: spark });
  Object.defineProperty(window, '__e2e', {
    value: {
      emit: (name: string, payload: unknown) => {
        if (name === 'processState') {
          Object.assign(process, payload);
        }
        emit(name, payload);
      },
      listening: (name: string) => (listeners.get(name) ?? []).length,
      log,
    },
  });
}
