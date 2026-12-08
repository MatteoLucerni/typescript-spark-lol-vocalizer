import { delay } from '../../shared/time';

const kRequiredFeatures = ['gep_internal', 'match_info', 'live_client_data', 'counters', 'gold', 'jungle_camps', 'damage', 'kill', 'assist'];
const kCombatEvents = new Set([
  'physical_damage_dealt_to_champions',
  'magic_damage_dealt_to_champions',
  'true_damage_dealt_to_champions',
  'kill',
  'assist',
]);
const kRetryDelayMs = 5000;

export interface GameEventsHandlers {
  onClock(clock: number): void;
  onJungleCamps(camps: Record<string, unknown>): void;
  onLiveEvents(raw: unknown): void;
  onActivePlayer(raw: unknown): void;
  onAllPlayers(raw: unknown): void;
  onGold(raw: unknown): void;
  onCombat(): void;
}

interface LeagueInfo {
  jungle_camps?: Record<string, unknown>;
  game_info?: { gold?: unknown };
  live_client_data?: {
    events?: unknown;
    active_player?: unknown;
    all_players?: unknown;
  };
}

export class GameEventsService {
  private registered = false;
  private registering = false;

  public get available(): boolean {
    return this.registered;
  }

  constructor(private readonly handlers: GameEventsHandlers) {}

  public start(): void {
    overwolf.games.events.onNewEvents.addListener(events => this.onNewEvents(events));
    overwolf.games.events.onInfoUpdates2.addListener(update => this.onInfoUpdate(update));
  }

  public async registerFeatures(): Promise<void> {
    if (this.registered || this.registering) {
      return;
    }
    this.registering = true;
    while (!(await this.trySetFeatures())) {
      await delay(kRetryDelayMs);
    }
    this.registering = false;
    this.registered = true;
  }

  public markGameEnded(): void {
    this.registered = false;
  }

  private trySetFeatures(): Promise<boolean> {
    return new Promise(resolve => {
      overwolf.games.events.setRequiredFeatures(kRequiredFeatures, result => {
        if (result.success) {
          const missing = kRequiredFeatures.filter(f => !result.supportedFeatures?.includes(f));
          console.log('Game features registered', missing.length ? `missing: ${missing.join(', ')}` : '');
        }
        resolve(result.success);
      });
    });
  }

  private onNewEvents(payload: overwolf.games.events.NewGameEvents): void {
    for (const event of payload.events) {
      if (event.name === 'match_clock') {
        this.handlers.onClock(parseFloat(event.data));
      } else if (kCombatEvents.has(event.name)) {
        this.handlers.onCombat();
      }
    }
  }

  private onInfoUpdate(update: overwolf.games.events.InfoUpdates2Event): void {
    const info = update.info as LeagueInfo;
    if (info.live_client_data?.active_player !== undefined) {
      this.handlers.onActivePlayer(info.live_client_data.active_player);
    }
    if (info.live_client_data?.all_players !== undefined) {
      this.handlers.onAllPlayers(info.live_client_data.all_players);
    }
    if (info.jungle_camps) {
      this.handlers.onJungleCamps(info.jungle_camps);
    }
    if (info.live_client_data?.events !== undefined) {
      this.handlers.onLiveEvents(info.live_client_data.events);
    }
    if (info.game_info?.gold !== undefined) {
      this.handlers.onGold(info.game_info.gold);
    }
  }
}
