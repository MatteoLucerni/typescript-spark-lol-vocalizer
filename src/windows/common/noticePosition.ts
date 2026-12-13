import { kPlacementKeyPrefix } from '../../shared/notices/placement';

export function hasCustomNoticePosition(): boolean {
  return Object.keys(localStorage).some(key => key.startsWith(kPlacementKeyPrefix));
}

export function clearNoticePositions(): void {
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith(kPlacementKeyPrefix)) {
      localStorage.removeItem(key);
    }
  }
}
