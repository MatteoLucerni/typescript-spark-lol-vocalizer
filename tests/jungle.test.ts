import { describe, expect, it } from 'vitest';
import { JungleTracker, campSpawnAlert, parseCamp } from '../src/background/match/jungle';
import { kDefaultSettings } from '../src/shared/settings';
import { campPayload } from './fixtures/gep';

describe('parseCamp', () => {
  it('parses the GEP payload', () => {
    expect(parseCamp(campPayload('Krug West', true))).toEqual({ name: 'Krug West', alive: true });
    expect(parseCamp(campPayload('Krug West', false, '0', false))).toEqual({ name: 'Krug West', alive: false });
    expect(parseCamp('not json')).toBeNull();
  });
});

describe('JungleTracker', () => {
  it('reports a spawn when a dead camp comes back', () => {
    const tracker = new JungleTracker();
    expect(tracker.update({ jungle_camp_4: campPayload('Krug West', false, '1') }, 200)).toEqual([]);
    expect(tracker.update({ jungle_camp_4: campPayload('Krug West', false, '2') }, 220)).toEqual([]);
    expect(tracker.update({ jungle_camp_4: campPayload('Krug West', true) }, 230)).toEqual([{ name: 'Krug West' }]);
    expect(tracker.update({ jungle_camp_4: campPayload('Krug West', true) }, 231)).toEqual([]);
  });

  it('reports first spawns seen only as alive early in the game', () => {
    const tracker = new JungleTracker();
    expect(tracker.update({ a: campPayload('Red West', true) }, 55)).toEqual([{ name: 'Red West' }]);
  });

  it('ignores camps already alive when joining mid game', () => {
    const tracker = new JungleTracker();
    expect(tracker.update({ a: campPayload('Red West', true) }, 600)).toEqual([]);
  });

  it('tracks deaths of every camp type even without vision', () => {
    const names = ['Red East', 'Blue West', 'Scuttle Crab River Bot side', 'Scuttle Crab River Top side', 'Krug West', 'Gromp East', 'Dragon', 'Baron', 'Rift Herald', 'VoidGrubs'];
    for (const name of names) {
      const tracker = new JungleTracker();
      tracker.update({ a: campPayload(name, true) }, 100);
      tracker.update({ a: campPayload(name, false, '0', false) }, 400);
      expect(tracker.isKnownDead(name)).toBe(true);
      expect(tracker.takeDeaths()).toEqual([name]);
    }
  });

  it('reports the respawn of a camp that died without vision', () => {
    const tracker = new JungleTracker();
    tracker.update({ a: campPayload('Red East', true) }, 100);
    tracker.update({ a: campPayload('Red East', false, '0', false) }, 400);
    expect(tracker.update({ a: campPayload('Red East', true, '0', false) }, 700)).toEqual([{ name: 'Red East' }]);
  });

  it('reports first spawns of camps not yet visible at game start', () => {
    const tracker = new JungleTracker();
    tracker.update({ a: campPayload('Scuttle Crab River Bot side', false, '0', false) }, 5);
    expect(tracker.update({ a: campPayload('Scuttle Crab River Bot side', true, '0', false) }, 210)).toEqual([{ name: 'Scuttle Crab River Bot side' }]);
  });

  it('always reports single spawn objectives', () => {
    const tracker = new JungleTracker();
    expect(tracker.update({ a: campPayload('VoidGrubs', true) }, 480)).toEqual([{ name: 'VoidGrubs' }]);
    expect(tracker.isAlive('VoidGrubs')).toBe(true);
  });
});

describe('campSpawnAlert', () => {
  const settings = { ...kDefaultSettings };

  it('distinguishes ally and enemy buffs by side', () => {
    expect(campSpawnAlert('Red West', 'ORDER', settings)).toBe('redSpawn');
    expect(campSpawnAlert('Red East', 'ORDER', settings)).toBe('enemyRedSpawn');
    expect(campSpawnAlert('Blue East', 'CHAOS', settings)).toBe('blueSpawn');
    expect(campSpawnAlert('Blue West', 'CHAOS', settings)).toBe('enemyBlueSpawn');
  });

  it('treats buffs as enemy when the team is unknown', () => {
    expect(campSpawnAlert('Red West', null, settings)).toBe('enemyRedSpawn');
  });

  it('honors toggles', () => {
    expect(campSpawnAlert('Red East', 'ORDER', { ...settings, enemyBuffs: false })).toBeNull();
    expect(campSpawnAlert('Blue West', 'ORDER', { ...settings, blueBuff: false })).toBeNull();
    expect(campSpawnAlert('VoidGrubs', 'ORDER', { ...settings, voidgrubs: false })).toBeNull();
  });

  it('maps objectives and ignores small camps', () => {
    expect(campSpawnAlert('Scuttle Crab River Top side', 'ORDER', settings)).toBe('scuttleTopSpawn');
    expect(campSpawnAlert('Rift Herald', 'ORDER', settings)).toBe('riftHeraldSpawn');
    expect(campSpawnAlert('Baron', 'ORDER', settings)).toBe('baronSpawn');
    expect(campSpawnAlert('Krug West', 'ORDER', settings)).toBeNull();
  });
});
