import '../common/styles/base.css';
import './in_game.css';

import { kAlerts } from '../../shared/alerts';
import { kCalloutNotices } from '../../shared/callouts';
import { t } from '../../shared/i18n';
import type { LanguageController } from '../../shared/i18n/LanguageController';
import { kSupportUrl, kWindowNames } from '../../shared/constants';
import { onMessage, sendMessage } from '../../shared/messages';
import { AppWindow } from '../common/AppWindow';
import { AudioPlayer } from '../common/AudioPlayer';
import { readBindings, renderBindings } from '../common/HotkeyEditor';
import { startI18n } from '../common/i18n';
import { kPreviewAlert } from '../common/previews';
import { SettingsForm } from '../common/SettingsForm';
import { CalloutLog } from './CalloutLog';
import type { TimersSnapshot } from '../../shared/messages';
import { renderTimers } from './TimersView';

const kTimersPollMs = 5000;

function bindDisclosure(buttonId: string, labelId: string, onToggle: (open: boolean) => void): void {
  const button = document.getElementById(buttonId);
  const label = document.getElementById(labelId);
  button?.addEventListener('click', () => {
    const open = button.getAttribute('aria-expanded') !== 'true';
    button.setAttribute('aria-expanded', String(open));
    if (label) {
      label.textContent = open ? t('common.hide') : t('common.show');
    }
    onToggle(open);
  });
}

class InGameWindow extends AppWindow {
  private readonly player = new AudioPlayer();
  private readonly form = new SettingsForm(kWindowNames.inGame, settings => {
    this.player.setVolume(settings.volume);
    this.player.setLanguage(settings.voiceLanguage);
    this.language?.setPreference(settings.uiLanguage);
    this.renderGoldDetail();
  });
  private language: LanguageController | null = null;
  private lastSnapshot: TimersSnapshot | null = null;
  private readonly log = new CalloutLog(document.getElementById('calloutLog'));

  constructor() {
    super(kWindowNames.inGame);
  }

  public start(): void {
    this.language = startI18n(controller => {
      this.language = controller;
      this.relocalize();
    });
    onMessage(message => {
      if (message.id === 'callout') {
        const { sound, voice, clock, key } = message.content;
        const textKey = kCalloutNotices[key]?.textKey;
        if (textKey) {
          this.log.add({ clock, textKey });
        }
        if (voice) {
          this.player.enqueue(sound);
        }
      } else if (message.id === 'timers_update') {
        this.lastSnapshot = message.content;
        renderTimers(message.content);
      }
    });
    this.form.init();

    bindDisclosure('drawerToggle', 'drawerToggleText', open => document.getElementById('drawer')?.classList.toggle('is-closed', !open));
    bindDisclosure('eachToggle', 'eachToggleText', open => {
      const list = document.getElementById('eachList');
      if (list) {
        list.hidden = !open;
      }
    });
    document.getElementById('previewButton')?.addEventListener('click', () => this.player.enqueue(kAlerts[kPreviewAlert]));
    document.getElementById('muteButton')?.addEventListener('click', () => sendMessage(kWindowNames.background, 'mute_toggle', { from: kWindowNames.inGame }));
    document.getElementById('helpButton')?.addEventListener('click', () => overwolf.utils.openUrlInDefaultBrowser(kSupportUrl));

    readBindings().then(renderBindings);
    overwolf.settings.hotkeys.onChanged.addListener(() => readBindings().then(renderBindings));
    const requestTimers = () => sendMessage(kWindowNames.background, 'timers_request', { from: kWindowNames.inGame });
    requestTimers();
    window.setInterval(requestTimers, kTimersPollMs);
  }

  private renderGoldDetail(): void {
    const settings = this.form.current;
    const goldDetail = document.getElementById('goldDetail');
    if (goldDetail && settings) {
      goldDetail.textContent = settings.gold ? t('ingame.goldCalloutAt', { value: settings.goldThreshold }) : t('ingame.goldCalloutOff');
    }
  }

  private relocalize(): void {
    for (const [buttonId, labelId] of [['drawerToggle', 'drawerToggleText'], ['eachToggle', 'eachToggleText']]) {
      const label = document.getElementById(labelId);
      if (label) {
        label.textContent = document.getElementById(buttonId)?.getAttribute('aria-expanded') === 'true' ? t('common.hide') : t('common.show');
      }
    }
    this.log.render();
    this.renderGoldDetail();
    this.form.refresh();
    readBindings().then(renderBindings);
    if (this.lastSnapshot) {
      renderTimers(this.lastSnapshot);
    }
  }
}

new InGameWindow().start();
