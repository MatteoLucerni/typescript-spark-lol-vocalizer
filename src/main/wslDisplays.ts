import { readFileSync } from 'fs';
import os from 'os';

// Under WSL the app is drawn on the Windows desktop by WSLg, which tells Linux apps that every
// monitor is at 100% whatever its Windows scaling is. WSLg does log the real per-monitor scaling
// it receives from Windows, so Spark reads it from there to size itself per monitor.
export const kWestonLog = '/mnt/wslg/weston.log';

export interface ScaledRect {
  x: number;
  y: number;
  width: number;
  height: number;
  scale: number;
}

const kMonitorRect = /rdpMonitor\[(\d+)\]: x:(-?\d+), y:(-?\d+), width:(\d+), height:(\d+)/;
const kMonitorScale = /rdpMonitor\[(\d+)\]: desktopScaleFactor:(\d+), deviceScaleFactor:(\d+)/;

export function isWsl(): boolean {
  return process.platform === 'linux' && (Boolean(process.env.WSL_DISTRO_NAME) || /microsoft/i.test(os.release()));
}

// The log repeats a block per monitor each time the layout changes. Windows' own scaling comes as
// desktopScaleFactor, which some blocks leave at 0: the latest non-zero value for a monitor wins,
// and deviceScaleFactor (a coarse 100/140/180 bucket) is only a fallback.
export function parseWestonScales(log: string): ScaledRect[] {
  const current = new Map<string, Omit<ScaledRect, 'scale'>>();
  const desktop = new Map<string, number>();
  const device = new Map<string, number>();
  const rects = new Map<string, Omit<ScaledRect, 'scale'>>();
  for (const line of log.split('\n')) {
    const rect = kMonitorRect.exec(line);
    if (rect) {
      const [, index, x, y, width, height] = rect;
      if (Number(width) > 0 && Number(height) > 0) {
        current.set(index, { x: Number(x), y: Number(y), width: Number(width), height: Number(height) });
      } else {
        current.delete(index);
      }
      continue;
    }
    const scale = kMonitorScale.exec(line);
    const target = scale && current.get(scale[1]);
    if (!scale || !target) {
      continue;
    }
    const key = `${target.x},${target.y},${target.width}x${target.height}`;
    rects.set(key, target);
    if (Number(scale[2]) > 0) {
      desktop.set(key, Number(scale[2]) / 100);
    }
    if (Number(scale[3]) > 0) {
      device.set(key, Number(scale[3]) / 100);
    }
  }
  return [...rects].map(([key, rect]) => ({ ...rect, scale: desktop.get(key) ?? device.get(key) ?? 1 }));
}

export function readWestonScales(path = kWestonLog): ScaledRect[] {
  try {
    return parseWestonScales(readFileSync(path, 'utf8'));
  } catch {
    return [];
  }
}

export function scaleForBounds(scales: ScaledRect[], bounds: Omit<ScaledRect, 'scale'>): number | null {
  const match = scales.find(rect => rect.x === bounds.x && rect.y === bounds.y && rect.width === bounds.width && rect.height === bounds.height);
  return match ? match.scale : null;
}
