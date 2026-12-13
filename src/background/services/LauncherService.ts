import { SparkBridge, bridge } from '../../shared/bridge';
import type { SparkSettings } from '../../shared/settings';
import { ChampSelectTurnTracker, HoverTarget, TurnType, chooseFavorite, hoverTarget, parseChampionIdList } from '../champSelect/turns';
import { parseJson } from '../../shared/json';
import { lcuRequest } from './LcuClient';

export type LauncherPlatform = Pick<SparkBridge, 'processState' | 'onProcessState' | 'onGameflowPhase' | 'onChampSelectSession'>;

export class LauncherService {
  private autoAccept = true;
  private acceptDelaySeconds = 5;
  private phase: string | null = null;
  private clientRunning = false;
  private statusListener: (running: boolean) => void = () => undefined;
  private turnListener: (turn: TurnType) => void = () => undefined;
  private hoverEnabled = false;
  private favorites: { ban: readonly number[]; pick: readonly number[] } = { ban: [], pick: [] };
  private readonly turns = new ChampSelectTurnTracker();
  private latestSession: unknown = null;
  private readonly hovered = new Set<string>();
  private hovering = false;

  constructor(private readonly platform: LauncherPlatform = bridge()) {}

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
    this.platform.onProcessState(state => this.onClientRunning(state.clientRunning));
    this.platform.onGameflowPhase(phase => this.onPhase(phase));
    this.platform.onChampSelectSession(raw => {
      if (this.phase === 'ChampSelect') {
        this.onSession(raw);
      }
    });
    void this.platform.processState().then(state => this.onClientRunning(state.clientRunning));
  }

  private onClientRunning(running: boolean): void {
    if (!running) {
      this.phase = null;
    }
    this.setClientRunning(running);
  }

  private onPhase(phase: string): void {
    if (phase === 'ChampSelect' && this.phase !== 'ChampSelect') {
      this.turns.reset();
      this.hovered.clear();
      this.latestSession = null;
    }
    this.phase = phase;
    if (phase === 'ReadyCheck' && this.autoAccept) {
      setTimeout(() => this.acceptIfStillReady(), this.acceptDelaySeconds * 1000);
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
