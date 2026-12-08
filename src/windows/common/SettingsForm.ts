import { applyPreset, countEnabled, detectPreset, isPresetId, kCalloutGroups, kCalloutKeys, resetCallouts, toggleGroup } from '../../shared/callouts';
import type { WindowName } from '../../shared/constants';
import { kWindowNames } from '../../shared/constants';
import { onMessage, sendMessage } from '../../shared/messages';
import { SparkSettings, clampSetting, isSettingKey, kDefaultSettings, normalizeSettings } from '../../shared/settings';

export type OutputMode = 'voice' | 'visual' | 'both';

const kSavedVisibleMs = 1600;
const kPresetNames: Record<string, string> = { minimal: 'Minimal', standard: 'Standard', everything: 'Everything', custom: 'Custom' };

export function outputModeOf(settings: SparkSettings): OutputMode {
  if (settings.notices && settings.voiceOutput) {
    return 'both';
  }
  return settings.notices ? 'visual' : 'voice';
}

export function withOutputMode(settings: SparkSettings, mode: OutputMode): SparkSettings {
  return { ...settings, voiceOutput: mode !== 'visual', notices: mode !== 'voice' };
}

export class SettingsForm {
  private settings: SparkSettings | null = null;
  private previous: SparkSettings | null = null;
  private savedTimer: number | undefined;

