const kPositionPrefix = 'spark.noticePosition.';

export function hasCustomNoticePosition(): boolean {
  return Object.keys(localStorage).some(key => key.startsWith(kPositionPrefix));
}

export function clearNoticePositions(): void {
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith(kPositionPrefix)) {
      localStorage.removeItem(key);
    }
  }
}
