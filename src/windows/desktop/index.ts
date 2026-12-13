import '../common/styles/base.css';
import './desktop.css';

import { kAlerts } from '../../shared/alerts';
import { bridge } from '../../shared/bridge';
import { kDonateUrl, kHotkeys, kRepoUrl, kSupportUrl, kWebsiteUrl, kWindowNames } from '../../shared/constants';
import { t } from '../../shared/i18n';
import { kLanguageNames, kLanguages } from '../../shared/i18n/languages';
import type { LanguageController } from '../../shared/i18n/LanguageController';
import { onMessage, sendMessage } from '../../shared/messages';
import { kVoiceLanguages } from '../../shared/voices';
import { AppWindow } from '../common/AppWindow';
import { AudioPlayer } from '../common/AudioPlayer';
import { HotkeyDefinition, HotkeyEditor } from '../common/HotkeyEditor';
import { startDisplayScaling } from '../common/displayScale';
import { startI18n } from '../common/i18n';
import { clearNoticePositions, hasCustomNoticePosition } from '../common/noticePosition';
import { isAlertKey, kPreviewAlert } from '../common/previews';
import { SettingsForm } from '../common/SettingsForm';
import { ChangelogView } from './ChangelogView';
import { FavoritesPicker } from './FavoritesPicker';
import { LiveView } from './live/LiveView';
import { PresetManager } from './PresetManager';

type Section = 'home' | 'callouts' | 'output' | 'hotkeys' | 'general' | 'changelog' | 'help' | 'support';
type View = 'live' | 'settings';

const kExternalUrls: Readonly<Record<string, string>> = {
  website: kWebsiteUrl,
  support: kSupportUrl,
  repo: kRepoUrl,
  donate: kDonateUrl,
};

const kHotkeyList: readonly HotkeyDefinition[] = [
  { name: kHotkeys.mute, labelKey: 'hotkeys.mute' },
  { name: kHotkeys.showHide, labelKey: 'hotkeys.showHide' },
  { name: kHotkeys.notices, labelKey: 'hotkeys.notices' },
  { name: kHotkeys.acknowledge, labelKey: 'hotkeys.acknowledge' },
];

function languageOption(value: string, label: string, lang: string): HTMLOptionElement {
  const option = new Option(label, value);
  option.lang = lang;
  return option;
}

class DesktopWindow extends AppWindow {
  private readonly player = new AudioPlayer();
  private readonly form = new SettingsForm(kWindowNames.desktop, settings => {
    this.player.setVolume(settings.volume);
    this.player.setLanguage(settings.voiceLanguage);
    this.language?.setPreference(settings.uiLanguage);
    this.presets.onSettings(settings);
    this.favorites.onSettings(settings);
    this.live.onSettings(settings);
  });
  private readonly presets = new PresetManager(settings => this.form.update(settings));
  private readonly favorites = new FavoritesPicker(settings => this.form.update(settings));
  private readonly live = new LiveView(this.player);
  private readonly changelog = new ChangelogView(() => this.show('changelog'));
  private language: LanguageController | null = null;
  private hotkeys: HotkeyEditor | null = null;
  private clientRunning = false;
  private inMatch = false;
  private renderNoticePosition: () => void = () => undefined;

  constructor() {
    super(kWindowNames.desktop);
  }

  public start(): void {
    startDisplayScaling();
    this.language = startI18n(controller => {
      this.language = controller;
      this.relocalize();
    });
    this.presets.start();
    this.form.init();
    void this.favorites.start();
    this.bindNavigation();
    this.bindPreviews();
    this.bindNoticePosition();
    this.bindHelp();
    this.changelog.start();
    this.bindClientStatus();
    this.bindViews();
    this.live.start();

    const list = document.getElementById('hotkeyList');
    if (list) {
      this.hotkeys = new HotkeyEditor(list, kHotkeyList, document.getElementById('hotkeyError'), document.getElementById('hotkeysEnabled') as HTMLInputElement | null, document.getElementById('hotkeysReset') as HTMLButtonElement | null);
      this.hotkeys.start();
    }
    void bridge().appVersion().then(appVersion => {
      const version = document.getElementById('appVersion');
      if (version && appVersion) {
        version.textContent = appVersion;
      }
      this.changelog.setAppVersion(appVersion);
    });
  }

