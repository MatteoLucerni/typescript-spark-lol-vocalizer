import { SettingsManager, SparkSettings, kSettingsChangedMessage } from './SettingsManager';

export class SettingsForm {
  private settings: SparkSettings;
  private inputs: HTMLInputElement[];
  private onChange: (settings: SparkSettings) => void;

  constructor(onChange: (settings: SparkSettings) => void = () => {}) {
    this.onChange = onChange;
    this.inputs = Array.from(document.querySelectorAll<HTMLInputElement>('[data-setting]'));
  }

  public init() {
    SettingsManager.instance().loadSettings((settings) => {
      this.settings = settings;
      this.render();
      this.bind();
      this.onChange(this.settings);
      this.notifyBackground();
    });
  }

  public get current(): SparkSettings {
    return this.settings;
  }

  private render() {
    for (const input of this.inputs) {
      const key = input.dataset.setting as keyof SparkSettings;
      const value = this.settings[key];
      if (input.type === 'checkbox') {
        input.checked = Boolean(value);
      } else {
        input.value = String(value);
      }
      this.renderLabel(key, value);
    }
  }

  private renderLabel(key: string, value: unknown) {
    document.querySelectorAll<HTMLElement>(`[data-setting-value="${key}"]`).forEach(el => {
      el.textContent = String(value);
    });
  }

  private bind() {
    for (const input of this.inputs) {
      const eventName = input.type === 'range' ? 'input' : 'change';
      input.addEventListener(eventName, () => this.update(input));
    }
  }

  private update(input: HTMLInputElement) {
    const key = input.dataset.setting as keyof SparkSettings;
    if (input.type === 'checkbox') {
      (this.settings as any)[key] = input.checked;
    } else {
      const min = input.min !== '' ? Number(input.min) : -Infinity;
      const max = input.max !== '' ? Number(input.max) : Infinity;
      const parsed = Number(input.value);
      if (input.value === '' || isNaN(parsed)) {
        input.value = String(this.settings[key]);
        return;
      }
      const clamped = Math.min(max, Math.max(min, Math.round(parsed)));
      if (input.type !== 'range' && clamped !== parsed) {
        input.value = String(clamped);
      }
      (this.settings as any)[key] = clamped;
    }
    this.renderLabel(key, this.settings[key]);
    SettingsManager.instance().saveSettings(this.settings);
    this.onChange(this.settings);
    this.notifyBackground();
  }

  private notifyBackground() {
    overwolf.windows.sendMessage('background', kSettingsChangedMessage, this.settings, (result) => {
      if (!result.success) {
        console.error('Errore nell\'invio delle impostazioni al background:', result.error);
      }
    });
  }
}
