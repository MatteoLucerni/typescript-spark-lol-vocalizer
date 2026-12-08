import '../common/styles/base.css';
import './desktop.css';

import { kAlerts } from '../../shared/alerts';
import { kHotkeys, kSupportUrl, kWindowNames } from '../../shared/constants';
import { onMessage, sendMessage } from '../../shared/messages';
import { AppWindow } from '../common/AppWindow';
import { AudioPlayer } from '../common/AudioPlayer';
import { HotkeyEditor } from '../common/HotkeyEditor';
import { clearNoticePositions, hasCustomNoticePosition } from '../common/noticePosition';
import { isAlertKey, kPreviewAlert } from '../common/previews';
import { SettingsForm } from '../common/SettingsForm';
import { FavoritesPicker } from './FavoritesPicker';
import { PresetManager } from './PresetManager';

type Section = 'home' | 'callouts' | 'output' | 'help';

const kHotkeyList = [
  { name: kHotkeys.mute, label: 'Mute or unmute all callouts' },
  { name: kHotkeys.showHide, label: 'Show or hide Live Timers' },
  { name: kHotkeys.notices, label: 'Turn on-screen notices on or off' },
  { name: kHotkeys.placeNotices, label: 'Move on-screen notices' },
];

class DesktopWindow extends AppWindow {
  private readonly player = new AudioPlayer();
  private readonly form = new SettingsForm(kWindowNames.desktop, settings => {
    this.player.setVolume(settings.volume);
    this.presets.onSettings(settings);
    this.favorites.onSettings(settings);
  });
  private readonly presets = new PresetManager(settings => this.form.update(settings));
  private readonly favorites = new FavoritesPicker(settings => this.form.update(settings));

  constructor() {
    super(kWindowNames.desktop);
  }

  public start(): void {
    this.presets.start();
    this.form.init();
    void this.favorites.start();
    this.bindNavigation();
    this.bindPreviews();
    this.bindNoticePosition();
    this.bindHelp();
    this.bindClientStatus();

    const list = document.getElementById('hotkeyList');
    if (list) {
      new HotkeyEditor(list, kHotkeyList, document.getElementById('hotkeyError')).start();
    }
    overwolf.extensions.current.getManifest(manifest => {
      const version = document.getElementById('appVersion');
      if (version && manifest?.meta?.version) {
        version.textContent = manifest.meta.version;
      }
    });
  }

  private show(section: Section): void {
    document.querySelectorAll<HTMLElement>('[data-page]').forEach(page => {
      page.hidden = page.dataset.page !== section;
    });
    document.querySelectorAll<HTMLElement>('[data-section]').forEach(item => {
      item.setAttribute('aria-current', item.dataset.section === section ? 'page' : 'false');
    });
    document.querySelector('.content')?.scrollTo({ top: 0 });
  }

  private bindNavigation(): void {
    document.querySelectorAll<HTMLElement>('[data-section]').forEach(item => {
      item.addEventListener('click', () => this.show(item.dataset.section as Section));
    });
    document.querySelectorAll<HTMLElement>('[data-go]').forEach(item => {
      item.addEventListener('click', () => this.show(item.dataset.go as Section));
    });
  }

  private bindPreviews(): void {
    document.querySelectorAll<HTMLElement>('[data-preview]').forEach(button => {
      button.addEventListener('click', () => {
        const key = button.dataset.preview ?? '';
        if (isAlertKey(key)) {
          this.player.enqueue(kAlerts[key]);
        }
      });
    });
    document.getElementById('previewVoiceButton')?.addEventListener('click', () => this.player.enqueue(kAlerts[kPreviewAlert]));
    document.getElementById('previewSpeechButton')?.addEventListener('click', () => this.player.enqueue({ text: kAlerts.voidgrubsSpawn.text }));
  }

  private bindNoticePosition(): void {
    const label = document.getElementById('noticePositionLabel');
    const render = () => {
      if (label) {
        label.textContent = hasCustomNoticePosition() ? 'custom, set in game' : 'default (top, left of center)';
      }
    };
    render();
    window.addEventListener('storage', render);
    document.getElementById('resetNoticePosition')?.addEventListener('click', () => {
      clearNoticePositions();
      render();
    });
  }

  private bindHelp(): void {
    document.querySelectorAll<HTMLElement>('[data-open-url]').forEach(button => {
      button.addEventListener('click', () => overwolf.utils.openUrlInDefaultBrowser(kSupportUrl));
    });
  }

  private bindClientStatus(): void {
    onMessage(message => {
      if (message.id !== 'client_status') {
        return;
      }
      const chip = document.getElementById('clientStatus');
      const text = document.getElementById('clientStatusText');
      if (chip && text) {
        chip.dataset.state = message.content.leagueClient ? 'ok' : 'warning';
        text.textContent = message.content.leagueClient ? 'League client open' : 'Waiting for League client';
      }
    });
    sendMessage(kWindowNames.background, 'client_status_request', { from: kWindowNames.desktop });
  }
}

new DesktopWindow().start();
