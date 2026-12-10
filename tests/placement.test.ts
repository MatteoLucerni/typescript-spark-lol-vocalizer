import { describe, expect, it } from 'vitest';
import {
  anchorFromFrame,
  clampToScreen,
  fromFraction,
  kDefaultNoticeAnchor,
  parseStoredFraction,
  overlayFrame,
  overlayUiScale,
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
    expect(frame).toEqual({ x: 400, y: 100, above: false, right: false });
    expect(anchorFromFrame(frame, { x: 0, y: 0 })).toEqual({ x: 400, y: 100 });
  });

  it('stacks notices above the box near the bottom of the screen', () => {
    const box = { width: 140, height: 32 };
    const content = { width: 240, height: 150 };
    const frame = overlayFrame({ x: 400, y: 900 }, box, content, screen);
    expect(frame).toEqual({ x: 400, y: 782, above: true, right: false });
    expect(anchorFromFrame(frame, { x: 0, y: 118 })).toEqual({ x: 400, y: 900 });
  });

  it('aligns notices to the right edge of the box in the right half of the screen', () => {
    const box = { width: 140, height: 32 };
    const content = { width: 360, height: 150 };
    const frame = overlayFrame({ x: 1780, y: 100 }, box, content, screen);
    expect(frame).toEqual({ x: 1560, y: 100, above: false, right: true });
    expect(frame.x + content.width).toBeLessThanOrEqual(screen.width);
    expect(anchorFromFrame(frame, { x: 220, y: 0 })).toEqual({ x: 1780, y: 100 });
  });

  it('keeps the whole overlay on screen', () => {
    const box = { width: 140, height: 32 };
    const content = { width: 500, height: 150 };
    expect(overlayFrame({ x: 800, y: 0 }, box, content, screen)).toEqual({ x: 800, y: 0, above: false, right: false });
    expect(overlayFrame({ x: 1700, y: 0 }, box, content, screen)).toEqual({ x: 1340, y: 0, above: false, right: true });
    expect(overlayFrame({ x: 1900, y: 0 }, box, content, screen)).toEqual({ x: 1420, y: 0, above: false, right: true });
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

  it('scales the overlay with Windows display scaling', () => {
    expect(overlayUiScale(1, 1080)).toBe(1);
    expect(overlayUiScale(1.25, 1080)).toBe(1.25);
    expect(overlayUiScale(1.5, 1440)).toBe(1.5);
    expect(overlayUiScale(2, 2160)).toBe(2);
  });

  it('caps the overlay scale when the game runs at a lower resolution than the display', () => {
    expect(overlayUiScale(2, 1080)).toBe(1.25);
    expect(overlayUiScale(1.5, 720)).toBe(1);
    expect(overlayUiScale(1.75, 1440)).toBe(1.667);
  });

  it('falls back to safe values for missing data', () => {
    expect(overlayUiScale(0, 1080)).toBe(1);
    expect(overlayUiScale(Number.NaN, 1080)).toBe(1);
    expect(overlayUiScale(1.5, 0)).toBe(1.5);
  });
});
