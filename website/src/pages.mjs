import { config, url } from './config.mjs';
import { page, breadcrumbLd } from './layout.mjs';
import { icon } from './icons.mjs';

export function renderPrivacy(t) {
  const body = `<section class="article-hero" aria-labelledby="page-title">
  <div class="hero-bg" aria-hidden="true"><div class="glow glow-a"></div><div class="grid-fade"></div></div>
  <div class="container">
    <nav class="breadcrumbs" aria-label="Breadcrumb"><ol><li><a href="${url('')}">Spark</a></li><li aria-current="page">Privacy</li></ol></nav>
    <h1 id="page-title">Privacy</h1>
    <p class="lead">Short version: this website does not track you, and Spark keeps your settings on your own PC.</p>
  </div>
</section>
<div class="container article-layout">
  <article class="prose">
    <h2>This website</h2>
    <ul>
      <li>No cookies, no analytics, no advertising and no third-party scripts.</li>
      <li>Fonts, images and audio samples are served from this site.</li>
      <li>The site is hosted on GitHub Pages. GitHub may log technical data such as IP addresses to run and secure the service, as described in the <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement" rel="noopener">GitHub Privacy Statement</a>.</li>
    </ul>
    <h2>The Spark app</h2>
    <ul>
      <li>Spark has no accounts and no sign-in.</li>
      <li>Your settings, presets and notice positions are stored locally on your PC.</li>
      <li>Spark reads League of Legends game events through Overwolf and talks to the League client running on your own PC for auto-accept and champ select features.</li>
      <li>To show champion names for favorites, Spark downloads the public champion list from Riot's Data Dragon service.</li>
      <li>Spark's fonts are bundled with the app, so it does not contact any font service.</li>
      <li>Overwolf, which provides the game events and the in-game overlay Spark uses, has its own privacy policy, available on the Overwolf website.</li>
    </ul>
    <h2>Contact</h2>
    <p>Questions about privacy: open an issue on <a href="${config.issuesUrl}" rel="noopener">GitHub</a>.</p>
    <p class="meta-line">Last updated ${config.updated}.</p>
  </article>
</div>`;
  return {
    path: 'privacy/index.html',
    html: page({
      t,
      path: 'privacy/',
      title: 'Privacy | Spark',
      description: 'How the Spark website and the Spark app for League of Legends handle your data: no tracking on the site, settings stored locally in the app.',
      body,
      jsonLd: [breadcrumbLd([{ name: 'Spark', path: '' }, { name: 'Privacy', path: 'privacy/' }])],
    }),
  };
}

export function renderNotFound(t) {
  const body = `<section class="not-found" aria-labelledby="page-title">
  <div>
    <h1 id="page-title">404</h1>
    <p class="lead">This lane is empty. The page you are looking for does not exist.</p>
    <div class="cta-row"><a class="btn btn-primary btn-lg" href="${url('')}">${icon('arrow')}<span>Back to Spark</span></a><a class="btn btn-ghost btn-lg" href="${url('guides/')}">${icon('book')}<span>Browse guides</span></a></div>
  </div>
</section>`;
  return {
    path: '404.html',
    html: page({ t, path: '404.html', title: 'Page not found | Spark', description: 'This page does not exist.', body, noindex: true }),
  };
}
