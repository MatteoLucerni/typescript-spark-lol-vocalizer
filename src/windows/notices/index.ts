import '../common/styles/base.css';
import './notices.css';

import type { CalloutCategory, CalloutNotice } from '../../shared/callouts';
import { kWindowNames } from '../../shared/constants';
import { t } from '../../shared/i18n';
import type { LanguageController } from '../../shared/i18n/LanguageController';
import { onMessage, sendMessage } from '../../shared/messages';
import { NoticeQueue } from '../../shared/notices/NoticeQueue';
import {
  Point,
  Size,
  clampToScreen,
  findBlockingZone,
  fromFraction,
  kDefaultNoticeAnchor,
  kHudZones,
  parseStoredFraction,
  placementKey,
  toFraction,
  zoneRect,
} from '../../shared/notices/placement';
import { kDefaultSettings, SparkSettings } from '../../shared/settings';
import { startI18n } from '../common/i18n';

const kTickMs = 250;
const kFadeMs = 150;
const kNoticeHeight = 36;
const kNoticeGap = 6;
const kPlacerWidth = 220;
const kArrowStep = 8;
const kArrowStepLarge = 32;

const kCategoryIcons: Record<CalloutCategory, string> = {
  objective: 'M3 18c5 0 7-4 9-11 2 7 4 11 9 11M8 21h8',
  jungle: 'M12 3c4 4 6 7 6 10a6 6 0 0 1-12 0c0-3 2-6 6-10z',
  scuttle: 'M4 14c0-4 4-7 8-7s8 3 8 7M6 14l-2 4M18 14l2 4M10 14l-1 4M14 14l1 4',
  wave: 'M4 15l11-6 2 4-11 6zM7 20a2 2 0 1 0 0-.01',
  economy: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM9 12h6',
  system: 'M4 9v6h4l5 4V5L8 9z',
};

function svgIcon(path: string): string {
  return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
}

class NoticesWindow {
  private settings: SparkSettings = { ...kDefaultSettings };
  private readonly queue = new NoticeQueue({ maxVisible: kDefaultSettings.noticeMaxVisible, durationMs: kDefaultSettings.noticeDuration * 1000 });
  private readonly categories = new Map<number, CalloutCategory>();
  private readonly elements = new Map<number, HTMLElement>();
  private timer: number | undefined;
  private windowId = '';
  private anchor: Point = { x: 0, y: 0 };
  private draft: Point = { x: 0, y: 0 };
  private placing = false;
  private drag: { dx: number; dy: number } | null = null;
  private language: LanguageController | null = null;

  private readonly stack = document.getElementById('stack') as HTMLElement;
  private readonly placer = document.getElementById('placer') as HTMLButtonElement;
  private readonly bar = document.getElementById('placementBar') as HTMLElement;
  private readonly hint = document.getElementById('placementHint') as HTMLElement;
  private readonly saveButton = document.getElementById('placementSave') as HTMLButtonElement;
  private readonly zones = document.getElementById('zones') as HTMLElement;

  public start(): void {
    this.language = startI18n(controller => {
      this.language = controller;
      this.relocalize();
    });
    overwolf.windows.getCurrentWindow(result => {
      this.windowId = result.window.id;
      this.fitToGame();
      this.setPassThrough(true);
      sendMessage(kWindowNames.background, 'settings_request', { from: kWindowNames.notices });
    });
    onMessage(message => {
      if (message.id === 'settings_state') {
        this.applySettings(message.content);
      } else if (message.id === 'show_notice') {
        this.show(message.content);
      } else if (message.id === 'notice_position_mode') {
        this.setPlacing(message.content.active);
      }
    });
    window.addEventListener('resize', () => this.loadAnchor());
    this.bindPlacement();
    this.loadAnchor();
  }

  private get screen(): Size {
    return { width: window.innerWidth, height: window.innerHeight };
  }

  private get areaSize(): Size {
    const count = this.settings.noticeMaxVisible;
    return { width: kPlacerWidth, height: count * kNoticeHeight + (count - 1) * kNoticeGap };
  }

  private fitToGame(): void {
    overwolf.games.getRunningGameInfo(info => {
      if (!info?.isRunning || !this.windowId) {
        return;
      }
      overwolf.windows.changePosition(this.windowId, 0, 0);
      overwolf.windows.changeSize(this.windowId, info.logicalWidth || info.width, info.logicalHeight || info.height);
    });
  }

  private setPassThrough(enabled: boolean): void {
    if (!this.windowId) {
      return;
    }
    if (enabled) {
      overwolf.windows.setWindowStyle(this.windowId, overwolf.windows.enums.WindowStyle.InputPassThrough, () => undefined);
    } else {
      overwolf.windows.removeWindowStyle(this.windowId, overwolf.windows.enums.WindowStyle.InputPassThrough, () => undefined);
    }
  }

  private relocalize(): void {
    if (this.placing) {
      this.renderZones();
      this.moveDraft(this.draft);
    }
  }

  private applySettings(settings: SparkSettings): void {
    this.settings = settings;
    this.language?.setPreference(settings.uiLanguage);
    this.queue.configure({ maxVisible: settings.noticeMaxVisible, durationMs: settings.noticeDuration * 1000 });
    this.loadAnchor();
  }

  private loadAnchor(): void {
    const stored = parseStoredFraction(localStorage.getItem(placementKey(this.screen)));
    const point = fromFraction(stored ?? kDefaultNoticeAnchor, this.screen);
    this.anchor = clampToScreen(point, this.areaSize, this.screen);
    this.stack.style.left = `${this.anchor.x}px`;
    this.stack.style.top = `${this.anchor.y}px`;
  }

