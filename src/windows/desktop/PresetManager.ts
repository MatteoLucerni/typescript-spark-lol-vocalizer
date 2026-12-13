import { applyPreset, isPresetId, kCalloutKeys } from '../../shared/callouts';
import { t } from '../../shared/i18n';
import { bindRadioGroup, focusedRadioId, restoreRadioFocus, syncRovingFocus } from '../common/radioGroup';
import type { SettingKey, SparkSettings } from '../../shared/settings';
import {
  PresetStore,
  UserPreset,
  activePresetId,
  canAddPreset,
  copyName,
  createPresetId,
  enabledCalloutKeys,
  kBuiltInPresets,
  kCustomPresetId,
  kMaxUserPresets,
  kPresetStorageKey,
  migrateLegacyPreset,
  parsePresetStore,
  presetName,
  validatePresetName,
  withCalloutKeys,
} from '../../shared/userPresets';

type Naming = { mode: 'new' } | { mode: 'rename'; id: string };

const kToastVisibleMs = 8000;
const kPresetAttribute = 'data-preset-id';


function nameHint(): string {
  return t('presets.nameHint', { count: kCalloutKeys.length });
}

function fullHint(): string {
  return t('presets.full', { max: kMaxUserPresets });
}

export class PresetManager {
  private store: PresetStore = parsePresetStore(localStorage.getItem(kPresetStorageKey));
  private settings: SparkSettings | null = null;
  private naming: Naming | null = null;
  private undoStore: PresetStore | null = null;
  private toastTimer: number | undefined;

  constructor(private readonly apply: (settings: SparkSettings) => void) {}

  private el<T extends HTMLElement>(id: string): T | null {
    return document.getElementById(id) as T | null;
  }

