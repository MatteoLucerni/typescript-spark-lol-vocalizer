import { OWGameListener } from '@overwolf/overwolf-api-ts';
import type { AlertKey } from '../shared/alerts';
import { kHotkeys, kLeagueClassId, kWindowNames } from '../shared/constants';
import { IncomingMessage, onMessage, sendMessage } from '../shared/messages';
import type { SparkSettings } from '../shared/settings';
import { MatchTracker } from './match/MatchTracker';
import { AlertDispatcher } from './services/AlertDispatcher';
import { GameEventsService } from './services/GameEventsService';
import { LauncherService } from './services/LauncherService';
import { SettingsStore } from './services/SettingsStore';
import { WindowManager } from './services/WindowManager';

export class BackgroundApp {
  private readonly settingsStore = new SettingsStore();
  private readonly alerts = new AlertDispatcher();
  private readonly windows = new WindowManager();
  private readonly launcher = new LauncherService();
  private readonly match = new MatchTracker(() => this.settingsStore.settings);
  private readonly gameEvents = new GameEventsService({
    onClock: clock => {
      this.play(this.match.onClock(clock));
      this.broadcastTimers();
    },
    onJungleCamps: camps => this.play(this.match.onJungleCamps(camps)),
    onLiveEvents: raw => this.play(this.match.onLiveEvents(raw)),
    onActivePlayer: raw => this.match.onActivePlayer(raw),
    onAllPlayers: raw => this.match.onAllPlayers(raw),
    onGold: raw => this.play(this.match.onGold(raw)),
  });
  private readonly gameListener = new OWGameListener({
    onGameStarted: info => this.onGameStateChanged(info),
    onGameEnded: info => this.onGameStateChanged(info),
  });

  public async start(): Promise<void> {
    const settings = await this.settingsStore.load();
    this.applySettings(settings);

    onMessage(message => this.onMessage(message));
    overwolf.settings.hotkeys.onPressed.addListener(event => this.onHotkey(event));
    overwolf.extensions.onAppLaunchTriggered.addListener(event => this.onAppLaunchTriggered(event));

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
    this.alerts.play(alerts);
  }

  private applySettings(settings: SparkSettings): void {
    this.launcher.configure(settings.autoAccept, settings.autoAcceptDelay);
  }

  private broadcastTimers(): void {
    sendMessage(kWindowNames.inGame, 'timers_update', this.match.snapshot(this.alerts.muted));
  }

  private onMessage(message: IncomingMessage): void {
    switch (message.id) {
      case 'settings_request':
        sendMessage(message.content.from, 'settings_state', this.settingsStore.settings);
        break;
      case 'settings_update':
        this.applySettings(this.settingsStore.update(message.content));
        break;
      case 'timers_request':
        this.broadcastTimers();
        break;
    }
  }

  private onHotkey(event: overwolf.settings.hotkeys.OnPressedEvent): void {
    if (event.name === kHotkeys.mute) {
      this.alerts.toggleMute();
      this.broadcastTimers();
    }
  }

  private onGameStateChanged(info: overwolf.games.RunningGameInfo): void {
    if (info?.classId !== kLeagueClassId) {
      return;
    }
    if (!info.isRunning) {
      this.match.reset();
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
