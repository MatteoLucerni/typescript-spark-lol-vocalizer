import { MessageKey, t } from '../../shared/i18n';
import { SparkSettings, kMaxFavorites } from '../../shared/settings';
import { Champion, filterChampions, loadChampions } from './champions';

type FavoriteKey = 'banFavorites' | 'pickFavorites';

const kLists: readonly { key: FavoriteKey; labelKey: MessageKey }[] = [
  { key: 'banFavorites', labelKey: 'favorites.banList' },
  { key: 'pickFavorites', labelKey: 'favorites.pickList' },
];

interface Combobox {
  key: FavoriteKey;
  labelKey: MessageKey;
  input: HTMLInputElement;
  popup: HTMLElement;
  results: Champion[];
  active: number;
}

function portrait(champion: Champion | undefined, className: string): HTMLElement {
  const frame = document.createElement('span');
  frame.className = className;
  frame.setAttribute('aria-hidden', 'true');
  frame.textContent = champion?.name.charAt(0) ?? '?';
  if (champion?.image) {
    const image = document.createElement('img');
    image.src = champion.image;
    image.alt = '';
    image.loading = 'lazy';
    image.addEventListener('error', () => image.remove());
    frame.append(image);
  }
  return frame;
}

export class FavoritesPicker {
  private champions: Champion[] = [];
  private settings: SparkSettings | null = null;
  private loadFailed = false;
  private readonly boxes: Combobox[] = [];

  constructor(private readonly update: (settings: SparkSettings) => void) {}

  public async start(): Promise<void> {
    for (const { key, labelKey } of kLists) {
      const input = document.querySelector<HTMLInputElement>(`[data-favorite-input="${key}"]`);
      const popup = document.querySelector<HTMLElement>(`[data-favorite-popup="${key}"]`);
      if (input && popup) {
        const box: Combobox = { key, labelKey, input, popup, results: [], active: -1 };
        this.boxes.push(box);
        this.bindBox(box);
      }
    }
    this.champions = await loadChampions();
    this.loadFailed = this.champions.length === 0;
    this.render();
  }

  public relocalize(): void {
    this.render();
  }

  public onSettings(settings: SparkSettings): void {
    this.settings = settings;
    this.render();
  }

  private bindBox(box: Combobox): void {
    box.input.addEventListener('input', () => this.open(box));
    box.input.addEventListener('focus', () => this.open(box));
    box.input.addEventListener('blur', () => this.close(box));
    box.input.addEventListener('keydown', event => this.onKey(box, event));
    box.popup.addEventListener('mousedown', event => event.preventDefault());
  }

  private champion(id: number): Champion | undefined {
    return this.champions.find(champion => champion.id === id);
  }

  private nameOf(id: number): string {
    return this.champion(id)?.name ?? t('favorites.champion', { id: String(id) });
  }

  private setStatus(text: string): void {
    const status = document.querySelector('[data-favorites-status]');
    if (status) {
      status.textContent = text;
    }
  }

  private open(box: Combobox): void {
    if (box.input.disabled || this.champions.length === 0) {
      return;
    }
    box.results = filterChampions(this.champions, box.input.value);
    box.active = box.results.length > 0 && box.input.value.trim() ? 0 : -1;
    this.renderPopup(box);
  }

  private close(box: Combobox): void {
    box.popup.hidden = true;
    box.active = -1;
    box.input.setAttribute('aria-expanded', 'false');
    box.input.removeAttribute('aria-activedescendant');
  }

  private columns(box: Combobox): number {
    const options = Array.from(box.popup.querySelectorAll<HTMLElement>('[role="option"]'));
    const top = options[0]?.offsetTop;
    const count = options.filter(option => option.offsetTop === top).length;
    return Math.max(1, count);
  }

