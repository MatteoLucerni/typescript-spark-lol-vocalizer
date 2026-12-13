(() => {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  const fallback = new Audio();
  const buffers = new Map();
  const bytes = new Map();
  let ctx = null;
  let warm = null;
  let source = null;
  let activeButton = null;
  let request = 0;

  function context() {
    if (!ctx) {
      ctx = new AudioCtx({ latencyHint: 'interactive' });
    }
    return ctx;
  }

  function prefetch(src) {
    if (!bytes.has(src)) {
      bytes.set(src, fetch(src).then(r => {
        if (!r.ok) {
          throw new Error(String(r.status));
        }
        return r.arrayBuffer();
      }));
      bytes.get(src).catch(() => bytes.delete(src));
    }
    return bytes.get(src);
  }

  function decode(src) {
    if (!buffers.has(src)) {
      buffers.set(src, prefetch(src).then(data => context().decodeAudioData(data.slice(0))));
      buffers.get(src).catch(() => buffers.delete(src));
    }
    return buffers.get(src);
  }

  function warmUp() {
    if (!warm) {
      const c = context();
      warm = c.resume().then(() => {
        const silence = c.createBufferSource();
        silence.buffer = c.createBuffer(1, Math.round(c.sampleRate * 0.3), c.sampleRate);
        silence.connect(c.destination);
        silence.start();
        return new Promise(resolve => window.setTimeout(resolve, 300));
      });
      warm.catch(() => {
        warm = null;
      });
    }
    return warm;
  }

  function setState(button, state) {
    button.classList.toggle('is-loading', state === 'loading');
    button.classList.toggle('is-playing', state === 'playing');
    if (state) {
      button.setAttribute('aria-pressed', 'true');
    } else {
      button.removeAttribute('aria-pressed');
    }
    button.setAttribute('aria-busy', String(state === 'loading'));
    document.querySelectorAll('.voice-float').forEach(v => v.classList.toggle('is-speaking', state === 'playing'));
  }

  function stopActive() {
    request += 1;
    if (source) {
      source.onended = null;
      try {
        source.stop();
      } catch (error) {
        source = null;
      }
      source = null;
    }
    fallback.pause();
    if (activeButton) {
      setState(activeButton, null);
      activeButton = null;
    }
  }

  async function play(src, button) {
    if (activeButton === button) {
      stopActive();
      return;
    }
    stopActive();
    const id = request;
    activeButton = button;
    setState(button, 'loading');
    if (!AudioCtx) {
      fallback.src = src;
      fallback.onended = stopActive;
      fallback.play().then(() => setState(button, 'playing')).catch(stopActive);
      return;
    }
    try {
      const [buffer] = await Promise.all([decode(src), warmUp()]);
      if (id !== request) {
        return;
      }
      const c = context();
      source = c.createBufferSource();
      source.buffer = buffer;
      source.connect(c.destination);
      source.onended = () => {
        if (id === request) {
          stopActive();
        }
      };
      source.start(c.currentTime + 0.05);
      setState(button, 'playing');
    } catch (error) {
      if (id === request) {
        stopActive();
      }
    }
  }

  function bindPlay(button, srcOf) {
    const warmSoon = () => prefetch(srcOf());
    button.addEventListener('pointerenter', warmSoon);
    button.addEventListener('focus', warmSoon);
    button.addEventListener('touchstart', warmSoon, { passive: true });
    button.addEventListener('click', () => play(srcOf(), button));
  }

  function setupNav() {
    const toggle = document.querySelector('.nav-toggle');
    const nav = document.getElementById('site-nav');
    if (!toggle || !nav) {
      return;
    }
    const close = () => {
      nav.classList.remove('is-open');
      toggle.setAttribute('aria-expanded', 'false');
    };
    toggle.addEventListener('click', () => {
      const open = nav.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', String(open));
    });
    nav.addEventListener('click', event => {
      if (event.target.closest('a')) {
        close();
      }
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        close();
        document.querySelectorAll('.lang-menu[open]').forEach(d => d.removeAttribute('open'));
      }
    });
    document.addEventListener('click', event => {
      document.querySelectorAll('.lang-menu[open]').forEach(d => {
        if (!d.contains(event.target)) {
          d.removeAttribute('open');
        }
      });
    });
  }

  function setupHeroPlay() {
    const button = document.querySelector('[data-hero-play]');
    if (button) {
      bindPlay(button, () => button.dataset.src);
    }
  }

  function setupHear() {
    document.querySelectorAll('[data-hear]').forEach(box => {
      const base = box.dataset.base;
      const phrases = JSON.parse(box.dataset.phrases);
      let lang = box.querySelector('[data-voice-lang][aria-pressed="true"]')?.dataset.voiceLang ?? 'en';
      const tabs = box.querySelectorAll('[data-voice-lang]');
      tabs.forEach(tab => {
        tab.addEventListener('click', () => {
          lang = tab.dataset.voiceLang;
          tabs.forEach(t => t.setAttribute('aria-pressed', String(t === tab)));
          box.querySelectorAll('[data-sample]').forEach(sample => {
            const q = sample.querySelector('[data-phrase]');
            q.textContent = phrases[lang][sample.dataset.sample];
            q.setAttribute('lang', tab.getAttribute('lang'));
          });
        });
      });
      box.querySelectorAll('[data-sample]').forEach(sample => {
        bindPlay(sample, () => `${base}${lang}/${sample.dataset.sample}.mp3`);
      });
    });
    document.querySelectorAll('[data-single-sample]').forEach(button => {
      bindPlay(button, () => button.dataset.singleSample);
    });
  }

  function setupTicker() {
    const toggle = document.querySelector('[data-ticker-toggle]');
    if (!toggle) {
      return;
    }
    const ticker = toggle.closest('.ticker');
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(entries => {
        entries.forEach(entry => ticker.classList.toggle('is-offscreen', !entry.isIntersecting));
      }).observe(ticker);
    }
    toggle.addEventListener('click', () => {
      const paused = ticker.classList.toggle('is-paused');
      toggle.setAttribute('aria-label', paused ? toggle.dataset.labelPlay : toggle.dataset.labelPause);
      toggle.innerHTML = paused
        ? '<svg class="icon" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg>'
        : '<svg class="icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M8 5v14M16 5v14"/></svg>';
    });
  }

  function setupSteps() {
    const steps = document.querySelectorAll('.step');
    const panels = document.querySelectorAll('[data-panel]');
    if (!steps.length || !('IntersectionObserver' in window)) {
      steps.forEach(s => s.classList.add('is-active'));
      return;
    }
    steps[0].closest('.steps').classList.add('js-steps');
    const activate = index => {
      steps.forEach(s => s.classList.toggle('is-active', s.dataset.step === index));
      panels.forEach(p => p.classList.toggle('is-active', p.dataset.panel === index));
    };
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          activate(entry.target.dataset.step);
        }
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    steps.forEach(s => observer.observe(s));
    activate('0');
  }

  function fmt(seconds) {
    const m = Math.floor(seconds / 60);
    return `${m}:${String(seconds % 60).padStart(2, '0')}`;
  }

  function setupSim() {
    const sim = document.querySelector('[data-sim]');
    if (!sim) {
      return;
    }
    const strings = JSON.parse(sim.querySelector('[data-sim-strings]').textContent);
    const clockEl = sim.querySelector('[data-clock]');
    const log = sim.querySelector('[data-log]');
    const notice = sim.querySelector('[data-notice]');
    const noticeText = sim.querySelector('[data-notice-text]');
    const voiceText = sim.querySelector('[data-voice-text]');
    const rows = ['dragon', 'cannon', 'baron'].map(name => {
      const el = sim.querySelector(`[data-row="${name}"]`);
      return { name, el, start: Number(el.dataset.left), left: Number(el.dataset.left), time: el.querySelector('[data-time]'), badge: el.querySelector('[data-badge]') };
    });
    const startClock = 14 * 60 + 2;
    let clock = startClock;
    let timer = null;

    function flash(text) {
      noticeText.textContent = text;
      notice.classList.remove('is-flash');
      void notice.offsetWidth;
      notice.classList.add('is-flash');
    }

    function addLog(text) {
      const li = document.createElement('li');
      li.className = 'is-new';
      const span = document.createElement('span');
      span.className = 'tabular';
      span.textContent = fmt(clock);
      li.append(span, document.createTextNode(text));
      log.prepend(li);
      while (log.children.length > 3) {
        log.lastElementChild.remove();
      }
    }

    function render() {
      clockEl.textContent = fmt(clock);
      rows.forEach(row => {
        const up = row.left <= 0;
        row.time.textContent = up ? strings.up : fmt(row.left);
        const soon = !up && row.left <= 30;
        row.el.classList.toggle('is-soon', soon || (row.name === 'dragon' && up));
        row.badge.hidden = !soon;
      });
    }

    function tick() {
      clock += 1;
      rows.forEach(row => {
        if (row.left > 0) {
          row.left -= 1;
          if (row.left === 0) {
            if (row.name === 'cannon') {
              flash(strings.noticeCannon);
              addLog(strings.logCannon);
              voiceText.textContent = strings.logCannon;
              row.left = 50;
            } else if (row.name === 'dragon') {
              flash(strings.noticeDragonUp);
              addLog(strings.noticeDragonUp);
              voiceText.textContent = strings.noticeDragonUp;
            }
          }
        }
      });
      if (clock - startClock > 75) {
        clock = startClock;
        rows.forEach(row => {
          row.left = row.start;
        });
        noticeText.textContent = strings.noticeDragon;
      }
      render();
    }

    function start() {
      if (!timer && !reducedMotion.matches) {
        timer = window.setInterval(tick, 1000);
      }
    }

    function stop() {
      window.clearInterval(timer);
      timer = null;
    }

    render();
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(entries => {
        entries.forEach(entry => (entry.isIntersecting ? start() : stop()));
      }).observe(sim);
    } else {
      start();
    }
    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
    reducedMotion.addEventListener?.('change', () => (reducedMotion.matches ? stop() : start()));
  }

  function setupProgress() {
    const bar = document.querySelector('.scroll-progress');
    if (!bar) {
      return;
    }
    const root = document.documentElement;
    let frame = 0;
    let last = -1;

    function update() {
      frame = 0;
      const max = root.scrollHeight - window.innerHeight;
      const ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      const value = Math.round(ratio * 1000) / 1000;
      if (value !== last) {
        last = value;
        bar.style.transform = `scaleX(${value})`;
      }
    }

    function schedule() {
      if (!frame) {
        frame = window.requestAnimationFrame(update);
      }
    }

    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
    window.addEventListener('load', schedule);
    update();
  }

  setupNav();
  setupHeroPlay();
  setupHear();
  setupTicker();
  setupSteps();
  setupSim();
  setupProgress();
})();
