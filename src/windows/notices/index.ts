import '../common/styles/base.css';
import './notices.css';

import { OverlayArea, bridge } from '../../shared/bridge';
import { CalloutCategory, CalloutNotice, kCalloutNotices } from '../../shared/callouts';
import { kWindowNames } from '../../shared/constants';
import { t } from '../../shared/i18n';
import type { LanguageController } from '../../shared/i18n/LanguageController';
import { PendingNotice, onMessage, sendMessage } from '../../shared/messages';
import { NoticeQueue } from '../../shared/notices/NoticeQueue';
import {
  Point,
  Size,
  anchorFromFrame,
  clampToScreen,
  fromFraction,
  kDefaultNoticeAnchor,
  kLastPlacementKey,
  overlayFrame,
  overlaySides,
  overlayUiScale,
  parseStoredFraction,
  placementKey,
  toFraction,
} from '../../shared/notices/placement';
import { kDefaultSettings, SparkSettings } from '../../shared/settings';
import { contentZoom } from '../common/displayScale';
import { startI18n } from '../common/i18n';

const kFadeMs = 150;
const kRevealFallbackMs = 120;
const kArrowStep = 8;
const kArrowStepLarge = 32;
const kRemindPulseMs = 1200;
const kCheckIcon = 'M5 12l5 5L20 7';

