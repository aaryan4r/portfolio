{
  const $ = id => document.getElementById(id);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  // Repeated shapes
  $('stacks').innerHTML = '<i></i>'.repeat(6);
  $('tenants').innerHTML = '<i></i>'.repeat(24);
  $('dots').innerHTML = Array.from({ length: 100 }, (_, i) => `<i${i < 83 ? '' : ' class="off"'}></i>`).join('');
  $('voice').innerHTML = [18, 42, 74, 112, 60, 136, 92, 48, 104, 66, 30, 14]
    .map((h, i) => `<path d="M${36 + i * 18} ${110 - h / 2}v${h}"/>`).join('');

  // Uneven rock boundaries between layers
  const waves = [
    'M0 34C180 0 330 6 520 24S900 44 1090 14s270-6 350 8v40H0Z',
    'M0 12c220 44 420 30 640 8s420-28 800 18v22H0Z',
    'M0 40C260 44 380 4 700 10s460 44 740 12v40H0Z'
  ];
  document.querySelectorAll('.lay, .band').forEach((el, i) => el.insertAdjacentHTML('afterbegin',
    `<svg class="wave" viewBox="0 0 1440 60" preserveAspectRatio="none" aria-hidden="true"><path d="${waves[i % 3]}"/></svg>`));

  // Batch job race: 60 real seconds pass in one
  const race = $('race'), fills = race.querySelectorAll('.fill'), outs = race.querySelectorAll('output');
  const secs = [420, 180];
  let frame = 0;
  const draw = t => secs.forEach((s, i) => {
    const at = Math.min(t, s);
    fills[i].style.transform = `scaleX(${at / s})`;
    outs[i].textContent = `${i && at === s ? '<' : ''}${Math.round(at)} s`;
  });
  const run = () => {
    cancelAnimationFrame(frame);
    const start = performance.now();
    race.classList.add('running');
    const step = now => {
      const t = Math.max(0, now - start) / 1000 * 60;
      draw(t);
      race.classList.toggle('running', t < secs[1]);
      if (t < secs[0]) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  };
  $('replay').addEventListener('click', run);
  const seen = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    seen.disconnect();
    if (!calm.matches) run();
  }, { threshold: .6 });
  seen.observe(race);

  // Drill depth follows scroll
  const bit = $('bit');
  let queued = false;
  const sink = () => {
    queued = false;
    document.documentElement.classList.toggle('below', scrollY > document.querySelector('.hero').offsetHeight - innerHeight * .5);
    const max = document.documentElement.scrollHeight - innerHeight;
    bit.style.transform = `translateY(${max > 0 ? scrollY / max * innerHeight - 26 : -26}px)`;
  };
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(sink); } };
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask);
  sink();

  // JobPilot's rule, as in its tailor agent: a rewrite may not contain a new number
  const nums = s => new Set(s.match(/\d+(?:\.\d+)?/g) || []);
  const rewrite = $('rewrite'), verdict = $('verdict');
  const judge = () => {
    const real = nums($('orig').textContent), fake = [...nums(rewrite.value)].filter(n => !real.has(n));
    verdict.className = `verdict ${fake.length ? 'no' : 'yes'}`;
    verdict.textContent = fake.length ? `Rejected: ${fake.join(', ')} ${fake.length > 1 ? "aren't" : "isn't"} in the original` : 'Accepted: every number is real';
  };
  const tryIt = s => () => { rewrite.value = s; judge(); };
  $('honest').addEventListener('click', tryIt('Optimised SQL to bring a 420-second batch job under 180 seconds.'));
  $('lie').addEventListener('click', tryIt('Slashed batch-job runtime by 95%, from 420 to just 20 seconds.'));
  rewrite.addEventListener('input', judge);
  judge();

  // Project cards lean towards the pointer
  if (!calm.matches && matchMedia('(hover:hover)').matches) document.querySelectorAll('.work article').forEach(card => {
    const soft = card.classList.contains('pilot') ? 3 : 9;
    card.addEventListener('pointermove', e => {
      const b = card.getBoundingClientRect(), x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height;
      card.style.setProperty('--ry', `${(x - .5) * soft}deg`); card.style.setProperty('--rx', `${(.5 - y) * soft}deg`);
      card.style.setProperty('--gx', `${x * 100}%`); card.style.setProperty('--gy', `${y * 100}%`);
    });
    card.addEventListener('pointerleave', () => { card.style.setProperty('--ry', '0deg'); card.style.setProperty('--rx', '0deg'); });
  });

  // The 100 dots part around the pointer
  const dots = [...$('dots').children];
  if (!calm.matches) {
    $('dots').addEventListener('pointermove', e => dots.forEach(d => {
      const x = d.offsetLeft + d.offsetWidth / 2 - (e.clientX - $('dots').getBoundingClientRect().left);
      const y = d.offsetTop + d.offsetHeight / 2 - (e.clientY - $('dots').getBoundingClientRect().top);
      const r = Math.hypot(x, y) || 1, f = Math.max(0, 1 - r / 110);
      d.style.transform = `translate(${x / r * f * 16}px,${y / r * f * 16}px) scale(${1 - f * .45})`;
    }));
    $('dots').addEventListener('pointerleave', () => dots.forEach(d => { d.style.transform = ''; }));
  }

  // Copy email
  $('copy').addEventListener('click', async e => {
    const b = e.currentTarget;
    try {
      await navigator.clipboard.writeText($('mail').textContent);
      b.textContent = 'Copied';
    } catch {
      getSelection().selectAllChildren($('mail'));
      b.textContent = 'Selected, press Ctrl+C';
    }
    setTimeout(() => { b.textContent = 'Copy email'; }, 2500);
  });
}
