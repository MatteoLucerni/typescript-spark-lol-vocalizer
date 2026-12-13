import { HotkeysSnapshot, bridge } from '../../shared/bridge';
import { joinBinding } from '../../shared/hotkeys';
import { MessageKey, t } from '../../shared/i18n';

export interface HotkeyDefinition {
  name: string;
  labelKey: MessageKey;
}

const kModifierKeys = new Set(['Control', 'Shift', 'Alt', 'Meta']);

export function formatBinding(event: Pick<KeyboardEvent, 'ctrlKey' | 'shiftKey' | 'altKey' | 'key'>): string {
  const key = event.key.length === 1 ? event.key.toUpperCase() : event.key;
  return joinBinding({ ctrl: event.ctrlKey, alt: event.altKey, shift: event.shiftKey }, key);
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
};

function bindingMap(snapshot: HotkeysSnapshot): Record<string, string | null> {
  return Object.fromEntries(snapshot.hotkeys.map(hotkey => [hotkey.name, hotkey.binding]));
}

function renderBindings(bindings: Record<string, string | null>): void {
  document.querySelectorAll<HTMLElement>('[data-hotkey-binding]').forEach(element => {
    const binding = bindings[element.dataset.hotkeyBinding ?? ''];
    if (binding !== undefined) {
      element.textContent = binding ?? kText.notSet;
    }
  });
}

function renderBindingHints(snapshot: HotkeysSnapshot, bindings: Record<string, string | null>): void {
  const containers = new Set<HTMLElement>();
  document.querySelectorAll<HTMLElement>('[data-hotkey-hint]').forEach(hint => {
    const binding = hint.querySelector<HTMLElement>('[data-hotkey-binding]')?.dataset.hotkeyBinding ?? '';
    hint.hidden = !snapshot.enabled || !bindings[binding];
    if (hint.parentElement) {
      containers.add(hint.parentElement);
    }
  });
  containers.forEach(container => {
    container.hidden = [...container.querySelectorAll<HTMLElement>('[data-hotkey-hint]')].every(hint => hint.hidden);
  });
}

export class HotkeyEditor {
  private snapshot: HotkeysSnapshot | null = null;
  private recording: string | null = null;
  private busy = false;

  constructor(
    private readonly container: HTMLElement,
    private readonly definitions: readonly HotkeyDefinition[],
    private readonly errorElement: HTMLElement | null,
    private readonly enabledSwitch: HTMLInputElement | null = null,
    private readonly resetButton: HTMLButtonElement | null = null,
  ) {}

  private get enabled(): boolean {
    return this.snapshot?.enabled ?? false;
  }

  private bindingOf(name: string): string | null | undefined {
    return this.snapshot ? bindingMap(this.snapshot)[name] : undefined;
  }

  public async start(): Promise<void> {
    this.render();
    this.enabledSwitch?.addEventListener('change', () => this.setEnabled(Boolean(this.enabledSwitch?.checked)));
    this.resetButton?.addEventListener('click', () => this.reset());
    bridge().onHotkeysChanged(snapshot => this.apply(snapshot));
    await this.refresh();
  }

  public relocalize(): void {
    void this.refresh();
  }

  private async refresh(): Promise<void> {
    this.apply(await bridge().hotkeys());
  }

  private apply(snapshot: HotkeysSnapshot): void {
    this.snapshot = snapshot;
    const bindings = bindingMap(snapshot);
    renderBindings(bindings);
    renderBindingHints(snapshot, bindings);
    this.render();
  }

  private labelOf(name: string): string {
    const definition = this.definitions.find(item => item.name === name);
    return definition ? t(definition.labelKey) : name;
  }

  private async setEnabled(enabled: boolean): Promise<void> {
    if (enabled !== this.enabled) {
      await this.whileBusy(() => bridge().setHotkeysEnabled(enabled));
    }
  }

  private async reset(): Promise<void> {
    await this.whileBusy(() => bridge().resetHotkeys());
  }

  private async whileBusy(action: () => Promise<HotkeysSnapshot>): Promise<void> {
    if (this.busy) {
      return;
    }
    this.busy = true;
    this.recording = null;
    this.showError(null);
    this.render();
    const snapshot = await action();
    this.busy = false;
    this.apply(snapshot);
  }

  private async remove(name: string): Promise<void> {
    this.recording = null;
    this.showError(null);
    if (!(await bridge().unassignHotkey(name))) {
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
    if (this.resetButton) {
      this.resetButton.disabled = this.busy;
    }
    this.container.classList.toggle('is-disabled', !enabled);
    this.container.replaceChildren(...this.definitions.map(definition => this.row(definition, enabled)));
  }

  private row(definition: HotkeyDefinition, enabled: boolean): HTMLElement {
    const recording = this.recording === definition.name;
    const current = this.bindingOf(definition.name);
    const assigned = typeof current === 'string';
    const name = t(definition.labelKey);
    const row = document.createElement('div');
    row.className = 'hotkey-row';

    const label = document.createElement('span');
    label.textContent = name;

    const binding = document.createElement('kbd');
    binding.dataset.recording = String(recording);
    binding.dataset.unset = String(!enabled || current === null);
    if (recording) {
      binding.textContent = kText.pressKeys;
    } else if (!enabled) {
      binding.textContent = kText.off;
    } else {
      binding.textContent = current === undefined ? kText.loading : current ?? kText.notSet;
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
    const binding = formatBinding(event);
    void bridge().assignHotkey(name, { code: event.code, ctrl: event.ctrlKey, alt: event.altKey, shift: event.shiftKey }).then(result => {
      if (result === 'ok') {
        this.recording = null;
        this.showError(null);
        void this.refresh();
      } else {
        this.showError(kText.assignFailed(binding));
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
