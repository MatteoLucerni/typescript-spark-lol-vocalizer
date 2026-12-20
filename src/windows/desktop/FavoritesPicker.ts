import { MessageKey, t } from '../../shared/i18n';
import { SparkSettings, kMaxFavorites } from '../../shared/settings';
import { Champion, filterChampions, loadChampions } from './champions';

type FavoriteKey = 'banFavorites' | 'pickFavorites';

const kLists: readonly { key: FavoriteKey; labelKey: MessageKey }[] = [
  { key: 'banFavorites', labelKey: 'favorites.banList' },
  { key: 'pickFavorites', labelKey: 'favorites.pickList' },
];

type MoveAction = 'up' | 'down';

interface PendingFocus {
  key: FavoriteKey;
  id: number;
  action: MoveAction;
}

interface Drag {
  box: Combobox;
  item: HTMLElement;
  items: HTMLElement[];
  pointerId: number;
  startY: number;
  from: number;
  target: number;
  step: number;
  minShift: number;
  maxShift: number;
  active: boolean;
}

const kSvgNamespace = 'http://www.w3.org/2000/svg';
const kDragThreshold = 4;

function icon(path: string, className: string): SVGSVGElement {
  const svg = document.createElementNS(kSvgNamespace, 'svg');
  svg.setAttribute('class', className);
  svg.setAttribute('width', '16');
  svg.setAttribute('height', '16');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  const shape = document.createElementNS(kSvgNamespace, 'path');
  shape.setAttribute('d', path);
  svg.append(shape);
  return svg;
}

const kIconPaths: Record<MoveAction | 'grip', string> = {
  up: 'M6 15l6-6 6 6',
  down: 'M6 9l6 6 6-6',
  grip: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01',
};

