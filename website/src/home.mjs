import { config, languages, url } from './config.mjs';
import { esc, page, ctaButtons, softwareLd, websiteLd, homePath } from './layout.mjs';
import { icon, sparkMark, signalPath } from './icons.mjs';
import { phrases, sampleKeys, cannonWaveTimes, formatClock } from './data.mjs';

function heroMock(t) {
  const m = t.mock;
  return `<div class="hero-stage" data-sim>
  <div class="window mock-window">
    <div class="window-bar">
      <span class="window-title">${sparkMark(20, 'mw')}<span>${esc(m.window)}</span></span>
      <span class="chips"><span class="chip chip-ok"><span class="dot" aria-hidden="true"></span>${esc(m.inMatch)}</span><span class="chip chip-ally">${esc(m.side)}</span></span>
      <span class="window-controls" aria-hidden="true"><i></i><i></i><i></i></span>
    </div>
    <div class="window-body">
      <div class="game-clock"><span class="label">${esc(m.game)}</span><span class="time tabular" data-clock>14:02</span></div>
      <ul class="timer-list">
        <li class="timer-row" data-row="dragon" data-left="58">${icon('crown', 20)}<span class="name">${esc(m.dragon)}</span><span class="badge" data-badge hidden>${esc(m.soon)}</span><span class="time tabular" data-time>0:58</span></li>
        <li class="timer-row" data-row="cannon" data-left="23">${icon('wave', 20)}<span class="name">${esc(m.cannon)}</span><span class="badge" data-badge>${esc(m.soon)}</span><span class="time tabular" data-time>0:23</span></li>
        <li class="timer-row" data-row="baron" data-left="358">${icon('target', 20)}<span class="name">${esc(m.baron)}</span><span class="badge" data-badge hidden>${esc(m.soon)}</span><span class="time tabular" data-time>5:58</span></li>
        <li class="timer-row" data-row="gold">${icon('coin', 20)}<span class="name">${esc(m.gold)}</span><span class="time tabular">1,640 / 2,000</span></li>
      </ul>
      <div class="log">
        <p class="log-title">${esc(m.recent)}</p>
        <ol data-log>
          <li><span class="tabular">13:35</span>${esc(m.logCannon)}</li>
          <li><span class="tabular">12:51</span>${esc(m.logBlue)}</li>
          <li><span class="tabular">8:00</span>${esc(m.logGrubs)}</li>
        </ol>
      </div>
      <p class="window-foot"><kbd>Ctrl+F</kbd> ${esc(m.hotkey)}</p>
    </div>
  </div>
  <div class="notice-float" data-notice aria-hidden="true">${icon('crown', 18)}<span data-notice-text>${esc(m.noticeDragon)}</span></div>
  <div class="voice-float" aria-hidden="true">
    <span class="bars"><i></i><i></i><i></i><i></i><i></i></span>
    <span class="voice-text" data-voice-text>${esc(phrases[t.code].dragonOneMinute)}</span>
  </div>
  <script type="application/json" data-sim-strings>${JSON.stringify({
    soon: m.soon,
    up: m.up,
    noticeCannon: m.noticeCannon,
    noticeDragonUp: m.noticeDragonUp,
    noticeDragon: m.noticeDragon,
    logCannon: m.logCannon,
  }).replace(/</g, '\\u003c')}</script>
</div>`;
}

function stepVisual(t, key) {
  const v = t.features.visual;
  switch (key) {
    case 'objectives':
      return `<ul class="vis-list">${v.objectives.map(([n, time], i) => `<li class="${i < 2 ? 'is-soon' : ''}">${icon(i === 0 ? 'crown' : i === 1 ? 'eye' : 'target', 20)}<span>${esc(n)}</span><span class="tabular">${time}</span></li>`).join('')}</ul>`;
    case 'jungle':
      return `<ul class="vis-list">${v.jungleRows.map(([n, side], i) => `<li class="${i === 1 ? 'is-live' : ''}">${icon('leaf', 20)}<span>${esc(n)}<small>${esc(side)}</small></span><span class="state">${i === 1 ? icon('check', 16) + esc(v.alive) : esc(v.waiting)}</span></li>`).join('')}</ul>`;
    case 'waves': {
      const marks = cannonWaveTimes.filter(s => s <= 1200).map(s => `<i style="left:${(s / 1200 * 100).toFixed(2)}%" title="${formatClock(s)}"></i>`).join('');
      return `<div class="vis-waves"><p>${esc(v.wavesLabel)}</p><div class="wave-track" aria-hidden="true">${marks}</div><div class="wave-scale tabular" aria-hidden="true"><span>0:00</span><span>5:00</span><span>10:00</span><span>15:00</span><span>20:00</span></div><p class="pill-row"><span class="pill">${esc(v.stopAfter)}</span></p></div>`;
    }
    case 'gold':
      return `<div class="vis-gold"><p>${esc(v.goldLabel)}</p><div class="gauge" aria-hidden="true"><span style="width:100%"></span></div><p class="gold-value tabular">${icon('coin', 22)}2,000</p></div>`;
    case 'champ':
      return `<div class="vis-champ"><p class="turn">${icon('bell', 20)}${esc(v.champPick)}</p><p class="small">${esc(v.favorites)}</p><ol class="favs"><li class="is-hover">1</li><li>2</li><li>3</li><li>4</li><li>5</li></ol><p class="small">${esc(v.hovering)}</p></div>`;
    case 'notices':
      return `<div class="vis-notices"><div class="fake-screen" aria-hidden="true"><span class="n n1">${icon('crown', 16)}${esc(t.features.steps[5].callout)}</span><span class="n n2">${icon('wave', 16)}${esc(t.mock.noticeCannon)}</span><span class="hud hud-map"></span><span class="hud hud-bar"></span></div><p class="small">${esc(v.noticePosition)}</p></div>`;
    default:
      return '';
  }
}

