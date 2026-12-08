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
  right: boolean;
}

export const kStackAboveThreshold = 0.6;

export function overlaySides(anchor: Point, box: Size, screen: Size): Pick<OverlayFrame, 'above' | 'right'> {
  return {
    above: anchor.y + box.height / 2 > screen.height * kStackAboveThreshold,
    right: anchor.x + box.width / 2 > screen.width / 2,
  };
}

export function overlayFrame(anchor: Point, box: Size, content: Size, screen: Size): OverlayFrame {
  const sides = overlaySides(anchor, box, screen);
  const x = sides.right ? anchor.x + box.width - content.width : anchor.x;
  const y = sides.above ? anchor.y + box.height - content.height : anchor.y;
  return { ...clampToScreen({ x, y }, content, screen), ...sides };
}

export function anchorFromFrame(frame: Point, boxOffset: Point): Point {
  return { x: frame.x + boxOffset.x, y: frame.y + boxOffset.y };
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
