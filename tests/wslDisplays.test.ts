import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { parseWestonScales, scaleForBounds } from '../src/main/wslDisplays';

const kLog = readFileSync(path.join(__dirname, 'fixtures', 'weston.log'), 'utf8');

describe('parseWestonScales', () => {
  it('reads the Windows scaling of each monitor from a WSLg log', () => {
    expect(parseWestonScales(kLog)).toEqual(expect.arrayContaining([
      { x: 0, y: 0, width: 3440, height: 1440, scale: 1 },
      { x: 3440, y: 0, width: 3840, height: 2160, scale: 1.5 },
    ]));
    expect(parseWestonScales(kLog)).toHaveLength(2);
  });

  it('lets the latest non-zero desktop scale win', () => {
    const log = [
      'rdpMonitor[0]: x:0, y:0, width:1920, height:1080, is_primary:1',
      'rdpMonitor[0]: desktopScaleFactor:125, deviceScaleFactor:100',
      'rdpMonitor[0]: x:0, y:0, width:1920, height:1080, is_primary:1',
      'rdpMonitor[0]: desktopScaleFactor:175, deviceScaleFactor:180',
      'rdpMonitor[0]: x:0, y:0, width:1920, height:1080, is_primary:1',
      'rdpMonitor[0]: desktopScaleFactor:0, deviceScaleFactor:180',
    ].join('\n');
    expect(parseWestonScales(log)).toEqual([{ x: 0, y: 0, width: 1920, height: 1080, scale: 1.75 }]);
  });

  it('falls back to the device scale when no desktop scale was logged', () => {
    const log = [
      'rdpMonitor[0]: x:0, y:0, width:2560, height:1440, is_primary:1',
      'rdpMonitor[0]: desktopScaleFactor:0, deviceScaleFactor:140',
    ].join('\n');
    expect(parseWestonScales(log)).toEqual([{ x: 0, y: 0, width: 2560, height: 1440, scale: 1.4 }]);
  });

  it('returns nothing for an unrelated log', () => {
    expect(parseWestonScales('nothing here')).toEqual([]);
  });
});

describe('scaleForBounds', () => {
  const scales = parseWestonScales(kLog);

  it('matches a display by its exact bounds', () => {
    expect(scaleForBounds(scales, { x: 3440, y: 0, width: 3840, height: 2160 })).toBe(1.5);
    expect(scaleForBounds(scales, { x: 0, y: 0, width: 3440, height: 1440 })).toBe(1);
  });

  it('returns null for a display it does not know', () => {
    expect(scaleForBounds(scales, { x: 0, y: 0, width: 1920, height: 1080 })).toBeNull();
  });
});
