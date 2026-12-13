import type { Team } from '../../shared/messages';

export const kDragonFirstSpawn = 300;
export const kDrakeRespawn = 300;
export const kElderRespawn = 360;
export const kDrakesForSoul = 4;
export const kBaronFirstSpawn = 1200;
export const kBaronRespawn = 360;
const kOneMinute = 60;
const kLateWarningSeconds = 5;

export class RespawnTimer {
  private nextSpawn: number;
  private warned = false;
  private killed = false;

  constructor(private readonly firstSpawn: number) {
    this.nextSpawn = firstSpawn;
  }

  public get next(): number {
    return this.nextSpawn;
  }

  public get fromKill(): boolean {
    return this.killed;
  }

  public reset(): void {
    this.nextSpawn = this.firstSpawn;
    this.warned = false;
    this.killed = false;
  }

  public killedAt(time: number, respawnDelay: number): void {
    this.nextSpawn = time + respawnDelay;
    this.warned = false;
    this.killed = true;
  }

  public tickOneMinuteWarning(clock: number): boolean {
    const remaining = this.nextSpawn - clock;
    if (this.warned || remaining > kOneMinute || remaining <= 0) {
      return false;
    }
    this.warned = true;
    return remaining >= kOneMinute - kLateWarningSeconds;
  }
}

export class DragonTracker {
  public readonly timer = new RespawnTimer(kDragonFirstSpawn);
  private drakesByTeam = new Map<Team, number>();
  private elderNext = false;

  public get nextIsElder(): boolean {
    return this.elderNext;
  }

  public reset(): void {
    this.timer.reset();
    this.drakesByTeam.clear();
    this.elderNext = false;
  }

  public onKill(time: number, dragonType: string | undefined, killerTeam: Team | null): void {
    if (dragonType !== 'Elder' && killerTeam) {
      this.drakesByTeam.set(killerTeam, (this.drakesByTeam.get(killerTeam) ?? 0) + 1);
    }
    const soulTaken = Array.from(this.drakesByTeam.values()).some(count => count >= kDrakesForSoul);
    this.elderNext = dragonType === 'Elder' || soulTaken;
    this.timer.killedAt(time, this.elderNext ? kElderRespawn : kDrakeRespawn);
  }
}