  private onKey(box: Combobox, event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      if (!box.popup.hidden) {
        event.preventDefault();
        this.close(box);
      }
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      const choice = box.results[box.active];
      if (choice) {
        this.add(box, choice);
      } else if (box.input.value.trim()) {
        this.setStatus(t('favorites.noMatchQuery', { query: box.input.value.trim() }));
      }
      return;
    }
    const moves: Record<string, number> = {
      ArrowRight: 1,
      ArrowLeft: -1,
      ArrowDown: this.columns(box),
      ArrowUp: -this.columns(box),
    };
    const move = moves[event.key];
    if (move === undefined) {
      return;
    }
    if (box.popup.hidden) {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        this.open(box);
      }
      return;
    }
    if ((event.key === 'ArrowLeft' || event.key === 'ArrowRight') && box.active < 0) {
      return;
    }
    event.preventDefault();
    const last = box.results.length - 1;
    box.active = Math.min(last, Math.max(0, box.active < 0 ? 0 : box.active + move));
    this.renderPopup(box);
  }

  private add(box: Combobox, champion: Champion): void {
    if (!this.settings) {
      return;
    }
    const current = this.settings[box.key];
    box.input.value = '';
    this.close(box);
    if (current.includes(champion.id)) {
      this.setStatus(t('favorites.already', { champion: champion.name, list: t(box.labelKey) }));
      return;
    }
    if (current.length >= kMaxFavorites) {
      return;
    }
    this.setStatus(t('favorites.added', { champion: champion.name, list: t(box.labelKey) }));
    this.update({ ...this.settings, [box.key]: [...current, champion.id] });
  }

  private remove(box: Combobox, id: number): void {
    if (!this.settings) {
      return;
    }
    this.setStatus(t('favorites.removed', { champion: this.nameOf(id), list: t(box.labelKey) }));
    this.update({ ...this.settings, [box.key]: this.settings[box.key].filter(favorite => favorite !== id) });
    box.input.focus();
  }

  private renderPopup(box: Combobox): void {
    const chosen = this.settings?.[box.key] ?? [];
    if (box.results.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'caption champion-empty';
      empty.textContent = t('favorites.noMatch');
      box.popup.replaceChildren(empty);
    } else {
      box.popup.replaceChildren(...box.results.map((champion, index) => {
        const option = document.createElement('div');
        option.id = `${box.key}-option-${champion.id}`;
        option.className = 'champion-option';
        option.setAttribute('role', 'option');
        option.setAttribute('aria-selected', String(index === box.active));
        const isChosen = chosen.includes(champion.id);
        option.setAttribute('aria-disabled', String(isChosen));
        option.title = isChosen ? t('favorites.alreadyAdded', { champion: champion.name }) : champion.name;
        const name = document.createElement('span');
        name.className = 'champion-option-name';
        name.textContent = champion.name;
        option.append(portrait(champion, 'champion-portrait'), name);
        option.addEventListener('click', () => this.add(box, champion));
        return option;
      }));
    }
    box.popup.hidden = false;
    box.input.setAttribute('aria-expanded', 'true');
    const active = box.results[box.active];
    if (active) {
      const id = `${box.key}-option-${active.id}`;
      box.input.setAttribute('aria-activedescendant', id);
      document.getElementById(id)?.scrollIntoView({ block: 'nearest' });
    } else {
      box.input.removeAttribute('aria-activedescendant');
    }
  }

  private render(): void {
    if (!this.settings) {
      return;
    }
    for (const box of this.boxes) {
      const favorites = this.settings[box.key];
      const list = document.querySelector(`[data-favorite-list="${box.key}"]`);
      list?.replaceChildren(...favorites.map((id, index) => {
        const item = document.createElement('li');
        item.className = 'favorite-chip';
        const name = document.createElement('span');
        name.className = 'favorite-chip-name';
        name.textContent = `${index + 1}. ${this.nameOf(id)}`;
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'icon-btn icon-btn-ghost favorite-remove';
        remove.textContent = '×';
        remove.setAttribute('aria-label', t('favorites.removeFrom', { champion: this.nameOf(id), list: t(box.labelKey) }));
        remove.addEventListener('click', () => this.remove(box, id));
        item.append(portrait(this.champion(id), 'champion-portrait champion-portrait-small'), name, remove);
        return item;
      }));
      const empty = document.querySelector<HTMLElement>(`[data-favorite-empty="${box.key}"]`);
      if (empty) {
        empty.hidden = favorites.length > 0;
      }
      const full = favorites.length >= kMaxFavorites;
      box.input.disabled = full || this.loadFailed;
      box.input.placeholder = this.loadFailed
        ? t('favorites.unavailable')
        : full ? t('favorites.full', { max: kMaxFavorites }) : t('favorites.search');
      if (box.input.disabled) {
        this.close(box);
      }
    }
    if (this.loadFailed) {
      this.setStatus(t('favorites.loadFailed'));
    }
  }
}
