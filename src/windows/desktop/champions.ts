export interface Champion {
  id: number;
  name: string;
}

const kDataDragon = 'https://ddragon.leagueoflegends.com';
const kCacheKey = 'spark.champions';

export function parseChampionData(raw: unknown): Champion[] {
  const data = (raw as { data?: unknown } | null)?.data;
  if (!data || typeof data !== 'object') {
    return [];
  }
  const champions: Champion[] = [];
  for (const entry of Object.values(data as Record<string, { key?: unknown; name?: unknown }>)) {
    const id = Number(entry?.key);
    if (Number.isInteger(id) && id > 0 && typeof entry?.name === 'string' && entry.name) {
      champions.push({ id, name: entry.name });
    }
  }
  return champions.sort((a, b) => a.name.localeCompare(b.name));
}

export function findChampionByName(champions: readonly Champion[], query: string): Champion | null {
  const normalized = query.trim().toLowerCase();
  return normalized ? champions.find(champion => champion.name.toLowerCase() === normalized) ?? null : null;
}

interface CachedChampions {
  version: string;
  champions: Champion[];
}

function readCache(): CachedChampions | null {
  try {
    const cached = JSON.parse(localStorage.getItem(kCacheKey) ?? 'null') as CachedChampions | null;
    return cached && typeof cached.version === 'string' && Array.isArray(cached.champions) ? cached : null;
  } catch {
    return null;
  }
}

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`${url} answered ${response.status}`);
  }
  return response.json();
}

export async function loadChampions(): Promise<Champion[]> {
  const cached = readCache();
  try {
    const versions = await fetchJson(`${kDataDragon}/api/versions.json`);
    const version = Array.isArray(versions) && typeof versions[0] === 'string' ? versions[0] : null;
    if (!version) {
      throw new Error('No Data Dragon version');
    }
    if (cached?.version === version && cached.champions.length > 0) {
      return cached.champions;
    }
    const champions = parseChampionData(await fetchJson(`${kDataDragon}/cdn/${version}/data/en_US/champion.json`));
    if (champions.length > 0) {
      localStorage.setItem(kCacheKey, JSON.stringify({ version, champions }));
      return champions;
    }
    throw new Error('Empty champion list');
  } catch (error) {
    console.error('Could not load champions', error);
    return cached?.champions ?? [];
  }
}
