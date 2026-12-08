import { describe, expect, it } from 'vitest';
import {
  anchorFromFrame,
  clampToScreen,
  fromFraction,
  kDefaultNoticeAnchor,
  parseStoredFraction,
  overlayFrame,
  placementKey,
  toFraction,
} from '../src/shared/notices/placement';

const screen = { width: 1920, height: 1080 };
const area = { width: 220, height: 120 };

describe('notice placement', () => {
  it('puts the default anchor in the top part of the screen', () => {
    const point = fromFraction(kDefaultNoticeAnchor, screen);
    expect(point.y).toBeLessThan(screen.height / 2);
  });

  it('stacks notices below the box in the upper part of the screen', () => {
    const box = { width: 140, height: 32 };
    const content = { width: 240, height: 150 };
    const frame = overlayFrame({ x: 400, y: 100 }, box, content, screen);
    expect(frame).toEqual({ x: 400, y: 100, above: false });
    expect(anchorFromFrame(frame, box, content, frame.above)).toEqual({ x: 400, y: 100 });
  });

  it('stacks notices above the box near the bottom of the screen', () => {
    const box = { width: 140, height: 32 };
    const content = { width: 240, height: 150 };
    const frame = overlayFrame({ x: 400, y: 900 }, box, content, screen);
    expect(frame).toEqual({ x: 400, y: 782, above: true });
    expect(anchorFromFrame(frame, box, content, frame.above)).toEqual({ x: 400, y: 900 });
  });

  it('keeps the whole overlay on screen', () => {
    const box = { width: 140, height: 32 };
    const content = { width: 300, height: 150 };
    expect(overlayFrame({ x: 1800, y: 0 }, box, content, screen)).toEqual({ x: 1620, y: 0, above: false });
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
