import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap-icons/font/bootstrap-icons.css';
import '../common/styles/base.css';
import './in_game.css';

import { kAlerts } from '../../shared/alerts';
import { kWindowNames } from '../../shared/constants';
import { onMessage, sendMessage } from '../../shared/messages';
import { AppWindow } from '../common/AppWindow';
import { SettingsForm } from '../common/SettingsForm';
import { AudioPlayer } from './AudioPlayer';
import { renderTimers } from './TimersView';

class InGameWindow extends AppWindow {
  private readonly player = new AudioPlayer();
  private readonly form = new SettingsForm(kWindowNames.inGame, settings => this.player.setVolume(settings.volume));

  constructor() {
    super(kWindowNames.inGame);
  }

  public start(): void {
    onMessage(message => {
      if (message.id === 'play_audio') {
        this.player.enqueue(message.content);
      } else if (message.id === 'timers_update') {
        renderTimers(message.content);
      }
    });
    this.form.init();

    document.getElementById('testAudioButton')?.addEventListener('click', () => this.player.enqueue(kAlerts.appReady));
    document.getElementById('testVoiceButton')?.addEventListener('click', () => this.player.enqueue({ text: kAlerts.voidgrubsSpawn.text }));

    sendMessage(kWindowNames.background, 'timers_request', { from: kWindowNames.inGame });
  }
}

new InGameWindow().start();
