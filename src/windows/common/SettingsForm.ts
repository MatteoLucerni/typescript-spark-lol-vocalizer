import type { WindowName } from '../../shared/constants';
import { kWindowNames } from '../../shared/constants';
import { onMessage, sendMessage } from '../../shared/messages';
import { SparkSettings, clampSetting, isSettingKey } from '../../shared/settings';

export class SettingsForm {
  private settings: SparkSettings | null = null;
  private readonly inputs: HTMLInputElement[];

  constructor(private readonly windowName: WindowName, private readonly onChange: (settings: SparkSettings) => void = () => undefined) {
    this.inputs = Array.from(document.querySelectorAll<HTMLInputElement>('input[data-setting]'));
  }

  public get current(): SparkSettings | null {
    return this.settings;
  }

  public init(): void {
    onMessage(message => {
      if (message.id === 'settings_state') {
        this.settings = message.content;
        this.render();
        this.onChange(this.settings);
      }
    });
    for (const input of this.inputs) {
      input.addEventListener(input.type === 'range' ? 'input' : 'change', () => this.update(input));
    }
    sendMessage(kWindowNames.background, 'settings_request', { from: this.windowName });
  }

  private render(): void {
    if (!this.settings) {
      return;
    }
    for (const input of this.inputs) {
      const key = input.dataset.setting ?? '';
      if (!isSettingKey(key)) {
        continue;
      }
      const value = this.settings[key];
      if (input.type === 'checkbox') {
        input.checked = Boolean(value);
      } else {
        input.value = String(value);
      }
      this.renderValueLabels(key, value);
    }
  }

  private renderValueLabels(key: string, value: boolean | number): void {
    document.querySelectorAll<HTMLElement>(`[data-setting-value="${key}"]`).forEach(el => {
      el.textContent = String(value);
    });
  }

  private update(input: HTMLInputElement): void {
    const key = input.dataset.setting ?? '';
    if (!this.settings || !isSettingKey(key)) {
      return;
    }
    const next = { ...this.settings } as unknown as Record<string, boolean | number>;
    if (input.type === 'checkbox') {
      next[key] = input.checked;
    } else {
      const parsed = Number(input.value);
      if (input.value === '' || !Number.isFinite(parsed)) {
        input.value = String(this.settings[key]);
        return;
      }
      const clamped = clampSetting(key, parsed);
      if (input.type !== 'range') {
        input.value = String(clamped);
      }
      next[key] = clamped;
    }
    this.settings = next as unknown as SparkSettings;
    this.renderValueLabels(key, this.settings[key]);
    this.onChange(this.settings);
    sendMessage(kWindowNames.background, 'settings_update', this.settings);
  }
}
