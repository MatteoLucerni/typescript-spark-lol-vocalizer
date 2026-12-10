import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameEvent, GameInfoUpdate, SparkBridge } from '../src/shared/bridge';
import { GameEventsHandlers, GameEventsService } from '../src/background/services/GameEventsService';

let emitEvent: (event: GameEvent) => void = () => undefined;
let emitInfo: (update: GameInfoUpdate) => void = () => undefined;
const setRequiredFeatures = vi.fn<SparkBridge['setRequiredFeatures']>();

(globalThis as { window?: unknown }).window = {
  spark: {
    onGameEvent: (listener: (event: GameEvent) => void) => { emitEvent = listener; },
    onGameInfo: (listener: (update: GameInfoUpdate) => void) => { emitInfo = listener; },
    setRequiredFeatures,
  },
};

function handlers(): GameEventsHandlers {
  return {
    onClock: vi.fn(),
    onJungleCamps: vi.fn(),
    onLiveEvents: vi.fn(),
    onActivePlayer: vi.fn(),
    onAllPlayers: vi.fn(),
    onGold: vi.fn(),
    onMinions: vi.fn(),
    onAbilityUsed: vi.fn(),
    onAbilityReady: vi.fn(),
    onCombat: vi.fn(),
  };
}

describe('GameEventsService', () => {
  beforeEach(() => setRequiredFeatures.mockReset());

  it('routes game events to the clock and combat handlers', () => {
    const h = handlers();
    new GameEventsService(h).start();
    emitEvent({ key: 'match_clock', value: '223' });
    emitEvent({ key: 'kill', value: '{"count":"1"}' });
    emitEvent({ key: 'physical_damage_dealt_to_champions', value: '120.5' });
    emitEvent({ key: 'physical_damage_taken', value: '80' });
    expect(h.onClock).toHaveBeenCalledWith(223);
    expect(h.onCombat).toHaveBeenCalledTimes(2);
  });

  it('routes info updates by category and key', () => {
    const h = handlers();
    new GameEventsService(h).start();
    emitInfo({ category: 'live_client_data', key: 'active_player', value: 'a' });
    emitInfo({ category: 'live_client_data', key: 'all_players', value: 'b' });
    emitInfo({ category: 'live_client_data', key: 'events', value: 'c' });
    emitInfo({ category: 'jungle_camps', key: 'jungle_camp_3', value: '{"name":"Dragon","alive":true}' });
    emitInfo({ category: 'game_info', key: 'gold', value: '{"gold":"501"}' });
    emitInfo({ category: 'game_info', key: 'kills', value: '2' });
    expect(h.onActivePlayer).toHaveBeenCalledWith('a');
    expect(h.onAllPlayers).toHaveBeenCalledWith('b');
    expect(h.onLiveEvents).toHaveBeenCalledWith('c');
    expect(h.onJungleCamps).toHaveBeenCalledWith({ jungle_camp_3: '{"name":"Dragon","alive":true}' });
    expect(h.onGold).toHaveBeenCalledTimes(1);
  });

  it('routes minion counts and ability events', () => {
    const h = handlers();
    new GameEventsService(h).start();
    emitInfo({ category: 'game_info', key: 'minionKills', value: '61' });
    emitInfo({ category: 'game_info', key: 'neutralMinionKills', value: '4' });
    emitEvent({ key: 'usedAbility', value: '{"type":"4"}' });
    emitEvent({ key: 'abilityReady', value: '4' });
    expect(h.onMinions).toHaveBeenCalledWith('minionKills', '61');
    expect(h.onMinions).toHaveBeenCalledWith('neutralMinionKills', '4');
    expect(h.onAbilityUsed).toHaveBeenCalledWith('{"type":"4"}');
    expect(h.onAbilityReady).toHaveBeenCalledWith('4');
    expect(h.onCombat).not.toHaveBeenCalled();
  });

  it('becomes available once the features are registered', async () => {
    setRequiredFeatures.mockResolvedValue({ success: true, supported: ['jungle_camps'] });
    const service = new GameEventsService(handlers());
    await service.registerFeatures();
    expect(service.available).toBe(true);
    expect(setRequiredFeatures).toHaveBeenCalledTimes(1);
  });
});
