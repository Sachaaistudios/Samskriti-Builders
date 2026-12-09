/* Samskriti — split-screen scroll story.
   Left: company details appear one by one. Right: the house is built from the reference image as you scroll. */
(() => {
  gsap.registerPlugin(ScrollTrigger);
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const mobile = () => matchMedia('(max-width:900px)').matches;

  /* ---------- Stage images ----------
     By default the five stages are cut out of the single reference image (text-free regions).
     To use separate, higher-resolution files, replace `src` with your own images and remove `crop`. */
  const REF = 'assets/images/reference.webp';
  const STAGES = [
    { name: 'The Beginning',       crop: [218, 0, 470, 224] },
    { name: 'Strong Foundation',   crop: [905, 0, 470, 224] },
    { name: 'Structural Strength', crop: [222, 236, 470, 224] },
    { name: 'Taking Shape',        crop: [878, 233, 500, 238] },
    { name: 'A Vision Realized',   crop: [478, 476, 700, 281] },
  ];
  const stack = $('#stack'), frame = $('#frame');

  function build(img) {
    STAGES.forEach(st => {
      let el;
      if (st.src) { el = new Image(); el.src = st.src; }
      else {
        const [x, y, w, h] = st.crop, k = 2.4;
        el = document.createElement('canvas'); el.width = Math.round(w * k); el.height = Math.round(h * k);
        const g = el.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, x, y, w, h, 0, 0, el.width, el.height);
      }
      el.className = 'layer'; stack.appendChild(el);
    });
    timeline();
  }
  const ref = new Image(); ref.onload = () => build(ref); ref.src = REF;

  /* ---------- left column: details one by one ---------- */
  ScrollTrigger.batch('.rv', {
    start: 'top 88%',
    onEnter: els => gsap.to(els, { autoAlpha: 1, y: 0, duration: 1, ease: 'power3.out', stagger: .14, overwrite: true }),
    onLeaveBack: els => gsap.to(els, { autoAlpha: 0, y: 34, duration: .4, overwrite: true }),
  });
  const countUp = el => {
    const end = +el.dataset.count, suf = el.dataset.suffix || '', s = performance.now();
    (function f(t) { const p = Math.min(1, (t - s) / 1800); el.textContent = Math.round(end * (1 - Math.pow(1 - p, 4))) + suf; if (p < 1) requestAnimationFrame(f); })(s);
  };
  ScrollTrigger.create({ trigger: '.stats', start: 'top 80%', once: true, onEnter: () => $$('[data-count]').forEach(countUp) });

  /* ---------- right column: construction timeline ---------- */
  const names = STAGES.map(s => s.name);
  const hud = $('#hud'), railFill = $('#railFill'), railLi = $$('#rail li'), caps = $$('.cap');
  let lastIdx = -1;
  function ui(p) {
    railFill.style.width = p * 100 + '%';
    const idx = Math.min(4, Math.round(p * 4));
    if (idx !== lastIdx) {
      lastIdx = idx; railLi.forEach((l, i) => l.classList.toggle('on', i <= idx));
      hud.textContent = `0${idx + 1} — ${names[idx]}`;
    }
  }

  function timeline() {
    const layers = $$('.layer');
    const tl = gsap.timeline({ defaults: { ease: 'power1.inOut' } });
    // each stage rises out of the previous one, from the ground up
    layers.forEach((el, k) => {
      if (k === 0) return;
      const at = k - .78, d = .68;
      tl.fromTo(el, { '--p': -14 }, { '--p': 100, duration: d, ease: 'none' }, at);
      tl.fromTo(el, { scale: 1.07, filter: 'contrast(1.05) saturate(1.06) brightness(1.18)' }, { scale: 1, filter: 'contrast(1.05) saturate(1.06) brightness(1)', duration: d + .3, ease: 'power2.out' }, at);
    });
    // slow camera push over the whole journey, and the frame widens for the final reveal
    tl.fromTo(stack, { scale: 1 }, { scale: 1.06, duration: 4, ease: 'none' }, 0);
    tl.fromTo(frame, { '--ar': 2.1 }, { '--ar': 2.35, duration: .7, ease: 'power2.inOut' }, 3.15);
    tl.fromTo($('#glow'), { opacity: 0 }, { opacity: .7, duration: .8, ease: 'none' }, 3.3);
    // captions
    caps.forEach((c, i) => {
      if (i > 0) tl.fromTo(c, { autoAlpha: 0, y: 22 }, { autoAlpha: 1, y: 0, duration: .3, ease: 'power3.out' }, i - .42);
      if (i < caps.length - 1) tl.to(c, { autoAlpha: 0, y: -16, duration: .2, ease: 'power2.in' }, i + .3);
    });
    tl.to({}, { duration: .01 }, 4);

    ScrollTrigger.create({
      trigger: '.story', start: 'top top', end: 'bottom bottom', scrub: .7, animation: tl,
      onUpdate: s => ui(s.progress), onRefresh: s => ui(s.progress),
    });
    ScrollTrigger.refresh();
  }

  /* ---------- floating dust over the frame ---------- */
  const cv = $('#dust'), cx = cv.getContext('2d'); let W = 0, H = 0, P = [];
  const size = () => { W = cv.width = cv.clientWidth; H = cv.height = cv.clientHeight; P = Array.from({ length: 46 }, () => ({ x: Math.random() * W, y: Math.random() * H, r: .6 + Math.random() * 1.6, v: .1 + Math.random() * .3, a: .2 + Math.random() * .5 })); };
  new ResizeObserver(size).observe(cv); size();
  (function loop() {
    requestAnimationFrame(loop);
    cx.clearRect(0, 0, W, H);
    P.forEach(p => { p.y -= p.v; p.x += Math.sin(p.y * .02) * .2; if (p.y < -4) { p.y = H + 4; p.x = Math.random() * W; }
      cx.fillStyle = `rgba(255,226,180,${p.a})`; cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, 6.3); cx.fill(); });
  })();

  /* ---------- finale: black screen with the Samskriti name ---------- */
  const paths = $$('.end__draw path'); paths.forEach(p => p.style.setProperty('--l', Math.ceil(p.getTotalLength()) + 2));
  const fin = gsap.timeline({ paused: true });
  fin.to(paths, { strokeDashoffset: 0, duration: 2.2, stagger: .1, ease: 'power2.out' }, 0)
     .to('.end__name span', { y: 0, duration: 1.4, ease: 'power4.out' }, .6)
     .to('.end__tag', { opacity: 1, duration: 1 }, 1.4)
     .to('.end__contact', { opacity: 1, duration: 1 }, 1.8)
     .to('.end__copy', { opacity: 1, duration: 1 }, 2.2);
  ScrollTrigger.create({ trigger: '#end', start: 'top 55%', onEnter: () => fin.play(), onLeaveBack: () => fin.reverse() });

  ScrollTrigger.create({ trigger: '#end', start: 'top 70px', end: 'bottom bottom', onToggle: s => document.body.classList.toggle('dark-end', s.isActive) });
  $('#yr').textContent = new Date().getFullYear();
  addEventListener('load', () => ScrollTrigger.refresh());
})();
