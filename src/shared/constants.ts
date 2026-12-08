export const kWindowNames = {
  background: 'background',
  desktop: 'desktop',
  inGame: 'in_game',
} as const;

export type WindowName = typeof kWindowNames[keyof typeof kWindowNames];

export const kLeagueClassId = 5426;
export const kLeagueLauncherClassId = 10902;

export const kHotkeys = {
  mute: 'spark_mute',
} as const;
