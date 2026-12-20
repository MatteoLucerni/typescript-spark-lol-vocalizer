import { config, url } from './config.mjs';
import { esc, page, ctaButtons, guideLinks, breadcrumbLd } from './layout.mjs';
import { icon, sparkMark } from './icons.mjs';
import { allCalloutsEn, objectives, cannonWaveTimes, formatClock, phrases } from './data.mjs';

function table(head, rows, caption = '') {
  const thead = `<thead><tr>${head.map(h => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead>`;
  const tbody = `<tbody>${rows.map(r => `<tr><th scope="row">${esc(r[0])}</th>${r.slice(1).map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody>`;
  return `<div class="table-wrap" tabindex="0" role="region" aria-label="${esc(caption || head.join(', '))}"><table>${caption ? `<caption>${esc(caption)}</caption>` : ''}${thead}${tbody}</table></div>`;
}

const checked = `Checked against patch ${config.patch}, December 2026. Riot changes timers between seasons: Spark follows the game events, so its callouts stay right when numbers move.`;

const cannonByPhase = [
  ['Laning phase', '1:30 to 13:30', 'Every 3rd wave', cannonWaveTimes.filter(t => t <= 810).length],
  ['Mid game', '14:25 to 24:25', 'Every 2nd wave', cannonWaveTimes.filter(t => t > 810 && t <= 1465).length],
  ['Late game', 'From 25:15', 'Every wave', '-'],
];

export const guides = [
  {
    path: 'lol-voice-callouts/',
    sample: 'dragonOneMinute',
    title: 'League of Legends voice callouts: an audio assistant for map awareness',
    h1: 'Voice callouts for <em>League of Legends</em>',
    description: 'Spark speaks short callouts for Dragon, Baron, Voidgrubs, buffs, Scuttle, cannon waves, gold and champ select in LoL. See every callout and when it plays.',
    lead: 'A voice assistant for League of Legends that says what is happening on the map in one short line, so you never have to glance at a timer in the middle of a trade.',
    body: () => `
<h2>What a voice callout is</h2>
<p>A callout is a short spoken line that tells you about something you would otherwise have to look for: a spawn, a kill on an objective, a buff that is back, a cannon wave coming to your lane. Spark plays these lines through its own audio channel while you play, so your eyes stay on your lane, your camera and your hands.</p>
<p>Every line follows the same rule: <strong>one short phrase, most important word first</strong>. "Dragon spawns in one minute", not a sentence you have to wait for. After a few games you stop listening to the words and just react to the sound of them, the way you react to a ping.</p>
<h2>Every callout Spark can play</h2>
<p>You choose which of these you hear. The presets switch groups on and off for you, and you can change any single line.</p>
${table(['Callout', 'Group', 'When it plays'], allCalloutsEn.map(c => [`"${c.text}"`, c.group, c.when]), 'English voice lines. Every line also exists in Italian, Spanish, French, German and Brazilian Portuguese.')}
<h2>Presets: Lane, Jungle, Everything</h2>
<p>Too many alerts and you start to ignore all of them. Pick the preset for your role and add more if you want:</p>
<ul>
  <li><strong>Lane</strong>: objectives, cannon waves, gold, key deaths, turrets in your lane, the gank window, CS checks and your ultimate.</li>
  <li><strong>Jungle</strong>: camps, Scuttles, objectives, gold, the enemy jungler's death and respawn, turrets and your ultimate.</li>
  <li><strong>Everything</strong>: every callout on, for full awareness or for learning the map timings.</li>
</ul>
<h2>Callouts for laners</h2>
<p>Laners get calls for the things that change a lane but are easy to miss while you last-hit: the enemy jungler or your lane opponent dying, your own jungler dying, a turret or inhibitor falling, the usual first gank window, a CS check against your own target and your ultimate coming back. They only use what the game already shows you, such as the kill feed, the scoreboard and your own stats. Spark never tracks enemy cooldowns, never tells you about enemy power spikes and never tells you what to do.</p>
<p>Spark reads your role from the game. If you end up in a different lane, pick your real role in the Live Timers window: the lane opponent, your lane's turrets and the gank window follow your choice until the match ends.</p>
<p>You can also save your own mix as a preset, and every change applies at once, in game too. To switch preset mid-match, pick it at the top of the Callouts card in the Live Timers window, with a click or the arrow keys.</p>
<h2>Callouts that wait for the fight to end</h2>
<p>A cannon wave call is useful in lane and noise in a teamfight. While you are dealing damage to champions or getting kills and assists, Spark holds the minor calls (waves, buffs, Scuttle, gold) and plays them when the fight is over. Objective calls always play right away. A held call never waits longer than 25 seconds. If several camps came back during the fight, Spark says it in one summary and shows each camp on screen.</p>
<h2>Voice, on-screen text or both</h2>
<p>Some players stream with music, some play with the sound low. Spark can speak, show a short click-through notice on screen, or do both. The notice sits where you put it, and Spark blocks the spots over the minimap, the ability bar and the scoreboard.</p>
<h2>Six voice languages</h2>
<p>Every callout is recorded in English, Italian, Spanish, French, German and Brazilian Portuguese, written with the words players use in that language ("spawnato", "pop", "nasceu"). The voice language is separate from the interface language, so you can read the app in one language and hear another.</p>
<div class="callout-box"><p>${icon('mic', 18)} Spark only plays audio for you. It does not use your microphone and does not send anything to your team.</p></div>`,
    faq: [
      { q: 'Can I change the volume of the callouts only?', a: 'Yes. Callout volume is separate from game and system volume, and there is a preview button to set it before you queue.' },
      { q: 'Can I mute Spark during a game?', a: 'Yes. Turn on hotkeys in the Hotkeys page, then Ctrl+Shift+M mutes or unmutes every callout. You can rebind it. You can also click the in-game box to mute.' },
    ],
  },
  {
    path: 'lol-objective-timers/',
    sample: 'baronSpawn',
    title: 'LoL objective timers: Dragon, Baron, Voidgrubs and Herald spawn times',
    h1: 'League of Legends <em>objective timers</em>',
    description: 'Spawn and respawn times for Dragon, Elder Dragon, Voidgrubs, Rift Herald and Baron Nashor in League of Legends, plus how Spark warns you a minute before they spawn.',
    lead: 'When each neutral objective spawns and respawns on Summoner\'s Rift, and how to hear it coming instead of tracking it yourself.',
    body: () => `
<h2>Objective spawn and respawn times</h2>
${table(['Objective', 'First spawn', 'Respawn', 'Spark callout'], objectives.map(o => [o.name, o.first, o.respawn, o.spark]), checked)}
<h2>Dragon timer</h2>
<p>The first elemental drake spawns at <strong>5:00</strong> and the next one <strong>five minutes</strong> after the previous one is taken. Once a team takes its fourth drake and claims the Dragon Soul, the pit switches to the <strong>Elder Dragon</strong>, which respawns <strong>six minutes</strong> after each kill.</p>
<p>Spark counts this for you. It says "Dragon spawns in one minute" sixty seconds before the next drake or Elder, "Dragon is up" on spawn, and "Dragon has been taken" when either team kills it, then starts the next timer from the real kill time. It also knows when the next spawn is the Elder.</p>
<h2>Baron Nashor timer</h2>
<p>Baron Nashor spawns at <strong>20:00</strong> and respawns <strong>six minutes</strong> after it is taken. Spark gives a one minute warning, a spawn call and a taken call, just like for Dragon. Those sixty seconds are the time you need to shove a wave, reset and group.</p>
<h2>Voidgrubs and Rift Herald</h2>
<p>The Voidgrubs spawn once at <strong>8:00</strong> in the top side pit, and the Rift Herald once at <strong>15:00</strong>. Spark calls each of them when they spawn, so top side fights do not start without you knowing.</p>
<h2>Why a timer you hear beats a timer you read</h2>
<p>Every second you look at the scoreboard or a timer is a second you are not looking at your lane. A spoken warning arrives while you are farming, and gives you the full minute to set up vision and move. Spark also shows the same timers in its Live Timers window, sorted by what comes next, if you want to check at a glance. Turn on hotkeys in the app and press Ctrl+F to show or hide it.</p>`,
    faq: [
      { q: 'Does Spark show a timer for enemy abilities or summoner spells?', a: 'No. Riot does not allow apps to track enemy cooldowns, and Spark never will. It only times neutral objectives and your own side of the map.' },
      { q: 'What if the times change in a new patch?', a: 'Spark restarts each respawn timer from the real kill event reported by the game, and calls the spawn when the game reports it. The fixed first spawn times are updated with the app when Riot changes them.' },
    ],
  },
  {
    path: 'lol-jungle-timers/',
    sample: 'redSpawn',
    title: 'LoL jungle timers: hear when your Red Buff, Blue Buff and Scuttle are back',
    h1: 'Jungle timers you <em>hear</em>, not track',
    description: 'Stop counting buff respawns. Spark tells you when your Red Buff, Blue Buff and both Scuttle Crabs spawn in League of Legends, based on the real spawn.',
    lead: 'Buff and Scuttle timing decides early ganks, invades and river fights. Spark calls them out the moment they spawn, so you can path around them without writing anything down.',
    body: () => `
<h2>What Spark calls out in the jungle</h2>
${table(['Camp', 'Callout', 'Default'], [
      ['Red Buff (your side)', '"Your red buff is up."', 'On'],
      ['Blue Buff (your side)', '"Your blue buff is up."', 'On'],
      ['Scuttle Crab, bottom river', '"Bot scuttle is up."', 'On'],
      ['Scuttle Crab, top river', '"Top scuttle is up."', 'On'],
      ['Both Scuttle Crabs together', '"Both scuttles are up."', 'On'],
      ['Red and Blue Buff together', '"Your red and blue buffs are up."', 'On'],
    ], 'Callouts play when the camp is reported alive by the game.')}
<h2>Based on the real spawn, not a guess</h2>
<p>Many jungle timer tools start a countdown when you think a camp died. Spark does something simpler: it listens to the game's own camp state and speaks when a camp turns alive. That means no early call because a timer drifted, and no missed call because you forgot to start one. It also means Spark keeps working when Riot changes respawn times between patches.</p>
<h2>Who it helps</h2>
<ul>
  <li><strong>Junglers</strong>: plan the next clear and your back timing around buffs coming up.</li>
  <li><strong>Mid laners</strong>: know when your Blue Buff is back so your jungler can give it to you.</li>
  <li><strong>Bot and support</strong>: Scuttle calls tell you when river fights are about to happen near your lane.</li>
</ul>
<h2>Pair it with objective calls</h2>
<p>Jungle calls are most useful together with <a href="${url('lol-objective-timers/')}">objective timers</a>: "Your blue buff is up" followed by "Dragon spawns in one minute" is a full plan for the next sixty seconds.</p>
<p>During fights these calls wait until the fight is over, so they never talk over an objective call.</p>`,
    faq: [
      { q: 'Can Spark track enemy jungle camps?', a: 'Spark focuses on your own camps and on Scuttle Crabs. Riot reviews camp tracking rules over time, and Spark will follow them.' },
    ],
  },
  {
    path: 'lol-cannon-wave-timer/',
    sample: 'cannonWave',
    title: 'LoL cannon wave timer: every cannon minion spawn time (patch 26)',
    h1: 'Cannon wave <em>timer</em> for League of Legends',
    description: 'Cannon minion spawn times in LoL patch 26: every 3rd wave until 14:00, every 2nd until 25:00, then every wave. Full list of times and an audio alert.',
    lead: 'Cannon waves are the best moments to crash a wave, take a turret plate or reset without losing gold. Here is when they come, and how to hear each one.',
    body: () => {
      const firstTwenty = cannonWaveTimes.filter(t => t <= 1500);
      return `
<h2>The cannon minion rule</h2>
${table(['Phase', 'Game time', 'Cannon minion', 'Cannon waves'], cannonByPhase.map(r => r.map(String)), checked)}
<p>The first wave with a cannon minion reaches the map at <strong>1:30</strong>. In the laning phase every third wave has one; from about 14 minutes it is every second wave; after 25 minutes every wave brings a cannon.</p>
<h2>Every cannon wave spawn time, first 25 minutes</h2>
<p>These are the times Spark uses for its cannon wave callout.</p>
<ul class="wave-grid tabular">${firstTwenty.map(t => `<li>${formatClock(t)}</li>`).join('')}</ul>
<h2>Why cannon timing matters</h2>
<ul>
  <li><strong>Backing</strong>: shove the cannon wave into the turret and back, and you lose the least gold and XP.</li>
  <li><strong>Turret plates</strong>: a cannon wave tanks turret shots longer, which gives you time to hit plates.</li>
  <li><strong>Roaming</strong>: crash a cannon wave and your laner has to stay to catch it, which buys you time to move.</li>
  <li><strong>Freezing and slow pushes</strong>: knowing when the next cannon comes tells you when a slow push will crash.</li>
</ul>
<h2>Hear every cannon wave with Spark</h2>
<p>Spark says "Cannon wave incoming" each time a wave with a cannon minion spawns. Most players only need it in lane, so you choose the minute when it stops (20 minutes by default, from 1 to 60). During a fight, the call waits until the fight ends.</p>`;
    },
    faq: [
      { q: 'Is the cannon wave callout on by default?', a: 'Yes, and it stops after 20 minutes. You can change the stop minute or turn it off.' },
    ],
  },
  {
    path: 'lol-champ-select-alert/',
    sample: 'pickTurn',
    title: 'LoL champ select alert: a sound when it is your turn to pick or ban',
    h1: 'Never miss your <em>pick or ban</em> again',
    description: 'Tabbed out in champ select? Spark says "Your turn to ban" or "Your turn to pick" when your turn starts in LoL, and can hover your favorite champion.',
    lead: 'Alt-tabbed to check a build, a matchup or a message, and the timer ran out? Spark tells you out loud the moment your turn starts.',
    body: () => `
<h2>A voice alert for your turn</h2>
<p>When your ban or pick phase starts in champ select, Spark says <strong>"Your turn to ban"</strong> or <strong>"Your turn to pick"</strong>. Each action is announced once, and it works while the League client is in the background. The alert is on by default and uses the same volume and mute settings as every other callout.</p>
<h2>Hover your favorite champion</h2>
<p>You can set up to five favorite picks and five favorite bans, in order. To change the order, drag a champion to a new spot or use its up and down arrows. When your turn starts, Spark hovers the first favorite that is still available: not banned, not picked by someone else, and one you own. It never locks in for you, and it does nothing if you are already hovering a champion. This option is off by default.</p>
<div class="callout-box"><p>${icon('shield', 18)} The final decision is always yours. Spark highlights a choice, it does not make it.</p></div>
<h2>Plus auto-accept</h2>
<p>Pair it with <a href="${url('lol-auto-accept/')}">auto-accept</a> and you can leave your desk while in queue: Spark accepts the match and tells you when it is your turn.</p>`,
    faq: [],
  },
  {
    path: 'lol-auto-accept/',
    sample: null,
    title: 'LoL auto-accept: accept the League queue pop automatically',
    h1: 'Auto-accept the <em>League queue</em>',
    description: 'Spark can accept the League of Legends ready check for you after a delay you choose, so you never lose a queue while you are away from your desk.',
    lead: 'Queue times in ranked can be long. Auto-accept means you can grab a drink without losing your spot.',
    body: () => `
<h2>How it works</h2>
<p>When the ready check pops in the League client, Spark presses Accept for you after a delay you set, from 0 to 10 seconds. That delay gives you time to decline yourself if you are at your desk and change your mind. Auto-accept runs in the background, so it works whatever Spark window is open.</p>
<h2>Set it up</h2>
<ol>
  <li>Open Spark and go to Home.</li>
  <li>Find <strong>Toilet Mode: auto-accept match</strong> and switch it on. It is off by default.</li>
  <li>Pick the delay. Switch it off again whenever you prefer to accept yourself.</li>
</ol>
<h2>Good to know</h2>
<ul>
  <li>Auto-accept only accepts. It never declines, dodges or picks for you.</li>
  <li>It talks to the League client running on your own PC. Riot does not officially support that client interface, so you can switch the feature off at any time.</li>
  <li>Combine it with the <a href="${url('lol-champ-select-alert/')}">champ select turn alert</a> so you hear when your pick starts.</li>
</ul>`,
    faq: [
      { q: 'Is auto-accept on by default?', a: 'No. It is the Toilet Mode switch on the Home page of Spark, and you can turn it on there.' },
    ],
  },
  {
    path: 'is-spark-safe/',
    sample: null,
    title: 'Is Spark allowed in League of Legends? Fair play and Riot\'s rules',
    h1: 'Is Spark <em>allowed</em> in League of Legends?',
    description: 'How Spark follows Riot\'s third-party app policy for League of Legends: no enemy cooldown tracking, no orders, only Overwolf game events. What Spark does and never does.',
    lead: 'Spark is built to give you awareness of what is already visible in your game, not to play for you. Here is exactly where the line is.',
    body: () => `
<h2>How Spark gets its information</h2>
<p>Spark uses the game events Overwolf provides for League of Legends: the game clock, objective kills, jungle camp states, your gold and your own champion's combat. It does not read game memory and does not change game files. The only thing it shows inside the game is the small Spark box with its notices, drawn through Overwolf's official overlay.</p>
<h2>What Riot does not allow, and Spark does not do</h2>
<ul>
  <li><strong>Enemy cooldown tracking</strong>: Spark never tracks enemy ability, ultimate or summoner spell cooldowns.</li>
  <li><strong>Telling you what to do</strong>: callouts state facts like "Dragon is up". They never give orders like "go gank top".</li>
  <li><strong>Power spike alerts</strong>: Spark does not announce when an enemy hits level 6 or finishes an item.</li>
  <li><strong>Automation of gameplay</strong>: Spark never moves, casts or buys for you.</li>
</ul>
<h2>Features that touch the League client</h2>
<p>Two optional features talk to the League client on your own PC: <a href="${url('lol-auto-accept/')}">auto-accept</a> and the favorite champion hover in <a href="${url('lol-champ-select-alert/')}">champ select</a>. The hover only highlights a champion and leaves the lock-in to you. Both are off by default. Riot does not officially support that client interface, so both can be turned off at any time.</p>
<h2>An honest answer</h2>
<p>No third-party app can promise anything on Riot's behalf, and Spark is not endorsed by Riot Games. What Spark can promise is to stay inside the published rules, follow them when they change, and keep its source code public so anyone can check what it does.</p>
<p class="meta-line">Source code: <a href="${config.repoUrl}" rel="noopener">github.com/MatteoLucerni/typescript-spark-lol-vocalizer</a></p>`,
    faq: [],
  },
];

function aside(g) {
  const sample = g.sample
    ? `<button type="button" class="sample" data-single-sample="${url(`assets/audio/en/${g.sample}.mp3`)}"><span class="sample-play">${icon('play', 18)}</span><span class="sample-text"><span class="sample-label">Hear it</span><q>${esc(phrases.en[g.sample])}</q></span><span class="bars" aria-hidden="true"><i></i><i></i><i></i><i></i></span></button>`
    : '';
  const related = guideLinks.map(l => `<li><a href="${url(l.path)}"${l.path === g.path ? ' aria-current="page"' : ''}>${esc(l.title)}${icon('chevron', 16)}</a></li>`).join('');
  return `<aside class="aside" aria-label="Spark">
  <div class="aside-card">
    ${sparkMark(40, `as-${g.path.replace(/\W/g, '')}`)}
    <h2>Spark</h2>
    <p>Free voice callouts for League of Legends. Keep your eyes on your lane and your map awareness.</p>
    ${sample}
    ${config.storeUrl
      ? `<a class="btn btn-primary" href="${esc(config.storeUrl)}" rel="noopener">${icon('download')}<span>Download Spark</span></a>`
      : `<a class="btn btn-primary" href="${config.repoUrl}" rel="noopener">${icon('github')}<span>Follow on GitHub</span></a>`}
  </div>
  <nav class="related" aria-label="More guides"><h2>More guides</h2><ul>${related}</ul></nav>
</aside>`;
}

export function renderGuide(t, g) {
  const plainH1 = g.h1.replace(/<[^>]+>/g, '');
  const faqHtml = g.faq?.length
    ? `<h2>Questions</h2><div class="faq">${g.faq.map(f => `<details class="faq-item"><summary><h3>${esc(f.q)}</h3>${icon('chevron', 20)}</summary><p>${esc(f.a)}</p></details>`).join('')}</div>`
    : '';
  const body = `<section class="article-hero" aria-labelledby="page-title">
  <div class="hero-bg" aria-hidden="true"><div class="glow glow-a"></div><div class="grid-fade"></div></div>
  <div class="container">
    <nav class="breadcrumbs" aria-label="Breadcrumb"><ol><li><a href="${url('')}">Spark</a></li><li><a href="${url('guides/')}">Guides</a></li><li aria-current="page">${esc(plainH1)}</li></ol></nav>
    <h1 id="page-title">${g.h1}</h1>
    <p class="lead">${esc(g.lead)}</p>
    <div class="cta-row" style="justify-content:flex-start">${ctaButtons(t)}</div>
  </div>
</section>
<div class="container article-layout">
  <article class="prose">
    ${g.body()}
    ${faqHtml}
    <p class="meta-line">Last updated ${config.updated}.</p>
  </article>
  ${aside(g)}
</div>`;
  const article = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: g.title,
    description: g.description,
    dateModified: config.updated,
    inLanguage: 'en',
    mainEntityOfPage: `${config.siteUrl}${g.path}`,
    image: `${config.siteUrl}assets/img/og-image.png`,
    author: { '@type': 'Organization', name: 'Spark' },
    publisher: { '@type': 'Organization', name: 'Spark', logo: { '@type': 'ImageObject', url: `${config.siteUrl}assets/img/spark-icon-512.png` } },
  };
  return {
    path: `${g.path}index.html`,
    html: page({
      t,
      path: g.path,
      title: g.title,
      description: g.description,
      body,
      ogType: 'article',
      jsonLd: [article, breadcrumbLd([{ name: 'Spark', path: '' }, { name: 'Guides', path: 'guides/' }, { name: plainH1, path: g.path }])],
    }),
  };
}

export function renderGuidesIndex(t) {
  const cards = guides.map(g => `<li><a class="guide-card" href="${url(g.path)}"><h2>${g.h1.replace(/<[^>]+>/g, '')}</h2><p>${esc(g.description)}</p><span class="text-link">Read the guide${icon('arrow', 18)}</span></a></li>`).join('');
  const body = `<section class="article-hero" aria-labelledby="page-title">
  <div class="hero-bg" aria-hidden="true"><div class="glow glow-a"></div><div class="grid-fade"></div></div>
  <div class="container">
    <nav class="breadcrumbs" aria-label="Breadcrumb"><ol><li><a href="${url('')}">Spark</a></li><li aria-current="page">Guides</li></ol></nav>
    <h1 id="page-title">Guides for <em>map awareness</em></h1>
    <p class="lead">Objective timers, jungle timings, cannon waves and the features that let you hear them instead of tracking them.</p>
  </div>
</section>
<div class="container"><ul class="guide-grid">${cards}</ul></div>`;
  return {
    path: 'guides/index.html',
    html: page({
      t,
      path: 'guides/',
      title: 'League of Legends timers and map awareness guides | Spark',
      description: 'Guides to League of Legends objective timers, jungle buff and Scuttle timings, cannon wave times, champ select alerts and auto-accept, with voice callouts from Spark.',
      body,
      jsonLd: [breadcrumbLd([{ name: 'Spark', path: '' }, { name: 'Guides', path: 'guides/' }])],
    }),
  };
}