export function moveFavorite(list: readonly number[], id: number, to: number): number[] {
  const from = list.indexOf(id);
  if (from < 0) {
    return [...list];
  }
  const next = list.filter(favorite => favorite !== id);
  next.splice(Math.min(Math.max(0, to), next.length), 0, id);
  return next;
}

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
  private pendingFocus: PendingFocus | null = null;
  private drag: Drag | null = null;

  constructor(private readonly update: (settings: SparkSettings) => void) {}

  public async start(): Promise<void> {
    for (const { key, labelKey } of kLists) {
      const input = document.querySelector<HTMLInputElement>(`[data-favorite-input="${key}"]`);
      const popup = document.querySelector<HTMLElement>(`[data-favorite-popup="${key}"]`);
      if (input && popup) {
        const box: Combobox = { key, labelKey, input, popup, results: [], active: -1 };
        this.boxes.push(box);
        this.bindBox(box);
        this.bindList(box);
      }
    }
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && this.drag?.active) {
        event.preventDefault();
        this.endDrag(false);
      }
    });
    this.champions = await loadChampions();
    this.loadFailed = this.champions.length === 0;
    this.render();
    this.showLoadFailure();
  }

  public relocalize(): void {
    this.render();
    this.showLoadFailure();
  }

  private showLoadFailure(): void {
    if (this.loadFailed) {
      this.setStatus(t('favorites.loadFailed'));
    }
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

  private bindList(box: Combobox): void {
    const list = document.querySelector<HTMLElement>(`[data-favorite-list="${box.key}"]`);
    if (!list) {
      return;
    }
    list.addEventListener('pointerdown', event => this.onPointerDown(box, list, event));
    list.addEventListener('pointermove', event => this.onPointerMove(event));
    list.addEventListener('pointerup', event => this.onPointerUp(event));
    list.addEventListener('pointercancel', () => this.endDrag(false));
    list.addEventListener('lostpointercapture', () => this.endDrag(false));
  }

  private onPointerDown(box: Combobox, list: HTMLElement, event: PointerEvent): void {
    if (event.button !== 0 || this.drag || !(event.target instanceof Element) || event.target.closest('button')) {
      return;
    }
    const item = event.target.closest<HTMLElement>('.favorite-item');
    const items = Array.from(list.querySelectorAll<HTMLElement>('.favorite-item'));
    if (!item || items.length < 2) {
      return;
    }
    event.preventDefault();
    const rects = items.map(element => element.getBoundingClientRect());
    const from = items.indexOf(item);
    const step = items.length > 1 ? rects[1].top - rects[0].top : rects[0].height;
    this.drag = {
      box,
      item,
      items,
      pointerId: event.pointerId,
      startY: event.clientY,
      from,
      target: from,
      step,
      minShift: rects[0].top - rects[from].top,
      maxShift: rects[rects.length - 1].top - rects[from].top,
      active: false,
    };
    list.setPointerCapture(event.pointerId);
  }

  private onPointerMove(event: PointerEvent): void {
    const drag = this.drag;
    if (!drag || event.pointerId !== drag.pointerId) {
      return;
    }
    const delta = event.clientY - drag.startY;
    if (!drag.active) {
      if (Math.abs(delta) < kDragThreshold) {
        return;
      }
      drag.active = true;
      drag.item.classList.add('is-dragging');
      drag.item.parentElement?.classList.add('is-sorting');
    }
    const shift = Math.min(drag.maxShift, Math.max(drag.minShift, delta));
    drag.item.style.transform = `translateY(${shift}px)`;
    const target = Math.min(drag.items.length - 1, Math.max(0, drag.from + Math.round(shift / drag.step)));
    if (target === drag.target) {
      return;
    }
    drag.target = target;
    drag.items.forEach((element, index) => {
      if (element === drag.item) {
        return;
      }
      let offset = 0;
      if (drag.from < target && index > drag.from && index <= target) {
        offset = -drag.step;
      } else if (target < drag.from && index >= target && index < drag.from) {
        offset = drag.step;
      }
      element.style.transform = offset ? `translateY(${offset}px)` : '';
    });
  }

  private onPointerUp(event: PointerEvent): void {
    if (this.drag && event.pointerId === this.drag.pointerId) {
      this.endDrag(true);
    }
  }

  private endDrag(commit: boolean): void {
    const drag = this.drag;
    if (!drag) {
      return;
    }
    this.drag = null;
    const list = drag.item.parentElement;
    if (list?.hasPointerCapture(drag.pointerId)) {
      list.releasePointerCapture(drag.pointerId);
    }
    list?.classList.remove('is-sorting');
    drag.item.classList.remove('is-dragging');
    drag.items.forEach(element => {
      element.style.transform = '';
    });
    const id = Number(drag.item.dataset.favoriteId);
    if (commit && drag.active && drag.target !== drag.from) {
      this.move(drag.box, id, drag.target);
    } else {
      this.render();
    }
  }

  private move(box: Combobox, id: number, to: number, action?: MoveAction): void {
    if (!this.settings) {
      return;
    }
    const current = this.settings[box.key];
    const next = moveFavorite(current, id, to);
    if (next.every((favorite, index) => favorite === current[index])) {
      return;
    }
    this.pendingFocus = action ? { key: box.key, id, action } : null;
    this.setStatus(t('favorites.moved', {
      champion: this.nameOf(id),
      position: String(next.indexOf(id) + 1),
      total: String(next.length),
      list: t(box.labelKey),
    }));
    this.update({ ...this.settings, [box.key]: next });
  }

  private restoreFocus(): void {
    const pending = this.pendingFocus;
    if (!pending) {
      return;
    }
    this.pendingFocus = null;
    const item = document.querySelector(`[data-favorite-list="${pending.key}"] [data-favorite-id="${pending.id}"]`);
    const other: MoveAction = pending.action === 'up' ? 'down' : 'up';
    const button = [pending.action, other]
      .map(action => item?.querySelector<HTMLButtonElement>(`[data-move="${action}"]`))
      .find(candidate => candidate && !candidate.disabled);
    button?.focus();
  }

  private moveButton(box: Combobox, id: number, index: number, total: number, action: MoveAction): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'icon-btn icon-btn-ghost favorite-move';
    button.dataset.move = action;
    button.disabled = action === 'up' ? index === 0 : index === total - 1;
    const label = t(action === 'up' ? 'favorites.moveUp' : 'favorites.moveDown', { champion: this.nameOf(id), list: t(box.labelKey) });
    button.setAttribute('aria-label', label);
    button.title = label;
    button.append(icon(kIconPaths[action], 'favorite-move-icon'));
    button.addEventListener('click', () => this.move(box, id, action === 'up' ? index - 1 : index + 1, action));
    return button;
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
    if (!this.settings || this.drag) {
      return;
    }
    for (const box of this.boxes) {
      const favorites = this.settings[box.key];
      const list = document.querySelector(`[data-favorite-list="${box.key}"]`);
      list?.replaceChildren(...favorites.map((id, index) => {
        const item = document.createElement('li');
        item.className = 'favorite-chip favorite-item';
        item.dataset.favoriteId = String(id);
        const grip = document.createElement('span');
        grip.className = 'favorite-grip';
        grip.setAttribute('aria-hidden', 'true');
        grip.append(icon(kIconPaths.grip, 'favorite-grip-icon'));
        const rank = document.createElement('span');
        rank.className = 'favorite-rank';
        rank.setAttribute('aria-hidden', 'true');
        rank.textContent = String(index + 1);
        const name = document.createElement('span');
        name.className = 'favorite-chip-name';
        name.textContent = this.nameOf(id);
        name.title = this.nameOf(id);
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'icon-btn icon-btn-ghost favorite-remove';
        remove.textContent = '×';
        remove.setAttribute('aria-label', t('favorites.removeFrom', { champion: this.nameOf(id), list: t(box.labelKey) }));
        remove.addEventListener('click', () => this.remove(box, id));
        item.classList.toggle('is-sortable', favorites.length > 1);
        const actions = document.createElement('span');
        actions.className = 'favorite-actions';
        actions.append(
          this.moveButton(box, id, index, favorites.length, 'up'),
          this.moveButton(box, id, index, favorites.length, 'down'),
          remove,
        );
        item.append(grip, rank, portrait(this.champion(id), 'champion-portrait champion-portrait-small'), name, actions);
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
    this.restoreFocus();
  }
}
