/* Samskriti — split-screen scroll story.
   Left: one construction step at a time. Right: the same house, built step by step as you scroll. */
(() => {
  gsap.registerPlugin(ScrollTrigger);
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];

  const layers = $$('.layer'), N = layers.length;
  const ticks = $$('#ticks i'), hud = $('#hud'), stack = $('#stack');
  const names = layers.map(l => l.alt);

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

  /* ---------- right column: each step rises out of the previous one ---------- */
  let last = -1;
  function ui(p) {
    const idx = Math.min(N - 1, Math.round(p * (N - 1)));
    if (idx === last) return;
    last = idx;
    ticks.forEach((t, i) => t.classList.toggle('on', i <= idx));
    hud.textContent = `Step ${String(idx + 1).padStart(2, '0')} — ${names[idx]}`;
  }

  const tl = gsap.timeline({ defaults: { ease: 'none' } });
  layers.forEach((el, k) => {
    if (k === 0) return;
    const at = k - .9, d = .8;
    tl.fromTo(el, { '--p': -26 }, { '--p': 100, duration: d }, at);
    tl.fromTo(el, { scale: 1.05 }, { scale: 1, duration: d, ease: "power2.out" }, at);
  });
  tl.fromTo(stack, { scale: 1 }, { scale: 1.035, duration: N - 1 }, 0);
  tl.to({}, { duration: .01 }, N - 1);

  ScrollTrigger.create({
    trigger: '.story', start: 'top top', end: 'bottom bottom', scrub: .9, animation: tl,
    onUpdate: s => ui(s.progress), onRefresh: s => ui(s.progress),
  });

  /* ---------- finale: black screen with the Samskriti name ---------- */
  const paths = $$('.end__draw path'); paths.forEach(p => p.style.setProperty('--l', Math.ceil(p.getTotalLength()) + 2));
  const fin = gsap.timeline({ paused: true });
  fin.to(paths, { strokeDashoffset: 0, duration: 2.2, stagger: .1, ease: 'power2.out' }, 0)
     .to('.end__big span', { y: 0, duration: 1.6, ease: 'power4.out' }, .5)
     .to('.end__tag', { opacity: 1, duration: 1 }, 1.2)
     .to('.end__contact', { opacity: 1, duration: 1 }, 1.5)
     .to('.end__row', { opacity: 1, duration: 1 }, 2);
  ScrollTrigger.create({ trigger: '#end', start: 'top 55%', onEnter: () => fin.play(), onLeaveBack: () => fin.reverse() });

  $('#yr').textContent = new Date().getFullYear();
  addEventListener('load', () => ScrollTrigger.refresh());
})();
