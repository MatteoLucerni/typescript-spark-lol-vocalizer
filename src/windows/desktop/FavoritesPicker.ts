import { SparkSettings, kMaxFavorites } from '../../shared/settings';
import { Champion, findChampionByName, loadChampions } from './champions';

type FavoriteKey = 'banFavorites' | 'pickFavorites';

const kLists: readonly { key: FavoriteKey; label: string }[] = [
  { key: 'banFavorites', label: 'ban favorites' },
  { key: 'pickFavorites', label: 'pick favorites' },
];

export class FavoritesPicker {
  private champions: Champion[] = [];
  private settings: SparkSettings | null = null;
  private loadFailed = false;

  constructor(private readonly update: (settings: SparkSettings) => void) {}

  public async start(): Promise<void> {
    for (const { key } of kLists) {
      const input = this.input(key);
      input?.addEventListener('change', () => this.add(key, input));
      input?.addEventListener('keydown', event => {
        if (event.key === 'Enter') {
          event.preventDefault();
          this.add(key, input);
        }
      });
    }
    this.champions = await loadChampions();
    this.loadFailed = this.champions.length === 0;
    const options = document.getElementById('championOptions');
    if (options) {
      options.replaceChildren(...this.champions.map(champion => {
        const option = document.createElement('option');
        option.value = champion.name;
        return option;
      }));
    }
    this.render();
  }

  public onSettings(settings: SparkSettings): void {
    this.settings = settings;
    this.render();
  }

  private input(key: FavoriteKey): HTMLInputElement | null {
    return document.querySelector<HTMLInputElement>(`[data-favorite-input="${key}"]`);
  }

  private nameOf(id: number): string {
    return this.champions.find(champion => champion.id === id)?.name ?? `Champion ${id}`;
  }

  private setStatus(text: string): void {
    const status = document.querySelector('[data-favorites-status]');
    if (status) {
      status.textContent = text;
    }
  }

  private add(key: FavoriteKey, input: HTMLInputElement): void {
    if (!this.settings || !input.value.trim()) {
      return;
    }
    const champion = findChampionByName(this.champions, input.value);
    if (!champion) {
      this.setStatus(`No champion named "${input.value.trim()}". Pick one from the list.`);
      return;
    }
    const current = this.settings[key];
    if (current.includes(champion.id)) {
      this.setStatus(`${champion.name} is already in the list.`);
      input.value = '';
      return;
    }
    input.value = '';
    this.setStatus(`${champion.name} added.`);
    this.update({ ...this.settings, [key]: [...current, champion.id] });
  }

  private remove(key: FavoriteKey, id: number): void {
    if (!this.settings) {
      return;
    }
    this.setStatus(`${this.nameOf(id)} removed.`);
    this.update({ ...this.settings, [key]: this.settings[key].filter(favorite => favorite !== id) });
    this.input(key)?.focus();
  }

  private render(): void {
    if (!this.settings) {
      return;
    }
    for (const { key, label } of kLists) {
      const favorites = this.settings[key];
      const list = document.querySelector(`[data-favorite-list="${key}"]`);
      list?.replaceChildren(...favorites.map((id, index) => {
        const item = document.createElement('li');
        item.className = 'favorite-chip';
        const name = document.createElement('span');
        name.textContent = `${index + 1}. ${this.nameOf(id)}`;
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'icon-btn icon-btn-ghost favorite-remove';
        remove.textContent = '×';
        remove.setAttribute('aria-label', `Remove ${this.nameOf(id)} from ${label}`);
        remove.addEventListener('click', () => this.remove(key, id));
        item.append(name, remove);
        return item;
      }));
      const empty = document.querySelector<HTMLElement>(`[data-favorite-empty="${key}"]`);
      if (empty) {
        empty.hidden = favorites.length > 0;
      }
      const input = this.input(key);
      if (input) {
        const full = favorites.length >= kMaxFavorites;
        input.disabled = full || this.loadFailed;
        input.placeholder = this.loadFailed
          ? 'Champion list unavailable'
          : full ? `Up to ${kMaxFavorites}. Remove one to add another` : 'Type a champion name';
      }
    }
    if (this.loadFailed) {
      this.setStatus('Could not load the champion list. Check your connection and reopen Spark.');
    }
  }
}
