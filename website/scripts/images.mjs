import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const img = join(root, 'src/assets/img');
const fontData = async file => `data:font/woff2;base64,${(await readFile(join(root, 'src/assets/fonts', file))).toString('base64')}`;
const inter = await fontData('inter-latin-var.woff2');
const grotesk = await fontData('space-grotesk-latin-700.woff2');
const mark = await readFile(join(img, 'spark-mark.svg'), 'utf8');

const browser = await chromium.launch();
const page = await browser.newPage();

for (const [name, size, pad] of [['apple-touch-icon.png', 180, 0], ['spark-icon-192.png', 192, 0], ['spark-icon-512.png', 512, 0]]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0;background:#1B1B1E">${mark.replace('width="64" height="64"', `width="${size - pad * 2}" height="${size - pad * 2}" style="display:block;margin:${pad}px"`)}</body></html>`);
  await page.screenshot({ path: join(img, name), omitBackground: false });
}

const lines = [
  ['EN', 'Dragon spawns in one minute.'],
  ['IT', 'Il drago spawna tra un minuto.'],
  ['ES', 'El dragón spawnea en un minuto.'],
];

await page.setViewportSize({ width: 1200, height: 630 });
await page.setContent(`<html><head><style>
@font-face { font-family: 'Inter'; src: url('${inter}') format('woff2'); font-weight: 100 900; }
@font-face { font-family: 'Space Grotesk'; src: url('${grotesk}') format('woff2'); font-weight: 700; }
body { margin: 0; width: 1200px; height: 630px; background: #0e0e11; color: rgba(255,255,255,.92); font-family: Inter, sans-serif; overflow: hidden; position: relative; }
.glow { position: absolute; border-radius: 50%; filter: blur(90px); }
.a { width: 760px; height: 520px; left: -160px; top: -260px; background: radial-gradient(closest-side, rgba(255,90,78,.55), transparent); }
.b { width: 640px; height: 520px; right: -200px; bottom: -260px; background: radial-gradient(closest-side, rgba(255,194,102,.35), transparent); }
.grid { position: absolute; inset: 0; background-image: linear-gradient(rgba(255,255,255,.04) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.04) 1px, transparent 1px); background-size: 48px 48px; -webkit-mask-image: radial-gradient(ellipse 80% 70% at 30% 30%, #000 30%, transparent 80%); }
.wrap { position: absolute; inset: 72px; display: flex; flex-direction: column; }
.brand { display: flex; align-items: center; gap: 18px; font-family: 'Space Grotesk'; font-size: 40px; font-weight: 700; }
h1 { font-family: 'Space Grotesk'; font-weight: 700; font-size: 78px; line-height: 1.02; letter-spacing: -3px; margin: 44px 0 0; max-width: 760px; }
h1 span { background: linear-gradient(100deg, #ff5a4e, #ff8a50 45%, #ffc266); -webkit-background-clip: text; color: transparent; }
.lines { position: absolute; right: 0; bottom: 0; display: grid; gap: 12px; }
.line { display: flex; align-items: center; gap: 12px; padding: 14px 20px; border-radius: 14px; background: #1b1b1e; border: 1px solid #3a3a41; font-size: 22px; font-weight: 600; box-shadow: 0 20px 50px rgba(0,0,0,.6); }
.line b { font-size: 13px; letter-spacing: 1.5px; color: #ffc266; border: 1px solid #3a3a41; border-radius: 99px; padding: 3px 9px; }
.line:nth-child(2) { margin-left: -60px; }
.foot { margin-top: auto; font-size: 22px; color: rgba(255,255,255,.62); }
</style></head><body><div class="glow a"></div><div class="glow b"></div><div class="grid"></div>
<div class="wrap"><div class="brand">${mark.replace('width="64" height="64"', 'width="64" height="64"')}Spark</div>
<h1>Voice callouts for <span>League of Legends</span></h1>
<p class="foot">Objectives, jungle, cannon waves, champ select</p>
<div class="lines">${lines.map(([c, t]) => `<div class="line"><b>${c}</b>${t}</div>`).join('')}</div></div>
</body></html>`, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: join(img, 'og-image.png') });

await browser.close();
console.log('Images written to', img);
