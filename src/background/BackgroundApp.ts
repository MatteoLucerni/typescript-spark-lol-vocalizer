import { AlertKey, kAlerts } from '../shared/alerts';
import { kCalloutNotices, localizeNotice } from '../shared/callouts';
import { ProcessState, bridge } from '../shared/bridge';
import { kHotkeys, kWindowNames, WindowName } from '../shared/constants';
import { IncomingMessage, onMessage, sendMessage } from '../shared/messages';
import { LanguageController } from '../shared/i18n/LanguageController';
import type { SparkSettings } from '../shared/settings';
import { isRole } from '../shared/roles';
import { kQuietedLateSubjects, isQuietedLate } from './match/lateGame';
import { MatchTracker } from './match/MatchTracker';
import { ReminderTracker, acknowledgeActive, kReminderSpecs, reminderVoice } from './match/reminders';
import { TeamfightGate } from './match/teamfight';
import { AlertDispatcher } from './services/AlertDispatcher';
import { GameEventsService } from './services/GameEventsService';
import { LauncherService } from './services/LauncherService';
import { SettingsStore } from './services/SettingsStore';
import { WindowManager } from './services/WindowManager';
import { AudioPlayer } from '../windows/common/AudioPlayer';
import type { TurnType } from './champSelect/turns';

const kSettingsListeners: readonly WindowName[] = [kWindowNames.desktop, kWindowNames.notices];
const kChampSelectSounds: readonly AlertKey[] = ['banTurn', 'pickTurn'];

export class BackgroundApp {
  private readonly settingsStore = new SettingsStore();
  private readonly language = new LanguageController();
  private readonly match = new MatchTracker(() => this.settingsStore.settings);
  private readonly reminders = new ReminderTracker();
  private readonly alerts = new AlertDispatcher(
    () => this.settingsStore.settings,
    () => this.match.currentClock,
    (alert, notice) => this.keepUntilAcknowledged(alert, notice.priority),
  );
  private readonly windows = new WindowManager();
  private readonly teamfight = new TeamfightGate();
  private readonly launcher = new LauncherService();
  private readonly champSelectPlayer = new AudioPlayer(undefined, kChampSelectSounds);
  private inMatch = false;
  private gameRunning = false;
  private readonly gameEvents = new GameEventsService({
    onClock: clock => {
      const alerts = this.match.onClock(clock);
      this.alerts.play(this.withoutQuieted(this.teamfight.release(this.match.currentClock, this.settingsStore.settings.teamfightHold)));
      this.play(alerts);
      this.resolveGone();
      this.remind(clock);
      this.broadcastTimers();
    },
    onJungleCamps: camps => {
      this.play(this.match.onJungleCamps(camps));
      this.resolveGone();
    },
    onLiveEvents: raw => {
      this.play(this.match.onLiveEvents(raw));
      this.resolveGone();
    },
    onActivePlayer: raw => this.match.onActivePlayer(raw),
    onAllPlayers: raw => {
      this.play(this.match.onAllPlayers(raw));
      this.resolveGone();
    },
    onMinions: (key, raw) => this.match.onMinions(key, raw),
    onAbilityUsed: raw => this.match.onAbilityUsed(raw),
    onAbilityReady: raw => this.play(this.match.onAbilityReady(raw)),
    onGold: raw => {
      this.play(this.match.onGold(raw));
      this.resolveGone();
    },
    onCombat: () => this.teamfight.markCombat(this.match.currentClock),
  });

  public async start(): Promise<void> {
    const settings = await this.settingsStore.load();
    this.language.start();
    this.applySettings(settings);

    onMessage(message => this.onMessage(message));
    bridge().onHotkeyPressed(name => this.onHotkey(name));
    bridge().onProcessState(state => this.onProcessState(state));

    this.launcher.onChampSelectTurn(turn => this.onChampSelectTurn(turn));
    this.launcher.onClientStatus(running => sendMessage(kWindowNames.desktop, 'client_status', { leagueClient: running }));
    this.gameEvents.start();
    this.launcher.start();

    const inGame = await this.windows.showForCurrentState();
    this.gameRunning = inGame;
    this.setInMatch(inGame);
    if (inGame) {
      setTimeout(() => this.play(['appReady']), 1000);
    }
    await this.gameEvents.registerFeatures();
  }

  private play(alerts: AlertKey[]): void {
    const details = this.match.takeDetails();
    this.alerts.play(this.teamfight.filter(this.withoutQuieted(alerts), this.match.currentClock, this.settingsStore.settings.teamfightHold), details);
  }

  private withoutQuieted(alerts: AlertKey[]): AlertKey[] {
    return this.match.isQuietPhase() ? alerts.filter(alert => !isQuietedLate(alert)) : alerts;
  }

