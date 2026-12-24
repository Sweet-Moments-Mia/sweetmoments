// Админ панел – Sweet Moments
(() => {
  const { esc, money, toast } = SM;
  const $ = s => document.querySelector(s);
  const ic = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const I = {
    ...SM.I,
    dash: ic('<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>'),
    orders: ic('<path d="M6 3h12l1 4H5z"/><path d="M5 7h14v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z"/><path d="M9 11h6"/>'),
    cookieI: ic('<path d="M12 3a9 9 0 1 0 9 9 3 3 0 0 1-3-3 3 3 0 0 1-3-3 3 3 0 0 1-3-3z"/><circle cx="8.5" cy="10" r=".8" fill="currentColor"/><circle cx="14" cy="15" r=".8" fill="currentColor"/>'),
    pkg: ic('<rect x="3.5" y="9" width="17" height="11" rx="1"/><path d="M2.5 9h19M12 9v11"/><path d="M12 9C10 5 6.5 5 6.5 7S9 9 12 9zM12 9c2-4 5.5-4 5.5-2S15 9 12 9z"/>'),
    image: ic('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m3 17 5-4 4 3 3-2 6 4"/>'),
    star: ic('<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>'),
    mailI: ic('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>'),
    gear: ic('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
    user: ic('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
    out: ic('<path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l5-5-5-5M15 12H3"/>'),
    ext: ic('<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>'),
    money: ic('<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>')
  };
  let D = null;
  let tab = 'dashboard';
  const STATUSES = ['нова', 'потврдена', 'во изработка', 'готова', 'испорачана', 'откажана'];

  async function api(method, url, body) {
    const opt = { method };
    if (body instanceof FormData) opt.body = body;
    else if (body) { opt.headers = { 'Content-Type': 'application/json' }; opt.body = JSON.stringify(body); }
    const r = await fetch(url, opt);
    const j = await r.json().catch(() => ({}));
    if (r.status === 401 && !url.includes('/login') && !url.includes('/account')) { showLogin(true); throw new Error('Сесијата истече. Најавете се повторно.'); }
    if (!r.ok) throw new Error(j.error || 'Грешка');
    return j;
  }
  const act = fn => async (...a) => { try { await fn(...a); } catch (e) { toast(e.message, true); } };
  const h = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  const date = t => { const d = new Date(t); return `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}. ${d.getFullYear()}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const catOptions = sel => `<option value="">— без категорија —</option>` + D.categories.map(c => `<option value="${esc(c.id)}" ${c.id === sel ? 'selected' : ''}>${esc(c.name)}</option>`).join('');

  // ---------- Најава ----------
  async function init() {
    $('#viewSite').innerHTML = `${I.ext} Види ја страната`;
    $('#logout').innerHTML = `${I.out} Одјава`;
    $('#menuBtn').innerHTML = I.menu;
    $('#menuBtn').onclick = () => $('#side').classList.toggle('open');
    const s = await fetch('/api/admin/status').then(r => r.json());
    if (s.loggedIn) return openPanel();
    showLogin(s.setup);
  }
  function showLogin(isSetup) {
    $('#panel').classList.add('hidden');
    $('#login').classList.remove('hidden');
    $('#loginTitle').textContent = isSetup ? 'Добредојдовте' : 'Креирајте админ профил';
    $('#loginHint').textContent = isSetup ? 'Најавете се во административниот панел' : 'Прво стартување – внесете ја вашата е-пошта и изберете лозинка (најмалку 8 знаци). Само вие ќе имате пристап.';
    $('#confirmWrap').classList.toggle('hidden', isSetup);
    $('#loginForm button').textContent = isSetup ? 'Најави се' : 'Креирај профил';
    $('#loginForm').onsubmit = act(async e => {
      e.preventDefault();
      const f = e.target;
      if (!isSetup && f.password.value !== f.confirm.value) throw new Error('Лозинките не се совпаѓаат.');
      await api('POST', isSetup ? '/api/admin/login' : '/api/admin/setup', { email: f.email.value, password: f.password.value });
      f.reset(); openPanel();
    });
  }
  $('#logout').onclick = act(async () => { await api('POST', '/api/admin/logout'); location.reload(); });

  async function openPanel() {
    $('#login').classList.add('hidden'); $('#panel').classList.remove('hidden');
    await reload();
  }
  async function reload() { D = await api('GET', '/api/admin/all'); render(); }

  // ---------- Навигација ----------
  const TABS = [
    ['dashboard', 'Преглед', I.dash, 'Брз преглед на продавницата'],
    ['orders', 'Нарачки', I.orders, 'Сите нарачки и барања за сопствен дизајн', () => D.orders.filter(o => o.status === 'нова').length],
    ['calendar', 'Календар', I.calendar, 'Нарачки по ден – според датумот „потребно до“'],
    ['prep', 'Подготовка', I.check, 'Колку колачиња треба да направиш и колку кутии и кесички се потрошени'],
    ['products', 'Колачиња', I.cookieI, 'Додавајте и уредувајте колачиња, цени и димензии'],
    ['packages', 'Пакети', I.pkg, 'Пакети со број на колачиња и цена'],
    ['gallery', 'Галерија', I.image, 'Слики на страната Галерија'],
    ['reviews', 'Рецензии', I.star, 'Одобрете рецензии пред да се објават', () => D.reviews.filter(r => !r.approved).length],
    ['messages', 'Пораки', I.mailI, 'Пораки од формата за контакт', () => D.messages.filter(m => !m.read).length],
    ['settings', 'Содржина и поставки', I.gear, 'Текстови, контакт, социјални мрежи, лого'],
    ['account', 'Мој профил', I.user, 'Е-пошта за најава и известувања, лозинка'],
  ];
  function render() {
    const nav = $('#tabs'); nav.innerHTML = '';
    for (const [id, label, icon, , badge] of TABS) {
      const n = badge ? badge() : 0;
      const b = h(`<button class="nav-item ${tab === id ? 'active' : ''}">${icon}<span>${esc(label)}</span>${n ? `<span class="badge">${n}</span>` : ''}</button>`);
      b.onclick = () => { tab = id; $('#side').classList.remove('open'); render(); scrollTo(0, 0); };
      nav.appendChild(b);
    }
    const t = TABS.find(x => x[0] === tab);
    $('#viewTitle').textContent = t[1]; $('#viewSub').textContent = t[3];
    $('#viewActions').innerHTML = '';
    const v = $('#view'); v.innerHTML = '';
    ({ dashboard, orders, calendar, prep, products, packages, gallery, reviews, messages, settings, account })[tab](v);
  }
  const go = id => { tab = id; render(); };

  // ---------- Преглед ----------
  function dashboard(v) {
    const newO = D.orders.filter(o => o.status === 'нова');
    const active = D.orders.filter(o => !['испорачана', 'откажана'].includes(o.status));
    const month = new Date(); month.setDate(1); month.setHours(0, 0, 0, 0);
    const revenue = D.orders.filter(o => o.createdAt >= month && o.status !== 'откажана').reduce((s, o) => s + (o.total || 0), 0);
    const cancelled = D.orders.filter(o => o.status === 'откажана').length;
    v.appendChild(h(`<div class="stats">
      <div class="card stat"><span class="ico-wrap">${I.orders}</span><div><b>${D.orders.length - cancelled}</b><span>Вкупно нарачки${cancelled ? ` <small>(+${cancelled} ${cancelled === 1 ? 'откажана' : 'откажани'})</small>` : ''}</span></div></div>
      <div class="card stat"><span class="ico-wrap">${I.orders}</span><div><b>${newO.length}</b><span>Нови нарачки</span></div></div>
      <div class="card stat"><span class="ico-wrap">${I.box}</span><div><b>${active.length}</b><span>Активни нарачки</span></div></div>
      <div class="card stat"><span class="ico-wrap">${I.money}</span><div><b>${money(revenue)}</b><span>Овој месец</span></div></div>
      <div class="card stat"><span class="ico-wrap">${I.star}</span><div><b>${D.reviews.filter(r => !r.approved).length}</b><span>Рецензии за одобрување</span></div></div>
    </div>`));
    const chO = D.orders.filter(openChanges);
    if (chO.length) { const n = h(`<div class="notice" style="margin-bottom:22px;cursor:pointer">${I.info}<span><b>${chO.length === 1 ? 'Едно барање' : chO.length + ' барања'} за промена од купувачи</b> (нарачка ${chO.map(o => '#' + o.number).join(', ')}). Кликни за да ги видиш во Нарачки.</span></div>`); n.onclick = () => go('orders'); v.appendChild(n); }
    if (!D.account.mailEnabled) v.appendChild(h(`<div class="notice" style="margin-bottom:22px">${I.info}<span>Известувањата по е-пошта за нови нарачки сè уште не се активирани. Видете <b>Мој профил</b> за упатство.</span></div>`));
    // Денес и утре – според датумот „потребно до“
    const t0 = new Date(), t1 = new Date(); t1.setDate(t1.getDate() + 1);
    const dueBox = h(`<div class="card card-pad" style="margin-bottom:22px"><div class="order-head" style="margin-bottom:12px"><h3 style="margin:0">Потребни денес и утре</h3><button class="btn btn-sm btn-outline">Отвори календар</button></div><div class="due"></div></div>`);
    dueBox.querySelector('button').onclick = () => { cal.month = null; cal.day = null; go('calendar'); };
    const due = dueBox.querySelector('.due');
    for (const [label, d] of [['Денес', t0], ['Утре', t1]]) {
      const key = isoDay(d);
      const list = D.orders.filter(o => o.customer?.date === key && o.status !== 'откажана');
      const col = h(`<div class="due-col"><p class="panel-title" style="margin:0 0 8px">${label} · ${esc(fmtDay(key))}</p></div>`);
      if (!list.length) col.appendChild(h('<p class="muted small" style="margin:0">Нема нарачки.</p>'));
      for (const o of list) {
        const r = h(`<div class="due-row"><span><b>#${o.number}</b> ${esc(o.customer.name)} · <a href="tel:${esc(o.customer.phone)}">${esc(o.customer.phone)}</a></span><span class="actions"><span class="muted small">${o.cookieCount || o.quantity || 0} кол.</span><span class="pill ${esc(o.status)}">${esc(o.status)}</span></span></div>`);
        r.onclick = e => { if (e.target.tagName !== 'A') { cal.month = new Date(d.getFullYear(), d.getMonth(), 1); cal.day = key; go('calendar'); } };
        col.appendChild(r);
      }
      due.appendChild(col);
    }
    v.appendChild(dueBox);

    const box = h(`<div class="card card-pad"><div class="order-head" style="margin-bottom:12px"><h3 style="margin:0">Последни нарачки</h3><button class="btn btn-sm btn-outline">Сите нарачки</button></div><div class="rows"></div></div>`);
    box.querySelector('button').onclick = () => go('orders');
    const rows = box.querySelector('.rows');
    const last = [...D.orders].reverse().slice(0, 6);
    if (!last.length) rows.innerHTML = '<div class="empty-state">Сè уште нема нарачки.</div>';
    for (const o of last) {
      const r = h(`<div class="order-head" style="padding:12px 0;border-bottom:1px solid var(--line);cursor:pointer">
        <div><b>#${o.number}</b> · ${esc(o.customer.name)} · <a href="tel:${esc(o.customer.phone)}">${esc(o.customer.phone)}</a></div>
        <div class="actions">${changePill(o)}<span class="pill kind">${esc(kindLabel(o))}</span><span class="pill ${esc(o.status)}">${esc(o.status)}</span><b>${o.total != null ? money(o.total) : '—'}</b></div></div>`);
      r.onclick = e => { if (e.target.tagName !== 'A') go('orders'); };
      rows.appendChild(r);
    }
    v.appendChild(box);
  }

  // ---------- Нарачки ----------
  const tally = arr => Object.entries(arr.reduce((m, n) => (m[n] = (m[n] || 0) + 1, m), {})).map(([n, c]) => `${n} × ${c}`).join(', ');
  // Датум „потребно до“ (YYYY-MM-DD) → „18 дек. 2026“
  // (не сите прелистувачи имаат македонски имиња на месеци – затоа рачно)
  const MONTHS = ['јануари', 'февруари', 'март', 'април', 'мај', 'јуни', 'јули', 'август', 'септември', 'октомври', 'ноември', 'декември'];
  const DAYS = ['недела', 'понеделник', 'вторник', 'среда', 'четврток', 'петок', 'сабота'];
  const fmtDay = (s, withDay) => {
    const [y, m, d] = String(s || '').split('-').map(Number);
    if (!y) return '—';
    const wd = DAYS[new Date(y, m - 1, d).getDay()];
    return `${withDay ? wd + ', ' : ''}${d} ${MONTHS[m - 1]} ${y}`;
  };
  const isoDay = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  // Кои статуси се скриени (посебно за Нарачки и за Календар) – се памети во прелистувачот
  const HIDE = [['готова', 'Скриј готови'], ['испорачана', 'Скриј испорачани'], ['откажана', 'Скриј откажани']];
  const loadHidden = (k, def) => { try { const x = JSON.parse(localStorage.getItem(k)); return Array.isArray(x) ? x : def; } catch { return def; } };
  function hideToggles(k, hidden, onChange) {
    const el = h(`<div class="actions hide-t">${HIDE.map(([s, l]) => `<label class="toggle small"><input type="checkbox" value="${s}" ${hidden.includes(s) ? 'checked' : ''}> ${l}</label>`).join('')}</div>`);
    el.querySelectorAll('input').forEach(i => i.onchange = () => {
      const now = [...el.querySelectorAll('input:checked')].map(x => x.value);
      try { localStorage.setItem(k, JSON.stringify(now)); } catch {}
      onChange(now);
    });
    return el;
  }

  function orders(v) {
    let filter = '', hidden = loadHidden('sm_hide_orders', []);
    const sel = h(`<select><option value="">Сите статуси</option>${STATUSES.map(s => `<option>${s}</option>`).join('')}</select>`);
    sel.onchange = () => { filter = sel.value; draw(); };
    $('#viewActions').appendChild(sel);
    const addBtn = h('<button class="btn btn-sm">+ Нова нарачка</button>');
    addBtn.onclick = () => openManual(v, null, isoDay(new Date()));
    $('#viewActions').appendChild(addBtn);
    const bar = h('<div class="card hide-bar"></div>');
    bar.appendChild(hideToggles('sm_hide_orders', hidden, x => { hidden = x; draw(); }));
    const note = h('<span class="muted small"></span>');
    bar.appendChild(note);
    v.appendChild(bar);
    const rows = h('<div class="rows"></div>');
    v.appendChild(rows);
    function draw() {
      rows.innerHTML = '';
      // Избран статус од менито секогаш се прикажува; нарачка со неодговорено барање за промена никогаш не се крие
      const all = [...D.orders].reverse().filter(o => !filter || o.status === filter);
      const list = all.filter(o => filter || !hidden.includes(o.status) || openChanges(o));
      const off = all.length - list.length;
      note.textContent = off ? `Скриени: ${off}` : '';
      if (!list.length) rows.innerHTML = `<div class="card empty-state">${off ? 'Сите нарачки се скриени.' : 'Нема нарачки.'}</div>`;
      for (const o of list) rows.appendChild(orderCard(o));
    }
    draw();
  }

  // ---------- Календар ----------
  const cal = { month: null, day: null, hidden: loadHidden('sm_hide_calendar', ['откажана']) };
  function calendar(v) {
    const today = isoDay(new Date());
    if (!cal.month) { const n = new Date(); cal.month = new Date(n.getFullYear(), n.getMonth(), 1); }
    if (!cal.day) cal.day = today;
    const shown = o => !cal.hidden.includes(o.status);
    const byDay = {};
    for (const o of D.orders) if (o.customer?.date && shown(o)) (byDay[o.customer.date] ||= []).push(o);
    const noDate = D.orders.filter(o => !o.customer?.date && shown(o) && !['испорачана', 'откажана'].includes(o.status));

    const head = h(`<div class="cal-head card">
      <button class="icon-btn prev" aria-label="Претходен месец">‹</button>
      <b class="cal-title"></b>
      <button class="icon-btn next" aria-label="Следен месец">›</button>
      <button class="btn btn-sm btn-outline today">Денес</button>
    </div>`);
    const m = cal.month;
    head.querySelector('.cal-title').textContent = `${MONTHS[m.getMonth()]} ${m.getFullYear()}`;
    head.querySelector('.prev').onclick = () => { cal.month = new Date(m.getFullYear(), m.getMonth() - 1, 1); render(); };
    head.querySelector('.next').onclick = () => { cal.month = new Date(m.getFullYear(), m.getMonth() + 1, 1); render(); };
    head.querySelector('.today').onclick = () => { const n = new Date(); cal.month = new Date(n.getFullYear(), n.getMonth(), 1); cal.day = today; render(); };
    head.appendChild(hideToggles('sm_hide_calendar', cal.hidden, x => { cal.hidden = x; render(); }));
    v.appendChild(head);
    const addBtn = h('<button class="btn btn-sm">+ Нова нарачка</button>');
    addBtn.onclick = () => openManual(v, null, cal.day);
    $('#viewActions').appendChild(addBtn);

    const grid = h(`<div class="cal-grid card">${['Пон', 'Вто', 'Сре', 'Чет', 'Пет', 'Саб', 'Нед'].map(d => `<div class="cal-dow">${d}</div>`).join('')}</div>`);
    const startPad = (m.getDay() + 6) % 7; // понеделник прв
    const days = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
    for (let i = 0; i < startPad; i++) grid.appendChild(h('<div class="cal-cell empty"></div>'));
    for (let d = 1; d <= days; d++) {
      const key = isoDay(new Date(m.getFullYear(), m.getMonth(), d));
      const list = (byDay[key] || []).sort((a, b) => a.number - b.number);
      const cookies = list.reduce((s, o) => s + (o.cookieCount || o.quantity || 0), 0);
      const cell = h(`<button class="cal-cell${key === today ? ' is-today' : ''}${key === cal.day ? ' is-sel' : ''}${list.length ? ' has' : ''}">
        <span class="cal-num">${d}</span>
        ${list.length ? `<span class="cal-count">${list.length} ${list.length === 1 ? 'нарачка' : 'нарачки'}<small>${cookies} кол.</small></span>` : ''}
        <span class="cal-chips">${list.slice(0, 3).map(o => `<span class="chip-o pill ${esc(o.status)}">#${o.number} ${esc(o.customer.name.split(' ')[0])}</span>`).join('')}${list.length > 3 ? `<span class="more">+${list.length - 3}</span>` : ''}</span>
      </button>`);
      cell.onclick = () => { cal.day = key; render(); document.getElementById('calDay')?.scrollIntoView({ behavior: 'smooth' }); };
      grid.appendChild(cell);
    }
    v.appendChild(grid);

    const sel = (byDay[cal.day] || []).sort((a, b) => a.number - b.number);
    const off = D.orders.filter(o => o.customer?.date === cal.day && !shown(o)).length;
    const offNote = off ? ` · скриени: ${off}` : '';
    const dayBox = h(`<div id="calDay" style="margin-top:22px"><h2 style="font-size:1.7rem;margin:0 0 4px;text-transform:capitalize">${esc(fmtDay(cal.day, true))}${cal.day === today ? ' · денес' : ''}</h2>
      <div class="order-head" style="margin:0 0 14px"><p class="muted small" style="margin:0">${sel.length ? `${sel.length} ${sel.length === 1 ? 'нарачка' : 'нарачки'} · ${sel.reduce((s, o) => s + (o.cookieCount || o.quantity || 0), 0)} колачиња` : off ? 'Нема други нарачки за овој ден' : 'Нема нарачки за овој ден.'}${offNote}</p>
        <button class="btn btn-sm btn-outline add-day">+ Додади нарачка за овој ден</button></div><div class="rows"></div></div>`);
    dayBox.querySelector('.add-day').onclick = () => openManual(v, null, cal.day);
    sel.forEach(o => dayBox.querySelector('.rows').appendChild(orderCard(o)));
    v.appendChild(dayBox);

    if (noDate.length) {
      const nd = h(`<details class="card card-pad" style="margin-top:22px"><summary><b>Нарачки без датум (${noDate.length})</b> <span class="muted small">– купувачот не внел датум, договорете по телефон</span></summary><div class="rows" style="margin-top:14px"></div></details>`);
      noDate.forEach(o => nd.querySelector('.rows').appendChild(orderCard(o)));
      v.appendChild(nd);
    }
  }

  // ---------- Подготовка (броење колачиња, кутии и кесички) ----------
  let prepStatuses = [...Prep.OPEN];
  function prep(v) {
    const R = Prep.compute(D, prepStatuses);
    const bar = h(`<div class="card card-pad" style="margin-bottom:18px"><p class="panel-title" style="margin:0 0 10px">Кои нарачки се бројат</p>
      <div class="actions">${Prep.OPEN.map(s => `<label class="toggle"><input type="checkbox" value="${s}" ${prepStatuses.includes(s) ? 'checked' : ''}> ${s} <span class="muted small">(${D.orders.filter(o => o.status === s).length})</span></label>`).join('')}</div>
      <p class="muted small" style="margin:10px 0 0">Готовите, испорачаните и откажаните нарачки не се бројат тука.</p></div>`);
    bar.querySelectorAll('input').forEach(i => i.onchange = () => { prepStatuses = [...bar.querySelectorAll('input:checked')].map(x => x.value); render(); });
    v.appendChild(bar);
    const all = R.total + R.customTotal + R.unknownTotal;
    v.appendChild(h(`<div class="stats">
      <div class="card stat"><span class="ico-wrap">${I.cookieI}</span><div><b>${all}</b><span>Големи колачиња за правење</span></div></div>
      <div class="card stat"><span class="ico-wrap">${I.cookieI}</span><div><b>${R.small.total}</b><span>Мали колачиња за кесички</span></div></div>
      <div class="card stat"><span class="ico-wrap">${I.orders}</span><div><b>${R.orders}</b><span>${R.orders === 1 ? 'Нарачка' : 'Нарачки'}</span></div></div>
      <div class="card stat"><span class="ico-wrap">${I.box}</span><div><b>${R.used.small + R.used.large}</b><span>Потрошени кутии</span></div></div>
      <div class="card stat"><span class="ico-wrap">${I.pkg}</span><div><b>${R.used.bag}</b><span>Потрошени кесички</span></div></div></div>`));

    const from = m => [...m].map(([n, q]) => `#${n} × ${q}`).join(', ');
    v.appendChild(h('<h2 class="prep-h" style="margin-top:0">Големи колачиња</h2>'));
    const grid = h('<div class="prep-grid"></div>');
    for (const it of R.list) {
      const p = it.product, one = it.designs.length === 1 ? it.designs[0] : null;
      const pic = (one && p?.designs?.find(d => d.name === one.name)?.image) || p?.image || (p?.images || [])[0];
      grid.appendChild(h(`<div class="card prep-card"><div class="prep-top">${pic ? `<img src="${esc(pic)}" alt="">` : '<span class="d-ph"></span>'}<b>${esc(it.name)}</b><span class="prep-num">${it.total}</span></div>
        <ul class="prep-list">${it.designs.map(d => d.name || p?.designs?.length
          ? `<li><span>${esc(d.name || 'Дизајн по твој избор')}<small>${from(d.orders)}</small></span><b>${d.total}</b></li>`
          : `<li><span><small>${from(d.orders)}</small></span></li>`).join('')}</ul></div>`));
    }
    if (R.unknown.length) {
      const by = {};
      for (const u of R.unknown) { const x = by[u.name] ||= { packs: 0, qty: 0, orders: new Map() }; x.packs += u.packs; x.qty += u.qty; x.orders.set(u.order.number, (x.orders.get(u.order.number) || 0) + u.packs); }
      for (const [name, x] of Object.entries(by)) {
        const c = h(`<div class="card prep-card" style="border:2px solid var(--gold)"><div class="prep-top"><b>${esc(name)}</b><span class="prep-num">${x.qty}</span></div>
          <ul class="prep-list"><li><span>${x.packs} ${x.packs === 1 ? 'пакет' : 'пакети'} – составот не е внесен или не е целосен<small>${from(x.orders)}</small></span></li></ul>
          <button class="btn btn-sm btn-outline" style="margin-top:8px">Внеси состав</button></div>`);
        c.querySelector('button').onclick = () => go('packages');
        grid.appendChild(c);
      }
    }
    if (R.custom.length) grid.appendChild(h(`<div class="card prep-card"><div class="prep-top"><b>Сопствен дизајн</b><span class="prep-num">${R.customTotal}</span></div>
      <ul class="prep-list">${R.custom.map(x => `<li><span>${esc(x.order.occasion || 'По желба')}<small>#${x.order.number} · ${esc(x.order.customer.name)}</small></span><b>${x.qty}</b></li>`).join('')}</ul></div>`));
    v.appendChild(grid.children.length ? grid : h('<div class="card empty-state">Нема големи колачиња за правење.</div>'));
    if (R.small.packs) {
      v.appendChild(h('<h2 class="prep-h">Мали колачиња за кесички</h2>'));
      v.appendChild(h(`<div class="prep-grid"><div class="card prep-card"><div class="prep-top"><b>${R.small.packs} ${R.small.packs === 1 ? 'кесичка' : 'кесички'}</b><span class="prep-num">${R.small.total}</span></div>
        <ul class="prep-list">${[...R.small.items].map(([n, q]) => `<li><span>${esc(n)}</span><b>${q}</b></li>`).join('')}<li><span><small>кесички по нарачка: ${from(R.small.orders)}</small></span></li></ul></div></div>`));
    }

    v.appendChild(h('<h2 class="prep-h">Кутии и кесички</h2>'));
    const row = (label, key, sub = '') => `<tr><td>${label}${sub ? `<small>${sub}</small>` : ''}</td><td>${R.used[key]}</td><td>${R.need[key]}</td><td>${R.used[key] + R.need[key]}</td></tr>`;
    const ls = R.used.looseSmall + R.need.looseSmall, ll = R.used.looseLarge + R.need.looseLarge;
    const unk = R.used.unknown + R.need.unknown;
    v.appendChild(h(`<div class="card card-pad prep-pack"><table class="prep-table"><thead><tr><th>Пакување</th><th>Потрошени</th><th>Уште требаат</th><th>Вкупно</th></tr></thead><tbody>
      ${row('Кутија за 6 и 9', 'small', ls ? `од нив ${ls} за колачиња надвор од пакет` : '')}
      ${row('Кутија за 12', 'large', ll ? `од нив ${ll} за колачиња надвор од пакет` : '')}
      ${row('Кесичка (мал подарок)', 'bag')}
      ${row('Поединечно пакување', 'wraps', 'колачиња спакувани секое посебно')}</tbody></table>
      <p class="muted small" style="margin:14px 0 0">„Потрошени“ се од готовите и испорачаните нарачки. Колачиња што не се во пакет, а се спакувани заедно, се сметаат: до 9 во кутија за 6 и 9, од 10 до 12 во кутија за 12.${R.custom.length || D.orders.some(o => o.kind === 'custom') ? ' Кутиите за сопствен дизајн не се вклучени.' : ''}${unk ? ` <b>${unk} пакети немаат избрана кутија</b> – избери ја во „Пакети“.` : ''}</p></div>`));
  }

  // ---------- Рачно внесена нарачка (Instagram, Facebook, телефон...) ----------
  const SOURCES = ['Instagram', 'Facebook', 'Телефон', 'Лично', 'Друго'];
  const openChanges = o => (o.changes || []).filter(x => !x.done).length;
  const changePill = o => openChanges(o) ? '<span class="pill change">⚠️ барање за промена</span>' : '';
  const kindLabel = o => o.kind === 'custom' ? 'Сопствен дизајн' : o.kind === 'manual' ? `Рачно · ${o.source || 'Друго'}` : 'Од страната';
  // Отвора форма над листата; o = постоечка рачна нарачка (за измена) или ништо (нова)
  function openManual(v, o, day) {
    v.querySelector('.manual-form')?.remove();
    const f = manualForm(o, day);
    v.prepend(f); f.scrollIntoView({ behavior: 'smooth', block: 'start' });
    f.querySelector('[name=name]').focus({ preventScroll: true });
  }
  function manualForm(o, day) {
    const isNew = !o;
    const c = o?.customer || {};
    const prods = [...D.products].sort((a, b) => (b.active - a.active) || a.name.localeCompare(b.name));
    const el = h(`<form class="card row-card manual-form" style="border:2px solid var(--wine)">
      <div class="order-head"><p class="panel-title" style="margin:0">${isNew ? 'Нова нарачка (од социјални мрежи, телефон...)' : `Измени нарачка #${o.number}`}</p>
        <button type="button" class="btn btn-sm btn-ghost x">Затвори</button></div>
      <div class="fields">
        <label>Нарачано преку<select name="source">${SOURCES.map(s => `<option ${s === (o?.source || 'Instagram') ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
        <label>Потребно до *<input name="date" type="date" required value="${esc(c.date || day || '')}"></label>
        ${isNew ? `<label>Статус<select name="status">${['потврдена', 'нова', 'во изработка', 'готова'].map(s => `<option>${s}</option>`).join('')}</select></label>` : ''}
        <label>Име и презиме *<input name="name" required value="${esc(c.name || '')}" placeholder="на пр. Ана Петрова или @ana_ig"></label>
        <label>Телефон<input name="phone" type="tel" value="${esc(c.phone || '')}"></label>
        <label>Е-пошта <small>(за мејлови при промена на статус)</small><input name="email" type="email" value="${esc(c.email || '')}"></label>
        <label>Преземање<select name="delivery"><option value="pickup">Лично подигање</option><option value="delivery" ${c.delivery === 'delivery' ? 'selected' : ''}>Достава</option></select></label>
        <label class="dl">Адреса<input name="address" value="${esc(c.address || '')}"></label>
        <label class="dl">Град<input name="city" value="${esc(c.city || 'Кочани')}"></label>
        <label>Пакување<select name="packing"><option value="together">Заедно во кутија</option><option value="individual" ${o?.packing === 'individual' ? 'selected' : ''}>Секое посебно</option></select></label>
      </div>
      <div><p class="panel-title" style="margin:6px 0 10px">Колачиња</p><div class="m-lines" style="display:grid;gap:10px"></div>
        <button type="button" class="btn btn-sm btn-outline add" style="margin-top:10px">+ Додади ставка</button></div>
      <div class="fields">
        <label>Вкупна цена (${esc(D.settings.currency)}) <small class="auto muted"></small><input name="total" type="number" min="0" placeholder="автоматски" value="${o && o.total !== o.lines.reduce((s, l) => s + l.sum, 0) + (o.deliveryFee || 0) ? esc(o.total) : ''}"></label>
        <label class="wide">Забелешка <small>(дизајн, текст, договор...)</small><textarea name="note" rows="2">${esc(c.note || '')}</textarea></label>
      </div>
      <div class="actions" style="justify-content:flex-end"><button class="btn">${isNew ? 'Зачувај нарачка' : 'Зачувај промени'}</button></div>
    </form>`);
    const linesBox = el.querySelector('.m-lines');
    const dl = () => el.querySelectorAll('.dl').forEach(x => x.style.display = el.delivery.value === 'delivery' ? '' : 'none');
    el.delivery.onchange = dl; dl();
    // вредност во изборот: id на колаче, „pk:id“ за пакет, празно = друго
    const pick = v => String(v).startsWith('pk:') ? D.packages.find(x => 'pk:' + x.id === v) : D.products.find(x => x.id === v);
    const recalc = () => {
      let sum = 0;
      linesBox.querySelectorAll('.m-line').forEach(r => {
        const p = pick(r.querySelector('.p').value);
        const unit = p ? Number(p.price) || 0 : Number(r.querySelector('.u').value) || 0;
        sum += unit * (Number(r.querySelector('.q').value) || 0);
      });
      el.querySelector('.auto').textContent = `· по ценовник: ${money(sum)}`;
    };
    function addLine(l = {}) {
      const pid = l.type === 'package' ? ((x => x ? 'pk:' + x.id : '')(D.packages.find(x => x.name === l.name)))
        : l.type === 'other' ? '' : (D.products.find(x => x.name === l.name) || prods[0] || {}).id || '';
      const r = h(`<div class="m-line actions" style="background:var(--cream);padding:10px;border-radius:10px">
        <select class="p" style="min-width:170px"><optgroup label="Колачиња">${prods.map(p => `<option value="${esc(p.id)}">${esc(p.name)} – ${money(p.price)}${p.active ? '' : ' (скриено)'}</option>`).join('')}</optgroup>
          ${D.packages.length ? `<optgroup label="Пакети">${D.packages.map(p => `<option value="pk:${esc(p.id)}">${esc(p.name)} – ${money(p.price)}${p.active ? '' : ' (скриено)'}</option>`).join('')}</optgroup>` : ''}
          <option value="">Друго (впиши)…</option></select>
        <select class="d"></select>
        <input class="n" placeholder="Што (на пр. колаче со лого)" style="width:200px" value="${esc(l.type === 'other' ? l.name : '')}">
        <label class="toggle small u-w">Цена/парче <input class="u" type="number" min="0" style="width:90px" value="${esc(l.type === 'other' ? l.unit : '')}"></label>
        <label class="toggle small">Количина <input class="q" type="number" min="1" style="width:80px" value="${esc(l.qty || 1)}"></label>
        <button type="button" class="btn btn-sm btn-ghost danger rm">Тргни</button></div>`);
      const ps = r.querySelector('.p'), ds = r.querySelector('.d');
      ps.value = pid;
      const sync = keep => {
        const p = pick(ps.value);
        const ds_ = p?.designs || [];
        ds.innerHTML = `<option value="">— дизајн —</option>` + ds_.map(d => `<option>${esc(d.name)}</option>`).join('');
        ds.style.display = ds_.length ? '' : 'none';
        if (keep) ds.value = l.design || '';
        for (const x of [r.querySelector('.n'), r.querySelector('.u-w')]) x.style.setProperty('display', p ? 'none' : '', p ? 'important' : '');
        recalc();
      };
      linesBox.appendChild(r);
      ps.onchange = () => sync(false); sync(true);
      r.querySelector('.q').oninput = r.querySelector('.u').oninput = recalc;
      r.querySelector('.rm').onclick = () => { r.remove(); recalc(); };
    }
    (o?.lines?.length ? o.lines : [{}]).forEach(addLine);
    el.querySelector('.add').onclick = () => addLine();
    el.querySelector('.x').onclick = () => el.remove();
    el.onsubmit = act(async e => {
      e.preventDefault();
      const body = Object.fromEntries(new FormData(el));
      body.lines = [...linesBox.querySelectorAll('.m-line')].map(r => {
        const pid = r.querySelector('.p').value;
        if (pid.startsWith('pk:')) return { packageId: pid.slice(3), qty: r.querySelector('.q').value };
        return pid ? { productId: pid, design: r.querySelector('.d').value, qty: r.querySelector('.q').value }
          : { name: r.querySelector('.n').value, unit: r.querySelector('.u').value, qty: r.querySelector('.q').value };
      });
      const saved = isNew ? await api('POST', '/api/admin/orders', body) : await api('PUT', `/api/admin/orders/${o.id}/manual`, body);
      if (isNew) D.orders.push(saved); else Object.assign(o, saved);
      toast(isNew ? `Нарачката #${saved.number} е додадена во календарот` : 'Нарачката е зачувана');
      if (tab === 'calendar') { const [y, m] = saved.customer.date.split('-').map(Number); cal.month = new Date(y, m - 1, 1); cal.day = saved.customer.date; }
      render();
    });
    return el;
  }

  // Картичка за една нарачка (се користи во Нарачки и Календар)
  function orderCard(o) {
        const c = o.customer;
        const body = o.kind === 'custom'
          ? `<div><p style="margin:0 0 6px"><b>${esc(o.occasion)}</b> · <b>${o.quantity} колачиња</b></p>
             <p style="margin:0;white-space:pre-wrap">${esc(o.design)}</p>
             ${o.cookieText ? `<p style="margin:8px 0 0">Текст на колачињата: <b>${esc(o.cookieText)}</b></p>` : ''}
             ${o.deliveryFee ? `<p style="margin:8px 0 0">Достава: <b>+${money(o.deliveryFee)}</b> <span class="muted small">(додај ја на договорената цена)</span></p>` : ''}</div>
             ${o.images?.length ? `<div class="order-imgs">${o.images.map(i => `<img src="${esc(i)}" alt="">`).join('')}</div>` : ''}`
          : `<table class="lines">${o.lines.map(l => `<tr><td>${esc(l.name)}${l.design ? ` – <b>${esc(l.design)}</b>` : ''}${l.size ? ` <span class="muted">(${esc(l.size)})</span>` : ''}${l.cookies ? `<br><span class="muted small">${esc(tally(l.cookies))}</span>` : ''}${l.mixed ? '<br><span class="muted small">Мешан – дизајните ги бираш ти</span>' : ''}</td><td style="white-space:nowrap">× ${l.qty}</td><td style="text-align:right;white-space:nowrap">${money(l.sum)}</td></tr>`).join('')}
             ${o.discount ? `<tr><td>Попуст ${o.discountPct}% (сами избрани)</td><td></td><td style="text-align:right">−${money(o.discount)}</td></tr>` : ''}
             ${o.wrapFee ? `<tr><td>Поединечно пакување</td><td></td><td style="text-align:right">${money(o.wrapFee)}</td></tr>` : ''}
             ${c.delivery === 'delivery' && o.deliveryFee != null ? `<tr><td>Достава</td><td></td><td style="text-align:right">${o.deliveryFee ? money(o.deliveryFee) : 'бесплатна'}</td></tr>` : ''}
             <tr><td><b>Вкупно</b> <span class="muted small">(${o.cookieCount} колачиња)</span></td><td></td><td style="text-align:right"><b>${money(o.total)}</b></td></tr></table>`;
        const card = h(`<div class="card row-card">
          <div class="order-head">
            <div class="actions"><span class="order-no">#${o.number}</span>${changePill(o)}<span class="pill kind">${esc(kindLabel(o))}</span><span class="pill ${esc(o.status)}">${esc(o.status)}</span><span class="muted small">${date(o.createdAt)}</span></div>
            <div class="actions">${o.kind === 'manual' ? '<button class="btn btn-sm btn-outline edit">Измени</button>' : ''}${c.email ? `<label class="toggle small" title="При промена на статусот купувачот добива мејл"><input type="checkbox" class="nt" checked> Мејл до купувачот</label>` : '<span class="muted small" title="Купувачот не оставил е-пошта">без е-пошта</span>'}<select class="st">${STATUSES.map(s => `<option ${s === o.status ? 'selected' : ''}>${s}</option>`).join('')}</select><button class="btn btn-sm btn-ghost del danger">Избриши</button></div>
          </div>
          ${o.mails?.length ? `<div class="muted small">✉️ Испратени мејлови до купувачот: ${o.mails.map(m => `<b>${esc(m.tag)}</b> (${date(m.at)})`).join(' · ')}</div>` : ''}
          <div class="info-cols">
            <div><small>Клиент</small><b>${esc(c.name)}</b><br><a href="tel:${esc(c.phone)}">${esc(c.phone)}</a>${c.email ? `<br><a href="mailto:${esc(c.email)}">${esc(c.email)}</a>` : ''}</div>
            <div><small>Преземање</small>${c.delivery === 'delivery' ? 'Достава' : 'Лично подигање'}${c.address ? `<br>${esc(c.address)}` : ''}${c.city ? `<br><b>${esc(c.city)}</b>` : ''}</div>
            <div><small>Потребно до</small>${c.date ? `<b>${esc(fmtDay(c.date))}</b>` : '—'}${o.kind !== 'manual' ? `<br><label class="small muted" style="cursor:pointer">Смени датум <input type="date" class="dt" value="${esc(c.date || '')}" style="padding:4px 6px;font-size:.85rem"></label>` : ''}</div>
            <div><small>Пакување</small>${o.packing === 'individual' ? 'Секое посебно' : 'Заедно во кутија'}</div>
          </div>
          ${body}
          ${c.note ? `<div class="notice">${I.info}<span style="white-space:pre-wrap">${esc(c.note)}</span></div>` : ''}
          ${o.changes?.length || o.replies?.length ? `<div class="replies">${[...(o.changes || []).map(x => ({ ...x, ch: true })), ...(o.replies || [])].sort((a, b) => a.at - b.at).map(r => r.ch
            ? r.self ? `<div class="reply change self"><span class="small"><b>✏️ Купувачот сам смени</b> · <span class="muted">${date(r.at)}</span></span><div style="white-space:pre-wrap">${esc(r.text.replace(/^Купувачот сам смени:\n/, ''))}</div></div>`
            : `<div class="reply change ${r.done ? 'done' : ''}"><div class="order-head"><span class="small"><b>${r.done ? '✓ Решено барање' : '⚠️ Барање за промена од купувачот'}</b> · <span class="muted">${date(r.at)}</span></span><button type="button" class="btn btn-sm btn-ghost chg" data-id="${esc(r.id)}" data-done="${r.done ? '' : '1'}">${r.done ? 'Врати како нерешено' : 'Означи решено'}</button></div><div style="white-space:pre-wrap">${esc(r.text)}</div></div>`
            : `<div class="reply"><span class="muted small">Твој одговор · ${date(r.at)}</span><div style="white-space:pre-wrap">${esc(r.text)}</div></div>`).join('')}</div>` : ''}
          <details class="reply-box"${(c.note && !o.replies?.length) || openChanges(o) ? ' open' : ''}>
            <summary><b>${c.note ? 'Одговори на забелешката' : 'Пиши му на купувачот'}</b> <span class="muted small">${c.email ? `– оди по мејл на ${esc(c.email)}` : '– нема оставено е-пошта, јави се на телефон'}</span></summary>
            ${c.email ? `<textarea class="rp" rows="3" maxlength="3000" placeholder="На пр. Да, може да го смениме натписот. Ве поздравуваме!"></textarea>
            <div class="actions"><button type="button" class="btn btn-sm send">Испрати одговор</button></div>` : ''}
          </details>
          ${o.kind === 'custom' ? `<div class="actions"><label class="toggle">Договорена цена <input class="price" type="number" min="0" style="width:140px" value="${o.total ?? ''}"></label><button class="btn btn-sm save">Зачувај цена</button></div>` : ''}
        </div>`);
        card.querySelector('.st').onchange = act(async e => {
          const notify = card.querySelector('.nt') ? card.querySelector('.nt').checked : false;
          const r = await api('PUT', `/api/admin/orders/${o.id}`, { status: e.target.value, notify });
          const { mailed, ...rest } = r; Object.assign(o, rest);
          toast(mailed ? `Статусот е „${o.status}“ · мејл испратен до купувачот` : `Статусот е „${o.status}“`);
          render();
          if (mailed) setTimeout(() => reload().catch(() => {}), 2500); // да се прикаже записот за испратениот мејл
        });
        card.querySelector('.del').onclick = act(async () => {
          if (!confirm(`Да се избрише нарачка #${o.number}? Ова не може да се врати.`)) return;
          await api('DELETE', `/api/admin/orders/${o.id}`); D.orders = D.orders.filter(x => x !== o); render();
        });
        card.querySelector('.edit')?.addEventListener('click', () => openManual($('#view'), o));
        card.querySelector('.save')?.addEventListener('click', act(async () => { Object.assign(o, await api('PUT', `/api/admin/orders/${o.id}`, { total: card.querySelector('.price').value })); toast('Цената е зачувана'); }));
        card.querySelector('.dt')?.addEventListener('change', act(async e => {
          const { mailed, ...rest } = await api('PUT', `/api/admin/orders/${o.id}`, { date: e.target.value });
          Object.assign(o, rest); toast(`Датумот е сменет на ${fmtDay(o.customer.date) || '—'}`); render();
        }));
        card.querySelectorAll('.chg').forEach(b => b.onclick = act(async () => {
          Object.assign(o, await api('PUT', `/api/admin/orders/${o.id}/changes/${b.dataset.id}`, { done: !!b.dataset.done }));
          toast(b.dataset.done ? 'Барањето е означено како решено' : 'Барањето е вратено'); render();
        }));
        card.querySelector('.send')?.addEventListener('click', act(async () => {
          const text = card.querySelector('.rp').value.trim();
          if (!text) { toast('Напиши го одговорот'); return; }
          Object.assign(o, await api('POST', `/api/admin/orders/${o.id}/reply`, { text }));
          toast(`Одговорот е испратен до ${c.email}`); render();
        }));
        card.querySelectorAll('.order-imgs img').forEach(i => i.onclick = () => SM.lightbox(i.src));
        return card;
  }

  // ---------- Колачиња ----------
  function productForm(p) {
    const isNew = !p;
    p = p || { name: '', price: '', size: '', category: '', description: '', image: '', active: true };
    const el = h(`<form class="card row-card">
      ${isNew ? '<p class="panel-title">Ново колаче</p>' : ''}
      <div class="edit-grid">
        <label class="thumb-pick">${p.image ? `<img class="thumb" src="${esc(p.image)}" alt="">` : `<div class="thumb">${I.upload}</div>`}
          <input type="file" name="image" accept="image/*" class="hidden">${p.image ? 'Промени слика' : 'Додади слика'}</label>
        <div class="fields">
          <label>Име<input name="name" value="${esc(p.name)}" required></label>
          <label>Цена (${esc(D.settings.currency)})<input name="price" type="number" min="0" value="${esc(p.price)}" required></label>
          <label>Димензии<input name="size" value="${esc(p.size)}" placeholder="на пр. Ø 8 cm"></label>
          <label>Категорија<select name="category">${catOptions(p.category)}</select></label>
          <label class="wide">Опис <small>(опционално)</small><input name="description" value="${esc(p.description)}"></label>
        </div>
      </div>
      <div class="order-head"><label class="toggle"><input type="checkbox" name="active" ${p.active ? 'checked' : ''}> Видливо на страната</label>
        <div class="actions">${isNew ? '' : '<button type="button" class="btn btn-sm btn-ghost del danger">Избриши</button>'}<button class="btn btn-sm">${isNew ? 'Додади колаче' : 'Зачувај'}</button></div></div>
      ${isNew ? '' : `<details class="designs-admin" ${(p.designs || []).length ? 'open' : ''}>
        <summary><b>Дизајни</b> <span class="muted small">(${(p.designs || []).length}) – ако додадете дизајни, купувачот бира еден при нарачка</span></summary>
        <div class="d-list"></div>
        <div class="d-add"><input class="d-name" placeholder="Име на нов дизајн (на пр. Снегулка)"><input class="d-file" type="file" accept="image/*"><button type="button" class="btn btn-sm btn-outline d-btn">Додади дизајн</button></div>
      </details>`}
    </form>`);
    if (!isNew) {
      const list = el.querySelector('.d-list');
      for (const d of p.designs || []) {
        const row = h(`<div class="d-row">${d.image ? `<img src="${esc(d.image)}" alt="">` : '<span class="d-ph"></span>'}<input value="${esc(d.name)}"><label class="btn btn-sm btn-ghost" style="cursor:pointer">Слика<input type="file" accept="image/*" class="hidden"></label><button type="button" class="btn btn-sm btn-ghost save">Зачувај</button><button type="button" class="btn btn-sm btn-ghost danger del">Избриши</button></div>`);
        const f = row.querySelector('input[type=file]');
        row.querySelector('.save').onclick = act(async () => {
          const fd = new FormData(); fd.set('name', row.querySelector('input:not([type])').value);
          if (f.files[0]) fd.set('image', f.files[0]);
          await api('PUT', `/api/admin/products/${p.id}/designs/${d.id}`, fd); toast('Дизајнот е зачуван'); await reload();
        });
        f.onchange = () => row.querySelector('.save').click();
        row.querySelector('.del').onclick = act(async () => {
          if (!confirm(`Да се избрише дизајнот „${d.name}“?`)) return;
          await api('DELETE', `/api/admin/products/${p.id}/designs/${d.id}`); await reload();
        });
        list.appendChild(row);
      }
      el.querySelector('.d-btn').onclick = act(async () => {
        const fd = new FormData(); fd.set('name', el.querySelector('.d-name').value);
        const df = el.querySelector('.d-file').files[0]; if (df) fd.set('image', df);
        await api('POST', `/api/admin/products/${p.id}/designs`, fd); toast('Дизајнот е додаден'); await reload();
      });
    }
    const file = el.querySelector('[name=image]');
    file.onchange = () => { const f = file.files[0]; if (f) el.querySelector('.thumb').outerHTML = `<img class="thumb" src="${URL.createObjectURL(f)}">`; };
    el.onsubmit = act(async e => {
      e.preventDefault();
      const fd = new FormData(el);
      fd.set('active', el.active.checked);
      if (!file.files.length) fd.delete('image');
      if (isNew) await api('POST', '/api/admin/products', fd); else await api('PUT', `/api/admin/products/${p.id}`, fd);
      toast('Зачувано'); await reload();
    });
    el.querySelector('.del')?.addEventListener('click', act(async () => {
      if (!confirm(`Да се избрише „${p.name}“?`)) return;
      await api('DELETE', `/api/admin/products/${p.id}`); await reload();
    }));
    return el;
  }
  function products(v) {
    const rows = h('<div class="rows"></div>');
    rows.appendChild(productForm(null));
    D.products.forEach(p => rows.appendChild(productForm(p)));
    v.appendChild(rows);
  }

  // ---------- Пакети ----------
  function packageForm(p) {
    const isNew = !p;
    p = p || { name: '', count: 6, price: '', description: '', active: true, choose: false, image: '', tag: '' };
    const el = h(`<form class="card row-card">
      ${isNew ? '<p class="panel-title">Нов пакет</p>' : ''}
      <div class="edit-grid">
        <label class="thumb-pick">${p.image ? `<img class="thumb" src="${esc(p.image)}" alt="">` : `<div class="thumb">${I.upload}</div>`}
          <input type="file" name="image" accept="image/*" class="hidden">${p.image ? 'Промени слика' : 'Додади слика'}</label>
      <div class="fields">
        <label>Име на пакет<input name="name" value="${esc(p.name)}" required></label>
        <label>Број на колачиња<input name="count" type="number" min="1" value="${esc(p.count)}" required></label>
        <label>Цена (${esc(D.settings.currency)})<input name="price" type="number" min="0" value="${esc(p.price)}" required></label>
        <label>Ознака <small>(опционално)</small><input name="tag" value="${esc(p.tag || '')}" placeholder="на пр. Ново"></label>
        <label class="wide">Опис<input name="description" value="${esc(p.description)}"></label>
        ${p.image ? '<label class="toggle small"><input type="checkbox" name="removeImage"> Тргни ја сликата</label>' : ''}
      </div></div>
      <details class="designs-admin"><summary><b>Состав и кутија</b> <span class="muted small r-sum"></span></summary>
        <p class="muted small" style="margin:10px 0 0">Се користи само за броењето во „Подготовка“. Купувачите не го гледаат.</p>
        <div class="fields" style="margin-top:12px"><label>Се пакува во<select name="box">${[['', '— не е избрано —'], ['small', 'Кутија за 6 и 9'], ['large', 'Кутија за 12'], ['bag', 'Кесичка']].map(([k, t]) => `<option value="${k}" ${(p.box || '') === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div>
        <div class="r-list"></div><button type="button" class="btn btn-sm btn-outline r-add">+ Додади колаче</button></details>
      <div class="order-head"><div class="actions"><label class="toggle"><input type="checkbox" name="active" ${p.active ? 'checked' : ''}> Видливо на страната</label>
        <label class="toggle"><input type="checkbox" name="choose" ${p.choose !== false ? 'checked' : ''}> Купувачот сам ги бира колачињата</label></div>
        <div class="actions">${isNew ? '' : '<button type="button" class="btn btn-sm btn-ghost del danger">Избриши</button>'}<button class="btn btn-sm">${isNew ? 'Додади пакет' : 'Зачувај'}</button></div></div>
    </form>`);
    const rl = el.querySelector('.r-list');
    const readRecipe = () => [...rl.children].map(r => { const [productId, design] = JSON.parse(r.querySelector('select').value); return { productId, design, qty: Number(r.querySelector('input').value) || 0 }; });
    const sumRecipe = () => { const n = readRecipe().reduce((s, r) => s + r.qty, 0), c = Number(el.count.value) || 0; el.querySelector('.r-sum').textContent = `внесени ${n} од ${c} колачиња${n === c ? ' ✓' : ''}`; };
    const addRecipe = (r = { productId: D.products[0]?.id, design: '', qty: 1 }) => {
      const val = JSON.stringify([r.productId, r.design || '']);
      const opts = D.products.map(x => `<optgroup label="${esc(x.name)}">${['', ...(x.designs || []).map(d => d.name)].map(d => { const k = JSON.stringify([x.id, d]); return `<option value="${esc(k)}" ${k === val ? 'selected' : ''}>${esc(x.name)}${d ? ' – ' + esc(d) : x.designs?.length ? ' (дизајн по избор)' : ''}</option>`; }).join('')}</optgroup>`).join('');
      const row = h(`<div class="r-row"><select aria-label="Колаче">${opts}</select><input type="number" min="1" max="100" value="${esc(r.qty)}" aria-label="Број"><button type="button" class="btn btn-sm btn-ghost danger">Тргни</button></div>`);
      row.querySelector('button').onclick = () => { row.remove(); sumRecipe(); };
      row.oninput = sumRecipe; rl.appendChild(row);
    };
    (p.recipe || []).forEach(addRecipe); sumRecipe();
    el.count.addEventListener('input', sumRecipe);
    el.querySelector('.r-add').onclick = () => { addRecipe(); sumRecipe(); };
    el.onsubmit = act(async e => {
      e.preventDefault();
      const fd = new FormData(el);
      fd.set('recipe', JSON.stringify(readRecipe()));
      fd.set('active', el.active.checked); fd.set('choose', el.choose.checked);
      if (el.removeImage) fd.set('removeImage', el.removeImage.checked);
      if (!el.image.files.length) fd.delete('image');
      if (isNew) await api('POST', '/api/admin/packages', fd); else await api('PUT', `/api/admin/packages/${p.id}`, fd);
      toast('Зачувано'); await reload();
    });
    el.image.onchange = () => { const f = el.image.files[0]; if (f) el.querySelector('.thumb').outerHTML = `<img class="thumb" src="${URL.createObjectURL(f)}">`; };
    el.querySelector('.del')?.addEventListener('click', act(async () => {
      if (!confirm(`Да се избрише „${p.name}“?`)) return;
      await api('DELETE', `/api/admin/packages/${p.id}`); await reload();
    }));
    return el;
  }
  function packages(v) {
    const rows = h('<div class="rows"></div>');
    rows.appendChild(packageForm(null));
    D.packages.forEach(p => rows.appendChild(packageForm(p)));
    v.appendChild(rows);
  }

  // ---------- Галерија ----------
  function gallery(v) {
    const up = h(`<form class="card row-card"><p class="panel-title">Додади слики</p>
      <div class="fields"><label>Слики <small>(до 5 одеднаш)</small><input type="file" name="images" accept="image/*" multiple required></label>
      <label>Опис <small>(опционално)</small><input name="caption"></label><label>Категорија<select name="category">${catOptions('')}</select></label></div>
      <div class="actions"><button class="btn btn-sm">${I.upload} Прикачи</button></div></form>`);
    up.onsubmit = act(async e => { e.preventDefault(); await api('POST', '/api/admin/gallery', new FormData(up)); toast('Сликите се прикачени'); await reload(); });
    v.appendChild(up);
    const grid = h('<div class="gal-admin" style="margin-top:20px"></div>');
    for (const g of [...D.gallery].sort((a, b) => b.createdAt - a.createdAt)) {
      const c = h(`<div class="card"><img src="${esc(g.image)}" alt=""><div class="p">
        <input class="cap" placeholder="Опис" value="${esc(g.caption)}"><select class="cat">${catOptions(g.category)}</select>
        <div class="actions"><button class="btn btn-sm save">Зачувај</button><button class="btn btn-sm btn-ghost del danger">Избриши</button></div></div></div>`);
      c.querySelector('.save').onclick = act(async () => { await api('PUT', `/api/admin/gallery/${g.id}`, { caption: c.querySelector('.cap').value, category: c.querySelector('.cat').value }); toast('Зачувано'); });
      c.querySelector('.del').onclick = act(async () => { if (!confirm('Да се избрише сликата?')) return; await api('DELETE', `/api/admin/gallery/${g.id}`); await reload(); });
      grid.appendChild(c);
    }
    v.appendChild(grid);
  }

  // ---------- Рецензии ----------
  function reviews(v) {
    const rows = h('<div class="rows"></div>');
    const list = [...D.reviews].sort((a, b) => (a.approved - b.approved) || (b.createdAt - a.createdAt));
    if (!list.length) rows.innerHTML = '<div class="card empty-state">Нема рецензии.</div>';
    for (const r of list) {
      const c = h(`<div class="card row-card">
        <div class="order-head"><div class="actions"><b>${esc(r.name)}</b><span class="stars">${SM.stars(r.rating)}</span><span class="pill ${r.approved ? 'ok' : 'pending'}">${r.approved ? 'објавена' : 'чека одобрување'}</span></div><span class="muted small">${date(r.createdAt)}</span></div>
        <p style="margin:0;white-space:pre-wrap">${esc(r.text)}</p>
        ${r.photo ? `<div class="order-imgs"><img src="${esc(r.photo)}" alt=""></div>` : ''}
        <div class="actions"><button class="btn btn-sm ${r.approved ? 'btn-outline' : ''} tog">${r.approved ? 'Скриј од страната' : 'Одобри и објави'}</button><button class="btn btn-sm btn-ghost del danger">Избриши</button></div></div>`);
      c.querySelector('.tog').onclick = act(async () => { await api('PUT', `/api/admin/reviews/${r.id}`, { approved: !r.approved }); await reload(); });
      c.querySelector('.del').onclick = act(async () => { if (!confirm('Да се избрише рецензијата?')) return; await api('DELETE', `/api/admin/reviews/${r.id}`); await reload(); });
      c.querySelector('.order-imgs img')?.addEventListener('click', e => SM.lightbox(e.target.src));
      rows.appendChild(c);
    }
    v.appendChild(rows);
  }

  // ---------- Пораки ----------
  function messages(v) {
    const rows = h('<div class="rows"></div>');
    if (!D.messages.length) rows.innerHTML = '<div class="card empty-state">Нема пораки.</div>';
    for (const m of [...D.messages].reverse()) {
      const c = h(`<div class="card row-card" style="${m.read ? 'opacity:.72' : ''}">
        <div class="order-head"><div class="actions"><b>${esc(m.name)}</b>${m.phone ? `<a href="tel:${esc(m.phone)}">${esc(m.phone)}</a>` : ''}${m.email ? `<a href="mailto:${esc(m.email)}">${esc(m.email)}</a>` : ''}${!m.phone && !m.email ? `<span class="muted">${esc(m.contact)}</span>` : ''}${m.read ? '' : '<span class="pill pending">нова</span>'}</div><span class="muted small">${date(m.createdAt)}</span></div>
        <p style="margin:0;white-space:pre-wrap">${esc(m.text)}</p>
        <div class="actions"><button class="btn btn-sm btn-outline tog">${m.read ? 'Означи како непрочитана' : 'Означи како прочитана'}</button><button class="btn btn-sm btn-ghost del danger">Избриши</button></div></div>`);
      c.querySelector('.tog').onclick = act(async () => { await api('PUT', `/api/admin/messages/${m.id}`, { read: !m.read }); await reload(); });
      c.querySelector('.del').onclick = act(async () => { if (!confirm('Да се избрише пораката?')) return; await api('DELETE', `/api/admin/messages/${m.id}`); await reload(); });
      rows.appendChild(c);
    }
    v.appendChild(rows);
  }

  // ---------- Содржина и поставки ----------
  function settings(v) {
    const s = D.settings;
    const f = h(`<form class="rows">
      <div class="card card-pad form"><p class="panel-title" style="margin:0">Празничен изглед</p>
        <label class="toggle" style="font-size:.95rem"><input type="checkbox" name="festive" ${s.festive ? 'checked' : ''}> ❄ Снег што паѓа, новогодишни светилки и украси на страната</label>
        <p class="muted small" style="margin:0">По празниците исклучете го и зачувајте. Посетителите можат сами да го исклучат снегот со копчето ❄ долу десно.</p>
      </div>
      <div class="card card-pad form"><p class="panel-title" style="margin:0">Текстови на страната</p>
        <div class="form-row"><label>Слоган (МК)<input name="sloganMk" value="${esc(s.sloganMk)}"></label><label>Слоган (EN)<input name="sloganEn" value="${esc(s.sloganEn)}"></label></div>
        <label>Текст на почетната страна<textarea name="heroText">${esc(s.heroText)}</textarea></label>
        <label>За нас <small>(страна Контакт)</small><textarea name="about">${esc(s.about)}</textarea></label>
        <label>Лента со најава на врвот <small>(празно = скриена)</small><input name="announcement" value="${esc(s.announcement)}"></label>
        <label>Рок за нарачка / достава<textarea name="deliveryInfo" style="min-height:80px">${esc(s.deliveryInfo)}</textarea></label>
        <label>Состојки <small>(одделени со запирка – се прикажуваат на почетна, во продавницата и во условите)</small><textarea name="ingredients" style="min-height:70px">${esc(s.ingredients || '')}</textarea></label>
      </div>
      <div class="card card-pad form"><p class="panel-title" style="margin:0">Контакт што го гледаат купувачите</p>
        <div class="form-row"><label>Телефон <small>(на кој ве повикуваат)</small><input name="phone" value="${esc(s.phone)}" placeholder="07X XXX XXX"></label><label>Е-пошта <small>(јавна, опционално)</small><input name="email" type="email" value="${esc(s.email)}"></label></div>
        <label>Град / адреса <small>(опционално)</small><input name="address" value="${esc(s.address)}"></label>
        <div class="form-row"><label>Instagram линк <small>(празно = скриено)</small><input name="instagram" value="${esc(s.instagram)}" placeholder="https://instagram.com/..."></label><label>Facebook линк <small>(празно = скриено)</small><input name="facebook" value="${esc(s.facebook)}" placeholder="https://facebook.com/..."></label></div>
        <div class="form-row"><label>Локација на мапата <small>(во Контакт; празно = градот погоре, „-“ = без мапа)</small><input name="mapQuery" value="${esc(s.mapQuery || '')}" placeholder="Кочани, Македонија"></label><label>Линк од Google Maps / профил <small>(опционално – копчето „Отвори во Google Maps“)</small><input name="mapsLink" value="${esc(s.mapsLink || '')}" placeholder="https://maps.app.goo.gl/..."></label></div>
        <label>Google верификација <small>(кодот од Google Search Console – може да го залепите целиот &lt;meta&gt; таг)</small><input name="googleVerification" value="${esc(s.googleVerification || '')}" placeholder="на пр. AbC123..."></label>
      </div>
      <div class="card card-pad form"><p class="panel-title" style="margin:0">Нарачки</p>
        <div class="form-row"><label>Доплата за поединечно пакување <small>(по колаче)</small><input name="individualWrapPrice" type="number" min="0" value="${esc(s.individualWrapPrice)}"></label><label>Валута<input name="currency" value="${esc(s.currency)}"></label></div>
        <label>Нарачки најмалку <small>(дена однапред – купувачот не може да избере поран датум)</small><input name="minDays" type="number" min="0" max="60" value="${esc(s.minDays ?? 4)}"></label>
        <div class="form-row"><label>Цена на достава <small>(0 = бесплатна насекаде)</small><input name="deliveryFee" type="number" min="0" value="${esc(s.deliveryFee ?? 160)}"></label><label>Бесплатна достава во <small>(градови, одделени со запирка)</small><input name="freeDeliveryCities" value="${esc(s.freeDeliveryCities ?? 'Кочани')}" placeholder="Кочани"></label></div>
        <label>Белешка за цените <small>(се прикажува над колачињата)</small><input name="priceNote" value="${esc(s.priceNote || '')}"></label>
        <p class="muted small" style="margin:0">Попуст кога купувачот сам избира ТОЧНО толку колачиња и се спакувани заедно во кутија (не важи за поединечно пакување и за мешаните пакети):</p>
        <div class="form-row">
          <label>Точно колку колачиња <small>(1. попуст)</small><input name="disc1Min" type="number" min="0" value="${esc(s.discounts?.[0]?.min ?? '')}"></label>
          <label>Попуст % <small>(1. попуст)</small><input name="disc1Pct" type="number" min="0" max="90" value="${esc(s.discounts?.[0]?.pct ?? '')}"></label>
        </div>
        <div class="form-row">
          <label>Точно колку колачиња <small>(2. попуст)</small><input name="disc2Min" type="number" min="0" value="${esc(s.discounts?.[1]?.min ?? '')}"></label>
          <label>Попуст % <small>(2. попуст)</small><input name="disc2Pct" type="number" min="0" max="90" value="${esc(s.discounts?.[1]?.pct ?? '')}"></label>
        </div>
      </div>
      <div class="card card-pad form"><p class="panel-title" style="margin:0">Лого</p>
        <div class="actions"><img src="${esc(s.logo || '/images/logo.svg')}" style="height:70px;background:#fff;border-radius:10px;padding:8px;border:1px solid var(--line)" alt="">
        ${s.logo ? '<label class="toggle"><input type="checkbox" name="removeLogo"> Врати го оригиналното лого</label>' : '<span class="muted small">Оригинално Sweet Moments лого</span>'}</div>
        <label>Ново лого <small>(опционално)</small><input type="file" name="logo" accept="image/*"></label>
      </div>
      <div><button class="btn">Зачувај ги промените</button></div>
    </form>`);
    f.onsubmit = act(async e => {
      e.preventDefault();
      const fd = new FormData(f);
      if (!f.logo.files.length) fd.delete('logo');
      fd.set('removeLogo', !!f.removeLogo?.checked);
      fd.set('festive', f.festive.checked);
      const r = await fetch('/api/admin/settings', { method: 'PUT', body: fd });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'Грешка');
      toast('Промените се зачувани'); await reload();
    });
    v.appendChild(f);

    const cats = h(`<div class="card card-pad form" style="margin-top:14px"><p class="panel-title" style="margin:0">Категории / прилики</p><div class="rows" style="gap:10px"></div>
      <form class="actions"><input name="name" placeholder="Нова категорија (на пр. Велигден)" required style="max-width:320px"><button class="btn btn-sm">Додади</button></form></div>`);
    const cr = cats.querySelector('.rows');
    for (const c of D.categories) {
      const row = h(`<div class="actions"><input value="${esc(c.name)}" style="max-width:320px"><button class="btn btn-sm btn-outline save">Зачувај</button><button class="btn btn-sm btn-ghost del danger">Избриши</button></div>`);
      row.querySelector('.save').onclick = act(async () => { await api('PUT', `/api/admin/categories/${c.id}`, { name: row.querySelector('input').value }); toast('Зачувано'); await reload(); });
      row.querySelector('.del').onclick = act(async () => { if (!confirm(`Да се избрише „${c.name}“?`)) return; await api('DELETE', `/api/admin/categories/${c.id}`); await reload(); });
      cr.appendChild(row);
    }
    cats.querySelector('form').onsubmit = act(async e => { e.preventDefault(); await api('POST', '/api/admin/categories', { name: e.target.name.value }); await reload(); });
    v.appendChild(cats);
  }

  // ---------- Мој профил ----------
  function account(v) {
    const a = D.account;
    const f = h(`<form class="card card-pad form" style="max-width:640px">
      <p class="panel-title" style="margin:0">Податоци за најава</p>
      <label>Е-пошта за најава<input name="email" type="email" value="${esc(a.email)}" required autocomplete="username"></label>
      <div class="form-row"><label>Нова лозинка <small>(празно = без промена)</small><input name="password" type="password" minlength="8" autocomplete="new-password"></label><label>Повтори нова лозинка<input name="confirm" type="password" autocomplete="new-password"></label></div>
      <label>Тековна лозинка * <small>(за потврда)</small><input name="current" type="password" required autocomplete="current-password"></label>
      <div><button class="btn btn-sm">Зачувај профил</button></div>
    </form>`);
    f.onsubmit = act(async e => {
      e.preventDefault();
      if (f.password.value && f.password.value !== f.confirm.value) throw new Error('Новите лозинки не се совпаѓаат.');
      await api('POST', '/api/admin/account', { email: f.email.value, password: f.password.value, current: f.current.value });
      toast('Профилот е ажуриран'); await reload();
    });
    v.appendChild(f);

    const n = h(`<form class="card card-pad form" style="max-width:640px;margin-top:14px">
      <p class="panel-title" style="margin:0">Известувања за нови нарачки</p>
      <div class="notice">${a.mailEnabled ? I.check : I.info}<span>${a.mailEnabled
        ? 'Испраќањето е-пошта е <b>активно</b>. За секоја нова нарачка, барање или порака ќе добиете е-пошта.'
        : 'Испраќањето е-пошта <b>сè уште не е активирано</b>. Потребен е клуч од Brevo (<code>BREVO_API_KEY</code>) во Render → Environment.'}</span></div>
      <label>Е-пошта за нарачки <small>(празно = иста како е-поштата за најава: ${esc(a.email)})</small><input name="orderEmail" type="email" value="${esc(D.settings.orderEmail || '')}"></label>
      <div class="actions"><button class="btn btn-sm">Зачувај</button>${a.mailEnabled ? '<button type="button" class="btn btn-sm btn-outline test">Испрати тест мејл</button>' : ''}</div>
    </form>`);
    n.querySelector('.test')?.addEventListener('click', act(async () => {
      const r = await api('POST', '/api/admin/test-email');
      toast('Тест мејлот е испратен на ' + r.to + ' (провери и Spam)');
    }));
    n.onsubmit = act(async e => {
      e.preventDefault();
      const fd = new FormData(); fd.set('orderEmail', n.orderEmail.value);
      const r = await fetch('/api/admin/settings', { method: 'PUT', body: fd });
      if (!r.ok) throw new Error('Грешка');
      toast('Зачувано'); await reload();
    });
    v.appendChild(n);
  }

  SM.ready.then(init);
})();