function featuresSection(t) {
  const f = t.features;
  const steps = f.steps.map((s, i) => `<li class="step" data-step="${i}">
      <span class="step-num tabular">${String(i + 1).padStart(2, '0')}</span>
      <h3>${esc(s.title)}</h3>
      <p>${esc(s.text)}</p>
      <p class="callout-line">${icon('volume', 18)}<q>${esc(s.callout)}</q></p>
      <div class="step-visual-inline">${stepVisual(t, s.key)}</div>
    </li>`).join('');
  const panels = f.steps.map((s, i) => `<div class="panel${i === 0 ? ' is-active' : ''}" data-panel="${i}"><p class="panel-title">${esc(s.title)}</p>${stepVisual(t, s.key)}<p class="callout-line">${icon('volume', 18)}<q>${esc(s.callout)}</q></p></div>`).join('');
  return `<section class="section" id="features" aria-labelledby="features-title">
  <div class="container">
    <header class="section-head">
      <p class="eyebrow">${esc(f.eyebrow)}</p>
      <h2 id="features-title">${esc(f.title)}</h2>
      <p class="lead">${esc(f.lead)}</p>
    </header>
    <div class="steps-layout">
      <ol class="steps">${steps}</ol>
      <div class="steps-stage" aria-hidden="true"><div class="window stage-window">${panels}</div></div>
    </div>
  </div>
</section>`;
}

function tickerSection(t) {
  const items = languages.map(l => `<li lang="${l.hreflang}"><span class="tag">${l.code.toUpperCase()}</span>${esc(phrases[l.code].dragonOneMinute)}</li>`).join('');
  return `<section class="ticker" aria-label="${esc(t.ticker.label)}">
  <div class="ticker-track" data-ticker><ul>${items}</ul><ul aria-hidden="true">${items}</ul></div>
  <button class="ticker-toggle" type="button" data-ticker-toggle data-label-pause="${esc(t.ticker.pause)}" data-label-play="${esc(t.ticker.play)}" aria-label="${esc(t.ticker.pause)}">${icon('pause', 16)}</button>
</section>`;
}

function hearSection(t) {
  const h = t.hear;
  const tabs = languages.map(l => `<button type="button" class="lang-tab" data-voice-lang="${l.code}" aria-pressed="${l.code === t.code}" lang="${l.hreflang}">${esc(l.label)}</button>`).join('');
  const cards = sampleKeys.map(k => `<li><button type="button" class="sample" data-sample="${k}">
      <span class="sample-play">${icon('play', 18)}</span>
      <span class="sample-text"><span class="sample-label">${esc(h.labels[k])}</span><q data-phrase lang="${t.hreflang}">${esc(phrases[t.code][k])}</q></span>
      <span class="bars" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
    </button></li>`).join('');
  return `<section class="section" id="hear" aria-labelledby="hear-title">
  <div class="container">
    <header class="section-head">
      <p class="eyebrow">${esc(h.eyebrow)}</p>
      <h2 id="hear-title">${esc(h.title)}</h2>
      <p class="lead">${esc(h.lead)}</p>
    </header>
    <div class="hear-box" data-hear data-base="${url('assets/audio/')}" data-phrases="${esc(JSON.stringify(Object.fromEntries(languages.map(l => [l.code, phrases[l.code]]))))}">
      <div class="lang-tabs" role="group" aria-label="${esc(h.voice)}">${tabs}</div>
      <ul class="samples">${cards}</ul>
      <p class="note">${esc(h.note)}</p>
    </div>
  </div>
</section>`;
}

function bentoSection(t) {
  const b = t.bento;
  const items = b.items.map((it, i) => `<li class="bento-card bento-${i}"><span class="icon-tile">${icon(it.icon, 22)}</span><h3>${esc(it.title)}</h3><p>${esc(it.text)}</p></li>`).join('');
  return `<section class="section" aria-labelledby="bento-title">
  <div class="container">
    <header class="section-head">
      <p class="eyebrow">${esc(b.eyebrow)}</p>
      <h2 id="bento-title">${esc(b.title)}</h2>
    </header>
    <ul class="bento">${items}</ul>
  </div>
</section>`;
}

