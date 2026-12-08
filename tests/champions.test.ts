import { describe, expect, it } from 'vitest';
import { filterChampions, parseChampionData } from '../src/windows/desktop/champions';

describe('parseChampionData', () => {
  it('maps Data Dragon entries to sorted ids, names and portraits', () => {
    const raw = {
      data: {
        Zed: { key: '238', name: 'Zed', image: { full: 'Zed.png' } },
        Ahri: { key: '103', name: 'Ahri', image: { full: 'Ahri.png' } },
        Bad: { key: 'x', name: 'Bad' },
      },
    };
    expect(parseChampionData(raw, '16.1.1')).toEqual([
      { id: 103, name: 'Ahri', image: 'https://ddragon.leagueoflegends.com/cdn/16.1.1/img/champion/Ahri.png' },
      { id: 238, name: 'Zed', image: 'https://ddragon.leagueoflegends.com/cdn/16.1.1/img/champion/Zed.png' },
    ]);
  });

  it('keeps champions without an image and rejects invalid data', () => {
    expect(parseChampionData({ data: { Ahri: { key: '103', name: 'Ahri' } } }, '1')).toEqual([{ id: 103, name: 'Ahri', image: '' }]);
    expect(parseChampionData(null, '1')).toEqual([]);
    expect(parseChampionData({ data: 'nope' }, '1')).toEqual([]);
  });
});

const champions = [
  { id: 103, name: 'Ahri', image: '' },
  { id: 145, name: "Kai'Sa", image: '' },
  { id: 11, name: 'Master Yi', image: '' },
  { id: 21, name: 'Miss Fortune', image: '' },
  { id: 157, name: 'Yasuo', image: '' },
];

describe('filterChampions', () => {
  it('returns everything for an empty query', () => {
    expect(filterChampions(champions, '  ')).toHaveLength(champions.length);
  });

  it('ignores case, spaces and punctuation, prefix matches first', () => {
    expect(filterChampions(champions, 'kaisa').map(c => c.id)).toEqual([145]);
    expect(filterChampions(champions, 'masteryi').map(c => c.id)).toEqual([11]);
    expect(filterChampions(champions, 'y').map(c => c.id)).toEqual([157, 11]);
  });

  it('returns nothing when no name matches', () => {
    expect(filterChampions(champions, 'zzz')).toEqual([]);
  });
});
