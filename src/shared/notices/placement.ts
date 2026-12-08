export interface Size {
  width: number;
  height: number;
}

export interface Rect extends Size {
  x: number;
  y: number;
}

export interface Point {
  x: number;
  y: number;
}

import type { MessageKey } from '../i18n';

export interface HudZone {
  name: string;
  labelKey: MessageKey;
  x: number;
  y: number;
  width: number;
  height: number;
}

export const kHudZones: readonly HudZone[] = [
  { name: 'team portraits', labelKey: 'zone.teamPortraits', x: 0, y: 0.12, width: 0.06, height: 0.28 },
  { name: 'scoreboard', labelKey: 'zone.scoreboard', x: 0.75, y: 0, width: 0.25, height: 0.06 },
  { name: 'announcements', labelKey: 'zone.announcements', x: 0.36, y: 0, width: 0.28, height: 0.08 },
  { name: 'kill feed', labelKey: 'zone.killFeed', x: 0.8, y: 0.2, width: 0.2, height: 0.22 },
  { name: 'chat', labelKey: 'zone.chat', x: 0, y: 0.76, width: 0.28, height: 0.24 },
  { name: 'abilities and items', labelKey: 'zone.abilities', x: 0.3, y: 0.82, width: 0.4, height: 0.18 },
  { name: 'minimap', labelKey: 'zone.minimap', x: 0.8, y: 0.66, width: 0.2, height: 0.34 },
];

export const kDefaultNoticeAnchor: Readonly<Point> = { x: 0.26, y: 0.1 };

export function zoneRect(zone: HudZone, screen: Size): Rect {
  return { x: zone.x * screen.width, y: zone.y * screen.height, width: zone.width * screen.width, height: zone.height * screen.height };
}

function intersects(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function findBlockingZone(area: Rect, screen: Size): HudZone | null {
  return kHudZones.find(zone => intersects(area, zoneRect(zone, screen))) ?? null;
}

export function clampToScreen(point: Point, area: Size, screen: Size): Point {
  return {
    x: Math.round(Math.min(Math.max(0, point.x), Math.max(0, screen.width - area.width))),
    y: Math.round(Math.min(Math.max(0, point.y), Math.max(0, screen.height - area.height))),
  };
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
