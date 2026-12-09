/* Samskriti — split-screen scroll story.
   Left: one construction step at a time. Right: the same house is *built* as you scroll —
   footings, columns, slabs, bricks and plaster appear piece by piece, with construction dust. */
(() => {
  // always open at the top, never restore a previous scroll position (e.g. the enquiry section)
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  scrollTo(0, 0);
  gsap.registerPlugin(ScrollTrigger);
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];

  const imgs = $$('#src img'), N = imgs.length;
  const names = imgs.map(i => i.alt);
  const ticks = $$('#ticks i'), hud = $('#hud');

  /* ---------- left column: details appear one by one ---------- */
  ScrollTrigger.batch('.rv', {
    start: 'top 86%',
    onEnter: els => gsap.to(els, { autoAlpha: 1, y: 0, duration: 1, ease: 'power3.out', stagger: .12, overwrite: true }),
    onLeaveBack: els => gsap.to(els, { autoAlpha: 0, y: 30, duration: .35, overwrite: true }),
  });
  const countUp = el => {
    const end = +el.dataset.count, suf = el.dataset.suffix || '', s = performance.now();
    (function f(t) { const p = Math.min(1, (t - s) / 1800); el.textContent = Math.round(end * (1 - Math.pow(1 - p, 4))) + suf; if (p < 1) requestAnimationFrame(f); })(s);
  };
  ScrollTrigger.create({ trigger: '.stats', start: 'top 80%', once: true, onEnter: () => $$('[data-count]').forEach(countUp) });

  /* ---------- the build engine (canvas) ---------- */
  const cv = $('#build'), g = cv.getContext('2d');
  const buf = document.createElement('canvas'), bg = buf.getContext('2d');      // finished frame
  const mk = document.createElement('canvas'), mg = mk.getContext('2d');        // mask layer
  let W = 0, H = 0, dpr = 1;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  const easeOut = x => 1 - Math.pow(1 - x, 3);
  let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;

  // seeded per-piece delays so the build order is stable when scrolling back and forth
  const COL_N = 22, colD = Array.from({ length: COL_N }, () => rnd() * .5);
  const COL2_N = 30, col2D = Array.from({ length: COL2_N }, () => rnd() * .6);
  const ROW_N = 9;
  const TC = 14, TR = 8, tileD = Array.from({ length: TC * TR }, () => rnd());
  const BC = 15, BR = 16, brickD = Array.from({ length: BC * BR }, () => rnd());

  function drawCover(c, img, zoom, oy = .5) {
    const iw = img.naturalWidth, ih = img.naturalHeight; if (!iw) return;
    const r = Math.max(W / iw, H / ih) * zoom, w = iw * r, h = ih * r;
    c.drawImage(img, (W - w) / 2, (H - h) * oy, w, h);
  }
  const oyOf = i => (i === 5 ? .38 : .5);

  /* mask styles: draw white shapes where the NEW stage has been built */
  const STYLE = ['sweep', 'tiles', 'rows', 'columns', 'props', 'rows', 'bricks', 'plaster', 'rise', 'dusk'];
  const draw = {
    sweep(m, p) { // marking lines drawn across the plot
      const x = W * 1.2 * p - W * .2; m.fillStyle = '#fff'; m.fillRect(0, 0, Math.max(0, x - W * .2), H);
      const gr = m.createLinearGradient(x - W * .2, 0, x, 0); gr.addColorStop(0, '#fff'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      m.fillStyle = gr; m.fillRect(Math.max(0, x - W * .2), 0, W * .2 + 1, H);
    },
    tiles(m, p) { // ground dug away, section by section, far to near
      const tw = W / TC, th = H / TR;
      for (let r = 0; r < TR; r++) for (let c = 0; c < TC; c++) {
        const d = (r / TR) * .55 + tileD[r * TC + c] * .3, q = clamp((p - d) / .22);
        if (q > 0) { m.fillStyle = `rgba(255,255,255,${easeOut(q)})`; m.fillRect(c * tw - .5, r * th - .5, tw + 1, th + 1); }
      }
    },
    rows(m, p) { // concrete laid in bands, bottom up, each running across
      const bh = H / ROW_N;
      for (let j = 0; j < ROW_N; j++) {
        const d = (j / ROW_N) * .55, q = clamp((p - d) / .4), w = W * ease(q);
        m.fillStyle = '#fff'; m.fillRect(0, H - (j + 1) * bh - .5, w, bh + 1);
      }
    },
    columns(m, p) { // columns shoot up from the ground
      const cw = W / COL_N;
      for (let i = 0; i < COL_N; i++) {
        const q = clamp((p - colD[i]) / .5), h = H * ease(q);
        m.fillStyle = '#fff'; m.fillRect(i * cw - .5, H - h, cw + 1, h);
      }
    },
    props(m, p) { // props and shuttering go up as thin posts, then fill in
      const cw = W / COL2_N;
      for (let i = 0; i < COL2_N; i++) {
        const q = clamp((p - col2D[i]) / .4), h = H * ease(q);
        m.fillStyle = '#fff'; m.fillRect(i * cw - .5, H - h, cw + 1, h);
      }
    },
    bricks(m, p) { // bricks laid row by row, left to right
      const bw = W / BC, bh = H / BR;
      for (let r = 0; r < BR; r++) for (let c = -1; c < BC; c++) {
        const k = clamp(c, 0, BC - 1), d = ((BR - 1 - r) / BR) * .6 + (k / BC) * .1 + brickD[r * BC + k] * .1, q = clamp((p - d) / .2);
        if (q > 0) { const off = (r % 2) * bw / 2; m.fillStyle = `rgba(255,255,255,${easeOut(q)})`; m.fillRect(c * bw + off - .5, r * bh - .5, bw + 1, bh + 1); }
      }
    },
    plaster(m, p) { // plaster troweled across in broad strokes, top to bottom
      const n = 8, bh = H / n;
      for (let j = 0; j < n; j++) {
        const d = (j / n) * .5, q = clamp((p - d) / .5), x = W * 1.15 * ease(q) - W * .15;
        m.fillStyle = '#fff'; m.fillRect(0, j * bh - .5, Math.max(0, x - W * .12), bh + 1);
        const gr = m.createLinearGradient(x - W * .12, 0, x, 0); gr.addColorStop(0, '#fff'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        m.fillStyle = gr; m.fillRect(Math.max(0, x - W * .12), j * bh - .5, W * .12 + 1, bh + 1);
      }
    },
    rise(m, p) { // finishes climb up the facade
      const y = H * (1.3 - 1.3 * p) - H * .0, gr = m.createLinearGradient(0, y, 0, y + H * .3);
      gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, '#fff');
      m.fillStyle = gr; m.fillRect(0, y, W, H * .3 + 1); m.fillStyle = '#fff'; m.fillRect(0, y + H * .3, W, H);
    },
    dusk(m, p) { // lights come on, glowing outward from the house
      const cx = W * .5, cy = H * .55, R = Math.hypot(W, H) * .65 * p + 1, gr = m.createRadialGradient(cx, cy, R * .55, cx, cy, R);
      gr.addColorStop(0, '#fff'); gr.addColorStop(1, 'rgba(255,255,255,0)'); m.fillStyle = gr; m.fillRect(0, 0, W, H);
    },
  };
  // where the "work" is happening, for dust
  function front(style, p) {
    switch (style) {
      case 'sweep': return [W * 1.2 * p - W * .2 + (rnd() - .5) * W * .1, H * (.35 + rnd() * .6)];
      case 'plaster': return [W * 1.15 * p + (rnd() - .5) * W * .1, H * rnd()];
      case 'rise': return [W * rnd(), H * (1.3 - 1.3 * p) + H * .15 * rnd()];
      case 'dusk': { const a = rnd() * 6.283, r = Math.hypot(W, H) * .6 * p; return [W * .5 + Math.cos(a) * r, H * .55 + Math.sin(a) * r * .5]; }
      case 'tiles': return [W * rnd(), H * (p * .9 + rnd() * .1)];
      default: return [W * rnd(), H * (1 - p * .95) + rnd() * H * .12];
    }
  }

  /* ---------- dust ---------- */
  const dust = [];
  function puff(style, p, n) {
    for (let i = 0; i < n && dust.length < 140; i++) {
      const [x, y] = front(style, p);
      dust.push({ x, y, vx: (rnd() - .5) * .6, vy: -.2 - rnd() * .7, r: .8 + rnd() * 2.4, a: .5 + rnd() * .4, life: 1 });
    }
  }

  /* ---------- state: T runs 0 → N-1 across the whole story ---------- */
  const st = { T: 0 }; let dirty = true, lastP = 0, lastT = 0;
  function compose() {
    const T = st.T, t = Math.min(N - 1, Math.floor(T) + 1), pRaw = clamp((T - (t - .9)) / .8), p = pRaw;
    const zoom = 1 + .035 * (T / (N - 1)) + .02 * (1 - T / (N - 1));
    bg.setTransform(1, 0, 0, 1, 0, 0); bg.clearRect(0, 0, buf.width, buf.height); bg.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (T >= N - 1) { drawCover(bg, imgs[N - 1], zoom, oyOf(N - 1)); return { style: 'dusk', p: 1 }; }
    drawCover(bg, imgs[t - 1], zoom, oyOf(t - 1));
    if (p > 0) {
      mg.setTransform(1, 0, 0, 1, 0, 0); mg.clearRect(0, 0, mk.width, mk.height); mg.setTransform(dpr, 0, 0, dpr, 0, 0);
      const style = STYLE[t - 1]; draw[style](mg, p);
      mg.globalCompositeOperation = 'source-in'; drawCover(mg, imgs[t], zoom, oyOf(t)); mg.globalCompositeOperation = 'source-over';
      bg.drawImage(mk, 0, 0, W, H);
      return { style, p };
    }
    return { style: STYLE[t - 1], p: 0 };
  }

  let info = { style: 'sweep', p: 0 };
  function frame() {
    requestAnimationFrame(frame);
    if (!W) return;
    if (dirty) {
      info = compose(); dirty = false;
      const move = Math.abs(st.T - lastT); lastT = st.T;
      if (info.p > 0 && info.p < 1) puff(info.style, info.p, Math.min(9, Math.round(move * 120)));
    }
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.drawImage(buf, 0, 0);
    if (dust.length) {
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      for (let i = dust.length - 1; i >= 0; i--) {
        const d = dust[i]; d.x += d.vx; d.y += d.vy; d.life -= .018;
        if (d.life <= 0) { dust.splice(i, 1); continue; }
        g.fillStyle = `rgba(240,222,190,${d.a * d.life * .8})`; g.beginPath(); g.arc(d.x, d.y, d.r, 0, 6.283); g.fill();
      }
    }
  }
  function size() {
    const r = cv.getBoundingClientRect(); if (!r.width) return;
    dpr = Math.min(Math.max(devicePixelRatio || 1, 1.5), innerWidth < 900 ? 2 : 2.5);
    W = r.width; H = r.height;
    [cv, buf, mk].forEach(c => { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); });
    [g, bg, mg].forEach(c => { c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high"; });
    dirty = true;
  }
  new ResizeObserver(size).observe(cv); size();
  imgs.forEach(i => { if (i.complete) dirty = true; else i.addEventListener('load', () => dirty = true); });
  requestAnimationFrame(frame);

  /* ---------- scroll drives T ---------- */
  let last = -1;
  function ui(T) {
    const idx = Math.min(N - 1, Math.round(T));
    if (idx === last) return; last = idx;
    ticks.forEach((t, i) => t.classList.toggle('on', i <= idx));
    hud.textContent = `Step ${String(idx + 1).padStart(2, '0')} — ${names[idx]}`;
  }
  const tl = gsap.timeline();
  tl.to(st, { T: N - 1, duration: N - 1, ease: 'none', onUpdate: () => { dirty = true; ui(st.T); } }, 0);
  ScrollTrigger.create({ trigger: '.story', start: 'top top', end: 'bottom bottom', scrub: .8, animation: tl });

  /* ---------- finale: black screen with the Samskriti name ---------- */
  const paths = $$('.end__draw path'); paths.forEach(p => p.style.setProperty('--l', Math.ceil(p.getTotalLength()) + 2));
  const fin = gsap.timeline({ paused: true });
  fin.to(paths, { strokeDashoffset: 0, duration: 2.2, stagger: .1, ease: 'power2.out' }, 0)
     .to('.end__big span', { y: 0, duration: 1.6, ease: 'power4.out' }, .5)
     .to('.end__tag', { opacity: 1, duration: 1 }, 1.2)
     .to('.end__title,.enq', { opacity: 1, duration: 1 }, 1.3)
     .to('.end__contact', { opacity: 1, duration: 1 }, 1.6)
     .to('.end__row', { opacity: 1, duration: 1 }, 2);
  ScrollTrigger.create({ trigger: '#end', start: 'top 55%', onEnter: () => fin.play(), onLeaveBack: () => fin.reverse() });

  const enq = $('#enq'), note = $('#enqNote');
  enq.addEventListener('submit', e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(enq));
    const bad = [...enq.elements].filter(f => f.required && !f.value.trim());
    enq.querySelectorAll('.bad').forEach(x => x.classList.remove('bad'));
    if (bad.length || (d.email && !/^\S+@\S+\.\S+$/.test(d.email))) {
      bad.forEach(f => f.parentElement.classList.add('bad'));
      note.textContent = 'Please fill in your name and phone number (and a valid email, if given).'; note.className = 'enq__note err'; return;
    }
    const body = ['Name: ' + d.name, 'Phone: ' + d.phone, 'Email: ' + (d.email || '-'), 'Project: ' + d.type, '', d.msg || ''].join('\n');
    location.href = 'mailto:hello@samskritibuilders.com?subject=' + encodeURIComponent('Enquiry from ' + d.name) + '&body=' + encodeURIComponent(body);
    note.textContent = 'Thank you, ' + d.name.split(' ')[0] + '. Your email app will open with the enquiry; we will get back to you shortly.'; note.className = 'enq__note ok'; enq.reset();
  });

  $('#yr').textContent = new Date().getFullYear();
  addEventListener('load', () => ScrollTrigger.refresh());
})();
