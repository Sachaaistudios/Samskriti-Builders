(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Preloader ---------- */
  document.body.classList.add('locked');
  $$('.ld').forEach(p => p.style.setProperty('--l', Math.ceil(p.getTotalLength()) + 2));
  const num = $('#loadNum'), bar = $('#loadBar'), loader = $('#loader');
  const dur = reduce ? 200 : 2400, t0 = performance.now();
  (function tick(t) {
    const p = clamp((t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
    num.textContent = String(Math.round(e * 100)).padStart(3, '0');
    bar.style.width = e * 100 + '%';
    if (p < 1) return requestAnimationFrame(tick);
    setTimeout(() => {
      loader.classList.add('done');
      document.body.classList.remove('locked');
      document.body.classList.add('ready');
    }, 250);
  })(t0);

  /* ---------- Split headings into words ---------- */
  $$('.split').forEach(el => {
    const words = el.textContent.trim().split(/\s+/);
    el.setAttribute('aria-label', el.textContent.trim());
    el.innerHTML = words.map((w, i) => `<span class="w" aria-hidden="true"><span style="--i:${i}">${w}</span></span>`).join(' ');
  });

  /* ---------- Reveal on view + counters ---------- */
  const countUp = el => {
    const end = +el.dataset.count, suf = el.dataset.suffix || '', d = 1800, s = performance.now();
    (function f(t) {
      const p = clamp((t - s) / d);
      el.textContent = Math.round(end * (1 - Math.pow(1 - p, 4))) + suf;
      if (p < 1) requestAnimationFrame(f);
    })(s);
  };
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add('in');
    $$('[data-count]', e.target).forEach(countUp);
    if (e.target.dataset.count) countUp(e.target);
    io.unobserve(e.target);
  }), { threshold: .2 });
  $$('.split,.fade,.about__media,.stats').forEach(el => io.observe(el));

  /* ---------- Nav: hide on scroll down, progress bar ---------- */
  const nav = $('#nav'), prog = $('#progress');
  let lastY = 0;
  /* ---------- Services accordion + preview ---------- */
  const items = $$('.svc__item'), svcImg = $('#svcImg');
  items.forEach(it => $('.svc__row', it).addEventListener('click', () => {
    items.forEach(o => o.classList.toggle('is-open', o === it && !it.classList.contains('is-open') ? true : false));
    if (!it.classList.contains('is-open')) return;
    swap(it.dataset.img);
  }));
  items.forEach(it => it.addEventListener('mouseenter', () => swap(it.dataset.img)));
  function swap(src) {
    if (svcImg.getAttribute('src') === src) return;
    svcImg.classList.add('swap');
    setTimeout(() => { svcImg.src = src; svcImg.classList.remove('swap'); }, 350);
  }

  /* ---------- Scroll-driven stuff ---------- */
  const proj = $('.projects'), track = $('#projTrack'), projNum = $('#projNum');
  const steps = $$('.step'), fill = $('#stepsFill'), stepsEl = $('#steps');
  const par = $$('[data-parallax]');
  const heroImg = $('.hero__img');

  function onScroll() {
    const y = scrollY, vh = innerHeight;
    prog.style.width = (y / (document.documentElement.scrollHeight - vh)) * 100 + '%';
    nav.classList.toggle('solid', y > 60);
    nav.classList.toggle('hide', y > lastY && y > 400 && !$('#navLinks').classList.contains('open'));
    lastY = y;

    // hero parallax
    if (y < vh * 1.2) heroImg.style.translate = `0 ${y * .18}px`;

    // generic image parallax
    par.forEach(img => {
      const r = img.parentElement.getBoundingClientRect();
      if (r.bottom < -100 || r.top > vh + 100) return;
      const k = +img.dataset.parallax, off = (r.top + r.height / 2 - vh / 2) * k;
      img.style.transform = `translateY(${off}px) scale(${img.parentElement.classList.contains('imgreveal') ? 1.2 : 1.12})`;
    });

    // horizontal projects
    if (innerWidth > 960) {
      const r = proj.getBoundingClientRect(), p = clamp(-r.top / (r.height - vh));
      const max = track.scrollWidth - innerWidth;
      track.style.transform = `translate3d(${-p * max}px,0,0)`;
      projNum.textContent = String(Math.min(4, Math.floor(p * 4.0001) + 1)).padStart(2, '0');
    }

    // process timeline
    const sr = stepsEl.getBoundingClientRect();
    fill.style.height = clamp((vh * .6 - sr.top) / sr.height) * 100 + '%';
    steps.forEach(s => s.classList.toggle('on', s.getBoundingClientRect().top < vh * .65));
  }
  addEventListener('scroll', () => requestAnimationFrame(onScroll), { passive: true });
  addEventListener('resize', onScroll);
  onScroll();

  /* ---------- Mobile menu ---------- */
  const burger = $('#burger'), links = $('#navLinks');
  burger.addEventListener('click', () => {
    burger.classList.toggle('open'); links.classList.toggle('open');
  });
  $$('a', links).forEach(a => a.addEventListener('click', () => { burger.classList.remove('open'); links.classList.remove('open'); }));

  /* ---------- Cursor + magnetic buttons ---------- */
  if (matchMedia('(hover:hover) and (pointer:fine)').matches) {
    $$('.magnetic').forEach(b => {
      b.addEventListener('mousemove', e => {
        const r = b.getBoundingClientRect();
        b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * .25}px,${(e.clientY - r.top - r.height / 2) * .35}px)`;
      });
      b.addEventListener('mouseleave', () => b.style.transform = '');
    });
  }

  /* ---------- Form (front-end only until backend is connected) ---------- */
  $('#form').addEventListener('submit', e => {
    e.preventDefault();
    const b = $('#formBtn'); b.textContent = 'Thank you — we will be in touch';
    e.target.reset(); setTimeout(() => b.textContent = 'Send enquiry', 4000);
  });

  $('#yr').textContent = new Date().getFullYear();
})();
