import { MessageKey, t } from '../../shared/i18n';
import { SavedBindings, bindingModifiers, kHotkeysOffStorageKey, parseSavedBindings } from './hotkeyBindings';

export interface HotkeyDefinition {
  name: string;
  labelKey: MessageKey;
}

const kModifierKeys = new Set(['Control', 'Shift', 'Alt', 'Meta']);

export function formatBinding(event: Pick<KeyboardEvent, 'ctrlKey' | 'shiftKey' | 'altKey' | 'key'>): string {
  const parts: string[] = [];
  if (event.ctrlKey) {
    parts.push('Ctrl');
  }
  if (event.altKey) {
    parts.push('Alt');
  }
  if (event.shiftKey) {
    parts.push('Shift');
  }
  parts.push(event.key.length === 1 ? event.key.toUpperCase() : event.key);
  return parts.join('+');
}

const kText = {
  get notSet() { return t('hotkeys.notSet'); },
  get off() { return t('hotkeys.off'); },
  loading: '...',
  get pressKeys() { return t('hotkeys.pressKeys'); },
  get change() { return t('hotkeys.change'); },
  get set() { return t('hotkeys.set'); },
  get cancel() { return t('common.cancel'); },
  get remove() { return t('hotkeys.remove'); },
  changeLabel: (name: string) => t('hotkeys.changeFor', { name }),
  setLabel: (name: string) => t('hotkeys.setFor', { name }),
  cancelLabel: (name: string) => t('hotkeys.cancelFor', { name }),
  removeLabel: (name: string) => t('hotkeys.removeFor', { name }),
  get needModifier() { return t('hotkeys.needModifier'); },
  assignFailed: (binding: string) => t('hotkeys.failed', { binding }),
  removeFailed: (name: string) => t('hotkeys.removeFailed', { name }),
  restoreFailed: (names: string) => t('hotkeys.restoreFailed', { names }),
};

type HotkeyMap = Record<string, overwolf.settings.hotkeys.IHotkey>;

function readHotkeys(): Promise<HotkeyMap> {
  return new Promise(resolve => {
    overwolf.settings.hotkeys.get(result => {
      const hotkeys: HotkeyMap = {};
      const lists = [result.globals ?? [], ...Object.values(result.games ?? {})];
      for (const list of lists) {
        for (const hotkey of list) {
          hotkeys[hotkey.name] = hotkey;
        }
      }
      resolve(hotkeys);
    });
  });
}

export async function readBindings(): Promise<Record<string, string>> {
  const hotkeys = await readHotkeys();
  return Object.fromEntries(Object.entries(hotkeys).map(([name, hotkey]) => [name, hotkey.IsUnassigned ? kText.notSet : hotkey.binding]));
}

function callHotkeys(action: (callback: (result: overwolf.Result) => void) => void): Promise<boolean> {
  return new Promise(resolve => action(result => resolve(result.success)));
}

export function renderBindings(bindings: Record<string, string>): void {
  document.querySelectorAll<HTMLElement>('[data-hotkey-binding]').forEach(element => {
    const binding = bindings[element.dataset.hotkeyBinding ?? ''];
    if (binding) {
      element.textContent = binding;
    }
  });
}

export class HotkeyEditor {
  private hotkeys: HotkeyMap = {};
  private recording: string | null = null;
  private busy = false;

  constructor(
    private readonly container: HTMLElement,
    private readonly definitions: readonly HotkeyDefinition[],
    private readonly errorElement: HTMLElement | null,
    private readonly enabledSwitch: HTMLInputElement | null = null,
  ) {}

  private get saved(): SavedBindings | null {
    return parseSavedBindings(localStorage.getItem(kHotkeysOffStorageKey));
  }

  private get enabled(): boolean {
    return this.saved === null;
  }

  public async start(): Promise<void> {
    this.render();
    this.enabledSwitch?.addEventListener('change', () => this.setEnabled(Boolean(this.enabledSwitch?.checked)));
    overwolf.settings.hotkeys.onChanged.addListener(() => this.refresh());
    await this.refresh();
  }

  public relocalize(): void {
    this.refresh();
  }

  private async refresh(): Promise<void> {
    this.hotkeys = await readHotkeys();
    renderBindings(Object.fromEntries(Object.entries(this.hotkeys).map(([name, hotkey]) => [name, hotkey.IsUnassigned ? kText.notSet : hotkey.binding])));
    this.render();
  }

  private labelOf(name: string): string {
    const definition = this.definitions.find(item => item.name === name);
    return definition ? t(definition.labelKey) : name;
  }

