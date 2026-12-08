import { kLeagueLauncherClassId } from '../../shared/constants';
import type { SparkSettings } from '../../shared/settings';
import { delay } from '../../shared/time';
import { ChampSelectTurnTracker, HoverTarget, TurnType, chooseFavorite, hoverTarget, parseChampionIdList } from '../champSelect/turns';
import { parseJson } from '../match/players';
import { lcuRequest } from './LcuClient';

const kLauncherFeatures = ['game_info', 'game_flow', 'lobby_info', 'champ_select'];
const kRetryDelayMs = 5000;
const kSessionPollMs = 1000;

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
  private latestSession: unknown = null;
  private readonly hovered = new Set<string>();
  private hovering = false;
  private pollTimer: ReturnType<typeof setInterval> | undefined;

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
      this.stopPolling();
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
      this.onSession(raw);
    }
  }

  private onPhase(phase: string): void {
    if (phase === 'ChampSelect' && this.phase !== 'ChampSelect') {
      this.turns.reset();
      this.hovered.clear();
      this.latestSession = null;
      this.startPolling();
    } else if (phase !== 'ChampSelect') {
      this.stopPolling();
    }
    this.phase = phase;
    if (phase === 'ReadyCheck' && this.autoAccept) {
      setTimeout(() => this.acceptIfStillReady(), this.acceptDelaySeconds * 1000);
    }
  }

  private startPolling(): void {
    this.stopPolling();
    void this.pollSession();
    this.pollTimer = setInterval(() => void this.pollSession(), kSessionPollMs);
  }

  private stopPolling(): void {
    clearInterval(this.pollTimer);
    this.pollTimer = undefined;
  }

  private async pollSession(): Promise<void> {
    const response = await lcuRequest('GET', '/lol-champ-select/v1/session');
    if (response.ok && this.phase === 'ChampSelect') {
      this.onSession(response.data);
    }
  }

  private onSession(raw: unknown): void {
    const session = parseJson<unknown>(raw);
    if (!session) {
      return;
    }
    this.latestSession = session;
    const turn = this.turns.update(session);
    if (turn) {
      this.turnListener(turn.type);
    }
    void this.hoverFavorite();
  }

  private async acceptIfStillReady(): Promise<void> {
    if (!this.autoAccept || this.phase !== 'ReadyCheck') {
      return;
    }
    if ((await lcuRequest('POST', '/lol-matchmaking/v1/ready-check/accept')).ok) {
      console.log('Ready check accepted');
    }
  }

  private async hoverFavorite(): Promise<void> {
    if (!this.hoverEnabled || this.hovering) {
      return;
    }
    const target = hoverTarget(this.latestSession, this.hovered);
    const favorites = target?.type === 'ban' ? this.favorites.ban : this.favorites.pick;
    if (!target || favorites.length === 0) {
      return;
    }
    this.hovering = true;
    this.hovered.add(target.key);
    try {
      await this.applyHover(target, favorites);
    } finally {
      this.hovering = false;
    }
  }

  private async applyHover(target: HoverTarget, favorites: readonly number[]): Promise<void> {
    const list = await lcuRequest('GET', `/lol-champ-select/v1/${target.type === 'ban' ? 'bannable' : 'pickable'}-champion-ids`);
    let available = list.ok ? parseChampionIdList(list.data) : null;
    if (available === null) {
      console.warn(`No ${target.type} availability list, choosing from favorites and taken champions only`);
    } else if (!favorites.some(id => available?.has(id))) {
      console.warn(`${target.type} availability list has none of the favorites (${available.size} ids, sample ${list.data.slice(0, 120)})`);
      if (target.type === 'ban') {
        available = null;
      }
    }
    const championId = chooseFavorite(favorites, available, target.taken);
    console.log(`Hover target ${target.key}: favorites ${favorites.join(',')}, taken ${target.taken.join(',')}, chosen ${String(championId)}`);
    if (championId === null || this.phase !== 'ChampSelect') {
      return;
    }
    const current = hoverTarget(this.latestSession, new Set());
    if (current?.key !== target.key) {
      console.log(`Hover ${target.key} skipped, the player already chose (now ${current?.key ?? 'none'})`);
      return;
    }
    if ((await lcuRequest('PATCH', `/lol-champ-select/v1/session/actions/${target.actionId}`, { championId })).ok) {
      console.log(`Hovered favorite ${championId} for ${target.key}`);
    }
  }
}
