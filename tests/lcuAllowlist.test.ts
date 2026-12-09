import { describe, expect, it } from 'vitest';
import { isAllowedLcuRequest } from '../src/main/lcuAllowlist';

describe('isAllowedLcuRequest', () => {
  it('allows the client calls Spark uses', () => {
    expect(isAllowedLcuRequest('POST', '/lol-matchmaking/v1/ready-check/accept')).toBe(true);
    expect(isAllowedLcuRequest('GET', '/lol-champ-select/v1/pickable-champion-ids')).toBe(true);
    expect(isAllowedLcuRequest('GET', '/lol-champ-select/v1/bannable-champion-ids')).toBe(true);
    expect(isAllowedLcuRequest('PATCH', '/lol-champ-select/v1/session/actions/12')).toBe(true);
  });

  it('rejects any other method or path', () => {
    expect(isAllowedLcuRequest('GET', '/lol-matchmaking/v1/ready-check/accept')).toBe(false);
    expect(isAllowedLcuRequest('POST', '/lol-matchmaking/v1/ready-check/decline')).toBe(false);
    expect(isAllowedLcuRequest('POST', '/lol-champ-select/v1/session/actions/12/complete')).toBe(false);
    expect(isAllowedLcuRequest('PATCH', '/lol-champ-select/v1/session/actions/abc')).toBe(false);
    expect(isAllowedLcuRequest('DELETE', '/lol-champ-select/v1/session/actions/12')).toBe(false);
    expect(isAllowedLcuRequest('GET', null)).toBe(false);
  });
});
