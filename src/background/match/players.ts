import type { Team } from '../../shared/messages';
import type { Role } from '../../shared/roles';

export interface SummonerSpellInfo {
  displayName?: string;
  rawDisplayName?: string;
}

export interface PlayerInfo {
  championName?: string;
  isDead?: boolean;
  respawnTimer?: number;
  position?: string;
  summonerSpells?: Record<string, SummonerSpellInfo | undefined>;
  level?: number;
  riotId?: string;
  riotIdGameName?: string;
  summonerName?: string;
  team?: string;
}

export function parseJson<T>(raw: unknown): T | null {
  if (typeof raw !== 'string') {
    return (raw as T) ?? null;
  }
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function parseActivePlayerId(raw: unknown): string | null {
  const player = parseJson<PlayerInfo>(raw);
  return player?.riotId ?? player?.summonerName ?? null;
}

export function parseActivePlayerLevel(raw: unknown): number | null {
  const level = Number(parseJson<{ level?: unknown }>(raw)?.level);
  return Number.isInteger(level) && level > 0 ? level : null;
}

export function parsePlayers(raw: unknown): PlayerInfo[] {
  const players = parseJson<unknown>(raw);
  return Array.isArray(players) ? players as PlayerInfo[] : [];
}

export function matches(name: string, player: PlayerInfo): boolean {
  return player.riotId === name || player.summonerName === name || player.riotIdGameName === name;
}

export function findTeam(name: string | null | undefined, players: PlayerInfo[]): Team | null {
  if (!name) {
    return null;
  }
  const team = players.find(player => matches(name, player))?.team;
  return team === 'ORDER' || team === 'CHAOS' ? team : null;
}

export function findPlayer(name: string | null | undefined, players: PlayerInfo[]): PlayerInfo | null {
  return name ? players.find(player => matches(name, player)) ?? null : null;
}

export function teamOf(player: PlayerInfo | null | undefined): Team | null {
  const team = player?.team;
  return team === 'ORDER' || team === 'CHAOS' ? team : null;
}

export function opposingTeam(team: Team): Team {
  return team === 'ORDER' ? 'CHAOS' : 'ORDER';
}

export function hasSmite(player: PlayerInfo): boolean {
  return Object.values(player.summonerSpells ?? {}).some(spell => (spell?.rawDisplayName ?? '').includes('SummonerSmite'));
}

export function isJungler(player: PlayerInfo): boolean {
  const position = (player.position ?? '').toUpperCase();
  return position === 'JUNGLE' || ((position === '' || position === 'NONE') && hasSmite(player));
}

export type LanePosition = 'TOP' | 'MIDDLE' | 'BOTTOM' | 'UTILITY';

export function lanePositionOf(player: PlayerInfo | null | undefined): LanePosition | null {
  const position = (player?.position ?? '').toUpperCase();
  return position === 'TOP' || position === 'MIDDLE' || position === 'BOTTOM' || position === 'UTILITY' ? position : null;
}

export function roleOf(player: PlayerInfo | null | undefined): Role | null {
  if (!player) {
    return null;
  }
  return isJungler(player) ? 'JUNGLE' : lanePositionOf(player);
}

export function laneOfRole(role: Role | null): LanePosition | null {
  return role === 'TOP' || role === 'MIDDLE' || role === 'BOTTOM' || role === 'UTILITY' ? role : null;
}
