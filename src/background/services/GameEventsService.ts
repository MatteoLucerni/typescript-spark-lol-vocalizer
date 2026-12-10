import { GameEvent, GameInfoUpdate, bridge } from '../../shared/bridge';
import { delay } from '../../shared/time';

const kRequiredFeatures = ['gep_internal', 'match_info', 'live_client_data', 'counters', 'gold', 'jungle_camps', 'damage', 'kill', 'assist', 'minions', 'abilities'];
const kMinionKeys = new Set(['minionKills', 'neutralMinionKills']);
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
  onMinions(key: string, raw: unknown): void;
  onAbilityUsed(raw: unknown): void;
  onAbilityReady(raw: unknown): void;
  onCombat(): void;
}

export class GameEventsService {
  private registered = false;
  private registering = false;

  public get available(): boolean {
    return this.registered;
  }

  constructor(private readonly handlers: GameEventsHandlers) {}

  public start(): void {
    bridge().onGameEvent(event => this.onGameEvent(event));
    bridge().onGameInfo(update => this.onInfoUpdate(update));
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

  private async trySetFeatures(): Promise<boolean> {
    const result = await bridge().setRequiredFeatures(kRequiredFeatures);
    if (result.success) {
      const missing = kRequiredFeatures.filter(f => !result.supported.includes(f));
      console.log('Game features registered', missing.length ? `missing: ${missing.join(', ')}` : '');
    }
    return result.success;
  }

  private onGameEvent(event: GameEvent): void {
    if (event.key === 'match_clock') {
      this.handlers.onClock(parseFloat(String(event.value)));
    } else if (event.key === 'usedAbility') {
      this.handlers.onAbilityUsed(event.value);
    } else if (event.key === 'abilityReady') {
      this.handlers.onAbilityReady(event.value);
    } else if (kCombatEvents.has(event.key)) {
      this.handlers.onCombat();
    }
  }

  private onInfoUpdate(update: GameInfoUpdate): void {
    if (update.category === 'live_client_data') {
      if (update.key === 'active_player') {
        this.handlers.onActivePlayer(update.value);
      } else if (update.key === 'all_players') {
        this.handlers.onAllPlayers(update.value);
      } else if (update.key === 'events') {
        this.handlers.onLiveEvents(update.value);
      }
    } else if (update.category === 'jungle_camps') {
      this.handlers.onJungleCamps({ [update.key]: update.value });
    } else if (update.category === 'game_info' && update.key === 'gold') {
      this.handlers.onGold(update.value);
    } else if (update.category === 'game_info' && kMinionKeys.has(update.key)) {
      this.handlers.onMinions(update.key, update.value);
    }
  }
}
