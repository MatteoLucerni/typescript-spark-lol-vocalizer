export interface Size {
  width: number;
  height: number;
}

export interface Point {
  x: number;
  y: number;
}

export const kDefaultNoticeAnchor: Readonly<Point> = { x: 0.26, y: 0.1 };

export function clampToScreen(point: Point, area: Size, screen: Size): Point {
  return {
    x: Math.round(Math.min(Math.max(0, point.x), Math.max(0, screen.width - area.width))),
    y: Math.round(Math.min(Math.max(0, point.y), Math.max(0, screen.height - area.height))),
  };
}

export interface OverlayFrame extends Point {
  above: boolean;
}

export const kStackAboveThreshold = 0.6;

export function overlayFrame(anchor: Point, box: Size, content: Size, screen: Size): OverlayFrame {
  const above = anchor.y + box.height / 2 > screen.height * kStackAboveThreshold;
  const y = above ? anchor.y + box.height - content.height : anchor.y;
  const clamped = clampToScreen({ x: anchor.x, y }, content, screen);
  return { ...clamped, above };
}

export function anchorFromFrame(frame: Point, box: Size, content: Size, above: boolean): Point {
  return { x: frame.x, y: above ? frame.y + content.height - box.height : frame.y };
}

export function toFraction(point: Point, screen: Size): Point {
  return { x: point.x / screen.width, y: point.y / screen.height };
}

export function fromFraction(fraction: Point, screen: Size): Point {
  return { x: Math.round(fraction.x * screen.width), y: Math.round(fraction.y * screen.height) };
}

export function placementKey(screen: Size): string {
  return `spark.noticePosition.${Math.round(screen.width)}x${Math.round(screen.height)}`;
}

export function parseStoredFraction(raw: string | null): Point | null {
  if (!raw) {
    return null;
  }
  try {
    const value = JSON.parse(raw) as Partial<Point>;
    if (typeof value.x === 'number' && typeof value.y === 'number' && value.x >= 0 && value.x <= 1 && value.y >= 0 && value.y <= 1) {
      return { x: value.x, y: value.y };
    }
  } catch {
    return null;
  }
  return null;
}
