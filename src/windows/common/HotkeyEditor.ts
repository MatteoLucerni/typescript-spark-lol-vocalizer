import { MessageKey, t } from '../../shared/i18n';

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

export function readBindings(): Promise<Record<string, string>> {
  return new Promise(resolve => {
    overwolf.settings.hotkeys.get(result => {
      const bindings: Record<string, string> = {};
      const lists = [result.globals ?? [], ...Object.values(result.games ?? {})];
      for (const list of lists) {
        for (const hotkey of list) {
          bindings[hotkey.name] = hotkey.IsUnassigned ? t('hotkeys.notSet') : hotkey.binding;
        }
      }
      resolve(bindings);
    });
  });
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
  private bindings: Record<string, string> = {};
  private recording: string | null = null;

  constructor(private readonly container: HTMLElement, private readonly definitions: readonly HotkeyDefinition[], private readonly errorElement: HTMLElement | null) {}

  public async start(): Promise<void> {
    this.render();
    overwolf.settings.hotkeys.onChanged.addListener(() => this.refresh());
    await this.refresh();
  }

  public relocalize(): void {
    this.refresh();
  }

  private async refresh(): Promise<void> {
    this.bindings = await readBindings();
    renderBindings(this.bindings);
    this.render();
  }

  private render(): void {
    this.container.replaceChildren(...this.definitions.map(definition => this.row(definition)));
  }

  private row(definition: HotkeyDefinition): HTMLElement {
    const recording = this.recording === definition.name;
    const name = t(definition.labelKey);
    const row = document.createElement('div');
    row.className = 'hotkey-row';

    const label = document.createElement('span');
    label.textContent = name;

    const binding = document.createElement('kbd');
    binding.dataset.recording = String(recording);
    binding.textContent = recording ? t('hotkeys.pressKeys') : this.bindings[definition.name] ?? '...';

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn';
    button.textContent = recording ? t('common.cancel') : t('hotkeys.change');
    button.setAttribute('aria-label', t(recording ? 'hotkeys.cancelFor' : 'hotkeys.changeFor', { name }));
    button.addEventListener('click', () => this.toggleRecording(definition.name));
    if (recording) {
      button.addEventListener('keydown', event => this.capture(event, definition.name));
    }

    row.append(label, binding, button);
    if (recording) {
      queueMicrotask(() => button.focus());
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
      this.showError(t('hotkeys.needModifier'));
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
        this.showError(t('hotkeys.failed', { binding: formatBinding(event) }));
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
