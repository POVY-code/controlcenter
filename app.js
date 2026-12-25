(() => {
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const root = document.documentElement;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const css = name => getComputedStyle(root).getPropertyValue(name).trim();
  const phone = matchMedia('(max-width: 900px) and (pointer: coarse)').matches;
  /** Runs `frame(ms since the last one)` only while `el` is on screen. What moves by itself needs no 240 pictures a second:
   *  unless `quick()` says so, a picture comes 11 ms after the last one at the earliest, so 60 stays 60 and 240 becomes 80. */
  function whileSeen(el, frame, quick = () => false) {
    let id = 0, last = 0;
    const step = t => { id = requestAnimationFrame(step); if (t - last < 11 && !quick()) return; frame(Math.min(Math.max(t - last, 0), 60), t); last = t; };
    new IntersectionObserver(es => { const e = es.at(-1); cancelAnimationFrame(id); if (e.isIntersecting) { last = performance.now(); id = requestAnimationFrame(step); } }).observe(el);
  }

  // ---- Version and download, from release.js
  const release = window.RELEASE;
  $$('[data-r]').forEach(el => { el.textContent = release[el.dataset.r]; });
  $$('[data-download]').forEach(a => {
    if (release.url) { a.href = release.url; return; }
    a.textContent = 'Coming soon';
    if (a.closest('#download')) { a.removeAttribute('href'); a.setAttribute('role', 'link'); a.setAttribute('aria-disabled', 'true'); a.classList.add('quiet'); }
  });
  async function copy(button, text) {
    const was = button.textContent;
    try { await navigator.clipboard.writeText(text); button.textContent = 'Copied'; } catch { button.textContent = 'Could not copy'; }
    setTimeout(() => { button.textContent = was; }, 2000);
  }
  $('#copy').onclick = e => copy(e.currentTarget, release.sha256);
  const send = $('#send');
  send.hidden = !matchMedia('(pointer: coarse)').matches;
  send.onclick = () => {
    const url = location.href.split('#')[0] + '#download';
    if (navigator.share) navigator.share({ title: 'Control Center', url }).catch(() => {}); else copy(send, url);
  };

  // ---- Air behind the first screen: two sheets of thin lines that drift by. Each is drawn once, twice as wide as the screen, and only moved
  {
    const breeze = $('.breeze'), TAU = 2 * Math.PI, calmer = innerWidth < 900 ? .45 : 1;
    breeze.innerHTML = [0, 1].map(s => '<svg viewBox="0 0 2000 1000" preserveAspectRatio="none">' + Array.from({ length: 7 }, (_, n) => {
      const y = x => 80 + n * 140 + s * 70 + calmer * ((46 + 9 * n) * Math.sin(x / 1000 * TAU + n * .32 + s * 2.4) + 20 * Math.sin(x / 500 * TAU + n * .5 + s));   // the same again after 1000, so the drift has no seam
      return `<path d="M${Array.from({ length: 101 }, (_, i) => `${i * 20} ${y(i * 20).toFixed(1)}`).join('L')}"/>`;
    }).join('') + '</svg>').join('');
    new IntersectionObserver(es => breeze.classList.toggle('still', !es.at(-1).isIntersecting)).observe(breeze);
  }

  // ---- The PC: closed picture, and the inside where the pointer has been
  const pc = $('#pc'), canvas = $('canvas', pc), N = 1400, lights = import('./lights.js?v=8');
  const color = name => { const c = document.createElement('canvas').getContext('2d'); c.fillStyle = css(name); c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data].slice(0, 3).map(v => v / 255); };
  let paint = null, colors = [], open = 0, wantOpen = false, turn = 0, idle = 1e9, trail = [], dirty = true;
  const at = { x: .62, y: .5 };
  const light = () => { colors = ['--cool', '--accent', '--accent-2'].map(color); dirty = true; };   // the lights take the colours of the theme
  const draw = () => paint({ spots: trail.map(p => [p.x * N, p.y * N, 270 * Math.sin(Math.PI * Math.min(1, .5 + p.age / 2200)) + 1e-3]), open, from: [at.x * N, at.y * N], fan: Math.floor(turn) % 8, colors });
  const tags = $$('.tag', pc).map(el => ({ el, x: parseFloat(el.style.getPropertyValue('--x')) / 100, y: parseFloat(el.style.getPropertyValue('--y')) / 100 }));
  const point = (e, box = pc.getBoundingClientRect()) => { at.x = (e.clientX - box.left) / box.width; at.y = (e.clientY - box.top) / box.height; idle = 0; };
  $('.hero').addEventListener('pointermove', e => { if (!wantOpen) point(e); });
  pc.addEventListener('pointerdown', e => { if (!wantOpen && !e.target.closest('button')) point(e); });
  const button = $('#case');
  button.onclick = () => {
    wantOpen = !wantOpen; button.setAttribute('aria-pressed', wantOpen); $('span', button).textContent = wantOpen ? 'Close the case' : 'Open the case';
    at.x = .55; at.y = .5; idle = 0; if (calm.matches) { open = +wantOpen; trail = []; }
  };
  const load = async name => createImageBitmap(await (await fetch(`img/${phone ? 'small/' : ''}pc/${name}.webp`, { priority: 'low' })).blob(), { premultiplyAlpha: 'premultiply' });   // a phone shows it small: 900 instead of 1400 pixels
  lights.then(async ({ drawPC }) => {
    light(); paint = await drawPC(canvas, load); draw(); pc.classList.add('live');
    whileSeen(pc, (dt, t) => {
      idle += dt;
      if (!calm.matches) turn += dt * .03;
      if (!wantOpen && idle > 2600) {   // nobody points: the light wanders by itself, or rests on the middle
        const s = calm.matches ? 0 : t / 1700;
        const x = .56 + .2 * Math.cos(s), y = .5 + .2 * Math.sin(s * 1.3), k = 1 - Math.exp(-dt / 420);
        at.x += (x - at.x) * k; at.y += (y - at.y) * k;
      }
      open = clamp(open + (wantOpen ? dt : -dt) / 800, 0, 1);
      trail = trail.filter(p => (p.age += dt) < 1100);
      if (!wantOpen || open < .3) {
        const l = trail.at(-1);
        if (!l || l.age > 40 || Math.hypot(l.x - at.x, l.y - at.y) > .02) trail.push({ x: at.x, y: at.y, age: 0 });
      }
      for (const g of tags) g.el.classList.toggle('on', open > .6 || (!wantOpen && Math.hypot(g.x + .04 - at.x, g.y + .04 - at.y) < .17));
      if (!calm.matches || dirty || open !== +wantOpen || idle < 3000) { draw(); dirty = false; }
    }, () => idle < 1500 || open !== +wantOpen);
  }).catch(() => { button.hidden = true; });   // without 3D the closed picture stays

  // ---- The wheel glides: each turn sets a goal, and the page runs after it. Everything else scrolls as usual
  let goal = 0, spot = 0, gliding = 0, before = 0;
  const halt = () => { cancelAnimationFrame(gliding); gliding = 0; };
  function glide(t) {
    if (Math.abs(scrollY - spot) > 3) return halt();   // someone else moved the page
    spot += (goal - spot) * (1 - Math.exp(-Math.min(t - before, 60) / 150)); before = t;
    if (Math.abs(goal - spot) < .6) spot = goal;
    scrollTo({ top: spot, behavior: 'instant' });
    gliding = spot === goal ? 0 : requestAnimationFrame(glide);
  }
  addEventListener('wheel', e => {
    if (calm.matches || e.defaultPrevented || e.ctrlKey || e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    e.preventDefault();
    if (!gliding) { goal = spot = scrollY; before = performance.now(); gliding = requestAnimationFrame(glide); }
    goal = clamp(goal + e.deltaY * [1, 34, innerHeight][e.deltaMode], 0, root.scrollHeight - innerHeight);
  }, { passive: false });
  addEventListener('pointerdown', halt); addEventListener('keydown', halt);

  // ---- Flowing text: letters for headings, words for sentences. Screen readers get the whole heading
  function letters(el) {
    const text = el.textContent; let n = 0;
    el.innerHTML = `<span class="heard">${text}</span><span aria-hidden="true">` + text.split(' ').map(w => `<span class="word">${[...w].map(c => `<i style="--i:${n++}">${c}</i>`).join('')}</span>`).join(' ') + '</span>';
    return $$('i', el);
  }
  const words = el => { el.innerHTML = el.textContent.split(' ').map((w, i) => `<i style="--i:${i}">${w}</i>`).join(' '); return $$('i', el); };
  if (!calm.matches) {
    const seen = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); } }), { threshold: .3 });
    $$('.head h2, .pair h2, .shout > span').forEach(h => { letters(h); h.classList.add('flow'); seen.observe(h); });
  }

  // ---- Scroll story: each part brings its title, lifts it, and lets the picture come out of the depth
  const story = $('#story'), stage = $('.stage', story), air = $('.air', story);
  const roomy = matchMedia('(min-height: 520px)'), PART = 1.3, LEAD = .4;   // in window heights
  const ease = (v, a, b) => { const x = clamp((v - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const mix = (a, b, k) => a + (b - a) * k;
  const parts = $$('article', story).map(el => ({ el, box: $('.words', el), h: $('h2', el), p: $('p', el), img: $('img', el) }));
  for (const s of parts) { letters(s.h); words(s.p); }
  let vh = 1, vw = 1, now = 0, tint = [], stream = null;
  function arrange() {
    const on = roomy.matches && !calm.matches;
    story.classList.toggle('on', on);
    if (!on) {
      for (const s of parts) {
        for (const e of [s.el, s.box, s.h, s.img]) e.removeAttribute('style');
        s.box.classList.remove('flow', 'in');
      }
      return;
    }
    vh = stage.clientHeight; vw = stage.clientWidth;
    const narrow = vw < 700, k = narrow ? .72 : .5;
    for (const s of parts) {
      const hh = s.h.offsetHeight, all = s.box.offsetHeight;
      s.box.classList.add('flow'); s.k = k; s.mid = (vh - all) / 2; s.top = 86 - hh * (1 - k);
      const y = s.top + all + 24, room = vh - y - 24, ratio = s.img.getAttribute('width') / s.img.getAttribute('height');
      const w = Math.min(vw * (narrow ? .94 : .93), room * ratio), h = w / ratio, lower = narrow ? (room - h) * .38 : 0;   // always the whole picture; on a phone it is low, so words and picture stand in the middle together
      s.top += lower;
      Object.assign(s.img.style, { width: w + 'px', height: h + 'px', top: y + (narrow ? lower + 12 : (room - h) / 2) + 'px', marginLeft: -w / 2 + 'px' });
    }
  }
  function tell(dt) {
    if (!story.classList.contains('on')) return;
    const want = clamp((LEAD * vh - story.getBoundingClientRect().top) / (PART * vh), 0, parts.length);
    const step = (want - now) * (1 - Math.exp(-dt / 60)); now += step;   // the wheel glides already, this is for keys and the scroll bar
    let around = 0;
    parts.forEach((s, n) => {
      const v = now - n, last = n === parts.length - 1, shown = v > 0 && (last || v < 1.1);
      s.el.style.visibility = shown ? 'visible' : 'hidden';
      if (v < .02) s.box.classList.remove('in');
      if (!shown) return;
      if (v >= .02) s.box.classList.add('in');   // the words come in their own time, the picture follows the scrolling
      const up = ease(v, .3, .66), out = last ? 0 : ease(v, .92, 1.08);
      s.box.style.transform = `translateY(${mix(s.mid, s.top, up) - out * vh * .12}px)`; s.box.style.opacity = 1 - out;
      s.h.style.transform = `scale(${mix(1, s.k, up)})`;
      s.img.style.opacity = ease(v, .3, .48) * (1 - out);
      s.img.style.transform = `translateY(${(1 - up) * vh * .1}px) scale(${mix(.16, 1, up) + out * .5}) rotateX(${(1 - up) * 24}deg)`;
      around = Math.max(around, up * (1 - out));
    });
    blow(dt, Math.abs(step), around);
  }
  let wind = 0, gust = 0;
  let since = 0;
  function blow(dt, step, around) {   // air that streams through the stage, and around the picture
    gust += (Math.min(step * 960 / Math.max(dt, 1), 5) - gust) * (1 - Math.exp(-dt / 200)); wind += dt * (.00035 + gust * .0011); since += dt;
    if (stream && since > 10.9) { since = 0; stream(vw, vh, wind, around, tint); }
  }
  lights.then(async ({ drawAir }) => { stream = await drawAir(air); }).catch(() => {});
  // A phone reports a new size each time its address bar comes or goes, in the middle of scrolling. The stage keeps its size then
  addEventListener('resize', () => { if (stage.clientWidth !== vw || stage.clientHeight !== vh || !story.classList.contains('on')) arrange(); }); calm.addEventListener('change', arrange); document.fonts.ready.then(arrange); arrange();
  whileSeen(story, tell, () => true);
  // The four pictures are made ready before the story comes, or the first look at each one holds up the scrolling
  const early = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { early.disconnect(); for (const s of parts) { s.img.loading = 'eager'; s.img.decode().catch(() => {}); } } }, { rootMargin: '150% 0px' });
  early.observe(story);

  // ---- Controller test: a scripted hand on the controller, and the app's Live input beside it. Four short parts, over and over.
  // pad.js draws the controller. It is seen from 0 (the buttons), 10 (at an angle, lying on the page) or 30 (the triggers), and anywhere between
  {
    const lab = $('.pad-lab'), pad = $('#pad'), names = ['Up', 'Down', 'Left', 'Right', 'Square', 'Cross', 'Circle', 'Triangle', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3', 'Home', 'Touchpad', 'Mute'];
    const pips = {}, was = new Set();
    for (const n of names) { pips[n] = document.createElement('span'); pips[n].textContent = n; $('#pips').append(pips[n]); }
    const order = ['Cross', 'Triangle', 'Up', 'R1'], EACH = 420;
    const wave = (t, a, b) => ease(t, a, a + 500) * (1 - ease(t, b - 500, b));   // from nothing to all and back
    const round = (t, turns, long) => { const a = t / long * turns * 2 * Math.PI; return [Math.sin(a), Math.cos(a)]; };
    const rest = { on: [], L: [0, 0], R: [0, 0], L2: 0, R2: 0, test: 0, motors: [0, 0] };
    const shakes = [[1, 0, 'Testing left motor…'], [0, 1, 'Testing right motor…'], [.7, .7, 'Testing both motors…']], ONE = 1050;
    // Each part: from where it is seen, how long, what the hand does at a moment, and a moment that says it best when nothing may move
    const parts = [
      { from: 0, long: order.length * EACH + 200, still: 200, at: t => ({ ...rest, on: t % EACH < EACH * .68 && order[Math.floor(t / EACH)] ? [order[Math.floor(t / EACH)]] : [] }) },
      { from: 0, long: 3900, still: 1700, at: t => {   // the stick test, in short: let go, roll, result
        if (t < 600) return { ...rest, L: [.006, .004], R: [-.003, .007], test: t / 600 };
        if (t < 2900) { const u = t - 600, k = wave(u, 0, 2300); return { ...rest, L: round(u, 1.5, 2300).map(v => v * k), R: round(u, -1.5, 2300).map(v => v * k), test: 1 + u / 2300 }; }
        return { ...rest, test: 2 };
      } },
      { from: 30, long: 2000, still: 900, at: t => ({ ...rest, L2: wave(t, 0, 1300), R2: wave(t, 600, 1900) }) },
      { from: 10, long: ONE * 3 + 500, still: 600, at: t => {
        const i = Math.floor(t / ONE), s = shakes[i], k = s ? ease(t % ONE, 0, 90) * (1 - ease(t % ONE, ONE - 200, ONE - 40)) : 0;
        return { ...rest, motors: s ? [s[0] * k, s[1] * k] : [0, 0], says: s ? s[2] : '', test: Math.min(t / ONE / 3, 1) };
      } },
    ];
    const signed = v => Math.abs(v) < .0005 ? ' 0.000' : (v < 0 ? '-' : '+') + Math.abs(v).toFixed(3);
    const text = (el, s) => { if (el.textContent !== s) el.textContent = s; };
    const dials = $$('[data-dial]', lab), bars = $$('[data-bar]', lab), picks = $$('#pad-parts .pick'), pause = $('#pad-pause');
    const ways = { Up: '0°', Right: '90°', Down: '180°', Left: '270°' };
    let part = 0, time = 0, playing = !calm.matches, tilt = [0, 0], sway = 0;
    const amount = {}, focus = [0, 0, 0]; let model = null, at = 0, go = null, deep = 0, beat = 0;
    const rgb = name => { const c = document.createElement('canvas').getContext('2d'); c.fillStyle = getComputedStyle(lab).getPropertyValue(name).trim(); c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data].slice(0, 3).map(v => v / 255); };
    const wear = () => { if (model) { model.colors(rgb('--text'), rgb('--accent'), rgb('--bg')); showPad(0); } };
    new MutationObserver(wear).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); new ResizeObserver(() => showPad(0)).observe(pad);
    // The still picture (.flat) stands there until the model has come, and for good without 3D. The model takes over at the same angle and turns from there
    const order3D = () => fetch('img/pad/controller.bin', { priority: 'low' });
    async function bring() {
      try { model = await (await import('./pad.js?v=8')).default(pad, order3D()); if (!calm.matches) at = 10; choose(part); wear(); pad.parentNode.classList.remove('flat'); } catch { model = null; }
    }
    const PLACES = { Up: [-.26, .2], Down: [-.26, .06], Left: [-.3, .13], Right: [-.2, .13], Triangle: [.26, .2], Cross: [.26, .06], Square: [.2, .13], Circle: [.3, .13], L1: [-.25, .3], R1: [.25, .3], Create: [-.2, .22], Options: [.2, .22], Touchpad: [0, .2], Home: [0, -.05], Mute: [0, -.1] };
    function showPad(dt) {
      const s = go || part === 3 && deep < 1 ? rest : parts[part].at(time), on = new Set(s.on);
      for (const n of ['L2', 'R2']) if (s[n] > .02) on.add(n);
      for (const n of names) {
        const down = on.has(n); if (down) was.add(n);
        pips[n].className = down ? 'on' : was.has(n) ? 'was' : '';
      }
      for (const d of dials) {
        const [x, y] = s[d.dataset.dial]; $('i', d).style.setProperty('--x', x.toFixed(3)); $('i', d).style.setProperty('--y', y.toFixed(3));
        text($('code', d), `${signed(x)}, ${signed(y)}`);
      }
      for (const b of bars) {
        const n = b.dataset.bar, v = s[n].toFixed(3); $('i', b).style.setProperty('--level', v); text($('code', b), `${Math.round(v * 100)}%`);
      }
      text($('#pad-way'), `D-pad: ${ways[s.on[0]] || 'centred'}`); text($('#pad-count'), `${was.size} / ${names.length} tested`);
      const buzz = part === 3; text($('#pad-title'), buzz ? 'Vibration test' : 'Stick drift and range test');
      const measuring = !go && part === 1 && s.test < 2, done = !go && part === 1 && s.test >= 2, share = s.test < 1 ? s.test : s.test - 1;
      text($('#pad-left'), measuring ? `${Math.max(1, Math.ceil((s.test < 1 ? 5 : 8) * (1 - share)))} s` : done ? 'Done' : '');
      text($('#pad-words'), buzz ? s.says || 'Tests the left motor, right motor, then both motors.' : measuring ? (s.test < 1 ? 'Release both sticks. Measuring centre offset and jitter…' : 'Roll both sticks around their full outer edge two or three times…')
        : done ? 'Left stick: no drift, 100% reach\nRight stick: no drift, 100% reach' : 'First leave both sticks alone, then turn them around the edge.');
      $('#pad-bar').style.setProperty('--level', buzz ? s.test.toFixed(3) : measuring ? ((s.test < 1 ? 5 * share : 5 + 8 * share) / 13).toFixed(3) : done ? 1 : 0);
      if (!model) { picks.forEach((b, i) => { b.setAttribute('aria-pressed', i === part); }); return; }
      const slow = k => calm.matches ? 1 : 1 - Math.exp(-dt / k), to = [s.L[0] + s.R[0] + s.R2 - s.L2, s.L[1] + s.R[1] + (s.L2 + s.R2) * .5];
      sway += dt / 1500; beat += dt / 1000; tilt = tilt.map((v, i) => v + (to[i] - v) * slow(180));   // it never lies quite still
      for (const n of names) amount[n] = (amount[n] || 0) + (on.has(n) - (amount[n] || 0)) * slow(45);
      const p = part === 0 && !go && PLACES[s.on[0]], aim = p ? [...p, 1] : part === 0 && !go ? focus : [0, 0, 0];   // a little closer to the button being pressed
      for (let i = 0; i < 3; i++) focus[i] += (aim[i] - focus[i]) * slow(320);
      const idle = calm.matches ? 0 : 1 - deep, lay = deep * deep * (3 - 2 * deep);
      model.draw({ at, turn: idle * (tilt[0] * 5 + Math.sin(sway) * 5), tilt: idle * (-tilt[1] * 5 + Math.cos(sway * .7) * 3), near: 1 + focus[2] * .16, aim: [focus[0] * .32, focus[1] * .32], press: amount,
        L: s.L, R: s.R, L2: clamp(s.L2, 0, 1), R2: clamp(s.R2, 0, 1), motors: s.motors, sand: lay, drop: deep > .7 && deep < 1 && part === 3 && !go && !calm.matches ? Math.sin((deep - .7) / .3 * Math.PI) : 0, before: calm.matches && part === 3 ? 1.3 : 0, time: beat, dt: dt / 1000 });
      picks.forEach((b, i) => { b.setAttribute('aria-pressed', i === part); });
    }
    // Turns to where the part is seen from; the hand waits until it has arrived
    function choose(i) {
      part = i; time = calm.matches ? parts[i].still : 0; if (!i) was.clear(); const to = parts[i].from;
      if (calm.matches) { at = to; deep = +(i === 3); } else go = to === at ? null : { a: at, b: to, t: 0, long: 450 + Math.abs(to - at) * 18 };
    }
    const play = yes => { playing = yes; pause.textContent = yes ? 'Pause' : 'Play'; };
    picks.forEach((b, i) => { b.onclick = () => { choose(i); if (!calm.matches) play(true); showPad(16); }; });
    pause.onclick = () => play(!playing);
    pause.hidden = calm.matches; time = calm.matches ? parts[0].still : 0;
    if (!calm.matches) {
      lab.classList.add('wait');
      const come = new IntersectionObserver(([e]) => { if (e.isIntersecting) { come.disconnect(); lab.classList.remove('wait'); time = -900; } }, { threshold: .25 }); come.observe(lab);
    }
    // Got ready after everything the first screen needs, while nobody scrolls yet: done on the way there, it makes the page jump
    if (document.readyState === 'complete') bring(); else addEventListener('load', bring);
    showPad(16);
    whileSeen(lab, dt => {
      if (!playing || lab.classList.contains('wait')) return;
      deep = part === 3 && !go ? Math.min(1, deep + dt / 850) : Math.max(0, deep - dt / 380);   // laid down on the page, and picked up again
      if (go) { go.t += dt; const u = ease(go.t, 0, go.long); at = go.a + (go.b - go.a) * u; if (go.t >= go.long) { at = go.b; go = null; } showPad(dt); return; }
      if (part === 3 && deep < 1) { showPad(dt); return; }
      time += dt; if (time < 0) return;   // it is still coming in
      if (time >= parts[part].long) choose((part + 1) % parts.length);
      showPad(dt);
    });
  }

  // ---- Fan curve, drawn and handled as in the app
  let X1 = 690; const X0 = 52, Y0 = 360, Y1 = 14, LEAST = 20, FROM = 20, TO = 100;
  const px = t => X0 + (t - FROM) / (TO - FROM) * (X1 - X0), py = d => Y0 + d / 100 * (Y1 - Y0);
  const PLANS = { quiet: [85, 14, 90], balanced: [80, 10, 88], performance: [72, 7, 85] };   // target, band, full speed from
  const svg = $('#curve'), heat = $('#heat'), dots = $('.dots', svg);
  let pts = [], duty = 0, angle = 0, speed = 0;
  function lines() {   // the drawing gets wider with its place, and never higher than the window has room for
    const box = svg.parentNode.clientWidth, wide = Math.round(clamp(400 * box / Math.min(box * 4 / 7, Math.max(innerHeight * .58, 360)), 700, 1600)); if (wide === X1 + 10) return false;
    X1 = wide - 10; svg.setAttribute('viewBox', `0 0 ${wide} 400`);
  let grid = '';
  for (let d = 0; d <= 100; d += 25) grid += `<line x1="${X0}" x2="${X1}" y1="${py(d)}" y2="${py(d)}"/><text x="${X0 - 8}" y="${py(d) + 5}" text-anchor="end">${d}%</text>`;
  for (let t = FROM; t <= TO; t += 10) grid += `<line y1="${Y0}" y2="${Y1}" x1="${px(t)}" x2="${px(t)}"/><text class="t${t / 10 % 2}" x="${px(t)}" y="${Y0 + 26}" text-anchor="middle">${t}°</text>`;
  $('.g', svg).innerHTML = `<rect class="floor" x="${X0}" width="${X1 - X0}" y="${py(LEAST)}" height="${Y0 - py(LEAST)}"/>${grid}<line class="least" x1="${X0}" x2="${X1}" y1="${py(LEAST)}" y2="${py(LEAST)}"/><text x="${X0 + 8}" y="${py(LEAST) + 20}">never below ${LEAST}%</text>`; return true;
  }
  $('#blades').innerHTML = Array.from({ length: 9 }, (_, i) => `<path transform="rotate(${i * 40})" d="M20 -14C48 -34 74 -34 96 -10C76 -8 48 2 24 14Z"/>`).join('');
  const onCurve = t => {
    if (t <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) if (t <= pts[i][0]) { const [a, b] = pts[i - 1], [c, d] = pts[i]; return b + (d - b) * (t - a) / (c - a); }
    return pts.at(-1)[1];
  };
  function show() {
    while (dots.children.length > pts.length) dots.lastChild.remove();
    while (dots.children.length < pts.length) {
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      g.innerHTML = '<circle class="hit" r="24"/><circle class="p" r="7"/>';
      for (const [k, v] of Object.entries({ role: 'slider', tabindex: 0, 'aria-valuemin': LEAST, 'aria-valuemax': 100 })) g.setAttribute(k, v);
      dots.append(g);
    }
    $('.l', svg).setAttribute('d', `M${X0} ${py(pts[0][1])}` + pts.map(p => `L${px(p[0])} ${py(p[1])}`).join('') + `L${X1} ${py(pts.at(-1)[1])}`);
    [...dots.children].forEach((k, i) => {
      const [t, d] = pts[i]; k.setAttribute('transform', `translate(${px(t)} ${py(d)})`); k.setAttribute('aria-label', `Point ${i + 1} of ${pts.length}`);
      k.setAttribute('aria-valuenow', Math.round(d)); k.setAttribute('aria-valuetext', `${Math.round(d)} % at ${Math.round(t)} °C`);
    });
    const t = +heat.value, hot = t >= 92, left = t > 70; duty = hot ? 100 : onCurve(t);
    $('.now', svg).setAttribute('x1', px(t)); $('.now', svg).setAttribute('x2', px(t));
    const tip = $('.tip', svg); tip.textContent = `${t} °C, ${Math.round(duty)}%`;
    tip.setAttribute('x', px(t) + (left ? -10 : 10)); tip.setAttribute('text-anchor', left ? 'end' : 'start');
    $('#deg').textContent = `${t} °C`; $('#duty').textContent = `${Math.round(duty)} %`;
    heat.style.setProperty('--at', `${(t - heat.min) / (heat.max - heat.min) * 100}%`); $('#why').textContent = hot ? 'too hot: full speed' : 'now'; heat.setAttribute('aria-valuetext', `${t} °C`);
  }
  const own = () => plans.forEach(b => b.setAttribute('aria-pressed', false));
  /** Whole numbers, a degree between neighbours, and never slower when it gets warmer. */
  function put(i, t, d) {
    const a = pts[i - 1] || [FROM - 1, LEAST], b = pts[i + 1] || [TO + 1, 100];
    pts[i] = [clamp(Math.round(t), a[0] + 1, b[0] - 1), clamp(Math.round(d), a[1], b[1])]; own(); show();
  }
  function insert(t) {
    t = Math.round(t); if (pts.length > 11 || t < FROM || t > TO || pts.some(p => p[0] === t)) return;
    const d = Math.round(onCurve(t)); pts.push([t, d]); pts.sort((a, b) => a[0] - b[0]); own(); show(); dots.children[pts.findIndex(p => p[0] === t)].focus({ preventScroll: true });
  }
  function remove(i) { if (i < 0 || pts.length < 3) return; pts.splice(i, 1); own(); show(); dots.children[Math.min(i, pts.length - 1)].focus({ preventScroll: true }); }
  const where = e => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()); return [FROM + (p.x - X0) / (X1 - X0) * (TO - FROM), (p.y - Y0) / (Y1 - Y0) * 100]; };
  const index = e => [...dots.children].indexOf(e.target.closest('g[role=slider]'));
  let held = -1;
  svg.addEventListener('pointerdown', e => { const i = index(e); if (i < 0 || e.button) return; e.preventDefault(); held = i; dots.children[i].focus({ preventScroll: true }); svg.setPointerCapture(e.pointerId); });
  svg.addEventListener('pointermove', e => { if (held >= 0) put(held, ...where(e)); });
  for (const n of ['pointerup', 'pointercancel']) svg.addEventListener(n, () => { held = -1; });
  svg.addEventListener('dblclick', e => { if (index(e) < 0) insert(where(e)[0]); });
  svg.addEventListener('contextmenu', e => { const i = index(e); if (i >= 0) { e.preventDefault(); held = -1; remove(i); } });
  svg.addEventListener('keydown', e => {
    const i = index(e), by = { ArrowUp: [0, 2], ArrowDown: [0, -2], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key]; if (i < 0) return;
    if (by) { e.preventDefault(); put(i, pts[i][0] + by[0], pts[i][1] + by[1]); }
    else if (e.key === 'Delete') { e.preventDefault(); remove(i); }
    else if (e.key === 'Insert' && i < pts.length - 1) { e.preventDefault(); insert((pts[i][0] + pts[i + 1][0]) / 2); }
  });
  // The three profiles, worked out as the app does it without a cooling model (plan.rs, from_limits), for a fan that uses 20 to 100 %
  const plans = $$('[data-plan]');
  function plan(id) {
    const [target, band, full] = PLANS[id], start = target - band;
    const to = [[35, 20], [start, 20], [Math.round(start + band / 2), 52], [target, 88], [Math.min(target + 6, full - 1), 100], [full, 100]];
    plans.forEach(b => b.setAttribute('aria-pressed', b.dataset.plan === id));
    $('#plan-words').textContent = `Keeps the CPU at or below ${target} °C at full load. The fans speed up over the ${band} °C below that, and all run at 100 % from ${full} °C.`;
    if (calm.matches || pts.length !== to.length) { pts = to; return show(); }
    const from = pts, began = performance.now();
    const move = t => {
      const k = ease(t - began, 0, 420); if (held >= 0 || !plans.some(b => b.dataset.plan === id && b.getAttribute('aria-pressed') === 'true')) return;
      pts = k < 1 ? to.map((p, i) => [mix(from[i][0], p[0], k), mix(from[i][1], p[1], k)]) : to; show(); if (k < 1) requestAnimationFrame(move);
    };
    requestAnimationFrame(move);
  }
  plans.forEach(b => { b.onclick = () => plan(b.dataset.plan); });
  X1 = 0; lines(); heat.oninput = show; plan('balanced'); new ResizeObserver(() => { if (lines()) show(); }).observe(svg.parentNode);
  whileSeen($('#fan'), dt => {
    speed += (duty - speed) * (1 - Math.exp(-dt / 500));
    if (!calm.matches) { angle = (angle + speed * dt * .009) % 360; $('#blades').setAttribute('transform', `rotate(${angle})`); }
  });

  // ---- Data use: the calendar of the dashboard, with sample numbers. Megabytes, down and up
  {
    const kinds = [['Game launcher', 900, 30], ['Web browser', 2100, 160], ['Video player', 3400, 60], ['Voice chat', 260, 240], ['Cloud backup', 120, 1500], ['Windows itself', 340, 25]];
    const big = { '10-14': [0, 61000], '11-5': [0, 34000], '11-12': [0, 78000], '11-19': [4, 900], '11-24': [0, 21000] };
    const months = [{ y: 2026, m: 11, name: 'Dec 2026', long: 'December', from: 1, to: 25 }, { y: 2026, m: 10, name: 'Nov 2026', long: 'November', from: 3, to: 30 }];
    const size = mb => { const g = mb / 1000; return mb < 1000 ? `${Math.round(mb)} MB` : `${g.toFixed(g >= 100 ? 0 : g >= 10 ? 1 : 2)} GB`; };
    const both = ([down, up]) => `↓ ${size(down)}  ↑ ${size(up)}`;
    const sum = list => list.reduce((a, b) => [a[0] + b[0], a[1] + b[1]], [0, 0]);
    for (const one of months) {
      one.days = Array.from({ length: new Date(one.y, one.m + 1, 0).getDate() }, (_, n) => {
        const d = n + 1, free = [0, 6].includes(new Date(one.y, one.m, d).getDay());
        if (d < one.from || d > one.to) return null;
        const extra = big[`${one.m}-${d}`];
        return kinds.map(([, down, up], k) => {
          const chance = Math.abs(Math.sin(d * 12.9 + k * 78.2 + one.m * 37.7) * 43758.5) % 1, f = (.25 + chance * 1.3) * (free ? 1.7 : 1);
          return [down * f + (extra && extra[0] === k ? extra[1] : 0), up * f];
        });
      });
      one.total = sum(one.days.filter(Boolean).flat());
    }
    let month = months[0], day = 0;
    const list = $('#use-months'), grid = $('#use-days');
    list.innerHTML = months.map(o => `<button type="button"><b>${o.name}</b><small><span>↓ ${size(o.total[0])}</span><span>↑ ${size(o.total[1])}</span></small></button>`).join('');
    const programs = () => {
      $$('button', grid).forEach(b => { if (!b.disabled) b.setAttribute('aria-pressed', +b.dataset.day === day); });
      $('#use-whose').textContent = day ? `${day} ${month.long}` : 'Whole month';
      const days = day ? [month.days[day - 1]] : month.days.filter(Boolean);
      const all = kinds.map(([name], k) => ({ name, moved: sum(days.map(d => d[k])) })).sort((a, b) => b.moved[0] + b.moved[1] - a.moved[0] - a.moved[1]);
      const most = all[0].moved[0] + all[0].moved[1];
      $('#use-programs').innerHTML = all.map(({ name, moved }) => `<li>${name}<small>${both(moved)}</small><i style="--level:${((moved[0] + moved[1]) / most).toFixed(3)}"></i></li>`).join('');
    };
    const fill = () => {
      $$('button', list).forEach((b, i) => b.setAttribute('aria-pressed', months[i] === month));
      $('#use-title').textContent = month.name; $('#use-total').textContent = both(month.total);
      const sums = month.days.map(d => d && sum(d)), most = Math.max(...sums.map(s => s ? s[0] + s[1] : 0));
      const before = (new Date(month.y, month.m, 1).getDay() + 6) % 7;
      grid.innerHTML = sums.map((s, n) => {
        const start = n ? '' : `grid-column-start:${before + 1};`;
        return s ? `<button type="button" data-day="${n + 1}" aria-label="${n + 1} ${month.long}, ${size(s[0])} down, ${size(s[1])} up" style="${start}--level:${((s[0] + s[1]) / most).toFixed(3)}"><b>${n + 1}</b><span>↓ ${size(s[0])}</span><span>↑ ${size(s[1])}</span></button>`
          : `<button type="button" disabled aria-label="${n + 1} ${month.long}, nothing recorded" style="${start}"><b>${n + 1}</b><span>—</span></button>`;
      }).join('');
      programs();
    };
    list.onclick = e => { const i = $$('button', list).indexOf(e.target.closest('button')); if (i >= 0) { month = months[i]; day = 0; fill(); } };
    grid.onclick = e => { const b = e.target.closest('button'); if (b) { const d = +b.dataset.day; day = d === day ? 0 : d; programs(); } };   // the same day again: the whole month
    fill();
  }

  // ---- Themes
  const swatches = $$('.swatch');
  const dress = (img, id) => { img.srcset = `img/small/themes/${id}.webp 1200w, img/mid/themes/${id}.webp 1920w, img/themes/${id}.webp 2800w`; img.src = `img/themes/${id}.webp`; };
  function wear(id) {
    const b = swatches.find(s => s.dataset.theme === id) || swatches[0], name = $('span', b).textContent;
    root.dataset.theme = b.dataset.theme;
    swatches.forEach(s => s.setAttribute('aria-pressed', s === b));
    const row = b.parentNode, r = row.getBoundingClientRect(), q = b.getBoundingClientRect(); row.scrollLeft += q.left + q.width / 2 - r.left - r.width / 2;   // on a phone the row is swiped: the chosen one in the middle
    const shot = $('#theme-shot'); dress(shot, b.dataset.theme); shot.alt = `The GPU page in the ${name} theme`;
    $('#theme-name').textContent = name; $('#theme-words').textContent = b.dataset.words;
    tint = [color('--accent'), color('--cool')]; light(); arrange();
  }
  let pick = 0;
  swatches.forEach(b => { b.onclick = async () => {
    const mine = ++pick;
    swatches.forEach(s => s.setAttribute('aria-pressed', s === b));   // the answer to the click, at once
    const id = b.dataset.theme, box = b.getBoundingClientRect();
    try { localStorage.setItem('theme', id); } catch {}
    const next = new Image(); next.sizes = $('#theme-shot').sizes; dress(next, id); await Promise.race([next.decode().catch(() => {}), new Promise(r => setTimeout(r, 500))]);   // a slow picture may come later than the theme
    if (mine !== pick) return;   // picked another one meanwhile
    root.style.setProperty('--wx', `${box.x + box.width / 2}px`); root.style.setProperty('--wy', `${box.y + box.height / 2}px`);
    // Other lettering makes the page above higher or lower: the row stays where the finger is
    const change = () => { const y = b.getBoundingClientRect().top; wear(id); halt(); scrollBy({ top: b.getBoundingClientRect().top - y, behavior: 'instant' }); };
    if (document.startViewTransition && !calm.matches) document.startViewTransition(change).ready.catch(() => {}); else change();   // a quick second pick skips the first
  }; });
  wear(root.dataset.theme);

  $('#hundred').innerHTML = '<i></i>'.repeat(100);
})();
