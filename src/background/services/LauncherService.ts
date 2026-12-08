import { kLeagueLauncherClassId } from '../../shared/constants';
import type { SparkSettings } from '../../shared/settings';
import { delay } from '../../shared/time';
import { ChampSelectTurn, ChampSelectTurnTracker, TurnType, chooseFavorite, parseLocalTurn } from '../champSelect/turns';
import { parseJson } from '../match/players';
import { lcuRequest } from './LcuClient';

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
  private hoverEnabled = false;
  private favorites: { ban: readonly number[]; pick: readonly number[] } = { ban: [], pick: [] };
  private readonly turns = new ChampSelectTurnTracker();
  private liveTurn: ChampSelectTurn | null = null;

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

  public configure(settings: Pick<SparkSettings, 'autoAccept' | 'autoAcceptDelay' | 'champSelectHover' | 'banFavorites' | 'pickFavorites'>): void {
    this.autoAccept = settings.autoAccept;
    this.acceptDelaySeconds = settings.autoAcceptDelay;
    this.hoverEnabled = settings.champSelectHover;
    this.favorites = { ban: settings.banFavorites, pick: settings.pickFavorites };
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
      this.liveTurn = parseLocalTurn(raw);
      const turn = this.turns.update(raw);
      if (turn) {
        this.turnListener(turn.type);
        void this.hoverFavorite(turn);
      }
    }
  }

  private onPhase(phase: string): void {
    if (phase === 'ChampSelect' && this.phase !== 'ChampSelect') {
      this.turns.reset();
      this.liveTurn = null;
    }
    this.phase = phase;
    if (phase === 'ReadyCheck' && this.autoAccept) {
      setTimeout(() => this.acceptIfStillReady(), this.acceptDelaySeconds * 1000);
    }
  }

  private async acceptIfStillReady(): Promise<void> {
    if (!this.autoAccept || this.phase !== 'ReadyCheck') {
      return;
    }
    if ((await lcuRequest('POST', '/lol-matchmaking/v1/ready-check/accept')).ok) {
      console.log('Ready check accepted');
    }
  }

  private async hoverFavorite(turn: ChampSelectTurn): Promise<void> {
    const favorites = turn.type === 'ban' ? this.favorites.ban : this.favorites.pick;
    if (!this.hoverEnabled || turn.championId !== 0 || favorites.length === 0 || (turn.type === 'pick' && turn.pickIntent !== 0)) {
      return;
    }
    const list = await lcuRequest('GET', `/lol-champ-select/v1/${turn.type === 'ban' ? 'bannable' : 'pickable'}-champion-ids`);
    const ids = list.ok ? parseJson<unknown>(list.data) : null;
    if (!Array.isArray(ids)) {
      return;
    }
    const championId = chooseFavorite(favorites, new Set(ids.filter((id): id is number => typeof id === 'number')), turn.taken);
    const live = this.liveTurn;
    if (championId === null || this.phase !== 'ChampSelect' || live?.actionId !== turn.actionId || live.championId !== 0) {
      return;
    }
    if ((await lcuRequest('PATCH', `/lol-champ-select/v1/session/actions/${turn.actionId}`, { championId })).ok) {
      console.log(`Hovered favorite ${championId} for ${turn.type}`);
    }
  }
}
