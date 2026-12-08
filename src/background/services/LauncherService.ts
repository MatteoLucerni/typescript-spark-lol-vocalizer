import { kLeagueLauncherClassId } from '../../shared/constants';
import { delay } from '../../shared/time';
import { ChampSelectTurnTracker, TurnType } from '../champSelect/turns';
import { lcuAuthHeader, parseLcuCredentials } from './lcu';

const kLauncherFeatures = ['game_info', 'game_flow', 'lobby_info', 'champ_select'];
const kRetryDelayMs = 5000;

export class LauncherService {
  private autoAccept = true;
  private acceptDelaySeconds = 5;
  private phase: string | null = null;
  private registering = false;
  private clientRunning = false;
  private statusListener: (running: boolean) => void = () => undefined;
  private turnListener: (turn: TurnType) => void = () => undefined;
  private readonly turns = new ChampSelectTurnTracker();

  public get isClientRunning(): boolean {
    return this.clientRunning;
  }

  public onClientStatus(listener: (running: boolean) => void): void {
    this.statusListener = listener;
  }

  public onChampSelectTurn(listener: (turn: TurnType) => void): void {
    this.turnListener = listener;
  }

  private setClientRunning(running: boolean): void {
    if (this.clientRunning !== running) {
      this.clientRunning = running;
      this.statusListener(running);
    }
  }

  public configure(autoAccept: boolean, acceptDelaySeconds: number): void {
    this.autoAccept = autoAccept;
    this.acceptDelaySeconds = acceptDelaySeconds;
  }

  public start(): void {
    overwolf.games.launchers.events.onInfoUpdates.addListener(update => this.onInfoUpdate(update));
    overwolf.games.launchers.onLaunched.addListener(() => {
      this.setClientRunning(true);
      this.registerFeatures();
    });
    overwolf.games.launchers.onTerminated.addListener(() => {
      this.phase = null;
      this.setClientRunning(false);
    });
    overwolf.games.launchers.getRunningLaunchersInfo(info => {
      this.setClientRunning(Boolean(info.launchers?.some(l => l.classId === kLeagueLauncherClassId)));
    });
    this.registerFeatures();
  }

  private async registerFeatures(): Promise<void> {
    if (this.registering) {
      return;
    }
    this.registering = true;
    while (!(await this.trySetFeatures())) {
      await delay(kRetryDelayMs);
    }
    this.registering = false;
  }

  private trySetFeatures(): Promise<boolean> {
    return new Promise(resolve => {
      overwolf.games.launchers.events.setRequiredFeatures(kLeagueLauncherClassId, kLauncherFeatures, result => {
        if (result.success) {
          console.log('Launcher features registered');
        }
        resolve(result.success);
      });
    });
  }

  private onInfoUpdate(update: { info?: { game_flow?: { phase?: string }; champ_select?: { raw?: unknown } } }): void {
    const phase = update?.info?.game_flow?.phase;
    if (phase) {
      this.onPhase(phase);
    }
    const raw = update?.info?.champ_select?.raw;
    if (raw !== undefined && (this.phase === 'ChampSelect' || this.phase === null)) {
      const turn = this.turns.update(raw);
      if (turn) {
        this.turnListener(turn);
      }
    }
  }

  private onPhase(phase: string): void {
    if (phase === 'ChampSelect' && this.phase !== 'ChampSelect') {
      this.turns.reset();
    }
    this.phase = phase;
    if (phase === 'ReadyCheck' && this.autoAccept) {
      setTimeout(() => this.acceptIfStillReady(), this.acceptDelaySeconds * 1000);
    }
  }

  private acceptIfStillReady(): void {
    if (!this.autoAccept || this.phase !== 'ReadyCheck') {
      return;
    }
    overwolf.games.launchers.getRunningLaunchersInfo(info => {
      const launcher = info.launchers?.find(l => l.classId === kLeagueLauncherClassId);
      const credentials = launcher ? parseLcuCredentials(launcher.commandLine) : null;
      if (!credentials) {
        console.error('League client credentials not found');
        return;
      }
      const url = `https://127.0.0.1:${credentials.port}/lol-matchmaking/v1/ready-check/accept`;
      overwolf.web.sendHttpRequest(url, overwolf.web.enums.HttpRequestMethods.POST, [
        { key: 'Authorization', value: lcuAuthHeader(credentials.token) },
        { key: 'Content-Type', value: 'application/json' },
      ], '', result => {
        if (result.success) {
          console.log('Ready check accepted');
        } else {
          console.error('Ready check accept failed', result.error);
        }
      });
    });
  }
}
