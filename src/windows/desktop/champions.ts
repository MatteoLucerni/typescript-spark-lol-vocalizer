export interface Champion {
  id: number;
  name: string;
  image: string;
}

const kDataDragon = 'https://ddragon.leagueoflegends.com';
const kCacheKey = 'spark.champions.v2';

export function parseChampionData(raw: unknown, version: string): Champion[] {
  const data = (raw as { data?: unknown } | null)?.data;
  if (!data || typeof data !== 'object') {
    return [];
  }
  const champions: Champion[] = [];
  for (const entry of Object.values(data as Record<string, { key?: unknown; name?: unknown; image?: { full?: unknown } }>)) {
    const id = Number(entry?.key);
    const file = entry?.image?.full;
    if (Number.isInteger(id) && id > 0 && typeof entry?.name === 'string' && entry.name) {
      const image = typeof file === 'string' && file ? `${kDataDragon}/cdn/${version}/img/champion/${encodeURIComponent(file)}` : '';
      champions.push({ id, name: entry.name, image });
    }
  }
  return champions.sort((a, b) => a.name.localeCompare(b.name));
}

function searchKey(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function filterChampions(champions: readonly Champion[], query: string): Champion[] {
  const key = searchKey(query);
  if (!key) {
    return [...champions];
  }
  const starts = champions.filter(champion => searchKey(champion.name).startsWith(key));
  const contains = champions.filter(champion => !starts.includes(champion) && searchKey(champion.name).includes(key));
  return [...starts, ...contains];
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
    const champions = parseChampionData(await fetchJson(`${kDataDragon}/cdn/${version}/data/en_US/champion.json`), version);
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
