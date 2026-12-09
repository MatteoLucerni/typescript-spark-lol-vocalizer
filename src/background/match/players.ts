import type { Team } from '../../shared/messages';

export interface PlayerInfo {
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

function matches(name: string, player: PlayerInfo): boolean {
  return player.riotId === name || player.summonerName === name || player.riotIdGameName === name;
}

export function findTeam(name: string | null | undefined, players: PlayerInfo[]): Team | null {
  if (!name) {
    return null;
  }
  const team = players.find(player => matches(name, player))?.team;
  return team === 'ORDER' || team === 'CHAOS' ? team : null;
}
