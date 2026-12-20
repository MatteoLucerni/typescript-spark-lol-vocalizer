import { describe, expect, it } from 'vitest';
import { moveFavorite } from '../src/windows/desktop/FavoritesPicker';

describe('moveFavorite', () => {
  it('moves a champion up or down without losing the others', () => {
    expect(moveFavorite([1, 2, 3], 1, 1)).toEqual([2, 1, 3]);
    expect(moveFavorite([1, 2, 3], 3, 0)).toEqual([3, 1, 2]);
    expect(moveFavorite([1, 2, 3], 1, 2)).toEqual([2, 3, 1]);
  });

  it('clamps the target position to the list', () => {
    expect(moveFavorite([1, 2, 3], 2, -4)).toEqual([2, 1, 3]);
    expect(moveFavorite([1, 2, 3], 2, 9)).toEqual([1, 3, 2]);
  });

  it('leaves the list as it is for an unknown champion', () => {
    expect(moveFavorite([1, 2], 7, 0)).toEqual([1, 2]);
  });
});
