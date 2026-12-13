import type { Bounds, HotkeyKeys } from '../shared/bridge';
import { kDonateUrl, kRepoUrl, kSupportUrl, kWebsiteUrl } from '../shared/constants';

export const kMaxSettingsLength = 1024 * 1024;
const kMaxLcuBodyLength = 16 * 1024;
const kMaxWindowEdge = 16384;
const kMaxWindowOffset = 65536;
const kExternalHosts: ReadonlySet<string> = new Set([kWebsiteUrl, kSupportUrl, kRepoUrl, kDonateUrl].map(url => new URL(url).host));

export function isAllowedExternalUrl(value: unknown): value is string {
  if (typeof value !== 'string') {
    return false;
  }
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  return url.protocol === 'https:' && !url.username && !url.password && kExternalHosts.has(url.host);
}

function isFiniteBetween(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

export function parseBounds(value: unknown): Bounds | null {
  if (!value || typeof value !== 'object') {
    return null;
  }
  const { x, y, width, height } = value as Record<string, unknown>;
  if (
    !isFiniteBetween(x, -kMaxWindowOffset, kMaxWindowOffset)
    || !isFiniteBetween(y, -kMaxWindowOffset, kMaxWindowOffset)
    || !isFiniteBetween(width, 0, kMaxWindowEdge)
    || !isFiniteBetween(height, 0, kMaxWindowEdge)
  ) {
    return null;
  }
  return { x, y, width, height };
}

export function parseHotkeyKeys(value: unknown): HotkeyKeys | null {
  if (!value || typeof value !== 'object') {
    return null;
  }
  const { code, ctrl, alt, shift } = value as Record<string, unknown>;
  if (typeof code !== 'string' || typeof ctrl !== 'boolean' || typeof alt !== 'boolean' || typeof shift !== 'boolean') {
    return null;
  }
  return { code, ctrl, alt, shift };
}

export function isAllowedLcuBody(body: unknown): body is string | null {
  if (body === null || body === undefined) {
    return true;
  }
  if (typeof body !== 'string' || body.length > kMaxLcuBodyLength) {
    return false;
  }
  try {
    JSON.parse(body);
    return true;
  } catch {
    return false;
  }
}

export function isAllowedSettings(content: unknown): content is string {
  return typeof content === 'string' && content.length <= kMaxSettingsLength;
}
