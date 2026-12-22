// The 3D parts of the page. If anything here fails, the flat illustrated version stays.
const root = document.documentElement;
const finals = [...document.querySelectorAll('.lay dd')].map(d => [d, d.textContent]);
const flat = () => {
  root.classList.remove('live', 'ready');
  document.querySelectorAll('.intro, .lay, .strike').forEach(e => { e.removeAttribute('style'); e.inert = false; });
  finals.forEach(([d, t]) => { d.textContent = t; });
};

if (root.classList.contains('live')) {
  import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js').then(start).catch(e => { console.warn('3D unavailable', e); flat(); });
}

function start(T) {
  const C = { ink: '#062f38', petrol: '#0a3a44', aqua: '#8fdcd6', foam: '#e8fbf5', sand: '#ffc845', coral: '#ff6b4a', magenta: '#c2255c', plum: '#6b2057', gold: '#ffb400' };
  const phone = matchMedia('(max-width:760px)');
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const views = [];

  /* ---------- shared helpers ---------- */
  const mat = (color, more) => new T.MeshStandardMaterial({ color, roughness: .8, flatShading: true, ...more });
  const mesh = (geo, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; };

  // Rock textures: sandstone dots, limestone bricks, shale dashes
  const rock = (color, kind) => {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = color; g.fillRect(0, 0, 256, 256);
    g.fillStyle = g.strokeStyle = kind === 'dash' ? '#ffffff38' : '#062f3838';
    g.lineWidth = 5; g.lineCap = 'round';
    if (kind === 'dots') for (let i = 0; i < 46; i++) { g.beginPath(); g.arc(i * 83 % 256, i * 47 % 256, 3 + i % 3 * 1.5, 0, 7); g.fill(); }
    if (kind === 'brick') for (let r = 0; r < 4; r++) { g.strokeRect(-4, r * 64, 264, 64); for (let b = 0; b < 2; b++) { g.beginPath(); g.moveTo(b * 128 + r % 2 * 64 + 32, r * 64); g.lineTo(b * 128 + r % 2 * 64 + 32, r * 64 + 64); g.stroke(); } }
    if (kind === 'dash') for (let r = 0; r < 8; r++) for (let b = 0; b < 2; b++) { const x = b * 128 + r % 2 * 64 + 16; g.beginPath(); g.moveTo(x, r * 32 + 16); g.lineTo(x + 46, r * 32 + 16); g.stroke(); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4;
    return t;
  };

  const view = (canvas, fov, shadows) => {
    const r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(devicePixelRatio, phone.matches ? 1.5 : 2));
    r.shadowMap.enabled = shadows && !phone.matches;
    r.shadowMap.type = T.PCFSoftShadowMap;
    const v = { r, canvas, scene: new T.Scene(), cam: new T.PerspectiveCamera(fov, 1, .1, 120), on: true, w: 1, h: 1, tick() {}, fit() {} };
    v.scene.add(new T.HemisphereLight('#ffffff', '#7a5a8a', 1.9));
    const sun = v.sun = new T.DirectionalLight('#fff3d8', 2.6);
    sun.position.set(9, 14, 5); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.normalBias = .05;
    Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -11, far: 45 });
    v.scene.add(sun);
    new ResizeObserver(() => {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      v.w = w; v.h = h; r.setSize(w, h, false);
      v.cam.aspect = w / h; v.fit(); v.cam.updateProjectionMatrix();
    }).observe(canvas);
    new IntersectionObserver(([e]) => { v.on = e.isIntersecting; }, { rootMargin: '80px' }).observe(canvas);
    canvas.addEventListener('webglcontextlost', flat);
    views.push(v);
    return v;
  };

  /* ---------- 1. The drill journey ---------- */
  const hero = document.querySelector('.hero'), stage = document.querySelector('.stage');
  const intro = document.querySelector('.intro'), strike = document.querySelector('.strike'), drillBtn = document.getElementById('drill');
  const lays = [...document.querySelectorAll('.lay')];
  const goals = lays.map(l => { const dd = l.querySelector('dd'); return { dd, n: parseInt(dd.textContent), unit: dd.textContent.replace(/\d+/, '') }; });
  {
    const v = view(document.getElementById('earth'), 34, true), { scene, cam } = v;
    const world = new T.Group(); scene.add(world);
    const HALF = 4, N = 22, THICK = 1.75, WELL = .5;
    const skin = [['sand', 'dots'], ['coral', 'brick'], ['magenta', 'dash'], ['plum', 'dash'], ['gold', 'dots']];
    const height = (i, x, z) => -i * THICK + (i > 4 ? 0 : .17 * Math.sin(x * .95 + i * 2.1) + .15 * Math.cos(z * .85 + i * 1.4));

    // One slab of rock with the front quarter cut away so the well is visible
    const slab = i => {
      const pos = [], uv = [], step = HALF * 2 / N, at = k => -HALF + k * step;
      const solid = (a, b) => a >= 0 && b >= 0 && a < N && b < N && !(a >= N / 2 && b >= N / 2);
      const quad = (a, b, c, d, map) => [a, b, c, a, c, d].forEach(p => { pos.push(...p); uv.push(...map(p)); });
      const over = p => [p[0] / 3, p[2] / 3], front = p => [p[0] / 3, p[1] / 3], side = p => [p[2] / 3, p[1] / 3];
      for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) {
        if (!solid(a, b)) continue;
        const [x, X, z, Z] = [at(a), at(a + 1), at(b), at(b + 1)];
        const t = (x, z) => [x, height(i, x, z), z], u = (x, z) => [x, height(i + 1, x, z), z];
        quad(t(x, z), t(x, Z), t(X, Z), t(X, z), over);
        quad(u(x, z), u(X, z), u(X, Z), u(x, Z), over);
        if (!solid(a, b + 1)) quad(t(x, Z), u(x, Z), u(X, Z), t(X, Z), front);
        if (!solid(a, b - 1)) quad(t(X, z), u(X, z), u(x, z), t(x, z), front);
        if (!solid(a + 1, b)) quad(t(X, Z), u(X, Z), u(X, z), t(X, z), side);
        if (!solid(a - 1, b)) quad(t(x, z), u(x, z), u(x, Z), t(x, Z), side);
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      g.computeVertexNormals();
      return mesh(g, new T.MeshStandardMaterial({ map: rock(C[skin[i][0]], skin[i][1]), roughness: .9 }));
    };
    const slabs = skin.map((_, i) => { const s = slab(i); world.add(s); return s; });

    // Everything standing on the surface
    const top = new T.Group(); world.add(top);
    const dark = mat(C.ink), pale = mat(C.foam);
    const beam = (a, b, r = .045, m = dark) => {
      const A = new T.Vector3(...a), B = new T.Vector3(...b), o = mesh(new T.CylinderGeometry(r, r, A.distanceTo(B), 6), m);
      o.position.copy(A).add(B).multiplyScalar(.5);
      o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), B.sub(A).normalize());
      return o;
    };
    const rig = new T.Group(); rig.position.set(WELL, .55, WELL); top.add(rig);
    rig.add(mesh(new T.BoxGeometry(3.1, .16, 3.1), dark));
    [[-1, -1], [-1, 1], [1, -1]].forEach(([x, z]) => rig.add(mesh(new T.BoxGeometry(.24, .9, .24), dark, x * 1.3, -.4, z * 1.3)));
    const wide = y => mix(1.05, .28, y / 4.4), ring = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    ring.forEach(([x, z], k) => {
      const [X, Z] = ring[(k + 1) % 4];
      rig.add(beam([x * 1.05, 0, z * 1.05], [x * .28, 4.4, z * .28], .075));
      for (let s = 0; s < 5; s++) {
        const y = s * .88, Y = y + .88, a = wide(y), b = wide(Y);
        rig.add(beam([x * b, Y, z * b], [X * b, Y, Z * b], .035), beam([x * a, y, z * a], [X * b, Y, Z * b], .028), beam([X * a, y, Z * a], [x * b, Y, z * b], .028));
      }
    });
    rig.add(mesh(new T.BoxGeometry(.8, .26, .8), mat(C.sand), 0, 4.5, 0), beam([0, 4.6, 0], [0, 5.5, 0], .03));
    const flag = mesh(new T.PlaneGeometry(.8, .42, 8, 1), mat(C.coral, { side: T.DoubleSide }), .42, 5.28, 0); rig.add(flag);
    const block = mesh(new T.BoxGeometry(.36, .5, .36), mat(C.sand), 0, 2.6, 0); rig.add(block);

    const house = (x, z, w, h, d, wall, roof) => {
      const y = height(0, x, z), g = new T.Group(); g.position.set(x, y, z);
      g.add(mesh(new T.BoxGeometry(w, h, d), mat(wall), 0, h / 2 - .1, 0), mesh(new T.BoxGeometry(w + .16, .12, d + .16), mat(roof), 0, h - .06, 0));
      const lit = mat('#ffe9a8', { emissive: '#ffd36b', emissiveIntensity: .7 });
      for (let k = 0; k < 2; k++) g.add(mesh(new T.BoxGeometry(.24, .26, .04), lit, (k - .5) * w * .5, h * .5, d / 2), mesh(new T.BoxGeometry(.04, .26, .24), lit, w / 2, h * .5, (k - .5) * d * .5));
      top.add(g);
    };
    house(-2.6, 1.9, 1.5, .95, 1.2, C.magenta, C.plum);
    house(2.5, -2.3, 1.3, .75, 1.5, C.foam, C.coral);
    [[-3.2, -1], [-3.3, -3.1], [-1.7, -3.2], [.5, -3.3], [-2.2, -1.9], [3.4, -.7], [-.9, 3.3]].forEach(([x, z], k) => {
      const y = height(0, x, z), s = .8 + k % 3 * .2;
      top.add(mesh(new T.CylinderGeometry(.05, .07, .4, 5), dark, x, y + .15, z), mesh(new T.ConeGeometry(.34 * s, .9 * s, 7), mat('#2b8488'), x, y + .3 + .45 * s, z), mesh(new T.ConeGeometry(.25 * s, .7 * s, 7), mat('#46aeb0'), x, y + .3 + .85 * s, z));
    });
    const clouds = [[-3.6, 5, -2.4], [3.4, 6, -3.2], [-1.2, 6.8, -4.6]].map(([x, y, z], k) => {
      const g = new T.Group(); g.position.set(x, y, z); g.userData.x = x;
      [[0, 0, .55], [.6, -.08, .4], [-.6, -.1, .42], [.15, .28, .4]].forEach(([a, b, r]) => g.add(mesh(new T.IcosahedronGeometry(r, 1), mat('#ffffff'), a, b, 0)));
      g.scale.setScalar(1 - k * .15); world.add(g); return g;
    });

    // Drill string and bit
    const drill = new T.Group(); drill.position.set(WELL, 0, WELL); world.add(drill);
    const pipe = mesh(new T.CylinderGeometry(.09, .09, 1, 10), pale); pipe.geometry.translate(0, .5, 0); drill.add(pipe);
    const bit = new T.Group(); drill.add(bit);
    bit.add(mesh(new T.CylinderGeometry(.2, .16, .3, 8), dark, 0, .15, 0));
    for (let k = 0; k < 3; k++) {
      const a = k / 3 * Math.PI * 2, c = mesh(new T.ConeGeometry(.21, .46, 7), mat(C.sand, { metalness: .35, roughness: .4 }), Math.cos(a) * .17, -.14, Math.sin(a) * .17);
      c.rotation.set(Math.PI - Math.sin(a) * .5, 0, Math.cos(a) * -.5); bit.add(c);
    }
    const glow = new T.PointLight('#ffb54a', 0, 5); glow.position.set(.4, -.2, .4); bit.add(glow);

    // A different specimen comes loose from each layer
    const shiny = (color, e) => mat(color, { roughness: .18, metalness: .25, emissive: color, emissiveIntensity: e });
    const globe = new T.Group();
    globe.add(mesh(new T.IcosahedronGeometry(.62, 2), shiny(C.aqua, .15)));
    for (let k = 0; k < 20; k++) {
      const y = 1 - (k + .5) / 10, a = k * 2.4, r = Math.sqrt(1 - y * y);
      globe.add(mesh(new T.SphereGeometry(.065, 8, 6), shiny(C.coral, .5), Math.cos(a) * r * .64, y * .64, Math.sin(a) * r * .64));
    }
    const gems = [
      mesh(new T.OctahedronGeometry(.72), shiny(C.aqua, .25)),
      mesh(new T.DodecahedronGeometry(.62), shiny(C.sand, .25)),
      mesh(new T.IcosahedronGeometry(.66), shiny(C.coral, .3)),
      globe
    ];
    gems.forEach(g => world.add(g));

    // Rock chips from the bit, and the gusher
    const CH = 90, chips = new T.InstancedMesh(new T.TetrahedronGeometry(.1), new T.MeshStandardMaterial({ flatShading: true }), CH);
    const bits = Array.from({ length: CH }, () => ({ p: new T.Vector3(0, -99, 0), v: new T.Vector3(), life: 0 }));
    const DR = phone.matches ? 170 : 340, drops = new T.InstancedMesh(new T.IcosahedronGeometry(.11, 0), mat(C.sand, { emissive: C.gold, emissiveIntensity: .45, roughness: .25 }), DR);
    chips.frustumCulled = drops.frustumCulled = false;
    world.add(chips, drops);
    const seeds = Array.from({ length: DR }, (_, i) => ({ o: i / DR, a: Math.random() * 6.28, s: .35 + Math.random() * 1.5, up: 7 + Math.random() * 2.6 }));
    const M = new T.Object3D(), tint = new T.Color();
    let next = 0;

    // Scroll sets a target depth, the scene eases towards it
    const LEAD = .13, SPAN = .175, END = LEAD + SPAN * 4;
    let p = -1, spin = 0, turn = 0, push = 0, drag = null, mx = 0, my = 0, shown = '';
    const sky = [C.aqua, '#17616a', '#0a3a44', '#0a3a44'].map(c => new T.Color(c)), bg = new T.Color();
    const range = () => { const b = hero.getBoundingClientRect(); return { b, run: b.height - stage.offsetHeight }; };

    stage.addEventListener('pointermove', e => {
      mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5;
      if (drag !== null) { push = (e.clientX - drag) * .006; turn += push; drag = e.clientX; }
    });
    stage.addEventListener('pointerdown', e => { if (!e.target.closest('a,button')) { drag = e.clientX; stage.classList.add('grab'); } });
    ['pointerup', 'pointercancel', 'blur'].forEach(n => addEventListener(n, () => { drag = null; stage.classList.remove('grab'); }));

    // Hold to drill: pressing the button is the same as scrolling
    let holding = false;
    const hold = on => e => {
      if (e.type.startsWith('key')) { if (e.key !== ' ' && e.key !== 'Enter') return; e.preventDefault(); }
      holding = on; drillBtn.classList.toggle('held', on);
    };
    drillBtn.addEventListener('pointerdown', hold(true)); drillBtn.addEventListener('keydown', hold(true));
    drillBtn.addEventListener('keyup', hold(false)); drillBtn.addEventListener('blur', hold(false));
    drillBtn.addEventListener('contextmenu', e => e.preventDefault());
    ['pointerup', 'pointercancel'].forEach(n => addEventListener(n, hold(false)));

    // On upright screens the derrick starts below the intro, however tall that is
    let sink = .33;
    v.fit = () => { sink = Math.max(.33, (intro.offsetTop + intro.offsetHeight) / v.h - .26); };
    document.fonts.ready.then(v.fit);

    v.tick = (dt, now) => {
      const { b, run } = range();
      if (holding) scrollBy({ top: run * .11 * dt, behavior: 'instant' });
      const goal = clamp(-b.top / run);
      if (p < 0) p = goal;
      const was = p; p += (goal - p) * (1 - Math.exp(-dt * 5));
      const speed = Math.abs(p - was) / Math.max(dt, .001), busy = clamp(speed * 9);
      const small = v.w < v.h;

      // Which layer, and how far through it
      const k = (p - LEAD) / SPAN, live = clamp(Math.floor(k), 0, 3);
      const gush = ease(END + .01, END + .07, p), away = ease(0, LEAD, p);
      let lift = 0;
      const lifts = [0, 0, 0, 0, 0];
      for (let i = 3; i >= 0; i--) {
        const open = ease(i + .12, i + .4, k) * (1 - ease(i + .82, i + 1.05, k));
        lift += open * 1.15; lifts[i] = lift;
        const g = gems[i], out = ease(i + .15, i + .5, k), base = -(i + 1) * THICK + .55;
        const orbit = now * .5 + i * Math.PI / 2;
        g.visible = out > .01 && (k < i + 1.12 || gush > 0);
        g.scale.setScalar(Math.max(.001, gush > 0 && k > i + 1.1 ? gush : out * (1 - ease(i + .85, i + 1.1, k))));
        if (gush > 0) g.position.set(WELL + Math.cos(orbit) * 3.6, 3.4 + Math.sin(now + i) * .3, WELL + Math.sin(orbit) * 3.6);
        else g.position.set(mix(.2, 2.35, out), base + Math.sin(now * 1.6 + i) * .1, mix(.2, 2.35, out));
        g.rotation.set(now * .35 + i, now * .8, 0);
      }
      slabs.forEach((s, i) => { s.position.y = lifts[i]; });
      top.position.y = lifts[0];

      // Drill
      const depth = mix(-.1, -THICK * 4.45, ease(LEAD * .4, END + .02, p) * .35 + clamp((p - LEAD * .4) / (END + .02 - LEAD * .4)) * .65);
      const head = 3 + lifts[0];
      spin += dt * (1.5 + busy * 22);
      drill.position.y = depth; bit.rotation.y = spin; pipe.rotation.y = spin; pipe.scale.y = head - depth;
      block.position.y = 2.6 + Math.sin(now * 3) * busy * .15;
      glow.intensity = busy * 14;

      if (busy > .12 && p < END) for (let j = 0; j < 2; j++) {
        const c = bits[next]; c.life = 1;
        c.p.set(WELL, depth, WELL); c.v.set(Math.random() * 2.6, 1.5 + Math.random() * 2.6, Math.random() * 2.6);
        chips.setColorAt(next, tint.set(C[skin[clamp(Math.floor(-depth / THICK), 0, 4)][0]])); chips.instanceColor.needsUpdate = true;
        next = (next + 1) % CH;
      }
      bits.forEach((c, i) => {
        if (c.life > 0) { c.life -= dt * .8; c.v.y -= 9 * dt; c.p.addScaledVector(c.v, dt); }
        M.position.copy(c.p); M.rotation.set(c.p.x * 6, c.p.y * 5, 0); M.scale.setScalar(Math.max(0, c.life) * 1.3); M.updateMatrix(); chips.setMatrixAt(i, M.matrix);
      });
      chips.instanceMatrix.needsUpdate = true;

      drops.visible = gush > .01;
      if (drops.visible) {
        seeds.forEach((s, i) => {
          const t = (now * .55 + s.o) % 1 * 2.3;
          M.position.set(WELL + Math.cos(s.a) * s.s * t, 5.1 + s.up * gush * t - 5.4 * t * t, WELL + Math.sin(s.a) * s.s * t);
          M.rotation.set(t * 4, i, 0); M.scale.setScalar(gush * (1.35 - t * .35)); M.updateMatrix(); drops.setMatrixAt(i, M.matrix);
        });
        drops.instanceMatrix.needsUpdate = true;
      }

      const f = flag.geometry.attributes.position;
      for (let i = 0; i < f.count; i++) f.setZ(i, Math.sin(now * 5 + f.getX(i) * 6) * .07 * (f.getX(i) + .4));
      f.needsUpdate = true;
      clouds.forEach((c, i) => { c.position.x = c.userData.x + Math.sin(now * .15 + i * 2) * .9; c.visible = !small; c.scale.setScalar((1 - i * .15) * (1 - ease(LEAD * .6, LEAD, p) * .999)); });

      // Drag spins the block and it swings back
      if (drag === null) { turn += push; push *= Math.exp(-dt * 3); turn *= Math.exp(-dt * 1.4); }
      world.rotation.y = turn + mx * .16;

      // Camera follows the bit down, then pulls right back for the gusher
      const focus = mix(mix(1.1, -(k + .8) * THICK + .8 + lift * .35, away), 1.7, gush);
      const far = mix(mix(small ? 39 : 20, small ? 20 : 14, away), small ? 42 : 30, gush);
      const yaw = Math.PI / 4 + mix(-.32, Math.sin(k * 1.55) * .42, away) * (1 - gush) + gush * Math.sin(now * .2) * .3;
      const tilt = mix(mix(.2, .3, away), .2, gush) - my * .06, jolt = busy * .025 * away * (1 - gush);
      cam.position.set(Math.sin(yaw) * Math.cos(tilt) * far + (Math.random() - .5) * jolt, focus + Math.sin(tilt) * far + (Math.random() - .5) * jolt, Math.cos(yaw) * Math.cos(tilt) * far);
      cam.lookAt(0, focus, 0);
      cam.setViewOffset(v.w, v.h, small ? 0 : -v.w * mix(.21, .245, away * (1 - gush)), small ? -v.h * mix(sink, .16, away) : 0, v.w, v.h);

      // Words
      const s = p * 3.4, n = Math.min(2, Math.floor(s));
      bg.copy(sky[n]).lerp(sky[n + 1], clamp((p - .04) * 9)); if (p > .15) bg.copy(sky[2]);
      stage.style.setProperty('--bg', `#${bg.getHexString()}`);
      stage.style.setProperty('--day', 1 - ease(.02, .11, p));
      stage.classList.toggle('night', p > .075);
      const gone = ease(.02, .075, p);
      intro.style.opacity = 1 - gone; intro.style.transform = `translateY(${gone * -60}px)`; intro.inert = gone > .6;
      lays.forEach((l, i) => {
        const a = ease(i + .1, i + .28, k) * (1 - ease(i + .86, i + 1, k));
        l.style.opacity = a; l.style.setProperty('--shift', `${(1 - a) * (k < i + .5 ? 70 : -70)}px`);
        const g = goals[i], text = Math.round(g.n * ease(i + .1, i + .4, k)) + g.unit;
        if (a > 0 && g.dd.textContent !== text) g.dd.textContent = text;
      });
      strike.style.opacity = gush; strike.inert = gush < .5;
      drillBtn.style.setProperty('--p', clamp(p / END)); drillBtn.classList.toggle('done', gush > .4);
      const label = p > END ? '' : k < 0 ? 'Hold to drill' : `Layer ${live + 1} of 4`;
      if (label && label !== shown) { drillBtn.querySelector('span').textContent = shown = label; }
    };
  }

  /* ---------- 2. Single-tenant towers merging into one platform ---------- */
  {
    const slider = document.getElementById('merge'), word = document.getElementById('mergeword');
    const v = view(document.getElementById('platform'), 28, true), { scene, cam } = v, g = new T.Group(); scene.add(g);
    v.fit = () => { v.far = Math.max(20, 25 / Math.min(1.25, v.cam.aspect)); };
    const box = new T.BoxGeometry(1, 1, 1), floor = mesh(new T.CylinderGeometry(5.7, 5.7, .3, 64), new T.MeshStandardMaterial({ color: '#5b1a4a', roughness: 1 }), 0, -.16, 0); g.add(floor);
    const spots = [...Array(6)].map((_, i) => [(i % 3) - 1, Math.floor(i / 3) - .5]);
    const data = spots.map(() => { const m = mesh(box, mat(C.coral)); g.add(m); return m; });
    const ctrl = spots.map(() => { const m = mesh(box, mat(C.sand)); g.add(m); return m; });
    const apps = [...Array(24)].map((_, i) => { const m = mesh(box, mat(C.aqua)); m.userData = { t: Math.floor(i / 4), qx: i % 2 - .5, qz: Math.floor(i / 2) % 2 - .5 }; g.add(m); return m; });
    let t = 0, want = 0, spin = .5, vel = 0, drag = null, auto = true;
    slider.addEventListener('input', () => { auto = false; want = slider.value / 100; });
    const seen = new IntersectionObserver(([e]) => { if (e.isIntersecting) { seen.disconnect(); setTimeout(() => { if (auto) want = 1; }, 900); } }, { threshold: .55 });
    seen.observe(v.canvas);
    v.canvas.addEventListener('pointerdown', e => { drag = e.clientX; v.canvas.setPointerCapture(e.pointerId); });
    v.canvas.addEventListener('pointermove', e => { if (drag !== null) { vel = (e.clientX - drag) * .008; spin += vel; drag = e.clientX; } });
    ['pointerup', 'pointercancel'].forEach(n => v.canvas.addEventListener(n, () => { drag = null; }));
    v.tick = (dt, now) => {
      t += (want - t) * (1 - Math.exp(-dt * (auto ? 1.6 : 9)));
      if (auto) slider.value = t * 100;
      const near = ease(.05, .6, t), split = ease(.45, 1, t);
      spots.forEach(([x, z], i) => {
        const gx = mix(3, 2.2, near), gz = mix(3.4, 2.7, near), sx = mix(1.7, 2.2, near), sz = mix(1.7, 2.7, near), hop = Math.sin(clamp(t * 1.5 - i * .06) * Math.PI) * .5;
        data[i].position.set(x * gx, .5 + hop, z * gz); data[i].scale.set(sx, 1, sz);
        ctrl[i].position.set(x * gx, mix(1.56, 1.42, near) + hop * 1.4, z * gz); ctrl[i].scale.set(sx, mix(1, .72, near), sz);
      });
      apps.forEach((m, i) => {
        const { t: n, qx, qz } = m.userData, [x, z] = spots[n], s = mix(.85, .78, split);
        const bob = Math.sin(now * 2 + i * .8) * .09 * split, jump = Math.sin(split * Math.PI) * (.8 + i % 5 * .25);
        m.position.set(x * mix(3, 2.2, near) + qx * mix(.85, 1.1, split), mix(2.52, 2.3, near) + bob + jump, z * mix(3.4, 2.7, near) + qz * mix(.85, 1.35, split));
        m.scale.set(s, mix(.9, .7, split), s); m.rotation.y = split * Math.PI * (1 + i % 2);
      });
      if (drag === null) { spin += vel; vel *= Math.exp(-dt * 3); }
      g.rotation.y = spin + Math.sin(now * .25) * .25;
      cam.position.set(0, v.far * .5, v.far * .87); cam.lookAt(0, .45, 0);
      const say = t < .5 ? 'Every client runs a separate stack' : 'One control plane and one data plane serve every client';
      if (word.textContent !== say) word.textContent = say;
    };
  }

  /* ---------- 3. The career core ---------- */
  {
    const items = [...document.querySelectorAll('.core li')];
    const v = view(document.getElementById('corecan'), 26, false), { scene, cam } = v, g = new T.Group(); scene.add(g);
    const side = [['sand', 'dots'], ['coral', 'brick'], ['magenta', 'dash'], ['plum', 'dash']];
    const parts = side.map(([c, k], i) => {
      const tex = rock(C[c], k); tex.repeat.set(3, 1);
      const cap = new T.MeshStandardMaterial({ map: rock(C[c], k), roughness: .9 });
      const m = mesh(new T.CylinderGeometry(1, 1, 1.5, 48), [new T.MeshStandardMaterial({ map: tex, roughness: .55 }), cap, cap]);
      m.userData.out = 0; m.position.y = (1.5 - i) * 1.5; g.add(m); return m;
    });
    let hot = 0, hover = -1;
    items.forEach((li, i) => { li.addEventListener('pointerenter', () => { hover = i; }); li.addEventListener('pointerleave', () => { hover = -1; }); });
    v.fit = () => { v.far = Math.max(18.5, 7.2 / v.cam.aspect); };
    v.tick = (dt, now) => {
      if (hover >= 0) hot = hover;
      else {
        let best = 1e9;
        items.forEach((li, i) => { const b = li.getBoundingClientRect(), d = Math.abs(b.top + b.height / 2 - innerHeight * .5); if (d < best) { best = d; hot = i; } });
      }
      parts.forEach((m, i) => {
        const o = m.userData.out += ((i === hot ? 1 : 0) - m.userData.out) * (1 - Math.exp(-dt * 6));
        m.position.set(o * .62, (1.5 - i) * 1.5 + Math.sign(hot - i) * .22, o * .9);
        m.rotation.y = now * .25 + o * Math.PI * .9; m.rotation.z = o * -.16;
        items[i].classList.toggle('hot', i === hot);
      });
      cam.position.set(0, 3.1, v.far); cam.lookAt(.12, 0, 0);
    };
  }

  /* ---------- one loop for every scene on screen ---------- */
  let last = performance.now(), slow = 0, ratio = Math.min(devicePixelRatio, phone.matches ? 1.5 : 2);
  const loop = now => {
    if (!root.classList.contains('live')) return;
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    // Too many slow frames in a row: draw fewer pixels
    slow = dt > .024 ? slow + 1 : Math.max(0, slow - 2);
    if (slow > 45 && ratio > .8) { slow = 0; ratio = Math.max(.75, ratio * .8); for (const v of views) { v.r.setPixelRatio(ratio); } }
    if (!document.hidden) for (const v of views) if (v.on && v.canvas.clientWidth) { v.tick(dt, now / 1000); v.r.render(v.scene, v.cam); }
    requestAnimationFrame(loop);
  };
  views.forEach(v => { v.w = v.canvas.clientWidth || 1; v.h = v.canvas.clientHeight || 1; v.fit(); });
  requestAnimationFrame(loop);
  root.classList.add('ready');
}