function howSection(t) {
  const h = t.how;
  const steps = h.steps.map((s, i) => `<li><span class="how-num">${i + 1}</span><h3>${esc(s.title)}</h3><p>${esc(s.text)}</p></li>`).join('');
  return `<section class="section" id="how" aria-labelledby="how-title">
  <div class="container">
    <header class="section-head">
      <p class="eyebrow">${esc(h.eyebrow)}</p>
      <h2 id="how-title">${esc(h.title)}</h2>
    </header>
    <ol class="how">${steps}</ol>
  </div>
</section>`;
}

function fairSection(t) {
  const f = t.fair;
  return `<section class="section" id="fair-play" aria-labelledby="fair-title">
  <div class="container">
    <header class="section-head">
      <p class="eyebrow">${esc(f.eyebrow)}</p>
      <h2 id="fair-title">${esc(f.title)}</h2>
      <p class="lead">${esc(f.lead)}</p>
    </header>
    <div class="fair-grid">
      <div class="fair-card fair-yes"><h3>${icon('check', 20)}${esc(f.does)}</h3><ul>${f.doesItems.map(i => `<li>${esc(i)}</li>`).join('')}</ul></div>
      <div class="fair-card fair-no"><h3>${icon('x', 20)}${esc(f.never)}</h3><ul>${f.neverItems.map(i => `<li>${esc(i)}</li>`).join('')}</ul></div>
    </div>
    <p class="center"><a class="text-link" href="${url('is-spark-safe/')}" hreflang="en">${esc(f.more)}${icon('arrow', 18)}</a></p>
  </div>
</section>`;
}

function faqSection(t) {
  const f = t.faq;
  const items = f.items.map(it => `<details class="faq-item"><summary><h3>${esc(it.q)}</h3>${icon('chevron', 20)}</summary><p>${esc(it.a)}</p></details>`).join('');
  return `<section class="section" id="faq" aria-labelledby="faq-title">
  <div class="container narrow">
    <header class="section-head">
      <p class="eyebrow">${esc(f.eyebrow)}</p>
      <h2 id="faq-title">${esc(f.title)}</h2>
    </header>
    <div class="faq">${items}</div>
  </div>
</section>`;
}

function finalSection(t) {
  return `<section class="section final" aria-labelledby="final-title">
  <div class="container final-inner">
    <div class="final-mark">${sparkMark(88, 'fn')}</div>
    <h2 id="final-title">${esc(t.final.title)}</h2>
    <p class="lead">${esc(config.storeUrl ? t.final.leadLive : t.final.lead)}</p>
    <div class="cta-row">${ctaButtons(t, { secondary: false, size: 'btn-lg' })}</div>
  </div>
</section>`;
}

export function renderHome(t) {
  const path = homePath(t);
  const alternates = languages.map(l => ({ code: l.code, hreflang: l.hreflang, path: l.path }));
  const titleWords = t.hero.title;
  const body = `<section class="hero" aria-labelledby="hero-title">
  <div class="hero-bg" aria-hidden="true">
    <div class="glow glow-a"></div><div class="glow glow-b"></div>
    <svg class="hero-signal" viewBox="0 0 64 64" preserveAspectRatio="none"><defs><linearGradient id="hs" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#FF5A4E"/><stop offset="1" stop-color="#FFC266"/></linearGradient></defs><path d="${signalPath}" pathLength="1"/></svg>
    <div class="grid-fade"></div>
  </div>
  <div class="container hero-inner">
    <p class="eyebrow-pill">${icon('sparkle', 16)}<span>${esc(t.hero.eyebrow)}</span></p>
    <h1 id="hero-title"><span class="hero-word">Spark</span><span class="hero-sub">${esc(titleWords)}</span></h1>
    <p class="hero-lead">${esc(t.hero.lead)}</p>
    <div class="cta-row">
      ${ctaButtons(t, { secondary: false, size: 'btn-lg' })}
      <button type="button" class="btn btn-ghost btn-lg" data-hero-play data-src="${url(`assets/audio/${t.code}/dragonOneMinute.mp3`)}" data-label-playing="${esc(t.hero.playing)}"><span class="btn-icon">${icon('play', 18)}</span><span>${esc(t.hero.play)}</span></button>
    </div>
    <p class="hero-meta">${esc(t.hero.works)}</p>
  </div>
  <div class="container">${heroMock(t)}</div>
</section>
${tickerSection(t)}
${featuresSection(t)}
${hearSection(t)}
${bentoSection(t)}
${howSection(t)}
${fairSection(t)}
${faqSection(t)}
${finalSection(t)}`;
  const faqLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: t.faq.items.map(it => ({ '@type': 'Question', name: it.q, acceptedAnswer: { '@type': 'Answer', text: it.a } })),
  };
  return {
    path: `${path}index.html`,
    html: page({
      t,
      path,
      title: t.meta.title,
      description: t.meta.description,
      body,
      alternates,
      jsonLd: [softwareLd(t), websiteLd(), faqLd],
    }),
  };
}