  private keepUntilAcknowledged(alert: AlertKey, priority: number): boolean {
    const spec = kReminderSpecs[alert];
    if (!spec || this.match.isGone(spec.subject)) {
      return false;
    }
    const kept = this.reminders.add(alert, priority, this.match.currentClock, this.settingsStore.settings);
    if (kept) {
      this.sendPending();
    }
    return kept;
  }

  private remind(clock: number): void {
    if (this.match.isQuietPhase() && this.reminders.resolve(kQuietedLateSubjects)) {
      this.sendPending();
    }
    const settings = this.settingsStore.settings;
    const before = this.reminders.pending.length;
    if (before === 0 || this.alerts.muted || this.teamfight.isHolding(clock, settings.teamfightHold)) {
      return;
    }
    const voices: AlertKey[] = [];
    for (const item of this.reminders.due(clock, settings)) {
      const voice = reminderVoice(item.alert);
      if (voice) {
        voices.push(voice);
      }
      sendMessage(kWindowNames.notices, 'notice_remind', { id: item.id });
    }
    this.alerts.play(voices);
    if (this.reminders.pending.length !== before) {
      this.sendPending();
    }
  }

  private resolveGone(): void {
    if (this.reminders.resolve(this.match.takeGone())) {
      this.sendPending();
    }
  }

  private sendPending(): void {
    sendMessage(kWindowNames.notices, 'pending_notices', { items: this.reminders.snapshot() });
  }

  private clearPending(): void {
    if (this.reminders.clear()) {
      this.sendPending();
    }
  }

  private applySettings(settings: SparkSettings): void {
    if (!acknowledgeActive(settings)) {
      this.clearPending();
    }
    this.launcher.configure(settings);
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
    sendMessage(kWindowNames.desktop, 'timers_update', this.match.snapshot(this.alerts.muted, this.gameEvents.available));
  }

  private toggleMute(): void {
    this.alerts.toggleMute();
    this.broadcastTimers();
    this.sendMuteState();
  }

  private sendMuteState(): void {
    sendMessage(kWindowNames.notices, 'mute_state', { muted: this.alerts.muted });
  }

  private onMessage(message: IncomingMessage): void {
    switch (message.id) {
      case 'settings_request':
        sendMessage(message.content.from, 'settings_state', this.settingsStore.settings);
        if (message.content.from === kWindowNames.notices) {
          this.sendMuteState();
        }
        break;
      case 'settings_update':
        this.saveSettings(message.content.settings, message.content.from);
        break;
      case 'timers_request':
        this.broadcastTimers();
        break;
      case 'pending_request':
        this.sendPending();
        break;
      case 'notice_acknowledge':
        if (this.reminders.acknowledge(message.content.id)) {
          this.sendPending();
        }
        break;
      case 'mute_toggle':
        this.toggleMute();
        break;
      case 'role_override':
        this.match.setRoleOverride(isRole(message.content.role) ? message.content.role : null);
        this.broadcastTimers();
        break;
      case 'client_status_request':
        sendMessage(message.content.from, 'client_status', { leagueClient: this.launcher.isClientRunning });
        sendMessage(message.content.from, 'match_state', { inMatch: this.inMatch });
        break;
      case 'notice_preview':
        if (kCalloutNotices.dragonOneMinute) {
          sendMessage(kWindowNames.notices, 'show_notice', localizeNotice(kCalloutNotices.dragonOneMinute));
        }
        break;
    }
  }

  private onHotkey(name: string): void {
    if (name === kHotkeys.mute) {
      this.toggleMute();
    } else if (name === kHotkeys.showHide) {
      this.windows.toggleDesktop();
    } else if (name === kHotkeys.notices) {
      const current = this.settingsStore.settings;
      this.saveSettings({ ...current, notices: !current.notices }, null);
    } else if (name === kHotkeys.acknowledge) {
      if (this.reminders.acknowledgeOldest()) {
        this.sendPending();
      }
    }
  }

  private onProcessState(state: ProcessState): void {
    if (state.gameRunning === this.gameRunning) {
      return;
    }
    this.gameRunning = state.gameRunning;
    if (!state.gameRunning) {
      this.match.reset();
      this.teamfight.reset();
      this.alerts.reset();
      this.clearPending();
      this.gameEvents.markGameEnded();
    } else {
      this.gameEvents.registerFeatures();
    }
    this.windows.show(state.gameRunning);
    this.setInMatch(state.gameRunning);
  }

  private setInMatch(inMatch: boolean): void {
    this.inMatch = inMatch;
    sendMessage(kWindowNames.desktop, 'match_state', { inMatch });
  }
}
