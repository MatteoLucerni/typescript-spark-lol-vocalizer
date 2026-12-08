export const kWindowNames = {
  background: 'background',
  desktop: 'desktop',
  notices: 'notices',
} as const;

export type WindowName = typeof kWindowNames[keyof typeof kWindowNames];

export const kLeagueClassId = 5426;
export const kLeagueLauncherClassId = 10902;

export const kHotkeys = {
  mute: 'spark_mute',
  showHide: 'spark_showhide',
  notices: 'spark_notices',
  acknowledge: 'spark_acknowledge',
} as const;

export const kWebsiteUrl = 'https://sparklol.com/';

export const kSupportUrl = 'https://github.com/MatteoLucerni/typescript-spark-lol-vocalizer/issues';
