import type { AlertKey } from '../../shared/alerts';
import type { Team } from '../../shared/messages';
import type { SparkSettings } from '../../shared/settings';
import { parseJson } from '../../shared/json';

interface CampState {
  name: string;
  alive: boolean;
}

interface CampSpawn {
  name: string;
}

const kInitialSpawnWindowSeconds = 180;
const kFirstBuffSpawnWindowSeconds = 180;
const kSingleSpawnCamps = new Set(['VoidGrubs', 'Rift Herald', 'Dragon', 'Baron']);

export function parseCamp(raw: unknown): CampState | null {
  const camp = parseJson<{ name?: unknown; alive?: unknown }>(raw);
  if (!camp || typeof camp.name !== 'string') {
    return null;
  }
  return { name: camp.name, alive: camp.alive === true || camp.alive === 'true' };
}

export class JungleTracker {
  private alive = new Map<string, boolean>();
  private deaths: string[] = [];

  public reset(): void {
    this.alive.clear();
    this.deaths = [];
  }

  public isKnownDead(name: string): boolean {
    return this.alive.get(name) === false;
  }

  public takeDeaths(): string[] {
    const deaths = this.deaths;
    this.deaths = [];
    return deaths;
  }

  public isAlive(name: string): boolean {
    return this.alive.get(name) === true;
  }

  public isKnown(name: string): boolean {
    return this.alive.has(name);
  }

  public update(campsRaw: Record<string, unknown>, clock: number, baseline = false): CampSpawn[] {
    const spawns: CampSpawn[] = [];
    for (const raw of Object.values(campsRaw)) {
      const camp = parseCamp(raw);
      if (!camp) {
        continue;
      }
      const previous = this.alive.get(camp.name);
      this.alive.set(camp.name, camp.alive);
      if (!camp.alive && previous === true) {
        this.deaths.push(camp.name);
      }
      if (!camp.alive || previous === true || (baseline && previous === undefined)) {
        continue;
      }
      const unknownButExpected = previous === undefined &&
        (kSingleSpawnCamps.has(camp.name) || clock <= kInitialSpawnWindowSeconds);
      if (previous === false || unknownButExpected) {
        spawns.push({ name: camp.name });
      }
    }
    return spawns;
  }
}

export function isBuffCamp(name: string): boolean {
  return name.startsWith('Red ') || name.startsWith('Blue ');
}

export function isFirstBuffSpawn(name: string, clock: number): boolean {
  return isBuffCamp(name) && clock < kFirstBuffSpawnWindowSeconds;
}

export function isAllySide(name: string, team: Team | null): boolean {
  return (team === 'ORDER' && name.includes('West')) || (team === 'CHAOS' && name.includes('East'));
}

export function campSpawnAlert(name: string, team: Team | null, settings: SparkSettings): AlertKey | null {
  if (isBuffCamp(name)) {
    const isRed = name.startsWith('Red ');
    if (!(isRed ? settings.redBuff : settings.blueBuff)) {
      return null;
    }
    const ally = isAllySide(name, team);
    if (!ally && !settings.enemyBuffs) {
      return null;
    }
    if (isRed) {
      return ally ? 'redSpawn' : 'enemyRedSpawn';
    }
    return ally ? 'blueSpawn' : 'enemyBlueSpawn';
  }

  switch (name) {
    case 'Scuttle Crab River Bot side':
      return settings.scuttleBot ? 'scuttleBotSpawn' : null;
    case 'Scuttle Crab River Top side':
      return settings.scuttleTop ? 'scuttleTopSpawn' : null;
    case 'VoidGrubs':
      return settings.voidgrubs ? 'voidgrubsSpawn' : null;
    case 'Rift Herald':
      return settings.riftHerald ? 'riftHeraldSpawn' : null;
    case 'Dragon':
      return settings.dragon ? 'dragonSpawn' : null;
    case 'Baron':
      return settings.baron ? 'baronSpawn' : null;
    default:
      return null;
  }
}
