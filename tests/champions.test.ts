import { describe, expect, it } from 'vitest';
import { findChampionByName, parseChampionData } from '../src/windows/desktop/champions';

describe('parseChampionData', () => {
  it('maps Data Dragon entries to sorted ids and names', () => {
    const raw = { data: { Zed: { key: '238', name: 'Zed' }, Ahri: { key: '103', name: 'Ahri' }, Bad: { key: 'x', name: 'Bad' } } };
    expect(parseChampionData(raw)).toEqual([{ id: 103, name: 'Ahri' }, { id: 238, name: 'Zed' }]);
  });

  it('returns an empty list for invalid data', () => {
    expect(parseChampionData(null)).toEqual([]);
    expect(parseChampionData({ data: 'nope' })).toEqual([]);
  });
});

describe('findChampionByName', () => {
  const champions = [{ id: 103, name: 'Ahri' }, { id: 145, name: "Kai'Sa" }];

  it('matches names ignoring case and spaces around', () => {
    expect(findChampionByName(champions, '  kai\'sa ')?.id).toBe(145);
    expect(findChampionByName(champions, 'AHRI')?.id).toBe(103);
  });

  it('returns null for unknown or empty names', () => {
    expect(findChampionByName(champions, 'Ahr')).toBeNull();
    expect(findChampionByName(champions, '')).toBeNull();
  });
});
