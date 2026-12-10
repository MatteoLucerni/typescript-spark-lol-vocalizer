import { globalShortcut } from 'electron';
import { promises as fs } from 'fs';
import path from 'path';
import type { HotkeyKeys, HotkeyResult, HotkeysSnapshot } from '../shared/bridge';
import { StoredHotkeys, kDefaultHotkeys, normalizeStoredHotkeys, parseAccelerator, toAccelerator } from '../shared/hotkeys';

type OverlayHotkeys = overwolf.packages.OverwolfPackageManager['overlay']['hotkeys'];

const kRepeatGuardMs = 300;

export class HotkeyService {
  private stored: StoredHotkeys = normalizeStoredHotkeys(null);
  private overlay: OverlayHotkeys | null = null;
  private readonly lastPressed = new Map<string, number>();

  constructor(
    private readonly file: string,
    private readonly onPressed: (name: string) => void,
    private readonly onChanged: (snapshot: HotkeysSnapshot) => void,
  ) {}

  public async load(): Promise<void> {
    try {
      this.stored = normalizeStoredHotkeys(JSON.parse(await fs.readFile(this.file, 'utf8')));
    } catch {
      this.stored = normalizeStoredHotkeys(null);
    }
    if (this.stored.enabled) {
      this.registerAll();
    }
    this.syncOverlay();
  }

  public attachOverlay(overlay: OverlayHotkeys | null): void {
    try {
      this.overlay?.unregisterAll();
    } catch {
      console.warn('Could not clear the previous in-game hotkeys');
    }
    this.overlay = overlay;
    this.syncOverlay();
  }

  public snapshot(): HotkeysSnapshot {
    return {
      enabled: this.stored.enabled,
      hotkeys: Object.keys(kDefaultHotkeys).map(name => ({ name, binding: this.stored.bindings[name] ?? null })),
    };
  }

  public assign(name: string, keys: HotkeyKeys): HotkeyResult {
    if (!(name in kDefaultHotkeys) || !this.stored.enabled) {
      return 'invalid';
    }
    const accelerator = toAccelerator(keys);
    if (!accelerator) {
      return 'invalid';
    }
    const previous = this.stored.bindings[name];
    if (previous === accelerator) {
      return 'ok';
    }
    if (Object.entries(this.stored.bindings).some(([other, binding]) => other !== name && binding === accelerator)) {
      return 'taken';
    }
    if (previous) {
      globalShortcut.unregister(previous);
    }
    if (!this.register(name, accelerator)) {
      if (previous) {
        this.register(name, previous);
      }
      return 'taken';
    }
    this.stored.bindings[name] = accelerator;
    this.commit();
    return 'ok';
  }

  public unassign(name: string): boolean {
    if (!(name in kDefaultHotkeys)) {
      return false;
    }
    const previous = this.stored.bindings[name];
    if (previous) {
      globalShortcut.unregister(previous);
    }
    this.stored.bindings[name] = null;
    this.commit();
    return true;
  }

  public setEnabled(enabled: boolean): HotkeysSnapshot {
    if (enabled !== this.stored.enabled) {
      globalShortcut.unregisterAll();
      this.stored.enabled = enabled;
      if (enabled) {
        this.registerAll();
      }
      this.commit();
    }
    return this.snapshot();
  }

  public reset(): HotkeysSnapshot {
    globalShortcut.unregisterAll();
    this.stored = { enabled: this.stored.enabled, bindings: { ...kDefaultHotkeys } };
    if (this.stored.enabled) {
      this.registerAll();
    }
    this.commit();
    return this.snapshot();
  }

  public dispose(): void {
    globalShortcut.unregisterAll();
    this.overlay?.unregisterAll();
  }

  private press(name: string): void {
    const now = Date.now();
    if (now - (this.lastPressed.get(name) ?? 0) < kRepeatGuardMs) {
      return;
    }
    this.lastPressed.set(name, now);
    this.onPressed(name);
  }

  private syncOverlay(): void {
    const overlay = this.overlay;
    if (!overlay) {
      return;
    }
    overlay.unregisterAll();
    if (!this.stored.enabled) {
      return;
    }
    for (const [name, accelerator] of Object.entries(this.stored.bindings)) {
      const keys = accelerator ? parseAccelerator(accelerator) : null;
      if (!keys) {
        continue;
      }
      try {
        overlay.register(
          { name, keyCode: keys.code, modifiers: { ctrl: keys.ctrl, alt: keys.alt, shift: keys.shift }, passthrough: false },
          (_hotkey, state) => {
            if (state === 'pressed') {
              this.press(name);
            }
          },
        );
      } catch (error) {
        console.warn(`In-game hotkey ${accelerator} for ${name} could not be registered`, error);
      }
    }
  }

  private registerAll(): void {
    for (const [name, accelerator] of Object.entries(this.stored.bindings)) {
      if (accelerator && !this.register(name, accelerator)) {
        console.warn(`Hotkey ${accelerator} for ${name} is used by another app`);
      }
    }
  }

  private register(name: string, accelerator: string): boolean {
    try {
      return globalShortcut.register(accelerator, () => this.press(name));
    } catch {
      return false;
    }
  }

  private commit(): void {
    this.syncOverlay();
    this.onChanged(this.snapshot());
    void fs.mkdir(path.dirname(this.file), { recursive: true })
      .then(() => fs.writeFile(this.file, JSON.stringify(this.stored), 'utf8'))
      .catch(error => console.error('Could not save hotkeys', error));
  }
}
