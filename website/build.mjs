import { mkdir, rm, writeFile, cp, readdir, stat, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config, languages, absoluteUrl } from './src/config.mjs';
import { renderHome } from './src/home.mjs';
import { guides, renderGuide, renderGuidesIndex } from './src/guides.mjs';
import { renderPrivacy, renderNotFound } from './src/pages.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const out = join(root, 'dist');

const locales = {};
for (const lang of languages) {
  locales[lang.code] = (await import(`./src/locales/${lang.code}.mjs`)).default;
}
const en = locales.en;

const pages = [
  ...languages.map(l => renderHome(locales[l.code])),
  renderGuidesIndex(en),
  ...guides.map(g => renderGuide(en, g)),
  renderPrivacy(en),
  renderNotFound(en),
];

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
await cp(join(root, 'src/assets'), join(out, 'assets'), { recursive: true });
await cp(join(root, 'src/static'), out, { recursive: true });

for (const p of pages) {
  const file = join(out, p.path);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, p.html);
}

const indexable = pages
  .map(p => p.path)
  .filter(p => p.endsWith('index.html'))
  .map(p => p.replace(/index\.html$/, ''));

const homeAlternates = languages.map(l => `    <xhtml:link rel="alternate" hreflang="${l.hreflang}" href="${absoluteUrl(l.path)}"/>`).join('\n')
  + `\n    <xhtml:link rel="alternate" hreflang="x-default" href="${absoluteUrl('')}"/>`;
const homePaths = new Set(languages.map(l => l.path));
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${indexable.map(p => `  <url>
    <loc>${absoluteUrl(p)}</loc>
    <lastmod>${config.updated}</lastmod>${homePaths.has(p) ? `\n${homeAlternates}` : ''}
  </url>`).join('\n')}
</urlset>
`;
await writeFile(join(out, 'sitemap.xml'), sitemap);
await writeFile(join(out, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${absoluteUrl('sitemap.xml')}\n`);
await writeFile(join(out, 'site.webmanifest'), JSON.stringify({
  name: 'Spark',
  short_name: 'Spark',
  start_url: config.basePath,
  display: 'browser',
  background_color: config.themeColor,
  theme_color: config.themeColor,
  icons: [
    { src: `${config.basePath}assets/img/spark-icon-192.png`, sizes: '192x192', type: 'image/png' },
    { src: `${config.basePath}assets/img/spark-icon-512.png`, sizes: '512x512', type: 'image/png' },
  ],
}, null, 2));

async function walk(dir) {
  const files = [];
  for (const entry of await readdir(dir)) {
    const full = join(dir, entry);
    if ((await stat(full)).isDirectory()) {
      files.push(...await walk(full));
    } else {
      files.push(full);
    }
  }
  return files;
}

const errors = [];
const titles = new Map();
const descriptions = new Map();
for (const file of (await walk(out)).filter(f => f.endsWith('.html'))) {
  const html = await readFile(file, 'utf8');
  const rel = relative(out, file);
  const title = html.match(/<title>([^<]*)<\/title>/)?.[1]?.replace(/&(#39|amp|quot|lt|gt);/g, 'x');
  const description = html.match(/<meta name="description" content="([^"]*)"/)?.[1]?.replace(/&(#39|amp|quot|lt|gt);/g, 'x');
  if (!title || title.length > 75) {
    errors.push(`${rel}: title missing or longer than 75 characters (${title?.length})`);
  }
  if (!html.includes('noindex') && (!description || description.length < 70 || description.length > 170)) {
    errors.push(`${rel}: description should be 70 to 170 characters (${description?.length})`);
  }
  if (titles.has(title)) {
    errors.push(`${rel}: duplicate title with ${titles.get(title)}`);
  }
  if (descriptions.has(description)) {
    errors.push(`${rel}: duplicate description with ${descriptions.get(description)}`);
  }
  titles.set(title, rel);
  descriptions.set(description, rel);
  if ((html.match(/<h1[\s>]/g) ?? []).length !== 1) {
    errors.push(`${rel}: expected exactly one h1`);
  }
  for (const match of html.matchAll(/(?:href|src|data-src|data-single-sample)="([^"]+)"/g)) {
    const target = match[1];
    if (!target.startsWith(config.basePath) || target.startsWith('//')) {
      continue;
    }
    const clean = decodeURI(target.slice(config.basePath.length).split(/[?#]/)[0]);
    const candidate = join(out, clean);
    const exists = clean === '' || clean.endsWith('/')
      ? existsSync(join(candidate, 'index.html'))
      : existsSync(candidate);
    if (!exists) {
      errors.push(`${rel}: broken link ${target}`);
    }
  }
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
  for (const id of new Set(ids.filter((id, i) => ids.indexOf(id) !== i))) {
    errors.push(`${rel}: duplicate id ${id}`);
  }
  const selfUrl = config.basePath + rel.replace(/index\.html$/, '');
  for (const match of html.matchAll(/href="([^"#]*)#([\w-]+)"/g)) {
    if (match[1] === selfUrl && !ids.includes(match[2])) {
      errors.push(`${rel}: missing anchor #${match[2]}`);
    }
  }
}

for (const lang of languages) {
  for (const key of Object.keys(en.hear.labels)) {
    if (!existsSync(join(out, 'assets/audio', lang.code, `${key}.mp3`))) {
      errors.push(`missing audio ${lang.code}/${key}.mp3`);
    }
  }
}

if (errors.length) {
  console.error([...new Set(errors)].join('\n'));
  process.exit(1);
}

console.log(`Built ${pages.length} pages into ${relative(process.cwd(), out) || '.'} for ${config.siteUrl}`);