  private relocalize(): void {
    this.renderLanguageOptions();
    this.presets.relocalize();
    this.favorites.relocalize();
    this.hotkeys?.relocalize();
    this.renderNoticePosition();
    this.renderClientStatus();
    this.live.relocalize();
    this.changelog.relocalize();
    this.form.refresh();
  }

  private renderLanguageOptions(): void {
    const ui = document.getElementById('setting-uiLanguage');
    if (ui && this.language) {
      const system = kLanguageNames[this.language.systemLanguage];
      ui.replaceChildren(
        languageOption('auto', t('language.system', { language: system }), this.language.systemLanguage),
        ...kLanguages.map(code => languageOption(code, kLanguageNames[code], code)),
      );
    }
    const voice = document.getElementById('setting-voiceLanguage');
    if (voice && voice.childElementCount === 0) {
      voice.replaceChildren(...kVoiceLanguages.map(language => languageOption(language.id, language.label, language.id)));
    }
  }

  private show(section: Section): void {
    document.querySelectorAll<HTMLElement>('[data-page]').forEach(page => {
      page.hidden = page.dataset.page !== section;
    });
    document.querySelectorAll<HTMLElement>('[data-section]').forEach(item => {
      item.setAttribute('aria-current', item.dataset.section === section ? 'page' : 'false');
    });
    document.querySelector('.content')?.scrollTo({ top: 0 });
    if (section === 'changelog') {
      this.changelog.onShow();
    }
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
  }

  private bindNoticePosition(): void {
    const label = document.getElementById('noticePositionLabel');
    const render = () => {
      if (label) {
        label.textContent = hasCustomNoticePosition() ? t('output.positionCustom') : t('output.positionDefault');
      }
    };
    this.renderNoticePosition = render;
    render();
    window.addEventListener('storage', render);
    document.getElementById('resetNoticePosition')?.addEventListener('click', () => {
      clearNoticePositions();
      render();
    });
  }

  private bindHelp(): void {
    document.querySelectorAll<HTMLElement>('[data-open-url]').forEach(button => {
      const url = kExternalUrls[button.dataset.openUrl ?? ''] ?? kSupportUrl;
      button.addEventListener('click', () => bridge().openExternal(url));
    });
  }

  private bindViews(): void {
    document.getElementById('viewToggle')?.addEventListener('click', () => {
      this.showView(document.body.classList.contains('is-live') ? 'settings' : 'live');
    });
  }

  private showView(view: View): void {
    const live = view === 'live' && this.inMatch;
    document.body.classList.toggle('is-live', live);
    document.getElementById('liveView')?.toggleAttribute('hidden', !live);
  }

  private setInMatch(inMatch: boolean): void {
    if (inMatch === this.inMatch) {
      return;
    }
    this.inMatch = inMatch;
    const viewToggle = document.getElementById('viewToggle');
    if (viewToggle) {
      viewToggle.hidden = !inMatch;
    }
    this.showView(inMatch ? 'live' : 'settings');
  }

  private bindClientStatus(): void {
    onMessage(message => {
      if (message.id === 'client_status') {
        this.clientRunning = message.content.leagueClient;
        this.renderClientStatus();
      } else if (message.id === 'match_state') {
        this.setInMatch(message.content.inMatch);
      } else {
        this.live.onMessage(message);
      }
    });
    sendMessage(kWindowNames.background, 'client_status_request', { from: kWindowNames.desktop });
  }

  private renderClientStatus(): void {
    const chip = document.getElementById('clientStatus');
    const text = document.getElementById('clientStatusText');
    if (chip && text) {
      chip.dataset.state = this.clientRunning ? 'ok' : 'warning';
      text.textContent = this.clientRunning ? t('status.open') : t('status.waiting');
    }
  }
}

new DesktopWindow().start();
