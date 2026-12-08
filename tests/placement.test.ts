import { describe, expect, it } from 'vitest';
import {
  clampToScreen,
  findBlockingZone,
  fromFraction,
  kDefaultNoticeAnchor,
  parseStoredFraction,
  placementKey,
  toFraction,
} from '../src/shared/notices/placement';

const screen = { width: 1920, height: 1080 };
const area = { width: 220, height: 120 };

describe('notice placement', () => {
  it('keeps the default anchor clear of the HUD on common resolutions', () => {
    for (const size of [{ width: 1280, height: 720 }, { width: 1366, height: 768 }, screen, { width: 2560, height: 1440 }, { width: 3840, height: 2160 }]) {
      const point = fromFraction(kDefaultNoticeAnchor, size);
      expect(findBlockingZone({ ...point, ...area }, size)).toBeNull();
    }
  });

  it('blocks a spot over the minimap', () => {
    expect(findBlockingZone({ x: 1700, y: 900, ...area }, screen)?.name).toBe('minimap');
  });

  it('blocks a spot over the abilities bar', () => {
    expect(findBlockingZone({ x: 900, y: 950, ...area }, screen)?.name).toBe('abilities and items');
  });

  it('clamps the area inside the screen', () => {
    expect(clampToScreen({ x: -50, y: 5000 }, area, screen)).toEqual({ x: 0, y: 960 });
    expect(clampToScreen({ x: 5000, y: -1 }, area, screen)).toEqual({ x: 1700, y: 0 });
  });

  it('round trips positions as screen fractions', () => {
    const point = { x: 480, y: 270 };
    expect(fromFraction(toFraction(point, screen), screen)).toEqual(point);
  });

  it('stores positions per resolution', () => {
    expect(placementKey(screen)).not.toBe(placementKey({ width: 2560, height: 1440 }));
  });

  it('rejects invalid stored values', () => {
    expect(parseStoredFraction(null)).toBeNull();
    expect(parseStoredFraction('nope')).toBeNull();
    expect(parseStoredFraction('{"x":2,"y":0.1}')).toBeNull();
    expect(parseStoredFraction('{"x":0.2,"y":0.1}')).toEqual({ x: 0.2, y: 0.1 });
  });
});
