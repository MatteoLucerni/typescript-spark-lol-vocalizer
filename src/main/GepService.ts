import type { FeaturesResult, GameEvent, GameInfoUpdate } from '../shared/bridge';
import { kLeagueClassId } from '../shared/constants';
import { infoUpdatesFrom } from './gepInfo';

type GameEventsPackage = overwolf.packages.OverwolfPackageManager['gep'];

export class GepService {
  private gep: GameEventsPackage | null = null;
  private detected = false;

  constructor(
    private readonly onEvent: (event: GameEvent) => void,
    private readonly onInfo: (update: GameInfoUpdate) => void,
  ) {}

  public attach(gep: GameEventsPackage): void {
    if (this.gep === gep) {
      return;
    }
    this.gep = gep;
    gep.on('game-detected', (event, gameId) => {
      if (gameId === kLeagueClassId) {
        event.enable();
        this.detected = true;
      }
    });
    gep.on('game-exit', (_event, gameId) => {
      if (gameId === kLeagueClassId) {
        this.detected = false;
      }
    });
    gep.on('new-game-event', (_event, gameId, data) => {
      if (gameId === kLeagueClassId) {
        this.onEvent({ key: data.key, value: data.value });
      }
    });
    gep.on('new-info-update', (_event, gameId, data) => {
      if (gameId === kLeagueClassId) {
        this.onInfo({ category: data.category, key: data.key, value: data.value });
      }
    });
    gep.on('elevated-privileges-required', () => {
      console.error('League runs as administrator: run Spark as administrator to receive game events');
    });
    gep.on('error', (_event, gameId, error) => {
      console.error(`Game events error for ${gameId}: ${error}`);
    });
  }

  public detach(): void {
    this.gep = null;
    this.detected = false;
  }

  public async setRequiredFeatures(features: string[]): Promise<FeaturesResult> {
    if (!this.gep || !this.detected) {
      return { success: false, supported: [] };
    }
    try {
      await this.gep.setRequiredFeatures(kLeagueClassId, features);
      const supported = await this.gep.getFeatures(kLeagueClassId).catch(() => [] as string[]);
      void this.replayCurrentInfo();
      return { success: true, supported };
    } catch (error) {
      console.error('Could not set game event features', error);
      return { success: false, supported: [] };
    }
  }

  private async replayCurrentInfo(): Promise<void> {
    const gep = this.gep;
    if (!gep) {
      return;
    }
    try {
      const updates = infoUpdatesFrom(await gep.getInfo(kLeagueClassId));
      console.log(`Game info read on registration: ${updates.length} values`);
      updates.forEach(update => this.onInfo(update));
    } catch (error) {
      console.error('Could not read the current game info', error);
    }
  }
}