const kCategoryIcons: Record<CalloutCategory, string> = {
  objective: 'M3 18c5 0 7-4 9-11 2 7 4 11 9 11M8 21h8',
  jungle: 'M12 3c4 4 6 7 6 10a6 6 0 0 1-12 0c0-3 2-6 6-10z',
  scuttle: 'M4 14c0-4 4-7 8-7s8 3 8 7M6 14l-2 4M18 14l2 4M10 14l-1 4M14 14l1 4',
  wave: 'M4 15l11-6 2 4-11 6zM7 20a2 2 0 1 0 0-.01',
  economy: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM9 12h6',
  death: 'M12 3a7 7 0 0 0-4 12.7V19h8v-3.3A7 7 0 0 0 12 3zM9.5 11h.01M14.5 11h.01M10 19v2M14 19v2',
  structure: 'M7 21V10L5 7V3h3v2h3V3h2v2h3V3h3v4l-2 3v11zM4 21h16',
  laning: 'M14.5 3H21v6.5L10 20.5 3.5 14zM5 19l-2 2M7.5 16.5l-3-3',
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
  private ready = false;
  private scale = 1;
  private zoom = 1;
  private resolutionQuery: MediaQueryList | null = null;
  private dragging = false;
  private screen: Size = { width: window.screen.width, height: window.screen.height };
  private anchor: Point = { x: 0, y: 0 };
  private above = false;
  private right = false;
  private muted = false;
  private language: LanguageController | null = null;
  private pendingItems: PendingNotice[] = [];
  private readonly pendingElements = new Map<number, HTMLElement>();

  private readonly overlay = document.getElementById('overlay') as HTMLElement;
  private readonly box = document.getElementById('statusBox') as HTMLElement;
  private readonly stack = document.getElementById('stack') as HTMLElement;
  private readonly pendingList = document.getElementById('pending') as HTMLElement;
  private readonly handle = document.getElementById('moveHandle') as HTMLButtonElement;
  private readonly muteButton = document.getElementById('muteButton') as HTMLButtonElement;
  private readonly muteLabel = document.getElementById('muteLabel') as HTMLElement;

  public start(): void {
    this.language = startI18n(controller => {
      this.language = controller;
      this.renderMute(this.muted);
      this.relocalizePending();
    });
    void bridge().overlayArea().then(area => {
      this.ready = true;
      this.setArea(area);
      this.loadAnchor();
      sendMessage(kWindowNames.background, 'settings_request', { from: kWindowNames.notices });
      sendMessage(kWindowNames.background, 'pending_request', { from: kWindowNames.notices });
    });
    bridge().onOverlayArea(area => {
      if (area.width !== this.screen.width || area.height !== this.screen.height || area.scale !== this.scale) {
        this.setArea(area);
        this.loadAnchor();
      }
    });
    onMessage(message => {
      if (message.id === 'settings_state') {
        this.applySettings(message.content);
      } else if (message.id === 'show_notice') {
        this.show(message.content);
      } else if (message.id === 'mute_state') {
        this.renderMute(message.content.muted);
      } else if (message.id === 'pending_notices') {
        this.renderPending(message.content.items);
      } else if (message.id === 'notice_remind') {
        this.pulse(message.content.id);
      }
    });
    window.addEventListener('storage', event => {
      if (event.key === null || event.key === placementKey(this.screen) || event.key === kLastPlacementKey) {
        this.loadAnchor();
      }
    });
    this.muteButton.addEventListener('click', () => sendMessage(kWindowNames.background, 'mute_toggle', { from: kWindowNames.notices }));
    document.addEventListener('click', () => {
      if (!this.dragging) {
        bridge().releaseFocus();
      }
    });
    this.bindMove();
    this.watchPixelRatio();
  }

  private watchPixelRatio(): void {
    this.resolutionQuery?.removeEventListener('change', this.onPixelRatio);
    this.resolutionQuery = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    this.resolutionQuery.addEventListener('change', this.onPixelRatio);
  }

  private readonly onPixelRatio = (): void => {
    this.watchPixelRatio();
    if (this.applyZoom()) {
      this.loadAnchor();
    }
  };

  private applyZoom(): boolean {
    const zoom = contentZoom(overlayUiScale(this.scale, this.screen.height), window.devicePixelRatio);
    if (zoom === this.zoom) {
      return false;
    }
    console.log(`Overlay ${this.screen.width}x${this.screen.height} at display scale ${this.scale}, rendering at ${window.devicePixelRatio}: zoom ${zoom}`);
    this.zoom = zoom;
    this.overlay.style.zoom = zoom === 1 ? '' : String(zoom);
    return true;
  }

  private setArea(area: OverlayArea | null): void {
    if (!area || area.width <= 0 || area.height <= 0) {
      return;
    }
    this.screen = { width: area.width, height: area.height };
    this.scale = area.scale > 0 ? area.scale : 1;
    this.applyZoom();
  }

  private get boxSize(): Size {
    const rect = this.box.getBoundingClientRect();
    return { width: rect.width, height: rect.height };
  }

  private get contentSize(): Size {
    const rect = this.overlay.getBoundingClientRect();
    return { width: rect.width, height: rect.height };
  }

  private get framePadding(): Point {
    const rect = this.overlay.getBoundingClientRect();
    return {
      x: this.right ? window.innerWidth - rect.right : rect.left,
      y: this.above ? window.innerHeight - rect.bottom : rect.top,
    };
  }

  private applySettings(settings: SparkSettings): void {
    this.settings = settings;
    this.language?.setPreference(settings.uiLanguage);
    this.queue.configure({ maxVisible: settings.noticeMaxVisible, durationMs: settings.noticeDuration * 1000 });
    if (!settings.notices) {
      this.queue.clear();
      this.render();
    }
  }

  private renderMute(muted: boolean): void {
    this.muted = muted;
    this.box.dataset.muted = String(muted);
    this.muteButton.setAttribute('aria-pressed', String(muted));
    this.muteLabel.textContent = muted ? t('ingame.muted') : t('notices.voiceOn');
    this.muteButton.title = muted ? t('notices.unmute') : t('ingame.muteCallouts');
    this.layout();
  }

  private loadAnchor(): void {
    const stored = parseStoredFraction(localStorage.getItem(placementKey(this.screen)))
      ?? parseStoredFraction(localStorage.getItem(kLastPlacementKey));
    this.anchor = clampToScreen(fromFraction(stored ?? kDefaultNoticeAnchor, this.screen), this.boxSize, this.screen);
    this.layout();
  }

  private saveAnchor(): void {
    const fraction = JSON.stringify(toFraction(this.anchor, this.screen));
    localStorage.setItem(placementKey(this.screen), fraction);
    localStorage.setItem(kLastPlacementKey, fraction);
  }

  private layout(): void {
    if (!this.ready || this.dragging) {
      return;
    }
    const box = this.boxSize;
    const sides = overlaySides(this.anchor, box, this.screen);
    if (sides.above !== this.above) {
      this.above = sides.above;
      this.overlay.classList.toggle('is-above', this.above);
    }
    if (sides.right !== this.right) {
      this.right = sides.right;
      this.overlay.classList.toggle('is-right', this.right);
    }
    const content = this.contentSize;
    const frame = overlayFrame(this.anchor, box, content, this.screen);
    const pad = this.framePadding;
    bridge().setWindowBounds({ x: frame.x - pad.x, y: frame.y - pad.y, width: content.width + pad.x * 2, height: content.height + pad.y * 2 });
  }

  private bindMove(): void {
    this.handle.addEventListener('mousedown', event => {
      if (event.button !== 0 || !this.ready || this.dragging) {
        return;
      }
      this.dragging = true;
      bridge().startWindowDrag();
    });
    bridge().onWindowDragEnd(bounds => {
      this.dragging = false;
      const box = this.box.getBoundingClientRect();
      this.anchor = clampToScreen(anchorFromFrame({ x: bounds.x, y: bounds.y }, { x: box.left, y: box.top }), this.boxSize, this.screen);
      this.saveAnchor();
      this.layout();
    });
    this.handle.addEventListener('keydown', event => {
      const step = (event.shiftKey ? kArrowStepLarge : kArrowStep) * this.zoom;
      const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
      const move = moves[event.key];
      if (!move) {
        return;
      }
      event.preventDefault();
      this.anchor = clampToScreen({ x: this.anchor.x + move[0], y: this.anchor.y + move[1] }, this.boxSize, this.screen);
      this.saveAnchor();
      this.layout();
    });
  }

  private show(notice: CalloutNotice): void {
    if (!this.settings.notices) {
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
    this.scheduleTick();
  }

  private renderPending(items: PendingNotice[]): void {
    this.pendingItems = items;
    const ids = new Set(items.map(item => item.id));
    let changed = false;
    for (const [id, element] of this.pendingElements) {
      if (!ids.has(id)) {
        this.pendingElements.delete(id);
        this.leave(element);
      }
    }
    for (const item of items) {
      if (this.pendingElements.has(item.id)) {
        continue;
      }
      const spec = kCalloutNotices[item.alert];
      const element = document.createElement('div');
      element.className = 'notice notice-pending is-entering';
      element.setAttribute('role', 'listitem');
      element.innerHTML = `<span class="notice-icon">${svgIcon(kCategoryIcons[spec?.category ?? 'objective'])}</span><span class="notice-text"></span><button class="ack-button" type="button">${svgIcon(kCheckIcon)}<span class="ack-label"></span></button>`;
      const button = element.querySelector('.ack-button') as HTMLButtonElement;
      button.addEventListener('click', () => this.acknowledge(item.id));
      this.pendingList.append(element);
      this.pendingElements.set(item.id, element);
      this.reveal(element);
      changed = true;
    }
    this.relocalizePending();
    if (changed) {
      this.layout();
    }
  }

  private relocalizePending(): void {
    for (const item of this.pendingItems) {
      const element = this.pendingElements.get(item.id);
      const spec = kCalloutNotices[item.alert];
      if (!element || !spec) {
        continue;
      }
      const name = t(spec.textKey);
      (element.querySelector('.notice-text') as HTMLElement).textContent = name;
      (element.querySelector('.ack-label') as HTMLElement).textContent = t('ack.button');
      element.querySelector('.ack-button')?.setAttribute('aria-label', t('ack.acknowledgeFor', { name }));
    }
    this.pendingList.setAttribute('aria-label', t('ack.listLabel'));
  }

  private acknowledge(id: number): void {
    const element = this.pendingElements.get(id);
    if (element) {
      this.pendingElements.delete(id);
      this.leave(element);
    }
    this.pendingItems = this.pendingItems.filter(item => item.id !== id);
    sendMessage(kWindowNames.background, 'notice_acknowledge', { from: kWindowNames.notices, id });
  }

  private pulse(id: number): void {
    const element = this.pendingElements.get(id);
    if (!element) {
      return;
    }
    element.classList.remove('is-reminding');
    void element.offsetWidth;
    element.classList.add('is-reminding');
    window.setTimeout(() => element.classList.remove('is-reminding'), kRemindPulseMs);
  }

  private reveal(element: HTMLElement): void {
    let revealed = false;
    const show = (): void => {
      if (revealed) {
        return;
      }
      revealed = true;
      window.clearTimeout(fallback);
      window.removeEventListener('resize', show);
      requestAnimationFrame(() => requestAnimationFrame(() => element.classList.remove('is-entering')));
    };
    const fallback = window.setTimeout(show, kRevealFallbackMs);
    window.addEventListener('resize', show);
  }

  private leave(element: HTMLElement): void {
    element.classList.add('is-leaving');
    window.setTimeout(() => {
      element.remove();
      this.layout();
    }, kFadeMs);
  }

  private scheduleTick(): void {
    window.clearTimeout(this.timer);
    this.timer = undefined;
    const deadline = this.queue.nextDeadline();
    if (deadline === null) {
      return;
    }
    this.timer = window.setTimeout(() => {
      this.timer = undefined;
      if (this.queue.tick(Date.now())) {
        this.render();
      }
      this.scheduleTick();
    }, Math.max(0, deadline - Date.now()));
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
          this.layout();
        }, kFadeMs);
      }
    }
    let added = false;
    for (const item of this.queue.visible) {
      let element = this.elements.get(item.id);
      if (!element) {
        element = document.createElement('div');
        element.className = 'notice is-entering';
        const category = this.categories.get(item.id) ?? 'objective';
        element.innerHTML = `<span class="notice-icon">${svgIcon(kCategoryIcons[category])}</span><span class="notice-text"></span>`;
        this.stack.append(element);
        this.elements.set(item.id, element);
        this.reveal(element);
        added = true;
      }
      const text = element.querySelector('.notice-text');
      if (text && text.textContent !== item.text) {
        text.textContent = item.text;
        added = true;
      }
    }
    if (added) {
      this.layout();
    }
  }
}

new NoticesWindow().start();
