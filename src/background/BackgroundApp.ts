import { OWGameListener } from '@overwolf/overwolf-api-ts';
import { AlertKey, kAlerts } from '../shared/alerts';
import { kCalloutNotices, localizeNotice } from '../shared/callouts';
import { kHotkeys, kLeagueClassId, kWindowNames, WindowName } from '../shared/constants';
import { IncomingMessage, onMessage, sendMessage } from '../shared/messages';
import { LanguageController } from '../shared/i18n/LanguageController';
import type { SparkSettings } from '../shared/settings';
import { MatchTracker } from './match/MatchTracker';
import { TeamfightGate } from './match/teamfight';
import { AlertDispatcher } from './services/AlertDispatcher';
import { GameEventsService } from './services/GameEventsService';
import { LauncherService } from './services/LauncherService';
import { SettingsStore } from './services/SettingsStore';
import { WindowManager } from './services/WindowManager';
import { AudioPlayer } from '../windows/common/AudioPlayer';
import type { TurnType } from './champSelect/turns';

const kSettingsListeners: readonly WindowName[] = [kWindowNames.desktop, kWindowNames.inGame, kWindowNames.notices];

export class BackgroundApp {
  private readonly settingsStore = new SettingsStore();
  private readonly language = new LanguageController();
  private readonly match = new MatchTracker(() => this.settingsStore.settings);
  private readonly alerts = new AlertDispatcher(() => this.settingsStore.settings, () => this.match.currentClock);
  private readonly windows = new WindowManager();
  private readonly teamfight = new TeamfightGate();
  private noticePlacementPending = false;
  private readonly launcher = new LauncherService();
  private readonly champSelectPlayer = new AudioPlayer();
  private readonly gameEvents = new GameEventsService({
    onClock: clock => {
      const alerts = this.match.onClock(clock);
      this.alerts.play(this.teamfight.release(this.match.currentClock, this.settingsStore.settings.teamfightHold));
      this.play(alerts);
      this.broadcastTimers();
    },
    onJungleCamps: camps => this.play(this.match.onJungleCamps(camps)),
    onLiveEvents: raw => this.play(this.match.onLiveEvents(raw)),
    onActivePlayer: raw => this.match.onActivePlayer(raw),
    onAllPlayers: raw => this.match.onAllPlayers(raw),
    onGold: raw => this.play(this.match.onGold(raw)),
    onCombat: () => this.teamfight.markCombat(this.match.currentClock),
  });
  private readonly gameListener = new OWGameListener({
    onGameStarted: info => this.onGameStateChanged(info),
    onGameEnded: info => this.onGameStateChanged(info),
  });

  public async start(): Promise<void> {
    const settings = await this.settingsStore.load();
    this.language.start();
    this.applySettings(settings);

    onMessage(message => this.onMessage(message));
    overwolf.settings.hotkeys.onPressed.addListener(event => this.onHotkey(event));
    overwolf.extensions.onAppLaunchTriggered.addListener(event => this.onAppLaunchTriggered(event));

    this.launcher.onChampSelectTurn(turn => this.onChampSelectTurn(turn));
    this.launcher.onClientStatus(running => sendMessage(kWindowNames.desktop, 'client_status', { leagueClient: running }));
    this.gameEvents.start();
    this.launcher.start();
    this.gameListener.start();

    const inGame = await this.windows.showForCurrentState();
    if (inGame) {
      setTimeout(() => this.play(['appReady']), 1000);
    }
    await this.gameEvents.registerFeatures();
  }

  private play(alerts: AlertKey[]): void {
    this.alerts.play(this.teamfight.filter(alerts, this.match.currentClock, this.settingsStore.settings.teamfightHold));
  }

  private applySettings(settings: SparkSettings): void {
    this.launcher.configure(settings);
    this.windows.setNoticesEnabled(settings.notices);
    this.language.setPreference(settings.uiLanguage);
    this.champSelectPlayer.setVolume(settings.volume);
    this.champSelectPlayer.setLanguage(settings.voiceLanguage);
  }

  private onChampSelectTurn(turn: TurnType): void {
    if (!this.settingsStore.settings.champSelectTurn || this.alerts.muted) {
      return;
    }
    console.log(`Champ select turn: ${turn}`);
    this.champSelectPlayer.enqueue(kAlerts[turn === 'ban' ? 'banTurn' : 'pickTurn']);
  }

  private saveSettings(raw: unknown, source: WindowName | null): void {
    const settings = this.settingsStore.update(raw);
    this.applySettings(settings);
    for (const target of kSettingsListeners) {
      if (target !== source) {
        sendMessage(target, 'settings_state', settings);
      }
    }
  }

  private broadcastTimers(): void {
    sendMessage(kWindowNames.inGame, 'timers_update', this.match.snapshot(this.alerts.muted, this.gameEvents.available));
  }

  private toggleMute(): void {
    this.alerts.toggleMute();
    this.broadcastTimers();
  }

  private onMessage(message: IncomingMessage): void {
    switch (message.id) {
      case 'settings_request':
        sendMessage(message.content.from, 'settings_state', this.settingsStore.settings);
        if (message.content.from === kWindowNames.notices && this.noticePlacementPending) {
          this.noticePlacementPending = false;
          sendMessage(kWindowNames.notices, 'notice_position_mode', { active: true });
        }
        break;
      case 'settings_update':
        this.saveSettings(message.content.settings, message.content.from);
        break;
      case 'timers_request':
        this.broadcastTimers();
        break;
      case 'mute_toggle':
        this.toggleMute();
        break;
      case 'client_status_request':
        sendMessage(message.content.from, 'client_status', { leagueClient: this.launcher.isClientRunning });
        break;
      case 'notice_preview':
        if (kCalloutNotices.dragonOneMinute) {
          sendMessage(kWindowNames.notices, 'show_notice', localizeNotice(kCalloutNotices.dragonOneMinute));
        }
        break;
    }
  }

  private async onHotkey(event: overwolf.settings.hotkeys.OnPressedEvent): Promise<void> {
    if (event.name === kHotkeys.mute) {
      this.toggleMute();
    } else if (event.name === kHotkeys.notices) {
      const current = this.settingsStore.settings;
      this.saveSettings({ ...current, notices: !current.notices }, null);
    } else if (event.name === kHotkeys.placeNotices) {
      const notices = await this.windows.openNoticesForPlacement();
      if (notices === 'open') {
        sendMessage(kWindowNames.notices, 'notice_position_mode', { active: true });
      }
      this.noticePlacementPending = notices === 'opening';
    }
  }

  private onGameStateChanged(info: overwolf.games.RunningGameInfo): void {
    if (info?.classId !== kLeagueClassId) {
      return;
    }
    if (!info.isRunning) {
      this.noticePlacementPending = false;
      this.match.reset();
      this.teamfight.reset();
      this.gameEvents.markGameEnded();
    } else {
      this.gameEvents.registerFeatures();
    }
    this.windows.show(info.isRunning);
  }

  private async onAppLaunchTriggered(event: overwolf.extensions.AppLaunchTriggeredEvent): Promise<void> {
    if (!event || event.origin.includes('gamelaunchevent')) {
      return;
    }
    await this.windows.showForCurrentState();
  }
}