  constructor(
    private readonly windowName: WindowName,
    private readonly onChange: (settings: SparkSettings) => void = () => undefined,
  ) {}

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
    this.bind();
    sendMessage(kWindowNames.background, 'settings_request', { from: this.windowName });
  }

  public update(next: SparkSettings, options: { keepUndo?: boolean } = {}): void {
    if (!options.keepUndo) {
      this.previous = null;
    }
    this.settings = normalizeSettings(next);
    this.render();
    this.onChange(this.settings);
    this.flashSaved();
    sendMessage(kWindowNames.background, 'settings_update', this.settings);
  }

  private all<T extends HTMLElement>(selector: string): T[] {
    return Array.from(document.querySelectorAll<T>(selector));
  }

  private bind(): void {
    for (const input of this.all<HTMLInputElement>('input[data-setting]')) {
      input.addEventListener(input.type === 'range' ? 'input' : 'change', () => this.fromInput(input));
    }
    for (const button of this.all<HTMLButtonElement>('[data-step-setting]')) {
      button.addEventListener('click', () => this.step(button.dataset.stepSetting ?? '', Number(button.dataset.step)));
    }
    for (const input of this.all<HTMLInputElement>('input[data-group]')) {
      input.addEventListener('change', () => {
        const group = kCalloutGroups.find(g => g.id === input.dataset.group);
        if (this.settings && group) {
          this.update(toggleGroup(this.settings, group));
        }
      });
    }
    for (const button of this.all<HTMLButtonElement>('[data-preset]')) {
      button.addEventListener('click', () => {
        const preset = button.dataset.preset ?? '';
        if (this.settings && isPresetId(preset)) {
          this.update(applyPreset(this.settings, preset));
        }
      });
    }
    for (const button of this.all<HTMLButtonElement>('[data-output]')) {
      button.addEventListener('click', () => {
        const mode = button.dataset.output as OutputMode;
        if (this.settings) {
          this.update(withOutputMode(this.settings, mode));
        }
      });
    }
    for (const button of this.all<HTMLButtonElement>('[data-reset]')) {
      button.addEventListener('click', () => {
        if (!this.settings) {
          return;
        }
        const before = this.settings;
        this.update(resetCallouts(this.settings, kDefaultSettings));
        this.previous = before;
        this.render();
      });
    }
    for (const button of this.all<HTMLButtonElement>('[data-undo]')) {
      button.addEventListener('click', () => {
        if (this.previous) {
          const restore = this.previous;
          this.previous = null;
          this.update(restore);
        }
      });
    }
  }

  private fromInput(input: HTMLInputElement): void {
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
      next[key] = clampSetting(key, parsed);
    }
    this.update(next as unknown as SparkSettings);
  }

  private step(key: string, delta: number): void {
    if (!this.settings || !isSettingKey(key) || !Number.isFinite(delta)) {
      return;
    }
    const value = this.settings[key];
    if (typeof value !== 'number') {
      return;
    }
    this.update({ ...this.settings, [key]: clampSetting(key, value + delta) });
  }

  private flashSaved(): void {
    const indicator = document.getElementById('savedIndicator');
    if (!indicator) {
      return;
    }
    indicator.hidden = false;
    window.clearTimeout(this.savedTimer);
    this.savedTimer = window.setTimeout(() => {
      indicator.hidden = true;
    }, kSavedVisibleMs);
  }

  private isRequirementMet(expression: string): boolean {
    if (!this.settings) {
      return true;
    }
    const settings = this.settings;
    return expression.split('|').some(key => isSettingKey(key) && settings[key] === true);
  }

  private render(): void {
    const settings = this.settings;
    if (!settings) {
      return;
    }
    for (const input of this.all<HTMLInputElement>('input[data-setting]')) {
      const key = input.dataset.setting ?? '';
      if (!isSettingKey(key)) {
        continue;
      }
      const value = settings[key];
      if (input.type === 'checkbox') {
        input.checked = Boolean(value);
      } else if (document.activeElement !== input || input.type === 'range') {
        input.value = String(value);
      }
    }
    for (const element of this.all('[data-setting-value]')) {
      const key = element.dataset.settingValue ?? '';
      if (isSettingKey(key)) {
        element.textContent = String(settings[key]);
      }
    }
    for (const button of this.all<HTMLButtonElement>('[data-step-setting]')) {
      const key = button.dataset.stepSetting ?? '';
      const value = isSettingKey(key) ? settings[key] : null;
      const delta = Number(button.dataset.step);
      if (typeof value === 'number' && isSettingKey(key)) {
        button.dataset.atLimit = String(clampSetting(key, value + delta) === value);
      }
    }
    for (const input of this.all<HTMLInputElement>('input[data-group]')) {
      const group = kCalloutGroups.find(g => g.id === input.dataset.group);
      if (!group) {
        continue;
      }
      const enabled = countEnabled(settings, group.keys);
      input.checked = enabled > 0;
      input.indeterminate = enabled > 0 && enabled < group.keys.length;
      for (const label of this.all(`[data-group-count="${group.id}"]`)) {
        label.textContent = group.keys.length > 1 ? `${enabled} of ${group.keys.length}` : '';
      }
    }
    const preset = detectPreset(settings);
    for (const button of this.all('[data-preset]')) {
      button.setAttribute('aria-checked', String(button.dataset.preset === preset));
    }
    for (const element of this.all('[data-preset-name]')) {
      element.textContent = kPresetNames[preset];
    }
    for (const element of this.all('[data-enabled-count]')) {
      element.textContent = `${countEnabled(settings)} of ${kCalloutKeys.length}`;
    }
    const mode = outputModeOf(settings);
    for (const button of this.all('[data-output]')) {
      button.setAttribute('aria-checked', String(button.dataset.output === mode));
    }
    for (const element of this.all('[data-show-when]')) {
      const key = element.dataset.showWhen ?? '';
      element.hidden = !(isSettingKey(key) && settings[key] === true);
    }
    for (const element of this.all('[data-requires]')) {
      const met = this.isRequirementMet(element.dataset.requires ?? '');
      element.classList.toggle('is-disabled', !met);
      element.querySelectorAll<HTMLInputElement | HTMLButtonElement>('input, button').forEach(control => {
        control.disabled = !met || control.dataset.atLimit === 'true';
      });
    }
    for (const button of this.all<HTMLButtonElement>('[data-step-setting]')) {
      if (!button.closest('[data-requires]')) {
        button.disabled = button.dataset.atLimit === 'true';
      }
    }
    for (const toast of this.all('[data-undo-toast]')) {
      toast.hidden = this.previous === null;
    }
  }
}
