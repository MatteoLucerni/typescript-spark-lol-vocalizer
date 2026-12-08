import '../common/styles/base.css';
import './in_game.css';

import { kAlerts } from '../../shared/alerts';
import { kSupportUrl, kWindowNames } from '../../shared/constants';
import { onMessage, sendMessage } from '../../shared/messages';
import { AppWindow } from '../common/AppWindow';
import { AudioPlayer } from '../common/AudioPlayer';
import { readBindings, renderBindings } from '../common/HotkeyEditor';
import { kPreviewAlert } from '../common/previews';
import { SettingsForm } from '../common/SettingsForm';
import { CalloutLog } from './CalloutLog';
import { renderTimers } from './TimersView';

const kTimersPollMs = 5000;

function bindDisclosure(buttonId: string, labelId: string, onToggle: (open: boolean) => void): void {
  const button = document.getElementById(buttonId);
  const label = document.getElementById(labelId);
  button?.addEventListener('click', () => {
    const open = button.getAttribute('aria-expanded') !== 'true';
    button.setAttribute('aria-expanded', String(open));
    if (label) {
      label.textContent = open ? 'Hide' : 'Show';
    }
    onToggle(open);
  });
}

class InGameWindow extends AppWindow {
  private readonly player = new AudioPlayer();
  private readonly form = new SettingsForm(kWindowNames.inGame, settings => {
    this.player.setVolume(settings.volume);
    this.player.setLanguage(settings.voiceLanguage);
    const goldDetail = document.getElementById('goldDetail');
    if (goldDetail) {
      goldDetail.textContent = settings.gold ? `Callout at ${settings.goldThreshold}` : 'Callout off';
    }
  });
  private readonly log = new CalloutLog(document.getElementById('calloutLog'));

  constructor() {
    super(kWindowNames.inGame);
  }

  public start(): void {
    onMessage(message => {
      if (message.id === 'callout') {
        const { sound, notice, voice, clock, key } = message.content;
        if (key !== 'appReady') {
          this.log.add({ clock, text: notice?.text ?? sound.text });
        }
        if (voice) {
          this.player.enqueue(sound);
        }
      } else if (message.id === 'timers_update') {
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
}

new InGameWindow().start();
