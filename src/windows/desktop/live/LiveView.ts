import './live.css';

import { kCalloutNotices } from '../../../shared/callouts';
import { kWindowNames } from '../../../shared/constants';
import { t } from '../../../shared/i18n';
import { IncomingMessage, sendMessage } from '../../../shared/messages';
import type { TimersSnapshot } from '../../../shared/messages';
import type { SparkSettings } from '../../../shared/settings';
import type { AudioPlayer } from '../../common/AudioPlayer';
import { kPreviewAlert } from '../../common/previews';
import { CalloutLog } from './CalloutLog';
import { RolePicker } from './RolePicker';
import { isWindowShown, onWindowShown } from '../../common/windowShown';
import { renderTimers, trackEvents } from './TimersView';

const kTimersPollMs = 5000;

const kDisclosures: ReadonlyArray<[string, string]> = [['drawerToggle', 'drawerToggleText'], ['eachToggle', 'eachToggleText']];

function renderDisclosureLabel(buttonId: string, labelId: string): void {
  const label = document.getElementById(labelId);
  if (label) {
    label.textContent = document.getElementById(buttonId)?.getAttribute('aria-expanded') === 'true' ? t('common.hide') : t('common.show');
  }
}

function bindDisclosure(buttonId: string, labelId: string, onToggle: (open: boolean) => void): void {
  const button = document.getElementById(buttonId);
  button?.addEventListener('click', () => {
    const open = button.getAttribute('aria-expanded') !== 'true';
    button.setAttribute('aria-expanded', String(open));
    renderDisclosureLabel(buttonId, labelId);
    onToggle(open);
  });
}

export class LiveView {
  private lastSnapshot: TimersSnapshot | null = null;
  private stale = false;
  private settings: SparkSettings | null = null;
  private readonly log = new CalloutLog(document.getElementById('calloutLog'));
  private readonly roles = new RolePicker();

  constructor(private readonly player: AudioPlayer) {}

  public start(): void {
    bindDisclosure('drawerToggle', 'drawerToggleText', open => document.getElementById('drawer')?.classList.toggle('is-closed', !open));
    bindDisclosure('eachToggle', 'eachToggleText', open => {
      const list = document.getElementById('eachList');
      if (list) {
        list.hidden = !open;
      }
    });
    this.roles.start();
    document.getElementById('livePreviewButton')?.addEventListener('click', () => this.player.enqueue(kPreviewAlert));
    document.getElementById('muteButton')?.addEventListener('click', () => sendMessage(kWindowNames.background, 'mute_toggle', { from: kWindowNames.desktop }));
    const requestTimers = () => sendMessage(kWindowNames.background, 'timers_request', { from: kWindowNames.desktop });
    requestTimers();
    window.setInterval(() => {
      if (isWindowShown() && document.body.classList.contains('is-live')) {
        requestTimers();
      }
    }, kTimersPollMs);
    onWindowShown(shown => {
      if (shown && this.stale && this.lastSnapshot) {
        this.renderSnapshot(this.lastSnapshot);
      }
    });
  }

  private renderSnapshot(snapshot: TimersSnapshot): void {
    this.stale = false;
    renderTimers(snapshot);
    this.roles.update(snapshot);
  }

  public onMessage(message: IncomingMessage): void {
    if (message.id === 'callout') {
      const { voice, clock, key } = message.content;
      const textKey = kCalloutNotices[key]?.textKey;
      if (textKey) {
        this.log.add({ clock, textKey });
      }
      if (voice) {
        this.player.enqueue(key);
      }
    } else if (message.id === 'timers_update') {
      this.lastSnapshot = message.content;
      if (isWindowShown()) {
        this.renderSnapshot(message.content);
      } else {
        this.stale = true;
        trackEvents(message.content);
      }
    }
  }

  public onSettings(settings: SparkSettings): void {
    this.settings = settings;
    this.renderGoldDetail();
  }

  public relocalize(): void {
    for (const [buttonId, labelId] of kDisclosures) {
      renderDisclosureLabel(buttonId, labelId);
    }
    this.log.render();
    this.roles.render();
    this.renderGoldDetail();
    if (this.lastSnapshot) {
      renderTimers(this.lastSnapshot);
    }
  }

  private renderGoldDetail(): void {
    const goldDetail = document.getElementById('goldDetail');
    if (goldDetail && this.settings) {
      goldDetail.textContent = this.settings.gold ? t('ingame.goldCalloutAt', { value: this.settings.goldThreshold }) : t('ingame.goldCalloutOff');
    }
  }
}
