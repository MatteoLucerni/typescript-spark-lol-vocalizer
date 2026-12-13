import type { AlertKey } from '../../shared/alerts';
import type { MessageParams } from '../../shared/i18n';
import type { Team } from '../../shared/messages';
import type { SparkSettings } from '../../shared/settings';
import type { Role } from '../../shared/roles';
import { PlayerInfo, findPlayer, isJungler, lanePositionOf, laneOfRole, roleOf, teamOf } from './players';

export const kDeathDetailWaitSeconds = 2;

export type DeathAlert = 'enemyJunglerDead' | 'laneOpponentDead' | 'allyJunglerDead';

export interface DeathCallout {
  alert: AlertKey;
  params?: MessageParams;
}

export interface DeathContext {
  me: string | null;
  team: Team | null;
  role: Role | null;
}

interface PendingDeath {
  alert: DeathAlert;
  victim: string;
  since: number;
  announce: boolean;
}

const kDeathSettings: Readonly<Record<DeathAlert, keyof SparkSettings>> = {
  enemyJunglerDead: 'enemyJunglerDeath',
  laneOpponentDead: 'laneOpponentDeath',
  allyJunglerDead: 'allyJunglerDeath',
};

export function deathAlertFor(victim: PlayerInfo, me: PlayerInfo | null, team: Team | null, role: Role | null = roleOf(me)): DeathAlert | null {
  if (!me || !team || victim === me) {
    return null;
  }
  const victimTeam = teamOf(victim);
  if (!victimTeam) {
    return null;
  }
  if (victimTeam !== team) {
    if (isJungler(victim)) {
      return 'enemyJunglerDead';
    }
    const myLane = laneOfRole(role);
    return myLane !== null && lanePositionOf(victim) === myLane ? 'laneOpponentDead' : null;
  }
  return isJungler(victim) && role !== 'JUNGLE' ? 'allyJunglerDead' : null;
}

function respawnSeconds(player: PlayerInfo | null): number | null {
  if (!player?.isDead) {
    return null;
  }
  const seconds = Number(player.respawnTimer);
  return Number.isFinite(seconds) && seconds > 0 ? Math.round(seconds) : null;
}

export class DeathTracker {
  private players: PlayerInfo[] = [];
  private pending: PendingDeath[] = [];
  private enemyJungler: string | null = null;
  private enemyJunglerRespawnAt: number | null = null;
  private respawnWarned = false;

  public reset(): void {
    this.players = [];
    this.pending = [];
    this.enemyJungler = null;
    this.enemyJunglerRespawnAt = null;
    this.respawnWarned = false;
  }

  public onKill(victimName: string | undefined, clock: number, me: string | null, team: Team | null, role: Role | null, settings: SparkSettings, past = false): DeathCallout[] {
    const victim = findPlayer(victimName, this.players);
    if (!victim || !victimName) {
      return [];
    }
    const alert = deathAlertFor(victim, findPlayer(me, this.players), team, role);
    if (alert === 'enemyJunglerDead') {
      this.enemyJungler = victimName;
      this.enemyJunglerRespawnAt = null;
      this.respawnWarned = false;
    }
    if (!alert) {
      return [];
    }
    const announce = !past && settings[kDeathSettings[alert]] === true;
    const seconds = respawnSeconds(victim);
    if (seconds !== null) {
      this.trackRespawn(alert, victimName, clock, seconds);
      return announce ? [{ alert, params: { seconds } }] : [];
    }
    if (announce || alert === 'enemyJunglerDead') {
      this.pending.push({ alert, victim: victimName, since: clock, announce });
    }
    return [];
  }

  public onPlayers(players: PlayerInfo[], clock: number, context: DeathContext | null = null): DeathCallout[] {
    this.players = players;
    const ready: DeathCallout[] = [];
    this.pending = this.pending.filter(item => {
      const seconds = respawnSeconds(findPlayer(item.victim, players));
      if (seconds === null) {
        return true;
      }
      this.trackRespawn(item.alert, item.victim, clock, seconds);
      if (item.announce) {
        ready.push({ alert: item.alert, params: { seconds } });
      }
      return false;
    });
    this.refreshEnemyJunglerRespawn(players, clock);
    if (context) {
      this.seedEnemyJunglerRespawn(players, clock, context);
    }
    return ready;
  }

  private seedEnemyJunglerRespawn(players: PlayerInfo[], clock: number, context: DeathContext): void {
    if (this.enemyJunglerRespawnAt !== null) {
      return;
    }
    const me = findPlayer(context.me, players);
    const jungler = players.find(player => player.isDead && deathAlertFor(player, me, context.team, context.role) === 'enemyJunglerDead');
    const seconds = respawnSeconds(jungler ?? null);
    const name = jungler?.riotId ?? jungler?.summonerName ?? null;
    if (seconds === null || !name) {
      return;
    }
    this.enemyJungler = name;
    this.enemyJunglerRespawnAt = clock + seconds;
    this.respawnWarned = false;
  }

  public tick(clock: number, settings: SparkSettings): DeathCallout[] {
    const callouts: DeathCallout[] = [];
    this.pending = this.pending.filter(item => {
      if (clock - item.since < kDeathDetailWaitSeconds) {
        return true;
      }
      if (item.announce) {
        callouts.push({ alert: item.alert });
      }
      return false;
    });
    const respawnAt = this.enemyJunglerRespawnAt;
    if (respawnAt !== null && !this.respawnWarned && clock >= respawnAt - settings.respawnWarnSeconds) {
      this.respawnWarned = true;
      if (settings.enemyJunglerRespawn && clock < respawnAt) {
        callouts.push({ alert: 'enemyJunglerRespawnSoon' });
      }
    }
    return callouts;
  }

  private trackRespawn(alert: DeathAlert, victim: string, clock: number, seconds: number): void {
    if (alert === 'enemyJunglerDead') {
      this.enemyJungler = victim;
      this.enemyJunglerRespawnAt = clock + seconds;
    }
  }

  private refreshEnemyJunglerRespawn(players: PlayerInfo[], clock: number): void {
    if (this.enemyJunglerRespawnAt === null || this.respawnWarned) {
      return;
    }
    const player = findPlayer(this.enemyJungler, players);
    if (!player) {
      return;
    }
    const seconds = respawnSeconds(player);
    this.enemyJunglerRespawnAt = seconds === null ? null : clock + seconds;
  }
}