  private show(notice: CalloutNotice): void {
    if (this.placing) {
      return;
    }
    const before = new Set(this.queue.visible.map(item => item.id));
    this.queue.push(notice, Date.now());
    for (const item of this.queue.visible) {
      if (!before.has(item.id) && !this.categories.has(item.id)) {
        this.categories.set(item.id, notice.category);
      }
    }
    this.render();
    this.ensureTicking();
  }

  private ensureTicking(): void {
    if (this.timer !== undefined) {
      return;
    }
    this.timer = window.setInterval(() => {
      if (this.queue.tick(Date.now())) {
        this.render();
      }
      if (this.queue.visible.length === 0 && this.queue.pending === 0) {
        window.clearInterval(this.timer);
        this.timer = undefined;
      }
    }, kTickMs);
  }

  private render(): void {
    const visibleIds = new Set(this.queue.visible.map(item => item.id));
    for (const [id, element] of this.elements) {
      if (!visibleIds.has(id) && !element.classList.contains('is-leaving')) {
        element.classList.add('is-leaving');
        window.setTimeout(() => {
          element.remove();
          this.elements.delete(id);
          this.categories.delete(id);
        }, kFadeMs);
      }
    }
    for (const item of this.queue.visible) {
      let element = this.elements.get(item.id);
      if (!element) {
        element = document.createElement('div');
        element.className = 'notice is-entering';
        const category = this.categories.get(item.id) ?? 'objective';
        element.innerHTML = `<span class="notice-icon">${svgIcon(kCategoryIcons[category])}</span><span class="notice-text"></span>`;
        this.stack.append(element);
        this.elements.set(item.id, element);
        const entering = element;
        requestAnimationFrame(() => entering.classList.remove('is-entering'));
      }
      const text = element.querySelector('.notice-text');
      if (text && text.textContent !== item.text) {
        text.textContent = item.text;
      }
    }
  }

  private bindPlacement(): void {
    this.placer.addEventListener('pointerdown', event => {
      this.placer.setPointerCapture(event.pointerId);
      this.drag = { dx: event.clientX - this.draft.x, dy: event.clientY - this.draft.y };
    });
    this.placer.addEventListener('pointermove', event => {
      if (this.drag) {
        this.moveDraft({ x: event.clientX - this.drag.dx, y: event.clientY - this.drag.dy });
      }
    });
    this.placer.addEventListener('pointerup', () => {
      this.drag = null;
    });
    this.placer.addEventListener('keydown', event => {
      const step = event.shiftKey ? kArrowStepLarge : kArrowStep;
      const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
      const move = moves[event.key];
      if (move) {
        event.preventDefault();
        this.moveDraft({ x: this.draft.x + move[0], y: this.draft.y + move[1] });
      } else if (event.key === 'Enter') {
        event.preventDefault();
        this.savePlacement();
      } else if (event.key === 'Escape') {
        event.preventDefault();
        this.setPlacing(false);
      }
    });
    this.saveButton.addEventListener('click', () => this.savePlacement());
    document.getElementById('placementCancel')?.addEventListener('click', () => this.setPlacing(false));
    document.getElementById('placementReset')?.addEventListener('click', () => this.moveDraft(fromFraction(kDefaultNoticeAnchor, this.screen)));
  }

  private setPlacing(active: boolean): void {
    this.placing = active;
    this.placer.hidden = !active;
    this.bar.hidden = !active;
    this.zones.hidden = !active;
    this.stack.hidden = active;
    this.setPassThrough(!active);
    if (active) {
      this.queue.clear();
      this.render();
      this.renderZones();
      this.placer.style.width = `${this.areaSize.width}px`;
      this.placer.style.height = `${this.areaSize.height}px`;
      this.moveDraft(this.anchor);
      overwolf.windows.bringToFront(this.windowId, true, () => this.placer.focus());
    }
  }

  private renderZones(): void {
    this.zones.replaceChildren(...kHudZones.map(zone => {
      const rect = zoneRect(zone, this.screen);
      const element = document.createElement('div');
      element.className = 'zone';
      element.dataset.zone = zone.name;
      element.textContent = t(zone.labelKey);
      Object.assign(element.style, { left: `${rect.x}px`, top: `${rect.y}px`, width: `${rect.width}px`, height: `${rect.height}px` });
      return element;
    }));
  }

  private moveDraft(point: Point): void {
    this.draft = clampToScreen(point, this.areaSize, this.screen);
    this.placer.style.left = `${this.draft.x}px`;
    this.placer.style.top = `${this.draft.y}px`;
    const blocking = findBlockingZone({ ...this.draft, ...this.areaSize }, this.screen);
    this.placer.classList.toggle('is-blocked', blocking !== null);
    this.bar.classList.toggle('is-blocked', blocking !== null);
    this.saveButton.disabled = blocking !== null;
    this.hint.textContent = blocking
      ? t('notices.blocked', { zone: t(blocking.labelKey) })
      : t('notices.placementHint');
    this.zones.querySelectorAll<HTMLElement>('.zone').forEach(zone => zone.classList.toggle('is-blocking', zone.dataset.zone === blocking?.name));
  }

  private savePlacement(): void {
    if (findBlockingZone({ ...this.draft, ...this.areaSize }, this.screen)) {
      return;
    }
    localStorage.setItem(placementKey(this.screen), JSON.stringify(toFraction(this.draft, this.screen)));
    this.setPlacing(false);
    this.loadAnchor();
  }
}

new NoticesWindow().start();
