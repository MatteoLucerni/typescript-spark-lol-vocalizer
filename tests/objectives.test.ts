import { describe, expect, it } from 'vitest';
import { DragonTracker, RespawnTimer } from '../src/background/match/objectives';

describe('RespawnTimer', () => {
  it('warns once a minute before spawn', () => {
    const timer = new RespawnTimer(300);
    expect(timer.tickOneMinuteWarning(239)).toBe(false);
    expect(timer.tickOneMinuteWarning(240)).toBe(true);
    expect(timer.tickOneMinuteWarning(241)).toBe(false);
  });

  it('rearms after a kill', () => {
    const timer = new RespawnTimer(300);
    timer.tickOneMinuteWarning(240);
    timer.killedAt(330, 300);
    expect(timer.next).toBe(630);
    expect(timer.tickOneMinuteWarning(570)).toBe(true);
  });
});

describe('DragonTracker', () => {
  it('switches to Elder after a team takes four drakes', () => {
    const dragon = new DragonTracker();
    dragon.onKill(330, 'Fire', 'ORDER');
    dragon.onKill(900, 'Water', 'CHAOS');
    dragon.onKill(1200, 'Air', 'ORDER');
    dragon.onKill(1500, 'Earth', 'ORDER');
    expect(dragon.nextIsElder).toBe(false);
    expect(dragon.timer.next).toBe(1800);
    dragon.onKill(1800, 'Hextech', 'ORDER');
    expect(dragon.nextIsElder).toBe(true);
    expect(dragon.timer.next).toBe(2160);
  });

  it('keeps the Elder timer after an Elder kill', () => {
    const dragon = new DragonTracker();
    dragon.onKill(2200, 'Elder', null);
    expect(dragon.nextIsElder).toBe(true);
    expect(dragon.timer.next).toBe(2560);
  });

  it('falls back to the drake timer when the killer is unknown', () => {
    const dragon = new DragonTracker();
    dragon.onKill(330, 'Fire', null);
    expect(dragon.timer.next).toBe(630);
  });
});
