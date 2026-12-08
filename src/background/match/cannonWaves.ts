const kMaxGameSeconds = 3600;

function range(start: number, end: number, step: number): number[] {
  const values: number[] = [];
  for (let t = start; t <= end; t += step) {
    values.push(t);
  }
  return values;
}

export const kSiegeWaveTimes: readonly number[] = [
  ...range(90, 810, 90),
  ...range(865, 1465, 50),
  ...range(1515, 1790, 25),
  ...range(1810, kMaxGameSeconds, 20),
];

const kAlertWindowSeconds = 5;

export class CannonWaveTracker {
  private announced = new Set<number>();

  public reset(): void {
    this.announced.clear();
  }

  public tick(clock: number, stopSeconds: number): boolean {
    let shouldAlert = false;
    for (const waveTime of kSiegeWaveTimes) {
      if (waveTime > clock) {
        break;
      }
      if (this.announced.has(waveTime)) {
        continue;
      }
      this.announced.add(waveTime);
      if (clock - waveTime <= kAlertWindowSeconds && waveTime <= stopSeconds) {
        shouldAlert = true;
      }
    }
    return shouldAlert;
  }

  public next(clock: number, stopSeconds: number): number | null {
    const next = kSiegeWaveTimes.find(t => t > clock);
    return next !== undefined && next <= stopSeconds ? next : null;
  }
}
