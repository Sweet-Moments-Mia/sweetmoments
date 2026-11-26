// Празничен изглед: снег, гирланда со светилки, новогодишни топки, снежен футер.
// Се вклучува/исклучува од админ (Содржина и поставки → Празничен изглед).
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const store = {
    get: k => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch {} }
  };
  document.body.classList.add('festive');

  // ---------- Гирланда со светилки под менито ----------
  const header = document.querySelector('.site-header');
  if (header && !header.querySelector('.garland')) {
    const g = document.createElement('div');
    g.className = 'garland'; g.setAttribute('aria-hidden', 'true');
    const draw = () => {
      const n = Math.ceil(innerWidth / 52) + 1;
      g.innerHTML = '<svg class="wire" preserveAspectRatio="none" viewBox="0 0 100 10"><path d="M0 2 Q 2.5 9 5 2 T 10 2 T 15 2 T 20 2 T 25 2 T 30 2 T 35 2 T 40 2 T 45 2 T 50 2 T 55 2 T 60 2 T 65 2 T 70 2 T 75 2 T 80 2 T 85 2 T 90 2 T 95 2 T 100 2" fill="none"/></svg>' +
        Array.from({ length: n }, (_, i) => `<span class="bulb c${i % 4}" style="left:${(i + .5) * 52}px;animation-delay:${(i * 0.37) % 2.4}s"></span>`).join('');
    };
    draw();
    let t; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(draw, 200); });
    header.appendChild(g);
  }

  // ---------- Новогодишни топки над главната слика ----------
  const hv = document.querySelector('.hero-visual');
  if (hv && !hv.querySelector('.ornaments')) {
    const o = document.createElement('div');
    o.className = 'ornaments'; o.setAttribute('aria-hidden', 'true');
    const ball = (cls, left, len, size, delay) => `<div class="orn ${cls}" style="left:${left};--len:${len}px;--size:${size}px;animation-delay:${delay}s">
      <span class="string"></span>
      <svg viewBox="0 0 40 48" class="ball"><rect x="14" y="0" width="12" height="7" rx="2" class="cap"/><circle cx="20" cy="27" r="19" class="body"/><path d="M4 25 Q20 33 36 25" class="band"/><ellipse cx="13" cy="20" rx="4" ry="6" class="shine"/></svg>
    </div>`;
    o.innerHTML = ball('wine', '12%', 70, 46, 0) + ball('gold', '34%', 30, 34, .8) + ball('green', '74%', 52, 40, .4) + ball('ice', '92%', 22, 28, 1.2);
    hv.prepend(o);
  }

  // ---------- Снежни наноси над футерот ----------
  const footer = document.querySelector('.site-footer');
  if (footer && !footer.querySelector('.snowdrift')) {
    const s = document.createElement('div');
    s.className = 'snowdrift'; s.setAttribute('aria-hidden', 'true');
    s.innerHTML = '<svg viewBox="0 0 1440 90" preserveAspectRatio="none"><path d="M0 60 C 120 20, 220 70, 360 42 S 600 10, 760 46 S 1020 78, 1180 40 S 1380 30, 1440 50 L1440 90 L0 90 Z" class="d1"/><path d="M0 74 C 160 50, 300 86, 480 64 S 820 44, 980 70 S 1300 84, 1440 66 L1440 90 L0 90 Z" class="d2"/></svg>';
    footer.prepend(s);
  }

  // ---------- Снег ----------
  if (reduce) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'snow'; canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  let W, H, flakes = [], on = store.get('sm_snow') !== 'off', raf = 0;
  const count = () => Math.round(Math.min(110, Math.max(35, innerWidth / 14)));
  // ~20% се вистински снегулки (6 краци), останатите меки точки
  const mk = (y) => {
    const crystal = Math.random() < .2;
    return { x: Math.random() * W, y: y ?? Math.random() * H, crystal,
      r: crystal ? 4 + Math.random() * 4 : 1.4 + Math.random() * 2.4,
      s: crystal ? .4 + Math.random() * .5 : .45 + Math.random() * .9,
      w: Math.random() * Math.PI * 2, a: Math.random() * Math.PI, spin: (Math.random() - .5) * .02,
      o: .7 + Math.random() * .3 };
  };
  function drawCrystal(f) {
    ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.a);
    ctx.strokeStyle = `rgba(150,185,210,${f.o})`; ctx.lineWidth = 1.2; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      ctx.rotate(Math.PI / 3);
      ctx.moveTo(0, 0); ctx.lineTo(0, -f.r);
      ctx.moveTo(0, -f.r * .55); ctx.lineTo(f.r * .28, -f.r * .8);
      ctx.moveTo(0, -f.r * .55); ctx.lineTo(-f.r * .28, -f.r * .8);
    }
    ctx.stroke(); ctx.restore();
  }
  function size() {
    const dpr = Math.min(2, devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = count();
    while (flakes.length < n) flakes.push(mk());
    flakes.length = n;
  }
  function tick() {
    ctx.clearRect(0, 0, W, H);
    for (const f of flakes) {
      f.y += f.s; f.w += .012; f.x += Math.sin(f.w) * .45;
      if (f.y > H + 5) Object.assign(f, mk(-5));
      if (f.x > W + 5) f.x = -5; else if (f.x < -5) f.x = W + 5;
      if (f.crystal) { f.a += f.spin; drawCrystal(f); continue; }
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,255,255,${f.o})`; ctx.fill();
      ctx.lineWidth = .9; ctx.strokeStyle = `rgba(150,180,205,${f.o * .65})`; ctx.stroke(); // мек син раб – видлив на светла позадина
    }
    raf = requestAnimationFrame(tick);
  }
  const start = () => { if (!raf && on && !document.hidden) { canvas.style.display = ''; raf = requestAnimationFrame(tick); } };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };
  size(); addEventListener('resize', size);
  document.addEventListener('visibilitychange', () => document.hidden ? stop() : start());

  // Копче ❄ за вклучување/исклучување на снегот
  const btn = document.createElement('button');
  btn.className = 'snow-toggle'; btn.type = 'button';
  const paint = () => { btn.classList.toggle('off', !on); btn.title = on ? 'Исклучи го снегот' : 'Вклучи го снегот'; btn.setAttribute('aria-label', btn.title); btn.setAttribute('aria-pressed', String(on)); };
  btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 2v20M4.9 6l14.2 12M4.9 18L19.1 6M9 3.5l3 2.5 3-2.5M9 20.5l3-2.5 3 2.5M3.2 9.6l3.8.6-1.3 3.6M20.8 14.4l-3.8-.6 1.3-3.6M3.2 14.4l3.8-.6-1.3-3.6M20.8 9.6l-3.8.6 1.3 3.6"/></svg>';
  btn.onclick = () => {
    on = !on; store.set('sm_snow', on ? 'on' : 'off'); paint();
    if (on) start(); else { stop(); ctx.clearRect(0, 0, W, H); canvas.style.display = 'none'; }
  };
  paint(); document.body.appendChild(btn);
  if (on) start(); else canvas.style.display = 'none';
})();
