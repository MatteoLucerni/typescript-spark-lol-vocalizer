import type { Bounds, Size } from '../shared/bridge';

export interface WindowState extends Bounds {
  maximized: boolean;
}

const kGrabStripHeight = 44;
const kMinGrabWidth = 120;

export function fitSize(size: Size, area: Size): Size {
  return {
    width: Math.max(1, Math.round(Math.min(size.width, area.width))),
    height: Math.max(1, Math.round(Math.min(size.height, area.height))),
  };
}

export function clampRect(rect: Bounds, area: Bounds): Bounds {
  const { width, height } = fitSize(rect, area);
  return {
    x: Math.round(Math.min(Math.max(rect.x, area.x), area.x + area.width - width)),
    y: Math.round(Math.min(Math.max(rect.y, area.y), area.y + area.height - height)),
    width,
    height,
  };
}

export function centerIn(size: Size, area: Bounds): Bounds {
  const fitted = fitSize(size, area);
  return {
    x: Math.round(area.x + (area.width - fitted.width) / 2),
    y: Math.round(area.y + (area.height - fitted.height) / 2),
    ...fitted,
  };
}

function intersection(a: Bounds, b: Bounds): number {
  const width = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const height = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return width > 0 && height > 0 ? width * height : 0;
}

export function isGrabbable(rect: Bounds, areas: readonly Bounds[]): boolean {
  const strip = { x: rect.x, y: rect.y, width: rect.width, height: Math.min(kGrabStripHeight, rect.height) };
  const needed = Math.min(kMinGrabWidth, rect.width) * strip.height;
  return areas.some(area => intersection(strip, area) >= needed);
}

export function nearestArea(rect: Bounds, areas: readonly Bounds[]): Bounds | null {
  let best: Bounds | null = null;
  let bestOverlap = 0;
  let bestDistance = Number.POSITIVE_INFINITY;
  const cx = rect.x + rect.width / 2;
  const cy = rect.y + rect.height / 2;
  for (const area of areas) {
    const overlap = intersection(rect, area);
    const distance = Math.hypot(cx - (area.x + area.width / 2), cy - (area.y + area.height / 2));
    if (overlap > bestOverlap || (overlap === bestOverlap && distance < bestDistance)) {
      best = area;
      bestOverlap = overlap;
      bestDistance = distance;
    }
  }
  return best;
}

export function keepOnScreen(rect: Bounds, areas: readonly Bounds[]): Bounds {
  const area = nearestArea(rect, areas);
  if (!area) {
    return rect;
  }
  const fitsArea = rect.width <= area.width && rect.height <= area.height;
  return fitsArea && isGrabbable(rect, areas) ? rect : clampRect(rect, area);
}

export function initialBounds(saved: Bounds | null, fallback: Size, areas: readonly Bounds[], primary: Bounds): Bounds {
  if (saved) {
    const area = nearestArea(saved, areas);
    if (area && intersection(saved, area) > 0) {
      return keepOnScreen(saved, areas);
    }
  }
  return centerIn(fallback, primary);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function parseWindowState(raw: string | null): WindowState | null {
  if (!raw) {
    return null;
  }
  try {
    const value = JSON.parse(raw) as Partial<WindowState>;
    if (isFiniteNumber(value.x) && isFiniteNumber(value.y) && isFiniteNumber(value.width) && isFiniteNumber(value.height) && value.width > 0 && value.height > 0) {
      return { x: value.x, y: value.y, width: value.width, height: value.height, maximized: value.maximized === true };
    }
  } catch {
    return null;
  }
  return null;
}
