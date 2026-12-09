import { LcuMethod, LcuResponse, bridge } from '../../shared/bridge';

export type { LcuResponse };

export function lcuRequest(method: LcuMethod, path: string, body: unknown = null): Promise<LcuResponse> {
  return bridge().lcuRequest(method, path, body === null ? null : JSON.stringify(body));
}
