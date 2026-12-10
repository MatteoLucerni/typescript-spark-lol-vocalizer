import { describe, expect, it } from 'vitest';
import { contentZoom } from '../src/windows/common/displayScale';

describe('contentZoom', () => {
  it('leaves the page alone when Chromium renders at the display scale', () => {
    expect(contentZoom(1, 1)).toBe(1);
    expect(contentZoom(1.5, 1.5)).toBe(1);
    expect(contentZoom(1.25, 1.2500001)).toBe(1);
  });

  it('enlarges the page when Chromium is stuck at a lower scale', () => {
    expect(contentZoom(1.5, 1)).toBe(1.5);
    expect(contentZoom(2, 1.25)).toBe(1.6);
  });

  it('shrinks the page when Chromium is stuck at a higher scale', () => {
    expect(contentZoom(1, 1.5)).toBe(0.667);
  });

  it('ignores missing or invalid values', () => {
    expect(contentZoom(0, 1)).toBe(1);
    expect(contentZoom(1.5, 0)).toBe(1);
    expect(contentZoom(Number.NaN, 1)).toBe(1);
  });
});
