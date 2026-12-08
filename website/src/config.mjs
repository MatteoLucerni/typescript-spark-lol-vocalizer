const siteUrl = (process.env.SITE_URL || 'https://matteolucerni.github.io/typescript-spark-lol-vocalizer/').replace(/\/?$/, '/');

export const config = {
  siteUrl,
  basePath: new URL(siteUrl).pathname,
  name: 'Spark',
  repoUrl: 'https://github.com/MatteoLucerni/typescript-spark-lol-vocalizer',
  issuesUrl: 'https://github.com/MatteoLucerni/typescript-spark-lol-vocalizer/issues',
  storeUrl: process.env.SPARK_STORE_URL || '',
  overwolfUrl: 'https://www.overwolf.com/',
  themeColor: '#0e0e11',
  patch: '26.x',
  updated: '2026-12-08',
};

export const languages = [
  { code: 'en', hreflang: 'en', path: '', label: 'English', ogLocale: 'en_US' },
  { code: 'it', hreflang: 'it', path: 'it/', label: 'Italiano', ogLocale: 'it_IT' },
  { code: 'es', hreflang: 'es', path: 'es/', label: 'Español', ogLocale: 'es_ES' },
  { code: 'fr', hreflang: 'fr', path: 'fr/', label: 'Français', ogLocale: 'fr_FR' },
  { code: 'de', hreflang: 'de', path: 'de/', label: 'Deutsch', ogLocale: 'de_DE' },
  { code: 'pt-br', hreflang: 'pt-BR', path: 'pt-br/', label: 'Português (Brasil)', ogLocale: 'pt_BR' },
];

export function url(path = '') {
  return config.basePath + path;
}

export function absoluteUrl(path = '') {
  return config.siteUrl + path;
}
