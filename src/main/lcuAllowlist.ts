import type { LcuMethod } from '../shared/bridge';

interface LcuRule {
  method: LcuMethod;
  path: RegExp;
}

const kAllowedRequests: readonly LcuRule[] = [
  { method: 'POST', path: /^\/lol-matchmaking\/v1\/ready-check\/accept$/ },
  { method: 'GET', path: /^\/lol-champ-select\/v1\/(bannable|pickable)-champion-ids$/ },
  { method: 'PATCH', path: /^\/lol-champ-select\/v1\/session\/actions\/\d+$/ },
];

export function isAllowedLcuRequest(method: unknown, path: unknown): method is LcuMethod {
  return typeof path === 'string' && kAllowedRequests.some(rule => rule.method === method && rule.path.test(path));
}