  private async setEnabled(enabled: boolean): Promise<void> {
    if (this.busy || enabled === this.enabled) {
      return;
    }
    this.busy = true;
    this.recording = null;
    this.showError(null);
    this.render();
    if (enabled) {
      const saved = this.saved ?? {};
      const failed: string[] = [];
      for (const [name, binding] of Object.entries(saved)) {
        const ok = await callHotkeys(callback => overwolf.settings.hotkeys.assign({ name, ...binding }, callback));
        if (!ok) {
          failed.push(this.labelOf(name));
        }
      }
      localStorage.removeItem(kHotkeysOffStorageKey);
      if (failed.length > 0) {
        this.showError(kText.restoreFailed(failed.join(', ')));
      }
    } else {
      const current = await readHotkeys();
      const saved: SavedBindings = {};
      for (const { name } of this.definitions) {
        const hotkey = current[name];
        if (hotkey && !hotkey.IsUnassigned && hotkey.virtualKeycode > 0) {
          saved[name] = { virtualKey: hotkey.virtualKeycode, modifiers: bindingModifiers(hotkey.binding) };
        }
      }
      localStorage.setItem(kHotkeysOffStorageKey, JSON.stringify(saved));
      for (const name of Object.keys(saved)) {
        await callHotkeys(callback => overwolf.settings.hotkeys.unassign({ name }, callback));
      }
    }
    this.busy = false;
    await this.refresh();
  }

  private async remove(name: string): Promise<void> {
    this.recording = null;
    this.showError(null);
    const ok = await callHotkeys(callback => overwolf.settings.hotkeys.unassign({ name }, callback));
    if (!ok) {
      this.showError(kText.removeFailed(this.labelOf(name)));
    }
    await this.refresh();
  }

  private render(): void {
    const enabled = this.enabled;
    if (this.enabledSwitch) {
      this.enabledSwitch.checked = enabled;
      this.enabledSwitch.disabled = this.busy;
    }
    this.container.classList.toggle('is-disabled', !enabled);
    this.container.replaceChildren(...this.definitions.map(definition => this.row(definition, enabled)));
  }

  private row(definition: HotkeyDefinition, enabled: boolean): HTMLElement {
    const recording = this.recording === definition.name;
    const hotkey = this.hotkeys[definition.name];
    const assigned = Boolean(hotkey && !hotkey.IsUnassigned);
    const name = t(definition.labelKey);
    const row = document.createElement('div');
    row.className = 'hotkey-row';

    const label = document.createElement('span');
    label.textContent = name;

    const binding = document.createElement('kbd');
    binding.dataset.recording = String(recording);
    binding.dataset.unset = String(!enabled || (hotkey !== undefined && !assigned));
    if (recording) {
      binding.textContent = kText.pressKeys;
    } else if (!enabled) {
      binding.textContent = kText.off;
    } else {
      binding.textContent = hotkey ? (assigned ? hotkey.binding : kText.notSet) : kText.loading;
    }

    const change = document.createElement('button');
    change.type = 'button';
    change.className = 'btn';
    change.disabled = !enabled || this.busy;
    change.textContent = recording ? kText.cancel : assigned ? kText.change : kText.set;
    change.setAttribute('aria-label', recording
      ? kText.cancelLabel(name)
      : assigned ? kText.changeLabel(name) : kText.setLabel(name));
    change.addEventListener('click', () => this.toggleRecording(definition.name));
    if (recording) {
      change.addEventListener('keydown', event => this.capture(event, definition.name));
    }

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'btn btn-ghost';
    remove.textContent = kText.remove;
    remove.setAttribute('aria-label', kText.removeLabel(name));
    remove.disabled = !enabled || !assigned || recording || this.busy;
    remove.addEventListener('click', () => this.remove(definition.name));

    row.append(label, binding, change, remove);
    if (recording) {
      queueMicrotask(() => change.focus());
    }
    return row;
  }

  private toggleRecording(name: string): void {
    this.recording = this.recording === name ? null : name;
    this.showError(null);
    this.render();
  }

  private capture(event: KeyboardEvent, name: string): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.toggleRecording(name);
      return;
    }
    if (event.key === 'Tab' || kModifierKeys.has(event.key)) {
      return;
    }
    event.preventDefault();
    if (!event.ctrlKey && !event.altKey && !event.shiftKey) {
      this.showError(kText.needModifier);
      return;
    }
    overwolf.settings.hotkeys.assign({
      name,
      virtualKey: event.keyCode,
      modifiers: { ctrl: event.ctrlKey, alt: event.altKey, shift: event.shiftKey },
    }, result => {
      if (result.success) {
        this.recording = null;
        this.showError(null);
        this.refresh();
      } else {
        this.showError(kText.assignFailed(formatBinding(event)));
      }
    });
  }

  private showError(message: string | null): void {
    if (!this.errorElement) {
      return;
    }
    this.errorElement.hidden = message === null;
    this.errorElement.textContent = message ?? '';
  }
}
