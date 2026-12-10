import { describe, expect, it } from 'vitest';
import { centerIn, clampRect, fitSize, initialBounds, isGrabbable, keepOnScreen, nearestArea, parseWindowState } from '../src/main/windowFit';

const primary = { x: 0, y: 0, width: 1920, height: 1040 };
const right = { x: 1920, y: 0, width: 1707, height: 920 };
const laptop = { x: 0, y: 0, width: 1093, height: 574 };

describe('window fitting', () => {
  it('shrinks a size to the work area only when it does not fit', () => {
    expect(fitSize({ width: 1100, height: 700 }, primary)).toEqual({ width: 1100, height: 700 });
    expect(fitSize({ width: 1100, height: 700 }, laptop)).toEqual({ width: 1093, height: 574 });
    expect(fitSize({ width: 720, height: 560 }, { width: 853, height: 440 })).toEqual({ width: 720, height: 440 });
  });

  it('centers the default window and keeps it inside small screens', () => {
    expect(centerIn({ width: 1100, height: 700 }, primary)).toEqual({ x: 410, y: 170, width: 1100, height: 700 });
    expect(centerIn({ width: 1100, height: 700 }, laptop)).toEqual({ x: 0, y: 0, width: 1093, height: 574 });
  });

  it('clamps a rectangle inside an area', () => {
    expect(clampRect({ x: -300, y: 900, width: 800, height: 600 }, primary)).toEqual({ x: 0, y: 440, width: 800, height: 600 });
    expect(clampRect({ x: 3500, y: -50, width: 800, height: 600 }, right)).toEqual({ x: 2827, y: 0, width: 800, height: 600 });
  });

  it('accepts a window whose title bar can still be grabbed', () => {
    expect(isGrabbable({ x: 1700, y: 100, width: 1100, height: 700 }, [primary])).toBe(true);
    expect(isGrabbable({ x: 1850, y: 100, width: 1100, height: 700 }, [primary])).toBe(false);
    expect(isGrabbable({ x: 200, y: -30, width: 1100, height: 700 }, [primary])).toBe(true);
    expect(isGrabbable({ x: 200, y: -60, width: 1100, height: 700 }, [primary])).toBe(false);
    expect(isGrabbable({ x: 1850, y: 100, width: 1100, height: 700 }, [primary, right])).toBe(true);
  });

  it('picks the screen that holds most of the window, or the closest one', () => {
    expect(nearestArea({ x: 1800, y: 100, width: 1000, height: 600 }, [primary, right])).toBe(right);
    expect(nearestArea({ x: 5000, y: 100, width: 1000, height: 600 }, [primary, right])).toBe(right);
    expect(nearestArea({ x: -3000, y: 100, width: 1000, height: 600 }, [primary, right])).toBe(primary);
    expect(nearestArea({ x: 0, y: 0, width: 10, height: 10 }, [])).toBeNull();
  });

  it('leaves a reachable window where it is', () => {
    const bounds = { x: 1700, y: 100, width: 1100, height: 700 };
    expect(keepOnScreen(bounds, [primary])).toBe(bounds);
  });

  it('brings back a window left on an unplugged monitor', () => {
    expect(keepOnScreen({ x: 2200, y: 100, width: 1100, height: 700 }, [primary])).toEqual({ x: 820, y: 100, width: 1100, height: 700 });
  });

  it('shrinks a window larger than its screen after the resolution or scaling goes up', () => {
    expect(keepOnScreen({ x: 0, y: 0, width: 1100, height: 700 }, [laptop])).toEqual({ x: 0, y: 0, width: 1093, height: 574 });
  });

  it('restores the saved bounds when they are still on a screen', () => {
    const saved = { x: 2000, y: 50, width: 1200, height: 800 };
    expect(initialBounds(saved, { width: 1100, height: 700 }, [primary, right], primary)).toEqual(saved);
  });

  it('falls back to the default size on the primary screen when the saved screen is gone', () => {
    const saved = { x: 2000, y: 50, width: 1200, height: 800 };
    expect(initialBounds(saved, { width: 1100, height: 700 }, [primary], primary)).toEqual({ x: 410, y: 170, width: 1100, height: 700 });
    expect(initialBounds(null, { width: 1100, height: 700 }, [laptop], laptop)).toEqual({ x: 0, y: 0, width: 1093, height: 574 });
  });

  it('reads only valid saved window states', () => {
    expect(parseWindowState(null)).toBeNull();
    expect(parseWindowState('nope')).toBeNull();
    expect(parseWindowState('{"x":0,"y":0,"width":0,"height":600}')).toBeNull();
    expect(parseWindowState('{"x":"1","y":0,"width":800,"height":600}')).toBeNull();
    expect(parseWindowState('{"x":-1200,"y":10,"width":800,"height":600,"maximized":true}')).toEqual({ x: -1200, y: 10, width: 800, height: 600, maximized: true });
    expect(parseWindowState('{"x":5,"y":10,"width":800,"height":600}')).toEqual({ x: 5, y: 10, width: 800, height: 600, maximized: false });
  });
});
