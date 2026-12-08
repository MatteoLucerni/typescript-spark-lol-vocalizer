import { describe, expect, it } from 'vitest';
import { TeamfightGate, isHoldable, kFightHoldSeconds, kMaxHoldSeconds } from '../src/background/match/teamfight';

describe('isHoldable', () => {
  it('holds minor callouts and keeps objectives and system ones', () => {
    expect(isHoldable('cannonWave')).toBe(true);
    expect(isHoldable('redSpawn')).toBe(true);
    expect(isHoldable('scuttleTopSpawn')).toBe(true);
    expect(isHoldable('gold')).toBe(true);
    expect(isHoldable('baronSpawn')).toBe(false);
    expect(isHoldable('dragonOneMinute')).toBe(false);
    expect(isHoldable('appReady')).toBe(false);
    expect(isHoldable('muted')).toBe(false);
  });
});

describe('TeamfightGate', () => {
  it('passes everything outside fights', () => {
    const gate = new TeamfightGate();
    expect(gate.filter(['cannonWave', 'dragonSpawn'], 100, true)).toEqual(['cannonWave', 'dragonSpawn']);
    expect(gate.release(101, true)).toEqual([]);
  });

  it('holds minor callouts during a fight and releases them once it ends', () => {
    const gate = new TeamfightGate();
    gate.markCombat(100);
    expect(gate.filter(['cannonWave', 'dragonSpawn', 'cannonWave', 'redSpawn'], 102, true)).toEqual(['dragonSpawn']);
    expect(gate.release(105, true)).toEqual([]);
    expect(gate.release(100 + kFightHoldSeconds, true)).toEqual(['cannonWave', 'redSpawn']);
    expect(gate.release(111, true)).toEqual([]);
  });

  it('extends the fight on new combat', () => {
    const gate = new TeamfightGate();
    gate.markCombat(100);
    gate.filter(['gold'], 101, true);
    gate.markCombat(108);
    expect(gate.release(100 + kFightHoldSeconds, true)).toEqual([]);
    expect(gate.release(108 + kFightHoldSeconds, true)).toEqual(['gold']);
  });

  it('never holds longer than the maximum', () => {
    const gate = new TeamfightGate();
    gate.markCombat(100);
    gate.filter(['cannonWave'], 100, true);
    for (let t = 105; t < 100 + kMaxHoldSeconds; t += 5) {
      gate.markCombat(t);
      expect(gate.release(t, true)).toEqual([]);
    }
    gate.markCombat(100 + kMaxHoldSeconds);
    expect(gate.release(100 + kMaxHoldSeconds, true)).toEqual(['cannonWave']);
  });

  it('does nothing when disabled and flushes held callouts', () => {
    const gate = new TeamfightGate();
    gate.markCombat(100);
    gate.filter(['cannonWave'], 101, true);
    expect(gate.filter(['redSpawn'], 102, false)).toEqual(['redSpawn']);
    expect(gate.release(103, false)).toEqual(['cannonWave']);
  });

  it('ignores a stale fight after the clock goes back', () => {
    const gate = new TeamfightGate();
    gate.markCombat(1500);
    expect(gate.filter(['cannonWave'], 90, true)).toEqual(['cannonWave']);
  });

  it('forgets everything on reset', () => {
    const gate = new TeamfightGate();
    gate.markCombat(100);
    gate.filter(['cannonWave'], 101, true);
    gate.reset();
    expect(gate.release(200, true)).toEqual([]);
  });
});