  public start(): void {
    this.renderBuiltIns();
    this.el('newPresetButton')?.addEventListener('click', () => this.openNaming({ mode: 'new' }, ''));
    this.el('presetCancelButton')?.addEventListener('click', () => this.closeNaming());
    this.el('presetUndoButton')?.addEventListener('click', () => this.undo());
    this.el<HTMLInputElement>('presetNameInput')?.addEventListener('input', () => this.renderNameHint());
    this.el<HTMLFormElement>('presetForm')?.addEventListener('submit', event => {
      event.preventDefault();
      this.submitName();
    });
    this.el<HTMLFormElement>('presetForm')?.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        this.closeNaming();
      }
    });
    for (const id of ['presetGroups', 'livePresets']) {
      const group = this.el(id);
      if (group) {
        bindRadioGroup(group);
      }
    }
    window.addEventListener('storage', event => {
      if (event.key === kPresetStorageKey) {
        this.store = parsePresetStore(event.newValue);
        this.render();
      }
    });
  }

  public relocalize(): void {
    this.renderBuiltIns();
    this.render();
  }

  public onSettings(settings: SparkSettings): void {
    this.settings = settings;
    const migrated = migrateLegacyPreset(this.store, settings, Date.now());
    if (migrated !== this.store) {
      this.save(migrated);
    }
    const current = activePresetId(settings, this.store.presets);
    const next: PresetStore = current === kCustomPresetId
      ? { ...this.store, customSlot: enabledCalloutKeys(settings) }
      : { ...this.store, basedOn: current };
    if (JSON.stringify(next) !== JSON.stringify(this.store)) {
      this.save(next);
    }
    this.render();
  }

  private save(next: PresetStore): void {
    this.store = next;
    localStorage.setItem(kPresetStorageKey, JSON.stringify(next));
  }

  private current(): string {
    return this.settings ? activePresetId(this.settings, this.store.presets) : kCustomPresetId;
  }

  private renderBuiltIns(): void {
    const container = this.el('builtInPresets');
    if (!container) {
      return;
    }
    container.replaceChildren();
    for (const preset of kBuiltInPresets) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'segment';
      button.setAttribute('role', 'radio');
      button.dataset.presetId = preset.id;
      button.textContent = t(preset.nameKey);
      const hint = document.createElement('small');
      hint.textContent = t(preset.hintKey);
      button.append(hint);
      button.addEventListener('click', () => {
        if (this.settings) {
          this.apply(applyPreset(this.settings, preset.id));
        }
      });
      container.append(button);
    }
  }

  private pill(id: string, label: string, checked: boolean, onPick: () => void, custom = false): HTMLButtonElement {
    const button = document.createElement('button');
    button.setAttribute(kPresetAttribute, id);
    button.type = 'button';
    button.className = custom ? 'preset-pill is-custom' : 'preset-pill';
    button.setAttribute('role', 'radio');
    button.setAttribute('aria-checked', String(checked));
    button.textContent = label;
    button.title = label;
    button.addEventListener('click', onPick);
    return button;
  }

  private render(): void {
    const current = this.current();
    const groups = this.el('presetGroups');
    const focused = groups ? focusedRadioId(groups, kPresetAttribute) : null;
    document.querySelectorAll<HTMLElement>('#builtInPresets [data-preset-id]').forEach(button => {
      button.setAttribute('aria-checked', String(button.dataset.presetId === current));
    });
    const pills = this.el('userPresets');
    const newButton = this.el<HTMLButtonElement>('newPresetButton');
    if (pills && newButton) {
      pills.querySelectorAll('.preset-pill').forEach(pill => pill.remove());
      for (const preset of this.store.presets) {
        pills.insertBefore(this.pill(preset.id, preset.name, preset.id === current, () => this.pickKeys(preset.keys)), newButton);
      }
      const custom = this.customLabel(current);
      if (custom) {
        pills.insertBefore(this.pill(kCustomPresetId, custom, current === kCustomPresetId, () => this.pickById(kCustomPresetId), true), newButton);
      }
      newButton.disabled = !canAddPreset(this.store.presets);
      newButton.title = newButton.disabled ? fullHint() : '';
    }
    if (groups) {
      syncRovingFocus(groups);
      restoreRadioFocus(groups, kPresetAttribute, focused);
    }
    const name = presetName(current, this.store.presets) ?? t('presets.custom');
    document.querySelectorAll('[data-preset-name]').forEach(element => {
      element.textContent = name;
    });
    this.renderFooter(current);
    this.renderLivePresets(current);
  }

  private customLabel(current: string): string | null {
    if (current === kCustomPresetId) {
      return t('presets.customUnsaved');
    }
    const slot = this.store.customSlot;
    const slotIsOwnMix = slot !== null && this.settings !== null
      && activePresetId(withCalloutKeys(this.settings, slot), this.store.presets) === kCustomPresetId;
    return slotIsOwnMix ? t('presets.custom') : null;
  }

  private renderLivePresets(current: string): void {
    const container = this.el('livePresets');
    if (!container) {
      return;
    }
    const focused = focusedRadioId(container, kPresetAttribute);
    const segments = document.createElement('div');
    segments.className = 'segmented live-presets-builtin';
    for (const preset of kBuiltInPresets) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'segment';
      button.setAttribute('role', 'radio');
      button.setAttribute('aria-checked', String(preset.id === current));
      button.setAttribute(kPresetAttribute, preset.id);
      button.textContent = t(preset.nameKey);
      button.title = t(preset.hintKey);
      button.addEventListener('click', () => this.pickById(preset.id));
      segments.append(button);
    }
    const pills = document.createElement('div');
    pills.className = 'preset-pills live-presets-yours';
    for (const preset of this.store.presets) {
      pills.append(this.pill(preset.id, preset.name, preset.id === current, () => this.pickById(preset.id)));
    }
    const custom = this.customLabel(current);
    if (custom) {
      pills.append(this.pill(kCustomPresetId, custom, current === kCustomPresetId, () => this.pickById(kCustomPresetId), true));
    }
    container.replaceChildren(segments, ...(pills.childElementCount > 0 ? [pills] : []));
    container.setAttribute('aria-disabled', String(this.settings === null));
    syncRovingFocus(container);
    restoreRadioFocus(container, kPresetAttribute, focused);
  }

  private pickById(id: string): void {
    if (!this.settings) {
      return;
    }
    if (isPresetId(id)) {
      this.apply(applyPreset(this.settings, id));
      return;
    }
    if (id === kCustomPresetId) {
      const slot = this.store.customSlot;
      if (slot && this.current() !== kCustomPresetId) {
        this.pickKeys(slot);
      }
      return;
    }
    const preset = this.store.presets.find(item => item.id === id);
    if (preset) {
      this.pickKeys(preset.keys);
    }
  }

  private renderFooter(current: string): void {
    const form = this.el('presetForm');
    const actions = this.el('presetActions');
    const note = this.el('presetNote');
    if (!form || !actions || !note) {
      return;
    }
    form.hidden = this.naming === null;
    actions.hidden = this.naming !== null;
    actions.querySelectorAll('button').forEach(button => button.remove());
    const user = this.store.presets.find(preset => preset.id === current);
    if (current === kCustomPresetId) {
      const base = presetName(this.store.basedOn ?? '', this.store.presets);
      note.textContent = base
        ? t('presets.changedFrom', { name: base })
        : t('presets.mixKept');
      this.action(t('presets.saveAsNew'), () => this.openNaming({ mode: 'new' }, ''), true);
      const baseUser = this.store.presets.find(preset => preset.id === this.store.basedOn);
      if (baseUser) {
        this.action(t('presets.update', { name: baseUser.name }), () => this.updatePreset(baseUser));
      }
    } else if (user) {
      note.textContent = t('presets.yourPresetNote');
      this.action(t('presets.rename'), () => this.openNaming({ mode: 'rename', id: user.id }, user.name));
      this.action(t('presets.duplicate'), () => this.openNaming({ mode: 'new' }, copyName(user.name)));
      this.action(t('presets.delete'), () => this.deletePreset(user));
    } else {
      note.textContent = t('presets.builtInNote');
      this.action(t('presets.duplicateAsMine'), () => this.openNaming({ mode: 'new' }, copyName(presetName(current, []) ?? '')));
    }
    if (this.naming) {
      this.renderNameHint();
    }
  }

  private action(label: string, run: () => void, accent = false): void {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = accent ? 'btn btn-compact is-accent' : 'btn btn-compact';
    button.textContent = label;
    button.addEventListener('click', run);
    this.el('presetActions')?.append(button);
  }

  private pickKeys(keys: readonly SettingKey[]): void {
    if (this.settings) {
      this.apply(withCalloutKeys(this.settings, keys));
    }
  }

  private sync(): void {
    if (this.settings) {
      this.onSettings(this.settings);
    } else {
      this.render();
    }
  }

  private openNaming(naming: Naming, value: string): void {
    this.naming = naming;
    const label = this.el('presetNameLabel');
    if (label) {
      label.textContent = naming.mode === 'rename' ? t('presets.renameLabel') : t('presets.nameLabel');
    }
    const input = this.el<HTMLInputElement>('presetNameInput');
    if (input) {
      input.value = value;
    }
    this.render();
    input?.focus();
    input?.select();
  }

  private closeNaming(): void {
    this.naming = null;
    this.render();
    this.el('presetActions')?.querySelector('button')?.focus();
  }

  private nameError(): string | null {
    const naming = this.naming;
    if (!naming) {
      return null;
    }
    if (naming.mode === 'new' && !canAddPreset(this.store.presets)) {
      return fullHint();
    }
    const value = this.el<HTMLInputElement>('presetNameInput')?.value ?? '';
    return validatePresetName(value, this.store.presets, naming.mode === 'rename' ? naming.id : null);
  }

  private renderNameHint(): void {
    const hint = this.el('presetNameHint');
    const save = this.el<HTMLButtonElement>('presetSaveButton');
    const input = this.el<HTMLInputElement>('presetNameInput');
    const error = this.nameError();
    const showError = error !== null && (input?.value.trim() !== '' || error === fullHint());
    if (hint) {
      hint.textContent = showError ? error : nameHint();
      hint.classList.toggle('is-error', showError);
    }
    input?.setAttribute('aria-invalid', String(showError));
    if (save) {
      save.disabled = error !== null;
    }
  }

  private submitName(): void {
    const naming = this.naming;
    const input = this.el<HTMLInputElement>('presetNameInput');
    if (!naming || !input || !this.settings || this.nameError() !== null) {
      this.renderNameHint();
      return;
    }
    const name = input.value.trim();
    if (naming.mode === 'rename') {
      this.save({ ...this.store, presets: this.store.presets.map(preset => (preset.id === naming.id ? { ...preset, name } : preset)) });
    } else {
      const id = createPresetId(Date.now(), this.store.presets);
      const keys = enabledCalloutKeys(this.settings);
      const fromCustom = this.current() === kCustomPresetId;
      this.save({ presets: [...this.store.presets, { id, name, keys }], customSlot: fromCustom ? null : this.store.customSlot, basedOn: id });
    }
    this.naming = null;
    this.sync();
    this.el('presetActions')?.querySelector('button')?.focus();
  }

  private updatePreset(preset: UserPreset): void {
    if (!this.settings) {
      return;
    }
    const keys = enabledCalloutKeys(this.settings);
    const before = this.store;
    this.save({ ...before, presets: before.presets.map(item => (item.id === preset.id ? { ...item, keys } : item)), customSlot: null });
    this.showToast(t('presets.updated', { name: preset.name }), before);
  }

  private deletePreset(preset: UserPreset): void {
    const before = this.store;
    this.save({ ...before, presets: before.presets.filter(item => item.id !== preset.id) });
    this.showToast(t('presets.deleted', { name: preset.name }), before);
  }

  private showToast(text: string, undoStore: PresetStore): void {
    this.undoStore = undoStore;
    const toast = this.el('presetToast');
    const label = this.el('presetToastText');
    if (toast && label) {
      label.textContent = text;
      toast.hidden = false;
    }
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.hideToast(), kToastVisibleMs);
    this.sync();
  }

  private hideToast(): void {
    this.undoStore = null;
    const toast = this.el('presetToast');
    if (toast) {
      toast.hidden = true;
    }
  }

  private undo(): void {
    if (this.undoStore) {
      this.save(this.undoStore);
      this.hideToast();
      this.sync();
    }
  }
}
