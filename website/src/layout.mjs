import { config, languages, url, absoluteUrl } from './config.mjs';
import { icon, sparkMark } from './icons.mjs';

export function esc(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export const guideLinks = [
  { path: 'lol-voice-callouts/', title: 'Voice callouts for LoL' },
  { path: 'lol-objective-timers/', title: 'Objective timers' },
  { path: 'lol-jungle-timers/', title: 'Jungle camp alerts' },
  { path: 'lol-cannon-wave-timer/', title: 'Cannon wave timer' },
  { path: 'lol-champ-select-alert/', title: 'Champ select alert' },
  { path: 'lol-auto-accept/', title: 'Auto-accept queue' },
  { path: 'is-spark-safe/', title: 'Is Spark allowed?' },
];

export function homePath(t) {
  return languages.find(l => l.code === t.code).path;
}

export function ctaButtons(t, { secondary = true, size = '' } = {}) {
  const primary = config.storeUrl
    ? `<a class="btn btn-primary ${size}" href="${esc(config.storeUrl)}" rel="noopener">${icon('download')}<span>${esc(t.cta.store)}</span></a>`
    : `<a class="btn btn-primary ${size}" href="${config.repoUrl}" rel="noopener">${icon('github')}<span>${esc(t.cta.soon)}</span></a>`;
  const second = secondary
    ? `<a class="btn btn-ghost ${size}" href="${url(homePath(t))}#hear">${icon('volume')}<span>${esc(t.cta.hear)}</span></a>`
    : '';
  return `${primary}${second}`;
}

function languageMenu(t, alternates) {
  const items = languages.map(l => {
    const alt = alternates?.find(a => a.code === l.code);
    const target = alt ? alt.path : l.path;
    const current = l.code === t.code ? ' aria-current="true"' : '';
    return `<li><a href="${url(target)}" hreflang="${l.hreflang}" lang="${l.hreflang}"${current}>${esc(l.label)}</a></li>`;
  }).join('');
  return `<details class="lang-menu"><summary aria-label="${esc(t.nav.language)}">${icon('globe', 18)}<span>${t.code.toUpperCase()}</span></summary><ul>${items}</ul></details>`;
}

function header(t, alternates) {
  const home = url(homePath(t));
  const links = [
    [`${home}#features`, t.nav.features],
    [`${home}#hear`, t.nav.hear],
    [`${home}#fair-play`, t.nav.fairPlay],
    [url('guides/'), t.nav.guides],
    [`${home}#faq`, t.nav.faq],
  ].map(([href, label]) => `<li><a href="${href}">${esc(label)}</a></li>`).join('');
  return `<a class="skip-link" href="#main">${esc(t.nav.skip)}</a>
<header class="site-header">
  <div class="container header-inner">
    <a class="brand" href="${home}" aria-label="${esc(t.nav.home)}">${sparkMark(30, 'hd')}<span>Spark</span></a>
    <nav class="site-nav" id="site-nav" aria-label="${esc(t.nav.main)}"><ul>${links}</ul></nav>
    <div class="header-actions">
      ${languageMenu(t, alternates)}
      ${config.storeUrl
        ? `<a class="btn btn-primary btn-sm header-cta" href="${esc(config.storeUrl)}" rel="noopener">${icon('download', 18)}<span>${esc(t.cta.storeShort)}</span></a>`
        : `<a class="btn btn-primary btn-sm header-cta" href="${config.repoUrl}" rel="noopener">${icon('github', 18)}<span>${esc(t.cta.soonShort)}</span></a>`}
      <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="site-nav" aria-label="${esc(t.nav.menu)}">${icon('menu', 22)}</button>
    </div>
  </div>
  <div class="scroll-progress" aria-hidden="true"></div>
</header>`;
}

function footer(t) {
  const guides = guideLinks.map(g => `<li><a href="${url(g.path)}" hreflang="en">${esc(g.title)}</a></li>`).join('');
  const langs = languages.map(l => `<li><a href="${url(l.path)}" hreflang="${l.hreflang}" lang="${l.hreflang}">${esc(l.label)}</a></li>`).join('');
  return `<footer class="site-footer">
  <div class="container footer-grid">
    <div class="footer-brand">
      <a class="brand" href="${url(homePath(t))}">${sparkMark(30, 'ft')}<span>Spark</span></a>
      <p>${esc(t.footer.tagline)}</p>
      <a class="btn btn-ghost btn-sm" href="${config.issuesUrl}" rel="noopener">${icon('bell', 18)}<span>${esc(t.footer.feedback)}</span></a>
    </div>
    <nav aria-label="${esc(t.footer.guides)}"><h2>${esc(t.footer.guides)}</h2><ul>${guides}</ul></nav>
    <nav aria-label="${esc(t.footer.languages)}"><h2>${esc(t.footer.languages)}</h2><ul>${langs}</ul></nav>
    <nav aria-label="${esc(t.footer.project)}"><h2>${esc(t.footer.project)}</h2><ul>
      <li><a href="${config.repoUrl}" rel="noopener">${esc(t.footer.source)}</a></li>
      <li><a href="${config.issuesUrl}" rel="noopener">${esc(t.footer.issues)}</a></li>
      <li><a href="${config.repoUrl}/blob/development/LICENSE" rel="noopener">${esc(t.footer.license)}</a></li>
      <li><a href="${url('privacy/')}" hreflang="en">${esc(t.footer.privacy)}</a></li>
    </ul></nav>
  </div>
  <div class="container footer-legal">
    <p>${esc(t.footer.riot)}</p>
    <p>${esc(t.footer.overwolf)}</p>
  </div>
  <div class="footer-wordmark" aria-hidden="true">Spark</div>
</footer>`;
}

export function page({ t, path, title, description, body, alternates = null, jsonLd = [], ogType = 'website', noindex = false }) {
  const canonical = absoluteUrl(path);
  const hreflangs = alternates
    ? [...alternates.map(a => `<link rel="alternate" hreflang="${a.hreflang}" href="${absoluteUrl(a.path)}">`),
      `<link rel="alternate" hreflang="x-default" href="${absoluteUrl(alternates.find(a => a.code === 'en').path)}">`].join('\n  ')
    : '';
  const locale = languages.find(l => l.code === t.code).ogLocale;
  const ld = jsonLd.length ? `<script type="application/ld+json">${JSON.stringify(jsonLd.length === 1 ? jsonLd[0] : { '@context': 'https://schema.org', '@graph': jsonLd.map(({ '@context': _, ...rest }) => rest) }).replace(/</g, '\\u003c')}</script>` : '';
  return `<!DOCTYPE html>
<html lang="${t.hreflang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; media-src 'self' blob: data:; connect-src 'self'; manifest-src 'self'; object-src 'none'; frame-src 'none'; worker-src 'none'; base-uri 'self'; form-action 'none'; upgrade-insecure-requests">
  <meta name="referrer" content="strict-origin-when-cross-origin">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  ${noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${canonical}">`}
  ${hreflangs}
  <meta name="theme-color" content="${config.themeColor}">
  <meta name="color-scheme" content="dark">
  <link rel="icon" href="${url('assets/img/spark-mark.svg')}" type="image/svg+xml">
  <link rel="icon" href="${url('favicon.ico')}" sizes="32x32">
  <link rel="apple-touch-icon" href="${url('assets/img/apple-touch-icon.png')}">
  <link rel="manifest" href="${url('site.webmanifest')}">
  <link rel="preload" href="${url('assets/fonts/inter-latin-var.woff2')}" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="${url('assets/fonts/space-grotesk-latin-700.woff2')}" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="${url('assets/site.css')}?v=${config.updated}">
  <meta property="og:type" content="${ogType}">
  <meta property="og:site_name" content="Spark">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${canonical}">
  <meta property="og:image" content="${absoluteUrl('assets/img/og-image.png')}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${esc(t.ogAlt)}">
  <meta property="og:locale" content="${locale}">
  <meta name="twitter:card" content="summary_large_image">
  ${ld}
  <script src="${url('assets/site.js')}?v=${config.updated}" defer></script>
</head>
<body>
${header(t, alternates)}
<main id="main" tabindex="-1">
${body}
</main>
${footer(t)}
</body>
</html>
`;
}

export function breadcrumbLd(items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function softwareLd(t) {
  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'Spark',
    description: t.meta.description,
    applicationCategory: 'GameApplication',
    applicationSubCategory: 'Game companion app',
    operatingSystem: 'Windows 10, Windows 11',
    url: absoluteUrl(homePath(t)),
    image: absoluteUrl('assets/img/spark-icon-512.png'),
    inLanguage: ['en', 'it', 'es', 'fr', 'de', 'pt-BR'],
    license: 'https://www.apache.org/licenses/LICENSE-2.0',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
    sameAs: [config.repoUrl],
  };
}

export function websiteLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'Spark',
    url: config.siteUrl,
    inLanguage: languages.map(l => l.hreflang),
  };
}
