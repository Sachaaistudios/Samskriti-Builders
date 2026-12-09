/* Samskriti — scroll-driven 3D construction journey
   A single procedural villa is physically assembled as the visitor scrolls (Three.js + GSAP ScrollTrigger). */
(() => {
  const section = document.getElementById('journey');
  if (!section || !window.THREE || !window.gsap) return;
  gsap.registerPlugin(ScrollTrigger);

  const canvas = document.getElementById('jcanvas');
  const wrap = document.getElementById('jscene');
  const mobile = matchMedia('(max-width:900px)').matches;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch (e) { section.classList.add('no-webgl'); return; }
  if (THREE.ColorManagement) THREE.ColorManagement.legacyMode = false;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, mobile ? 1.5 : 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  /* ---------- procedural textures ---------- */
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const tex = (w, h, draw, rx = 1, ry = 1) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding; t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4; t.repeat.set(rx, ry); return t;
  };
  const speckle = (g, w, h, n, a, dark = true) => {
    for (let i = 0; i < n; i++) {
      g.fillStyle = dark ? `rgba(40,30,25,${rnd() * a})` : `rgba(255,245,230,${rnd() * a})`;
      g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2);
    }
  };
  const T = {
    brick: tex(256, 256, (g, w, h) => {
      g.fillStyle = '#cbb9a2'; g.fillRect(0, 0, w, h);
      for (let r = 0; r < 8; r++) for (let c = -1; c < 5; c++) {
        const l = 34 + rnd() * 9;
        g.fillStyle = `hsl(${12 + rnd() * 6},${42 + rnd() * 10}%,${l}%)`;
        g.fillRect(c * 64 + (r % 2) * 32 + 2, r * 32 + 2, 60, 28);
      }
      speckle(g, w, h, 900, .25);
    }),
    concrete: tex(256, 256, (g, w, h) => {
      g.fillStyle = '#cfc9bf'; g.fillRect(0, 0, w, h);
      speckle(g, w, h, 2200, .13); speckle(g, w, h, 500, .2, false);
      g.fillStyle = 'rgba(90,80,70,.07)'; for (let i = 0; i < 5; i++) g.fillRect(0, rnd() * h, w, 1 + rnd() * 3);
    }),
    wood: tex(128, 128, (g, w, h) => {
      g.fillStyle = '#8b5a36'; g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 2) { g.fillStyle = `rgba(40,20,10,${rnd() * .3})`; g.fillRect(x, 0, 1 + rnd() * 2, h); }
    }),
    stone: tex(256, 256, (g, w, h) => {
      g.fillStyle = '#5d564f'; g.fillRect(0, 0, w, h);
      for (let r = 0; r < 8; r++) { let x = -rnd() * 40; while (x < w) { const bw = 40 + rnd() * 50, l = 36 + rnd() * 18; g.fillStyle = `hsl(28,${6 + rnd() * 8}%,${l}%)`; g.fillRect(x + 1.5, r * 32 + 1.5, bw - 3, 29); x += bw; } }
      speckle(g, w, h, 900, .25);
    }),
    dirt: tex(256, 256, (g, w, h) => {
      g.fillStyle = '#8f6a58'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(${80 + rnd() * 50},${48 + rnd() * 26},${36 + rnd() * 18},.2)`; g.beginPath(); g.arc(rnd() * w, rnd() * h, 6 + rnd() * 22, 0, 7); g.fill(); }
      speckle(g, w, h, 2500, .3); speckle(g, w, h, 600, .25, false);
    }, 70, 70),
    lawn: tex(256, 256, (g, w, h) => {
      g.fillStyle = '#58783f'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${60 + rnd() * 40},${100 + rnd() * 40},${50},.2)`; g.beginPath(); g.arc(rnd() * w, rnd() * h, 8 + rnd() * 20, 0, 7); g.fill(); }
      speckle(g, w, h, 3000, .25);
    }, 30, 18),
    paver: tex(256, 256, (g, w, h) => {
      g.fillStyle = '#bdb6aa'; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(70,62,55,.55)'; g.lineWidth = 3;
      for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(0, i * 64); g.lineTo(w, i * 64); g.stroke(); g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, h); g.stroke(); }
      speckle(g, w, h, 1500, .15);
    }, 6, 3),
    glow: tex(64, 128, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#fff0cf'); gr.addColorStop(.6, '#ffc878'); gr.addColorStop(1, '#e8924a');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(80,40,10,.25)'; g.fillRect(w * .15, h * .45, w * .2, h * .5); g.fillRect(w * .62, h * .55, w * .22, h * .4);
    }),
    spark: tex(64, 64, (g, w, h) => {
      const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    }),
    sky: tex(4, 512, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#34354f'); gr.addColorStop(.28, '#675f7d'); gr.addColorStop(.46, '#c9988f'); gr.addColorStop(.56, '#f0c09b'); gr.addColorStop(1, '#f6cfa6');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    }),
  };
  T.sky.wrapS = T.sky.wrapT = THREE.ClampToEdgeWrapping; T.sky.repeat.set(1, 1);
  T.dirt.anisotropy = 8;

  /* ---------- scene, camera, lights ---------- */
  const scene = new THREE.Scene();
  scene.background = T.sky;
  scene.fog = new THREE.Fog(0xb98f88, 60, 170);
  const camera = new THREE.PerspectiveCamera(32, 1.5, 1, 300);
  const LOOK = new THREE.Vector3(2.0, 3.4, 0);
  const DIR = new THREE.Vector3(-12.6, 2.6, 28.6);
  const cam = { dolly: 0 };

  const hemi = new THREE.HemisphereLight(0xb9a9c6, 0x6a4a3e, 1.15); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffbb8c, 3.0);
  sun.position.set(-20, 15, 20); sun.castShadow = true;
  sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 20, bottom: -14, near: 1, far: 90 });
  sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
  scene.add(sun);
  const warm1 = new THREE.PointLight(0xffb15c, 0, 16, 1.6); warm1.position.set(3.5, 3.2, 8); scene.add(warm1);
  const warm2 = new THREE.PointLight(0xffb15c, 0, 14, 1.6); warm2.position.set(-3, 2.2, 7.5); scene.add(warm2);

  /* ---------- materials ---------- */
  const M = (o) => new THREE.MeshStandardMaterial(o);
  const concrete = M({ map: T.concrete, color: 0xb4aea5, roughness: .95 });
  const brick = M({ map: T.brick, roughness: .9 });
  const plaster = M({ color: 0xe2dccf, roughness: .92, transparent: true, opacity: 0 });
  const wood = M({ map: T.wood, roughness: .6 });
  const stone = M({ map: T.stone, roughness: .85, transparent: true, opacity: 0 });
  const frame = M({ color: 0x2b2724, roughness: .45, metalness: .45 });
  const glass = M({ color: 0xa9c4d0, roughness: .05, metalness: .25, transparent: true, opacity: 0, depthWrite: false });
  const glow = new THREE.MeshBasicMaterial({ map: T.glow, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
  const steel = M({ color: 0x8e959b, roughness: .5, metalness: .6 });
  const plank = M({ map: T.wood, color: 0xd1a874, roughness: .8 });
  const rebarM = M({ color: 0x8a5238, roughness: .6, metalness: .5 });
  const rebarLine = new THREE.LineBasicMaterial({ color: 0x74442f });
  const pit = M({ color: 0x4a3025, roughness: 1 });
  const mark = new THREE.MeshBasicMaterial({ color: 0xf6f1e7 });
  const ground = M({ map: T.dirt, roughness: 1 });
  const lawnM = M({ map: T.lawn, roughness: 1, transparent: true, opacity: 0 });
  const paverM = M({ map: T.paver, roughness: .9, transparent: true, opacity: 0 });
  const plotWall = M({ map: T.concrete, color: 0x9a958c, roughness: 1 });
  const cmpWall = M({ color: 0xd9d1c3, roughness: .9 });
  const charcoal = M({ color: 0x3a3430, roughness: .7 });

  /* ---------- helpers ---------- */
  const house = new THREE.Group(); scene.add(house);
  const tl = gsap.timeline({ paused: true, defaults: { ease: 'power2.out' } });

  function box(w, h, d, mat, o = {}) {
    const g = new THREE.BoxGeometry(w, h, d);
    const tile = o.tile || 2.2, uv = g.attributes.uv;
    const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) {
      const i = f * 4 + v; uv.setXY(i, uv.getX(i) * dims[f][0] / tile, uv.getY(i) * dims[f][1] / tile);
    }
    const p = o.pivot || [0, -1, 0];
    g.translate(-p[0] * w / 2, -p[1] * h / 2, -p[2] * d / 2);
    const m = new THREE.Mesh(g, mat);
    m.position.set(o.x || 0, o.y || 0, o.z || 0);
    m.castShadow = o.cast !== false; m.receiveShadow = true;
    (o.parent || house).add(m); return m;
  }
  const gated = [];
  const grow = (m, t, d, ax = 'y', from = .001, ease) =>
    gated.push([m, t]) && tl.fromTo(m.scale, { [ax]: from }, { [ax]: 1, duration: d, ease: ease || 'power2.out' }, t);
  const fade = (mat, t, d, to = 1) => tl.fromTo(mat, { opacity: 0 }, { opacity: to, duration: d, ease: 'none' }, t);

  /* ---------- environment (present in every stage) ---------- */
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), ground);
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  box(70, 1.7, .35, plotWall, { z: -11, x: 0, cast: false, parent: scene, tile: 3 });
  box(.35, 1.7, 26, plotWall, { x: -19, z: 1, cast: false, parent: scene, tile: 3 });
  box(.35, 1.7, 26, plotWall, { x: 19, z: 1, cast: false, parent: scene, tile: 3 });

  const leaf = [0x243a2b, 0x2b4731, 0x345239, 0x3a5a40].map(c => M({ color: c, roughness: 1 }));
  const trunkM = M({ color: 0x4a3626, roughness: 1 });
  const icoG = new THREE.IcosahedronGeometry(1, 2);
  function tree(x, z, h, o = {}) {
    const g = new THREE.Group();
    const t = new THREE.Mesh(new THREE.CylinderGeometry(.09 * h / 5, .15 * h / 5, h * .45, 6), trunkM);
    t.position.y = h * .22; t.castShadow = !!o.cast; g.add(t);
    const m = o.mat || leaf[Math.floor(rnd() * leaf.length)];
    for (let i = 0; i < 4; i++) {
      const c = new THREE.Mesh(icoG, m), r = h * (.2 + rnd() * .09);
      c.scale.set(r, r * (.85 + rnd() * .25), r);
      c.position.set((rnd() - .5) * h * .34, h * (.52 + i * .1) + rnd() * .3, (rnd() - .5) * h * .34);
      c.castShadow = !!o.cast; g.add(c);
    }
    g.position.set(x, 0, z); scene.add(g); return g;
  }
  for (let i = 0; i < 22; i++) tree(-34 + i * 3.2 + rnd() * 1.5, -14 - rnd() * 8, 8 + rnd() * 6);
  tree(-15.5, -1, 11, { cast: true }); tree(-17, 5, 9);
  tree(15.5, -3, 10.5, { cast: true }); tree(17, 4, 8.5);

  // rocks and soil heap on the raw plot
  const rockM = M({ color: 0x8a7565, roughness: 1 });
  for (let i = 0; i < 46; i++) {
    const x = (rnd() - .5) * 34, z = -9 + rnd() * 17;
    if (Math.abs(x) < 9.2 && z > -6.4 && z < 6.4) continue;
    const r = .1 + rnd() * .28, m = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), rockM);
    m.position.set(x, r * .4, z); m.rotation.set(rnd() * 3, rnd() * 3, 0); m.scale.y = .6; m.castShadow = true; scene.add(m);
  }
  const heap = new THREE.Mesh(new THREE.ConeGeometry(2.4, 1.2, 9), ground); heap.position.set(11.5, .5, 2); heap.scale.set(1, .7, 1.2); heap.castShadow = true; scene.add(heap);
  const sand = new THREE.Mesh(new THREE.ConeGeometry(1.7, 1.0, 9), M({ color: 0xb59a78, roughness: 1 })); sand.position.set(-11.5, .4, 3.5); sand.castShadow = true; scene.add(sand);
  const fade2 = [heap, sand];
  fade2.forEach(m => { m.material = m.material.clone(); m.material.transparent = true; });

  /* ---------- plan data ---------- */
  const COLX = [-7, -3.5, 0, 3.5, 7], COLZ = [-4.3, 0, 4.3];
  const Y0 = .45, H1 = 3.2, S1 = 3.65, S1T = 3.95, H2 = 3.0, R = 6.95, RT = 7.3, WT = .23;
  const cols = []; COLX.forEach(x => COLZ.forEach(z => cols.push([x, z])));

  /* ================= STAGE 1 — THE BEGINNING (0 → 2) ================= */
  const MY = .016;
  function mline(x1, z1, x2, z2, t, d) {
    const horiz = z1 === z2, len = Math.abs(horiz ? x2 - x1 : z2 - z1);
    const m = horiz
      ? box(len, .02, .16, mark, { x: Math.min(x1, x2), y: MY, z: z1, pivot: [-1, -1, 0], cast: false })
      : box(.16, .02, len, mark, { x: x1, y: MY, z: Math.min(z1, z2), pivot: [0, -1, -1], cast: false });
    grow(m, t, d, horiz ? 'x' : 'z', .001, 'power1.inOut'); return m;
  }
  mline(-7.9, -5.4, 7.9, -5.4, .1, .55); mline(7.9, -5.4, 7.9, 5.4, .6, .45);
  mline(-7.9, 5.4, 7.9, 5.4, 1.0, .55); mline(-7.9, -5.4, -7.9, 5.4, 1.4, .4);
  COLX.forEach((x, i) => mline(x, -4.3, x, 4.3, .9 + i * .12, .5));
  COLZ.forEach((z, i) => mline(-7, z, 7, z, 1.1 + i * .12, .55));
  [[-7.9, -5.4], [7.9, -5.4], [7.9, 5.4], [-7.9, 5.4], [0, -5.4], [0, 5.4]].forEach(([x, z], i) => {
    const s = box(.07, .55, .07, wood, { x, z, tile: .5 }); const tp = box(.1, .1, .1, M({ color: 0xc8402e }), { x, y: .52, z, cast: false });
    grow(s, .1 + i * .12, .4); grow(tp, .3 + i * .12, .3, 'y');
  });

  /* ================= STAGE 2 — STRONG FOUNDATION (2 → 4) ================= */
  const rebarGeo = (() => {
    const pts = [], s = .14;
    for (let k = 0; k < 6; k++) { const y = .1 + k * .3;
      [[-s, -s, s, -s], [s, -s, s, s], [s, s, -s, s], [-s, s, -s, -s]].forEach(([a, b, c, d]) => pts.push(a, y, b, c, y, d));
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); return g;
  })();
  cols.forEach(([x, z], i) => {
    const p = box(1.9, .03, 1.9, pit, { x, z, y: .01, cast: false, parent: house });
    tl.fromTo(p.scale, { x: .001, z: .001 }, { x: 1, z: 1, duration: .4 }, 2.0 + i * .03);
    const f = box(1.4, .5, 1.4, concrete, { x, z, y: 0 }); grow(f, 2.35 + i * .03, .4);
    const g = new THREE.Group(); g.position.set(x, Y0, z); house.add(g);
    [[-.14, -.14], [.14, -.14], [.14, .14], [-.14, .14]].forEach(([a, b]) => {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(.022, .022, 1.9, 5), rebarM); c.position.set(a, .95, b); c.castShadow = true; g.add(c);
    });
    g.add(new THREE.LineSegments(rebarGeo, rebarLine)); grow(g, 3.2 + i * .025, .45);
  });
  const plinthA = box(15.6, .22, 10.2, concrete, { y: 0 }); grow(plinthA, 2.95, .45);
  const plinthB = box(14.8, .23, 9.5, concrete, { y: .22 }); grow(plinthB, 3.3, .45);
  [[.2, .6], [.36, .6]].forEach(([h, d], i) => {
    const s = box(3.2, h, d, concrete, { x: -1.85, z: 5.35 + i * -.3 + .15 * 0, y: 0 }); s.position.z = 5.4 - i * .3; grow(s, 3.7 + i * .12, .3);
  });

  /* ================= STAGE 3 — STRUCTURAL STRENGTH (4 → 6) ================= */
  const colsG = [], colsU = [];
  cols.forEach(([x, z], i) => {
    const c = box(.4, H1, .4, concrete, { x, z, y: Y0 }); colsG.push(c); grow(c, 4.0 + i * .028, .5);
  });
  const beamsG = [];
  COLZ.forEach((z, i) => { const b = box(14.4, .45, .3, concrete, { x: -7.2, y: S1 - .45, z, pivot: [-1, -1, 0] }); grow(b, 4.55 + i * .06, .5, 'x'); });
  COLX.forEach((x, i) => { const b = box(.3, .45, 8.8, concrete, { x, y: S1 - .45, z: -4.4, pivot: [0, -1, -1] }); grow(b, 4.62 + i * .05, .5, 'z'); });
  const slab1 = box(14.8, .3, 9.4, concrete, { y: S1 }); grow(slab1, 4.95, .4);
  const balc = box(7.8, .3, 1.8, concrete, { x: 3.5, z: 5.3, y: S1 }); grow(balc, 5.25, .3);
  cols.forEach(([x, z], i) => { const c = box(.4, H2, .4, concrete, { x, z, y: S1T }); colsU.push(c); grow(c, 5.2 + i * .022, .4); });
  COLZ.forEach((z, i) => { const b = box(14.4, .45, .3, concrete, { x: -7.2, y: R - .45, z, pivot: [-1, -1, 0] }); grow(b, 5.5 + i * .05, .4, 'x'); });
  COLX.forEach((x, i) => { const b = box(.3, .45, 8.8, concrete, { x, y: R - .45, z: -4.4, pivot: [0, -1, -1] }); grow(b, 5.55 + i * .04, .4, 'z'); });
  const roof = box(15, .35, 9.6, concrete, { y: R }); grow(roof, 5.7, .3);
  const roofO = box(8.3, .35, 2.2, concrete, { x: 3.5, z: 5.6, y: R }); grow(roofO, 5.8, .2);
  // rebar tips left sticking out of the roof columns until the walls close in
  const tips = cols.map(([x, z], i) => {
    const g = new THREE.Group(); g.position.set(x, RT, z); house.add(g);
    [[-.14, -.14], [.14, -.14], [.14, .14], [-.14, .14]].forEach(([a, b]) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, .8, 5), rebarM); c.position.set(a, .4, b); g.add(c); });
    grow(g, 5.8 + i * .01, .15); tl.to(g.scale, { y: .001, duration: .25 }, 8.0); return g;
  });

  /* ================= STAGE 4 — TAKING SHAPE (6 → 8) ================= */
  const ops = [];
  function wall(o) {
    const { ax, c, from, to, y0, y1, list = [], n, finish = 'plaster' } = o, H = y1 - y0;
    const panels = []; let cur = from;
    list.slice().sort((a, b) => a.a - b.a).forEach(p => {
      if (p.a > cur) panels.push([cur, p.a, y0, y1]);
      if (p.s > .01) panels.push([p.a, p.b, y0, y0 + p.s]);
      if (p.h < H - .01) panels.push([p.a, p.b, y0 + p.h, y1]);
      cur = p.b; ops.push({ ...p, ax, c, n, y0 });
    });
    if (cur < to) panels.push([cur, to, y0, y1]);
    panels.forEach(([a, b, py0, py1]) => {
      const len = b - a, ph = py1 - py0, m = (a + b) / 2, isX = ax === 'x';
      const pos = isX ? { x: m, y: py0, z: c } : { x: c, y: py0, z: m };
      const w = box(isX ? len : WT, ph, isX ? WT : len, brick, { ...pos, tile: 1.2 });
      const st = o.t0 + ((py0 - y0) / H) * o.dur * .5 + ((a - from) / (to - from)) * o.dur * .25;
      grow(w, st, o.dur * .4);
      if (finish === 'plaster') box(isX ? len : WT + .04, ph, isX ? WT + .04 : len, plaster, { ...pos, cast: false });
    });
  }
  const FR = { ax: 'x' };
  wall({ ax: 'x', c: -4.3, from: -7, to: 7, y0: Y0, y1: S1, n: -1, t0: 6.1, dur: 1.0, list: [[-6, -4.2], [-2.8, -.8], [.8, 2.8], [4.2, 6.2]].map(([a, b]) => ({ a, b, s: .9, h: 2.5, kind: 'glass' })) });
  wall({ ax: 'x', c: 4.3, from: -3.5, to: 7, y0: Y0, y1: S1, n: 1, t0: 6.2, dur: 1.0, list: [{ a: -2.8, b: -.9, s: 0, h: 2.7, kind: 'door' }, { a: 3.9, b: 6.6, s: 0, h: 2.9, kind: 'glass' }] });
  wall({ ax: 'z', c: 7, from: -4.3, to: 4.3, y0: Y0, y1: S1, n: 1, t0: 6.3, dur: 1.0, list: [[-3.2, -1.2], [1.2, 3.2]].map(([a, b]) => ({ a, b, s: .9, h: 2.5, kind: 'glass' })) });
  wall({ ax: 'z', c: -3.5, from: -4.3, to: 4.3, y0: Y0, y1: S1, n: -1, t0: 6.4, dur: 1.0, list: [], finish: 'none' });
  wall({ ax: 'x', c: -4.3, from: -7, to: 7, y0: S1T, y1: R, n: -1, t0: 6.9, dur: .9, list: [[-6, -4.2], [-2.8, -.8], [.8, 2.8], [4.2, 6.2]].map(([a, b]) => ({ a, b, s: .9, h: 2.5, kind: 'glass' })) });
  wall({ ax: 'x', c: 4.3, from: -7, to: 7, y0: S1T, y1: R, n: 1, t0: 7.0, dur: .9, list: [{ a: -6.2, b: -4.2, s: .9, h: 2.6, kind: 'glass' }, { a: .4, b: 3.1, s: 0, h: 2.7, kind: 'glass' }, { a: 3.9, b: 6.6, s: 0, h: 2.7, kind: 'glass' }] });
  wall({ ax: 'z', c: 7, from: -4.3, to: 4.3, y0: S1T, y1: R, n: 1, t0: 7.05, dur: .9, list: [[-3.2, -1.2], [1.2, 3.2]].map(([a, b]) => ({ a, b, s: .9, h: 2.5, kind: 'glass' })) });
  wall({ ax: 'z', c: -7, from: -4.3, to: 4.3, y0: S1T, y1: R, n: -1, t0: 7.1, dur: .9, list: [[-3.2, -1.2], [1.2, 3.2]].map(([a, b]) => ({ a, b, s: .9, h: 2.5, kind: 'glass' })) });

  // parapet
  [[0, -4.3, 14.6, WT, 7.5], [-7, 0, WT, 8.6, 7.62], [7, 0, WT, 8.6, 7.62], [-3.7, 4.3, 7.0, WT, 7.7]].forEach(([x, z, w, d, t], i) => {
    const p = box(w, .6, d, brick, { x, y: RT, z, tile: 1.2 }); grow(p, t, .3);
    const q = box(w + (w > d ? 0 : .04), .6, d + (w > d ? .04 : 0), plaster, { x, y: RT, z, cast: false });
  });

  // window & door frames, glass, glow, doors
  const sillW = [];
  ops.forEach((p, i) => {
    const isX = p.ax === 'x', w = p.b - p.a, ph = p.h - p.s, m = (p.a + p.b) / 2, f = .07, dp = WT + .1;
    const y = p.y0 + p.s, up = p.y0 >= S1T ? 7.45 + (i % 5) * .05 : 6.95 + (i % 5) * .05;
    const P = (a, yy, z) => isX ? { x: a, y: yy, z } : { x: z, y: yy, z: a };
    const jamb = (a) => { const j = isX ? box(f, ph, dp, frame, { ...P(a, y, p.c), cast: false }) : box(dp, ph, f, frame, { ...P(a, y, p.c), cast: false }); grow(j, up, .3); };
    jamb(p.a + f / 2); jamb(p.b - f / 2);
    const head = isX ? box(w, f, dp, frame, { ...P(m, y + ph - f, p.c), cast: false }) : box(dp, f, w, frame, { ...P(m, y + ph - f, p.c), cast: false });
    grow(head, up + .08, .3, isX ? 'x' : 'z');
    if (p.s > .01) { const sl = isX ? box(w + .1, f * 1.3, dp + .1, frame, { ...P(m, y - .06, p.c), cast: false }) : box(dp + .1, f * 1.3, w + .1, frame, { ...P(m, y - .06, p.c), cast: false }); grow(sl, up + .1, .3, isX ? 'x' : 'z'); }
    if (p.kind === 'glass') {
      const gl = isX ? box(w - .12, ph - .12, .03, glass, { ...P(m, y + .06, p.c), cast: false }) : box(.03, ph - .12, w - .12, glass, { ...P(m, y + .06, p.c), cast: false });
      gl.renderOrder = 3;
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(w - .12, ph - .12), glow);
      const ip = P(m, y + .06 + (ph - .12) / 2, p.c - p.n * .55); pl.position.set(ip.x, ip.y, ip.z);
      if (!isX) pl.rotation.y = Math.PI / 2; pl.renderOrder = 2; house.add(pl);
    } else { // double timber door
      [-1, 1].forEach(sd => {
        const lf = isX ? box(w / 2 - .06, ph - .08, .07, wood, { ...P(m + sd * (w / 4), y + .02, p.c + p.n * .02), cast: false, tile: 1 }) : null;
        const hd = box(.03, .5, .05, M({ color: 0xc9a55a, metalness: .8, roughness: .3 }), { ...P(m + sd * .07, y + 1.05, p.c + p.n * .08), cast: false });
        lf.scale.set(1, .001, 1); hd.scale.set(1, .001, 1);
        tl.to(lf.scale, { y: 1, duration: .5 }, 8.6); tl.to(hd.scale, { y: 1, duration: .3 }, 9.0);
      });
    }
  });

  // scaffolding on the right flank
  const scaf = new THREE.Group(); house.add(scaf);
  const tube = (x1, y1, z1, x2, y2, z2, r = .035) => {
    const a = new THREE.Vector3(x1, y1, z1), b = new THREE.Vector3(x2, y2, z2), len = a.distanceTo(b);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 5), steel);
    m.position.copy(a).add(b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); m.castShadow = true; scaf.add(m); return m;
  };
  const SH = 7.6, rows = [7.75, 8.75], zs = [-4.4, -2.2, 0, 2.2, 4.4];
  const poles = [];
  rows.forEach(xr => zs.forEach(z => poles.push(tube(xr, 0, z, xr, SH, z))));
  [1.9, 3.8, 5.7, 7.6].forEach(y => { rows.forEach(xr => tube(xr, y, zs[0], xr, y, zs[4])); zs.forEach(z => tube(rows[0], y, z, rows[1], y, z)); });
  [3.8, 5.7].forEach(y => { const pk = box(1.0, .06, 8.6, plank, { x: 8.25, y, z: 0, tile: 1 }); scaf.add(pk); });
  for (let i = 0; i < 4; i++) tube(rows[1], i * 1.9, -4.4 + (i % 2) * 8.8, rows[1], (i + 1) * 1.9, 4.4 - (i % 2) * 8.8, .02);
  scaf.scale.y = .001; tl.to(scaf.scale, { y: 1, duration: 1.0, ease: 'power1.inOut' }, 6.0);
  tl.to(scaf.scale, { y: .001, duration: .6, ease: 'power2.in' }, 8.0);

  /* ================= STAGE 5 — A VISION REALIZED (8 → 10) ================= */
  // finishes
  fade(plaster, 8.05, .8);
  tl.to(concrete.color, { r: 1, g: .95, b: .88, duration: .8, ease: 'none' }, 8.1);
  fade(stone, 8.3, .6);
  const stonePanel = (x, y, z, w, h, d) => box(w, h, d, stone, { x, y, z, cast: false, tile: 1.4 });
  stonePanel(1.75, Y0, 4.3 + .15, 3.0, 2.75, .05);
  stonePanel(-3.5 - .15, Y0, 0, .06, 2.75, 7.6).rotation.y = 0;

  // timber slat feature + backing, soffits, door surround
  const slats = [];
  const slatPanel = (x0, x1, y0, y1, z, step) => {
    box(x1 - x0, y1 - y0, .04, charcoal, { x: (x0 + x1) / 2, y: y0, z, cast: false }).scale.y = 1;
    const bk = scene.children; // (kept simple)
    for (let x = x0 + .1; x < x1 - .05; x += step) { const s = box(.08, y1 - y0, .09, wood, { x, y: y0, z: z + .06, tile: 1 }); slats.push(s); }
  };
  const bkg = box(3.1, 3.0, .04, charcoal, { x: -1.75, y: S1T, z: 4.3 + .14, cast: false }); bkg.scale.y = .001; tl.to(bkg.scale, { y: 1, duration: .5 }, 8.3);
  for (let x = -3.25, i = 0; x < -.2; x += .14, i++) {
    const s = box(.08, 3.0, .09, wood, { x, y: S1T, z: 4.3 + .2, tile: 1 }); s.scale.y = .001; tl.to(s.scale, { y: 1, duration: .55 }, 8.35 + i * .012);
  }
  const soffit1 = box(8.2, .05, 1.95, wood, { x: 3.5, y: R - .05, z: 5.6, cast: false, tile: 1 }); soffit1.material = soffit1.material.clone(); soffit1.material.transparent = true;
  const soffit2 = box(7.6, .05, 1.6, wood, { x: 3.5, y: S1 - .05, z: 5.3, cast: false, tile: 1 }); soffit2.material = soffit1.material;
  tl.fromTo(soffit1.material, { opacity: 0 }, { opacity: 1, duration: .5, ease: 'none' }, 8.7);
  // balcony glass railing
  const rail = box(7.3, 1.05, .03, glass, { x: 3.65, y: S1T, z: 6.0, cast: false }); rail.renderOrder = 3;
  const rail2 = box(.03, 1.05, 1.6, glass, { x: 7.3, y: S1T, z: 5.2, cast: false }); rail2.renderOrder = 3;
  const topRail = box(7.34, .04, .06, frame, { x: 3.65, y: S1T + 1.05, z: 6.0, cast: false });
  const topRail2 = box(.06, .04, 1.62, frame, { x: 7.3, y: S1T + 1.05, z: 5.2, cast: false });
  [topRail, topRail2].forEach(r => { r.scale.set(.001, 1, .001); tl.to(r.scale, { x: 1, z: 1, duration: .5 }, 8.9); });
  fade(glass, 8.8, .5, .34);
  fade(glow, 9.0, .8, 1);
  tl.fromTo(warm1, { intensity: 0 }, { intensity: 14, duration: .8, ease: 'none' }, 9.1);
  tl.fromTo(warm2, { intensity: 0 }, { intensity: 8, duration: .8, ease: 'none' }, 9.2);

  // downlight glows
  const spM = new THREE.SpriteMaterial({ map: T.spark, color: 0xffc27a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const lights = [];
  const sp = (x, y, z, s) => { const m = new THREE.Sprite(spM); m.position.set(x, y, z); m.scale.set(s, s, 1); house.add(m); lights.push(m); };
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) sp(.6 + i * 2.1, R - .15, 5.0 + j * 1.0, 1.4);
  for (let i = 0; i < 3; i++) sp(.9 + i * 2.8, S1 - .15, 5.3, 1.1);
  sp(-4.2, 2.9, 4.3, 1.4); sp(-.4, 2.9, 4.7, 1.2); sp(-6.8, 1.6, 12.5, 1.3); sp(-3.2, 1.6, 12.5, 1.3);
  tl.fromTo(spM, { opacity: 0 }, { opacity: .9, duration: .6, ease: 'none' }, 9.3);

  // compound wall + gate
  const cw = (x0, x1) => { const w = box(x1 - x0, 1.0, .26, cmpWall, { x: x0, y: 0, z: 12.4, pivot: [-1, -1, 0], tile: 1.2 }); return w; };
  const cwL = cw(-18, -6.9), cwR = cw(-3.1, 18);
  cwL.position.x = -6.9; cwL.geometry.translate(-(11.1), 0, 0); cwL.geometry.translate(11.1 - 11.1, 0, 0);
  // re-anchor so they grow outward from the gate
  cwL.geometry.dispose(); cwL.geometry = new THREE.BoxGeometry(11.1, .9, .26); cwL.geometry.translate(-5.55, .5, 0); cwL.position.set(-6.9, 0, 12.4);
  cwR.geometry.dispose(); cwR.geometry = new THREE.BoxGeometry(21.1, 1.0, .26); cwR.geometry.translate(10.55, .5, 0); cwR.position.set(-3.1, 0, 12.4);
  grow(cwL, 8.3, .8, 'x'); grow(cwR, 8.3, .8, 'x');
  [-6.9, -3.1].forEach(x => { const p = box(.5, 2.4, .5, cmpWall, { x, z: 12.4, tile: 1 }); grow(p, 8.4, .5); });
  for (let x = -6.55; x < -3.3; x += .2) { const s = box(.1, 2.0, .08, wood, { x, z: 12.4, y: 0, tile: 1 }); s.scale.y = .001; tl.to(s.scale, { y: 1, duration: .4 }, 8.7 + (x + 6.55) * .05); }

  // lawn, paving, planting
  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(36, 24), lawnM); lawn.rotation.x = -Math.PI / 2; lawn.position.set(0, .012, 2.5); lawn.receiveShadow = true; scene.add(lawn);
  const pave = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 5.9), paverM); pave.rotation.x = -Math.PI / 2; pave.position.set(-4.7, .02, 7.55); pave.receiveShadow = true; scene.add(pave);
  const path = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 5.6), paverM); path.rotation.x = -Math.PI / 2; path.position.set(-1.85, .021, 7.8); path.receiveShadow = true; scene.add(path);
  fade(lawnM, 8.5, .9); fade(paverM, 8.7, .8);
  tl.to([heap.material, sand.material], { opacity: 0, duration: .5, ease: 'none' }, 8.4);

  const shrubM = [M({ color: 0x3d6a3a, roughness: 1 }), M({ color: 0x4a7a40, roughness: 1 })];
  const plants = [];
  for (let x = -6.6, i = 0; x < 7.6; x += 1.45, i++) {
    if (x > -3.4 && x < -.2) continue;
    const s = new THREE.Mesh(icoG, shrubM[i % 2]), r = .42 + rnd() * .22; s.scale.set(r, r * .75, r); s.position.set(x, r * .55, 4.95 + rnd() * .3); s.castShadow = true; scene.add(s); plants.push(s);
  }
  const sideShrub = [[-9, 5], [-9.4, 8], [9, 5.5], [9.6, 8.3], [12, 7]];
  sideShrub.forEach(([x, z]) => { const s = new THREE.Mesh(icoG, shrubM[0]), r = .7; s.scale.set(r, r * .8, r); s.position.set(x, .5, z); s.castShadow = true; scene.add(s); plants.push(s); });
  const orn = [tree(9.6, 8.2, 5.2, { mat: leaf[3], cast: true }), tree(-10, 7.6, 4.6, { mat: leaf[2], cast: true }), tree(2.4, 7.6, 3.4, { mat: leaf[3], cast: true })];
  plants.forEach((s, i) => { const t = s.scale.clone(); s.scale.set(.001, .001, .001); tl.to(s.scale, { x: t.x, y: t.y, z: t.z, duration: .6, ease: 'back.out(1.7)' }, 8.9 + i * .035); });
  orn.forEach((g, i) => { g.scale.setScalar(.001); tl.to(g.scale, { x: 1, y: 1, z: 1, duration: .9, ease: 'back.out(1.4)' }, 9.0 + i * .12); });

  // mood: golden hour deepens, camera eases in for the final reveal
  tl.to(sun, { intensity: 1.5, duration: 2, ease: 'none' }, 8);
  tl.to(hemi, { intensity: .8, duration: 2, ease: 'none' }, 8);
  tl.to(cam, { dolly: 1, duration: 2, ease: 'power1.inOut' }, 8);

  /* ---------- dust ---------- */
  const DN = mobile ? 140 : 260, dpos = new Float32Array(DN * 3), dvel = new Float32Array(DN);
  for (let i = 0; i < DN; i++) { dpos[i * 3] = (rnd() - .5) * 32; dpos[i * 3 + 1] = rnd() * 9; dpos[i * 3 + 2] = -9 + rnd() * 22; dvel[i] = .1 + rnd() * .25; }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  const dm = new THREE.PointsMaterial({ map: T.spark, color: 0xf0d3ae, size: .22, transparent: true, opacity: 0, depthWrite: false, sizeAttenuation: true });
  scene.add(new THREE.Points(dg, dm));
  tl.fromTo(dm, { opacity: 0 }, { opacity: .55, duration: .6, ease: 'none' }, .2);
  tl.to(dm, { opacity: .18, duration: 1.5, ease: 'none' }, 8.3);

  /* ---------- left-side UI driven by the same timeline ---------- */
  const stages = [...section.querySelectorAll('.jstage')];
  stages.forEach((el, i) => {
    if (i > 0) tl.fromTo(el, { autoAlpha: 0, y: 46 }, { autoAlpha: 1, y: 0, duration: .38, ease: 'power3.out' }, i * 2 + .02);
    if (i < stages.length - 1) tl.to(el, { autoAlpha: 0, y: -40, duration: .3, ease: 'power2.in' }, (i + 1) * 2 - .32);
  });
  const cap = document.getElementById('jcap');
  tl.fromTo(cap, { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: .5, ease: 'power2.out' }, 9.5);
  tl.to({}, { duration: .01 }, 10);

  const dots = [...section.querySelectorAll('#jprog li')], fill = document.getElementById('jprogFill'), hud = document.getElementById('jhud');
  const names = ['The Beginning', 'Strong Foundation', 'Structural Strength', 'Taking Shape', 'A Vision Realized'];
  let lastIdx = -1;
  function ui(p) {
    fill.style.width = (p * 100) + '%';
    const idx = Math.min(4, Math.floor(p * 5 + .0001));
    if (idx !== lastIdx) {
      lastIdx = idx; dots.forEach((d, i) => d.classList.toggle('on', i <= idx));
      hud.textContent = `0${idx + 1} / 05 — ${names[idx]}`;
    }
  }

  ScrollTrigger.create({
    trigger: section, start: 'top top', end: 'bottom bottom', scrub: .8,
    animation: tl, onUpdate: self => ui(self.progress), onRefresh: self => ui(self.progress),
  });

  /* ---------- sizing + render loop ---------- */
  function resize() {
    const w = wrap.clientWidth, h = wrap.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    camera.fov = w / h < 1 ? 46 : w / h < 1.3 ? 38 : 33; camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(wrap); resize();

  let visible = true; new IntersectionObserver(([e]) => visible = e.isIntersecting, { rootMargin: '100px' }).observe(section);
  const tmp = new THREE.Vector3();
  let last = performance.now();
  (function frame(now) {
    requestAnimationFrame(frame);
    if (!visible) return;
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    const a = camera.aspect, fit = a < 1.3 ? Math.min(1.9, 1.3 / a * .9 + .25) : 1;
    tmp.copy(DIR).multiplyScalar(fit * (1 - .04 * cam.dolly));
    camera.position.copy(LOOK).add(tmp); camera.position.y += cam.dolly * .5;
    camera.lookAt(LOOK.x, LOOK.y + cam.dolly * .25, LOOK.z);
    const tm = tl.time(); for (let i = 0; i < gated.length; i++) gated[i][0].visible = tm >= gated[i][1] - .001;
    const p = dg.attributes.position.array;
    for (let i = 0; i < DN; i++) {
      p[i * 3 + 1] += dvel[i] * dt; p[i * 3] += Math.sin(now * .0004 + i) * dt * .12;
      if (p[i * 3 + 1] > 9) p[i * 3 + 1] = 0;
    }
    dg.attributes.position.needsUpdate = true;
    renderer.render(scene, camera);
  })(last);
  addEventListener('load', () => ScrollTrigger.refresh());
})();
