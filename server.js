// Sweet Moments – сервер за нарачки на колачиња
// Стартување: npm start  → http://localhost:3000   (админ: http://localhost:3000/admin.html)
const express = require('express');
const multer = require('multer');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
// .env датотека (MONGODB_URI, SMTP...) – опционално, само локално
try { process.loadEnvFile(path.join(ROOT, '.env')); } catch {}
const PORT = process.env.PORT || 3000;
const { createStore } = require('./store');
let store; // MongoDB или локални датотеки – види store.js

// ---------- Почетни податоци ----------
const DEFAULT_INGREDIENTS = 'Јајца, брашно, шеќер, путер, ванила, шеќер во прав, сол';
const uid = () => crypto.randomBytes(6).toString('hex');

function seed() {
  const cat = (name, slug) => ({ id: slug, name });
  const p = (name, price, size, image, category, description = '') =>
    ({ id: uid(), name, price, size, image, category, description, active: true });
  return {
    settings: {
      brand: 'Sweet Moments',
      sloganMk: 'Секој момент заслужува нешто слатко',
      sloganEn: 'Every moment deserves something sweet',
      heroText: 'Рачно декорирани колачиња за Нова година, Божиќ, роденденски забави, свадби и секоја посебна прослава.',
      about: 'Секое колаче е изработено и украсено рачно, со многу љубов и внимание кон деталите. Изберете од нашите дизајни или нарачајте сопствен дизајн за вашата прослава.',
      phone: '',
      orderEmail: '',
      email: '',
      address: '',
      instagram: '',
      facebook: '',
      deliveryInfo: 'Нарачките се примаат најмалку 4 дена однапред. Можно е подигање или достава по договор.',
      minDays: 4,
      announcement: 'Нарачките за Нова година и Божиќ се примаат до 20 декември',
      ingredients: DEFAULT_INGREDIENTS,
      individualWrapPrice: 10,
      deliveryFee: 160,
      freeDeliveryCities: 'Кочани',
      currency: 'ден',
      logo: ''
    },
    categories: [
      cat('Нова година и Божиќ', 'praznici'),
      cat('Роденден', 'rodenden'),
      cat('Свадба', 'svadba'),
      cat('Прослави', 'proslavi')
    ],
    products: [
      p('Снешко', 120, 'Ø 8 cm', '/images/snowman.jpg', 'praznici'),
      p('Ирвас Рудолф', 120, '7 × 7 cm', '/images/reindeer-square.jpg', 'praznici'),
      p('Медено човече', 130, '9 × 10 cm', '/images/own-6.jpg', 'praznici'),
      p('Снегулка', 110, '7 × 7 cm', '/images/snowflake-square.jpg', 'praznici'),
      p('Божиќен венец', 120, 'Ø 8 cm', '/images/own-5.jpg', 'praznici'),
      p('Ракавичка', 120, '8 × 9 cm', '/images/mittens.jpg', 'praznici'),
      p('Пингвин', 120, 'Ø 8 cm', '/images/penguin-blue.jpg', 'praznici'),
      p('Појас на Дедо Мраз', 110, 'Ø 8 cm', '/images/round-mix.jpg', 'praznici'),
      p('Бонбона', 100, 'Ø 7 cm', '/images/peppermint.jpg', 'praznici')
    ],
    packages: [
      { id: uid(), name: 'Мини пакет', count: 3, price: 330, description: '3 колачиња по избор – идеален мал подарок.', active: true },
      { id: uid(), name: 'Сладок пакет', count: 6, price: 630, description: '6 колачиња по избор во украсна кутија.', active: true },
      { id: uid(), name: 'Празничен пакет', count: 12, price: 1200, description: '12 колачиња по избор – за семејство и пријатели.', active: true },
      { id: uid(), name: 'Party пакет', count: 24, price: 2300, description: '24 колачиња по избор – за забави и прослави.', active: true }
    ],
    gallery: [
      'own-1', 'own-2', 'own-3', 'own-4', 'own-5', 'own-6', 'own-7', 'own-8',
      'round-set', 'melted-snowman', 'pastel-snowflake', 'penguin', 'reindeer-snowman', 'xmas-mix'
    ].map(n => ({ id: uid(), image: `/images/${n}.jpg`, caption: '', category: 'praznici', createdAt: Date.now() })),
    reviews: [],
    orders: [],
    messages: [],
    admin: { email: '', hash: '', salt: '' }
  };
}

let db;
async function loadDb() {
  let loaded = await store.load();
  // Прв старт со MongoDB: пренеси ги постоечките локални податоци (data/db.json + uploads/)
  const localFile = path.join(ROOT, 'data', 'db.json');
  if (!loaded && store.kind === 'mongo' && fs.existsSync(localFile)) {
    loaded = JSON.parse(fs.readFileSync(localFile, 'utf8'));
    await store.importLocal(loaded);
    console.log('Локалните податоци се пренесени во MongoDB.');
  }
  db = loaded || seed();
  for (const k of ['categories', 'products', 'packages', 'gallery', 'reviews', 'orders', 'messages']) db[k] ||= [];
  db.admin ||= { email: '', hash: '', salt: '' };
  // нови поставки за постоечка база
  if (db.settings.ingredients === undefined) db.settings.ingredients = DEFAULT_INGREDIENTS;
  if ((db.catalogVersion || 1) < 2) applyCatalogV2();
  if (db.catalogVersion < 3) { // појаснет попуст + плаќање при преземање
    Object.assign(db.settings, {
      priceNote: 'Почетни цени. Попуст кога сами ќе изберете точно 6 колачиња (−10%) или точно 12 колачиња (−15%), спакувани заедно во кутија. Плаќањето е при преземање.',
      deliveryInfo: 'Нарачки до 20 декември или до пополнување на местата. Плаќањето е при преземање. Испораката се наплаќа посебно – цената ја договараме по телефон.'
    });
    db.catalogVersion = 3;
  }
  if (db.catalogVersion < 4) applyImagesV4();
  if (db.catalogVersion < 5) { // нови фотографии по прилики – најгоре во галеријата
    const t = Date.now() + 1000;
    const add = [['snesko-vo-raka', 'praznici', ''], ['novogodisna-kutija', 'praznici', 'Спакувани како подарок'],
      ['novogodisen-set-sirok', 'praznici', ''], ['novogodisen-set', 'praznici', ''],
      ['rodenden', 'rodenden', 'Роденденски колачиња'], ['svadba', 'svadba', 'Свадбени колачиња'],
      ['proslavi-bebe', 'proslavi', 'Крштевка и бебешка забава'], ['sopstven-dizajn-mecinja', 'proslavi', 'Од цртеж до колаче']]
      .map(([n, cat, cap], i) => ({ id: uid(), image: '/images/s/' + n + '.jpg', caption: cap, category: cat, createdAt: t - i }));
    db.gallery = [...add, ...db.gallery];
    db.catalogVersion = 5;
  }
  if (db.catalogVersion < 6) applyDesignsV6();
  if (db.catalogVersion < 7) { // Ѕвезда со мрвици + Ракавица (2 дизајни)
    const img = n => '/images/c/' + n + '.jpg';
    const own = p => String(p?.image || '').startsWith('/uploads/');
    const star = db.products.find(p => p.name === 'Ѕвезда со мрвици');
    if (star && !own(star)) star.image = img('dzvezda-so-mrvici');
    const mit = db.products.find(p => p.name === 'Ракавица');
    if (mit) {
      if (!own(mit)) mit.image = img('rakavica-sarena');
      if (!(mit.designs || []).length) mit.designs = [
        { id: uid(), name: 'Шарена', image: img('rakavica-sarena') },
        { id: uid(), name: 'Црвена', image: img('rakavica-crvena') }
      ];
      if (!mit.description) mit.description = 'Изберете дизајн.';
    }
    const occ = db.gallery.filter(g => g.image.startsWith('/images/s/')).map(g => g.createdAt);
    const t = (occ.length ? Math.min(...occ) : Date.now()) - 0.5;
    db.gallery.push(...['dzvezda-so-mrvici', 'rakavica-sarena', 'rakavica-crvena']
      .map((n, i) => ({ id: uid(), image: img(n), caption: '', category: 'praznici', createdAt: t - i * 0.1 })));
    db.catalogVersion = 7;
  }
  if (db.catalogVersion < 8) { // вистински фотографии во облик: Човече, Ирвас, Снешко, Елка
    const img = n => '/images/c/' + n + '.jpg';
    const map = { 'Човече': 'covece-oblik', 'Ирвас': 'irvas-oblik', 'Снешко': 'snesko-oblik', 'Елка': 'elka-oblik' };
    for (const p of db.products) if (map[p.name] && !String(p.image || '').startsWith('/uploads/')) p.image = img(map[p.name]);
    const occ = db.gallery.filter(g => g.image.startsWith('/images/s/')).map(g => g.createdAt);
    const t = (occ.length ? Math.min(...occ) : Date.now()) - 0.01;
    db.gallery.push(...Object.values(map).map((n, i) => ({ id: uid(), image: img(n), caption: '', category: 'praznici', createdAt: t - i * 0.001 })));
    db.catalogVersion = 8;
  }
  if (db.catalogVersion < 9) { // Правоаголник: 4 дизајни
    const img = n => '/images/c/' + n + '.jpg';
    const pr = db.products.find(p => p.name === 'Правоаголник');
    const designs = [['Елка', 'pravoagolnik-elka'], ['Дедо Мраз', 'pravoagolnik-dedo-mraz'], ['Merry', 'pravoagolnik-merry'], ['Ho Ho', 'pravoagolnik-ho-ho']];
    if (pr) {
      if (!(pr.designs || []).length) pr.designs = designs.map(([name, n]) => ({ id: uid(), name, image: img(n) }));
      if (!String(pr.image || '').startsWith('/uploads/')) pr.image = img('pravoagolnik-elka');
      pr.description = 'Изберете дизајн.';
    }
    const occ = db.gallery.filter(g => g.image.startsWith('/images/s/')).map(g => g.createdAt);
    const t = (occ.length ? Math.min(...occ) : Date.now()) - 0.0001;
    db.gallery.push(...designs.map(([, n], i) => ({ id: uid(), image: img(n), caption: '', category: 'praznici', createdAt: t - i * 0.00001 })));
    db.catalogVersion = 9;
  }
  if (db.catalogVersion < 10) { // празничен изглед вклучен за сезоната
    db.settings.festive = true;
    db.catalogVersion = 10;
  }
  if (db.catalogVersion < 11) applyRealPhotosV11();
  if (db.catalogVersion < 12) { // вистински фотографии како главни слики + Куќичка и Свеќа во продажба
    const R = n => '/images/r/nase-' + String(n).padStart(2, '0') + '.jpg';
    const set = { 'Човече': 1, 'Елка': 20, 'Снешко': 5, 'Ѕвезда со мрвици': 19 };
    for (const p of db.products) {
      if (set[p.name] && !String(p.image || '').startsWith('/uploads/')) p.image = R(set[p.name]);
      if ((p.name === 'Куќичка' || p.name === 'Свеќа') && !p.price) { p.price = 30; p.active = true; }
    }
    db.catalogVersion = 12;
  }
  if (db.catalogVersion < 13) { // нов пакет: мал подарок – 8 колачиња во кесичка со машна
    if (!db.packages.some(p => p.name.startsWith('Мал подарок'))) db.packages.push({
      id: uid(), name: 'Мал подарок · кесичка', count: 8, price: 150, active: true, choose: false, tag: 'Ново',
      image: '/images/r/podarok-kesicka.jpg',
      description: '8 рачно украсени колачиња во кесичка со машна – дизајните ги бираме ние. Мал подарок, голема радост.'
    });
    db.catalogVersion = 13;
  }
  if (db.catalogVersion < 14) { // Google Search Console – верификација на сајтот
    if (!db.settings.googleVerification) db.settings.googleVerification = '4S63L34V7M9cjC9c5Rv9muM_Fra-24L9SPSyFCT7Vec';
    db.catalogVersion = 14;
  }
  if (db.catalogVersion < 15) { // таен линк за секоја нарачка (купувачот ја гледа и бара промени)
    for (const o of db.orders) o.token ||= newToken();
    db.catalogVersion = 15;
  }
  if (db.catalogVersion < 16) { // достава: +150 ден, бесплатно во Кочани
    db.settings.deliveryFee ??= 150;
    db.settings.freeDeliveryCities ??= 'Кочани';
    db.catalogVersion = 16;
  }
  if (db.catalogVersion < 17) { // нарачки најмалку 4 дена однапред
    db.settings.minDays ??= 4;
    db.settings.deliveryInfo = String(db.settings.deliveryInfo || '').replace(/најмалку 3 дена/g, 'најмалку 4 дена');
    db.catalogVersion = 17;
  }
  if (db.catalogVersion < 18) { // доставата е 160 ден (беше 150)
    if (db.settings.deliveryFee === 150) db.settings.deliveryFee = 160;
    db.settings.deliveryInfo = String(db.settings.deliveryInfo || '').replace(/за други места чини 150 ден/g, 'за други места чини 160 ден');
    db.catalogVersion = 18;
  }
  if (db.catalogVersion < 19) { // новите (непотврдени) нарачки со достава ја добиваат сегашната цена на достава
    for (const o of db.orders) {
      const c = o.customer || {};
      if (o.status !== 'нова' || c.delivery !== 'delivery') continue;
      if (!c.city && !freeCity(c.address)) continue; // стара нарачка без град – не се погодува
      const oldFee = num(o.deliveryFee), fee = c.city ? deliveryFeeFor(c) : 0;
      // рачна нарачка со договорена (рачно внесена) цена не се менува
      if (o.kind === 'manual' && o.total !== (o.lines || []).reduce((s, l) => s + l.sum, 0) + oldFee) continue;
      if (o.deliveryFee === fee) continue;
      o.beforeFeeChange = { deliveryFee: o.deliveryFee ?? null, total: o.total ?? null }; // за враќање назад
      if (o.kind !== 'custom' && o.total != null) o.total += fee - oldFee;
      o.deliveryFee = fee;
    }
    db.catalogVersion = 19;
  }
  if (db.catalogVersion < 20) { // состав на пакетите и кутии – за броењето во „Подготовка“
    const six = [['Елка'], ['Снешко'], ['Ракавица', 'Шарена'], ['Ирвас'], ['Човече'], ['Круг', 'Гринч']];
    const nine = [...six, ['Свеќа'], ['Куќичка'], ['Круг', 'Дедо Мраз']];
    const twelve = [...nine, ['Правоаголник', 'Merry'], ['Ѕвезда со мрвици'], ['Круг', 'Елф']];
    const recipe = list => list.map(([name, design = '']) => ({ productId: (db.products.find(p => p.name === name) || {}).id, design, qty: 1 })).filter(r => r.productId);
    for (const p of db.packages) {
      const list = { 6: six, 9: nine, 12: twelve }[p.count];
      if (p.name.startsWith('Мал подарок')) p.box ||= 'bag';
      else if (list) { p.recipe ||= recipe(list); p.box ||= p.count === 12 ? 'large' : 'small'; }
    }
    db.catalogVersion = 20;
  }
  if (db.catalogVersion < 21) { // нови вистински фотографии за „Гринч“ и класичниот „Ирвас“ – старите се тргаат секаде
    const swap = { '/images/c/krug-zeleno-lice.jpg': '/images/c/krug-grinc.jpg', '/images/c/irvas-oblik.jpg': '/images/c/irvas-crven-nos.jpg' };
    for (const x of [...db.products, ...db.products.flatMap(p => p.designs || []), ...db.gallery]) if (swap[x.image]) x.image = swap[x.image];
    db.catalogVersion = 21;
  }
  save();
  await store.flush();
}
// Вистински фотографии од колачињата (декември 2026): нови дизајни, Куќичка и Свеќа (скриени), галерија
function applyRealPhotosV11() {
  const R = n => '/images/r/nase-' + String(n).padStart(2, '0') + '.jpg';
  const find = name => db.products.find(p => p.name === name);
  const addDesigns = (product, list) => {
    const p = find(product);
    if (!p) return;
    p.designs ||= [];
    for (const [name, n] of list) if (!p.designs.some(d => d.name === name)) p.designs.push({ id: uid(), name, image: R(n) });
  };
  addDesigns('Круг', [['Црвена со бели линии', 6], ['Снежна топка', 8], ['Сини снежни топки', 10], ['Бела елка на сино', 11],
    ['Елф', 12], ['Смешен ирвас', 13], ['Хо хо хо', 14], ['Светилки на бело', 22], ['Дедо Мраз – појас', 25], ['Сина снегулка на бело', 28]]);
  addDesigns('Квадрат', [['Мразулци и топки', 31]]);
  addDesigns('Правоаголник', [['Ho Ho (црвено)', 2], ['Подарок', 34]]);
  addDesigns('Ракавица', [['Црвена со точки', 7], ['Црвена со снегулка', 27]]);
  // Ирвас: класичен (постоечка слика) + со светилки
  const irvas = find('Ирвас');
  if (irvas && !(irvas.designs || []).length) {
    irvas.designs = [{ id: uid(), name: 'Класичен', image: irvas.image || '/images/c/irvas-oblik.jpg' }, { id: uid(), name: 'Со светилки', image: R(33) }];
    if (!irvas.description) irvas.description = 'Изберете дизајн.';
  }
  // Нови облици – скриени додека не се внесе цена и големина во админ
  const newP = (name, n, description) => {
    if (find(name)) return;
    db.products.push({ id: uid(), name, price: 0, size: '', image: R(n), category: 'praznici', description, active: false, designs: [] });
  };
  newP('Куќичка', 4, 'Новогодишна куќичка со снег на покривот.');
  newP('Свеќа', 24, 'Божиќна свеќа.');
  // Галерија: вистинските фотографии најгоре
  const t = Date.now() + 5000;
  const have = new Set(db.gallery.map(g => g.image));
  for (let i = 1; i <= 35; i++) if (!have.has(R(i))) db.gallery.push({ id: uid(), image: R(i), caption: '', category: 'praznici', createdAt: t - i });
  db.catalogVersion = 11;
  console.log('Вистинските фотографии се додадени (верзија 11).');
}

// Ценовник „Новогодишна колекција“ (ноември 2026) – еднократно ги заменува привремените колачиња и пакети
function applyCatalogV2() {
  const C = '/images/c/';
  const d = (name, img) => ({ id: uid(), name, image: C + img + '.jpg' });
  const p = (name, size, price, image, description = '', designs = []) =>
    ({ id: uid(), name, size, price, image, category: 'praznici', description, active: true, designs });
  db.products = [
    p('Човече', '11 см', 50, '/images/own-6.jpg', 'Медено човече со рачно украсување.'),
    p('Круг со маршмелоу', '7 см', 50, C + 'marshmelou-stopen-snesko.jpg', '„Стопен снешко“ со вистински маршмелоу.'),
    p('Правоаголник', '7×8 см', 50, '/images/own-7.jpg', 'Сите дизајни – напишете го посакуваниот дизајн во забелешката.'),
    p('Ѕвезда со мрвици', '8 см', 40, '/images/own-8.jpg'),
    p('Ирвас', '9 см', 40, '/images/own-1.jpg'),
    p('Круг', '7 см', 40, C + 'krug-snegulka.jpg', 'Изберете дизајн.', [
      d('Снегулка', 'krug-snegulka'), d('Новогодишни светилки', 'krug-svetilki'), d('Дедо Мраз', 'krug-dedo-mraz'),
      d('Снешко', 'krug-snesko'), d('Медено лице', 'krug-medeno-lice'), d('Бонбона', 'krug-bonbona'),
      d('Пингвин', 'krug-pingvin'), d('Зелено лице', 'krug-zeleno-lice'),
      d('Снешко со сини слушалки', 'snesko-sini-slusalki'), d('Снешко со розе трепки', 'snesko-roze-trepki'),
      d('Снешко со црвени слушалки', 'snesko-crveni-slusalki'), d('Снешко – зелени слушалки', 'snesko-zeleni-zatvoreni-oci'),
      d('Снешко со портокалови слушалки', 'snesko-portokalovi-slusalki'), d('Снешко – розе насмевка', 'snesko-roze-nasmevka'),
      d('Снешко – зелени точки', 'snesko-zeleni-tocki')
    ]),
    p('Квадрат', '7 см', 40, C + 'kvadrat-irvas.jpg', 'Сите дизајни – напишете го посакуваниот дизајн во забелешката.'),
    p('Снешко', '8 см', 30, '/images/own-1.jpg'),
    p('Елка', '8 см', 30, C + 'elka-zelena.jpg'),
    p('Ракавица', '6 / 4,5 см', 30, '/images/own-4.jpg')
  ];
  const mix = (count, price) => ({ id: uid(), name: `Мешан пакет · ${count} колачиња`, count, price, active: true, choose: false,
    description: 'Дизајните ги бираме ние – разновиден новогодишен микс.' });
  db.packages = [mix(6, 220), mix(9, 320), mix(12, 420)];
  Object.assign(db.settings, {
    announcement: 'Нарачки до 20 декември или до пополнување на местата',
    deliveryInfo: 'Нарачки до 20 декември или до пополнување на местата. Испораката се наплаќа посебно – цената ја договараме по телефон.',
    priceNote: 'Почетни цени.',
    discounts: [{ min: 6, pct: 10 }, { min: 12, pct: 15 }]
  });
  const now = Date.now();
  const newGallery = ['krug-snegulka', 'krug-svetilki', 'krug-dedo-mraz', 'krug-snesko', 'krug-medeno-lice', 'krug-bonbona',
    'marshmelou-stopen-snesko', 'kvadrat-irvas', 'krug-pingvin', 'snesko-roze-trepki', 'snesko-crveni-slusalki', 'snesko-portokalovi-slusalki']
    .map((n, i) => ({ id: uid(), image: C + n + '.jpg', caption: '', category: 'praznici', createdAt: now + i }));
  db.gallery = [...newGallery, ...db.gallery];
  db.catalogVersion = 2;
  console.log('Каталогот е ажуриран според ценовникот (верзија 2).');
}
// Само избраните „убави“ слики (папка Sweet_Moments_set_02) – без домашни и туѓи фотографии.
// Сликите прикачени преку админ (/uploads/) се задржуваат.
const SET2 = ['krug-snegulka', 'krug-svetilki', 'krug-dedo-mraz', 'krug-snesko', 'krug-medeno-lice', 'krug-bonbona',
  'marshmelou-stopen-snesko', 'kvadrat-irvas', 'krug-pingvin', 'elka-zelena', 'krug-zeleno-lice',
  'snesko-sini-slusalki', 'snesko-roze-trepki', 'snesko-crveni-slusalki', 'snesko-zeleni-zatvoreni-oci',
  'snesko-portokalovi-slusalki', 'snesko-roze-nasmevka', 'snesko-zeleni-tocki'];
function applyImagesV4() {
  const C = '/images/c/';
  const byName = {
    'Човече': 'krug-medeno-lice', 'Круг со маршмелоу': 'marshmelou-stopen-snesko', 'Ирвас': 'kvadrat-irvas',
    'Круг': 'krug-snegulka', 'Квадрат': 'kvadrat-irvas', 'Снешко': 'krug-snesko', 'Елка': 'elka-zelena',
    'Правоаголник': '', 'Ѕвезда со мрвици': '', 'Ракавица': '' // уште немаат убава слика
  };
  for (const p of db.products) {
    if (String(p.image || '').startsWith('/uploads/')) continue;
    if (p.name in byName) p.image = byName[p.name] ? C + byName[p.name] + '.jpg' : '';
    else if (!String(p.image || '').startsWith(C)) p.image = '';
  }
  const t = Date.now();
  db.gallery = [
    ...SET2.map((n, i) => ({ id: uid(), image: C + n + '.jpg', caption: '', category: 'praznici', createdAt: t - i })),
    ...db.gallery.filter(g => String(g.image).startsWith('/uploads/'))
  ];
  db.catalogVersion = 4;
  console.log('Сликите се заменети (верзија 4).');
}
// Нови поединечни фотографии: дизајни за Квадрат и Круг, слики за Ирвас и Правоаголник
function applyDesignsV6() {
  const C = '/images/c/';
  const img = n => C + n + '.jpg';
  const find = name => db.products.find(p => p.name === name);
  const notUploaded = p => !String(p.image || '').startsWith('/uploads/');

  const kvadrat = find('Квадрат');
  if (kvadrat) {
    kvadrat.designs = [
      { id: uid(), name: 'Дедо Мраз', image: img('kvadrat-dedo-mraz') },
      { id: uid(), name: 'Ирвас', image: img('kvadrat-irvas-crni-rogovi') },
      { id: uid(), name: 'Сина снегулка', image: img('kvadrat-sina-snegulka') },
      { id: uid(), name: 'Бела снегулка', image: img('kvadrat-bela-snegulka') },
      { id: uid(), name: 'Ирвас со светли рогови', image: img('kvadrat-irvas') }
    ];
    if (notUploaded(kvadrat)) kvadrat.image = img('kvadrat-dedo-mraz');
    kvadrat.description = 'Изберете дизајн.';
  }

  const krug = find('Круг');
  if (krug) {
    const old = new Map((krug.designs || []).map(d => [d.name, d]));
    const fresh = [['Бела снегулка на црвено', 'krug-bela-snegulka-na-crveno'], ['Црвена снегулка на бело', 'krug-crvena-snegulka-na-belo'],
      ['Ирвас', 'krug-irvas'], ['Снешко класик', 'krug-snesko-klasik'], ['Ментол бонбона', 'krug-mentol-bonbona'], ['Спирала', 'krug-spirala']];
    for (const [name, n] of fresh) if (!old.has(name)) old.set(name, { id: uid(), name, image: img(n) });
    const order = ['Снегулка', 'Бела снегулка на црвено', 'Црвена снегулка на бело', 'Ирвас', 'Снешко класик', 'Снешко', 'Дедо Мраз',
      'Новогодишни светилки', 'Медено лице', 'Ментол бонбона', 'Спирала', 'Бонбона', 'Пингвин', 'Зелено лице'];
    const sorted = [...order.filter(n => old.has(n)).map(n => old.get(n)), ...[...old.values()].filter(d => !order.includes(d.name))];
    krug.designs = sorted;
  }

  const irvas = find('Ирвас');
  if (irvas && notUploaded(irvas)) irvas.image = img('krug-irvas');
  const prav = find('Правоаголник');
  if (prav && !prav.image) prav.image = img('kvadrat-sina-snegulka');

  // галеријата се подредува по датум – новите колачиња одат веднаш по фотографиите од приликите
  const occ = db.gallery.filter(g => g.image.startsWith('/images/s/')).map(g => g.createdAt);
  const t = (occ.length ? Math.min(...occ) : Date.now()) - 1;
  const add = ['kvadrat-dedo-mraz', 'krug-bela-snegulka-na-crveno', 'krug-irvas', 'kvadrat-sina-snegulka', 'krug-mentol-bonbona',
    'kvadrat-irvas-crni-rogovi', 'krug-crvena-snegulka-na-belo', 'krug-snesko-klasik', 'kvadrat-bela-snegulka', 'krug-spirala']
    .map((n, i) => ({ id: uid(), image: img(n), caption: '', category: 'praznici', createdAt: t - i }));
  // по најновите фотографии од приликите (v5), пред поединечните колачиња
  const firstOld = db.gallery.findIndex(g => g.image.startsWith(C));
  if (firstOld < 0) db.gallery.push(...add); else db.gallery.splice(firstOld, 0, ...add);
  db.catalogVersion = 6;
  console.log('Нови дизајни и слики (верзија 6).');
}
const newToken = () => crypto.randomBytes(16).toString('hex');
function nextNumber() { db.orderSeq = (db.orderSeq || 1000) + 1; return db.orderSeq; }
function save() { return store.save(db); }

// ---------- Помошни ----------
const str = (v, max = 2000) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const num = (v, def = 0) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? n : def; };
const bool = v => v === true || v === 'true' || v === '1' || v === 'on';

// Сликите прво во меморија, па се зачувуваат во store (MongoDB GridFS или папка uploads/)
const multerMem = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 5 },
  fileFilter: (req, file, cb) => cb(null, /^image\/(jpeg|png|webp|gif|heic|heif)$/.test(file.mimetype))
});
async function persistFiles(req) {
  const files = req.file ? [req.file] : (req.files || []);
  for (const f of files) {
    const ext = (path.extname(f.originalname) || '.jpg').toLowerCase().replace(/[^.a-z0-9]/g, '').slice(0, 6) || '.jpg';
    f.filename = Date.now() + '-' + uid() + (ext.startsWith('.') ? ext : '.' + ext);
    await store.putFile(f.filename, f.buffer, f.mimetype);
    f.buffer = null;
  }
}
const withUploads = mw => [mw, (req, res, next) => persistFiles(req).then(() => next(), next)];
const upload = {
  single: name => withUploads(multerMem.single(name)),
  array: (name, n) => withUploads(multerMem.array(name, n))
};
const fileUrl = f => (f && f.filename ? '/uploads/' + f.filename : '');
function removeUpload(url) {
  if (typeof url === 'string' && url.startsWith('/uploads/')) {
    store.removeFile(path.basename(url)).catch(e => console.error('Сликата не е избришана:', e.message));
  }
}

// едноставно ограничување на барања за јавни форми
const hits = new Map();
function rateLimit(max, windowMs) {
  return (req, res, next) => {
    const key = req.ip + req.path;
    const now = Date.now();
    const arr = (hits.get(key) || []).filter(t => now - t < windowMs);
    if (arr.length >= max) return res.status(429).json({ error: 'Премногу барања. Обидете се повторно подоцна.' });
    arr.push(now); hits.set(key, arr); next();
  };
}

// ---------- Админ автентикација ----------
// Потпишан токен (преживува рестарт на серверот). Се поништува при промена на лозинката.
const SESSION_MS = 1000 * 60 * 60 * 24 * 7;
const hashPw = (pw, salt) => crypto.scryptSync(pw, salt, 64).toString('hex');
const sessionKey = () => (process.env.SESSION_SECRET || '') + '|' + db.admin.hash + '|' + db.admin.salt;
const sign = exp => crypto.createHmac('sha256', sessionKey()).update(String(exp)).digest('hex');
function getCookie(req, name) {
  const m = (req.headers.cookie || '').split(/;\s*/).find(c => c.startsWith(name + '='));
  return m ? decodeURIComponent(m.slice(name.length + 1)) : '';
}
function isAdmin(req) {
  if (!db.admin.hash) return false;
  const [exp, sig] = getCookie(req, 'sm_admin').split('.');
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  const good = sign(exp);
  return sig.length === good.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good));
}
function requireAdmin(req, res, next) {
  if (!isAdmin(req)) return res.status(401).json({ error: 'Потребна е најава.' });
  next();
}
function startSession(res) {
  const exp = Date.now() + SESSION_MS;
  res.setHeader('Set-Cookie', `sm_admin=${exp}.${sign(exp)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_MS / 1000}${res.req.secure ? '; Secure' : ''}`);
}

// ---------- Апликација ----------
const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));
app.get('/healthz', (req, res) => res.send('ok'));
app.get('/uploads/:name', (req, res, next) => {
  Promise.resolve(store.serveFile(req.params.name, res, next)).catch(next);
});
// ---------- Google (SEO): robots.txt, sitemap.xml и податоци за бизнисот во секоја страна ----------
const SEO_PAGES = [
  ['/', 'index.html', 'daily', '1.0'], ['/shop.html', 'shop.html', 'daily', '0.9'], ['/custom.html', 'custom.html', 'monthly', '0.8'],
  ['/gallery.html', 'gallery.html', 'weekly', '0.7'], ['/reviews.html', 'reviews.html', 'weekly', '0.6'],
  ['/contact.html', 'contact.html', 'monthly', '0.6'], ['/privacy.html', 'privacy.html', 'yearly', '0.2'], ['/terms.html', 'terms.html', 'yearly', '0.2']
];
const baseUrl = req => (process.env.SITE_URL || siteUrl(req)).replace(/\/$/, '');
app.get('/robots.txt', (req, res) => {
  res.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nDisallow: /cart\nDisallow: /order\nDisallow: /my-orders\n\nSitemap: ${baseUrl(req)}/sitemap.xml\n`);
});
app.get('/sitemap.xml', (req, res) => {
  const b = baseUrl(req);
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${
    SEO_PAGES.map(([u, , f, p]) => `  <url><loc>${b}${u}</loc><changefreq>${f}</changefreq><priority>${p}</priority></url>`).join('\n')}\n</urlset>\n`);
});
const htmlCache = {};
function seoHead(req, file, html) {
  const s = db.settings, b = baseUrl(req);
  const page = SEO_PAGES.find(p => p[1] === file);
  const title = (html.match(/<title>([^<]*)<\/title>/) || [])[1] || 'Sweet Moments';
  const desc = (html.match(/<meta name="description" content="([^"]*)"/) || [])[1] || '';
  const img = b + '/images/share.jpg';
  const tags = [];
  if (!page) tags.push('<meta name="robots" content="noindex">');
  else {
    const url = b + page[0];
    tags.push(`<link rel="canonical" href="${url}">`, '<meta property="og:type" content="website">', '<meta property="og:locale" content="mk_MK">',
      '<meta property="og:site_name" content="Sweet Moments">', `<meta property="og:title" content="${title}">`,
      `<meta property="og:description" content="${desc}">`, `<meta property="og:url" content="${url}">`, `<meta property="og:image" content="${img}">`, '<meta property="og:image:width" content="1200">', '<meta property="og:image:height" content="630">',
      '<meta name="twitter:card" content="summary_large_image">');
  }
  if (s.googleVerification) tags.push(`<meta name="google-site-verification" content="${escHtml(s.googleVerification)}">`);
  if (file === 'index.html') {
    const ld = {
      '@context': 'https://schema.org', '@type': 'Bakery', name: 'Sweet Moments', url: b + '/',
      description: 'Рачно декорирани колачиња за Нова година, Божиќ, родендени, свадби и прослави. Кочани, Македонија.',
      image: img, logo: b + '/images/logo-square.png', priceRange: '30–420 ден', currenciesAccepted: 'MKD', paymentAccepted: 'Готовина',
      address: { '@type': 'PostalAddress', addressLocality: 'Кочани', addressCountry: 'MK' },
      areaServed: 'Кочани', telephone: s.phone ? '+389' + String(s.phone).replace(/\D/g, '').replace(/^0/, '') : undefined,
      email: s.email || undefined, sameAs: [s.instagram, s.facebook, s.mapsLink].filter(Boolean),
      hasMap: s.mapsLink || undefined
    };
    tags.push(`<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`);
  }
  return html.replace('</head>', tags.join('\n') + '\n</head>');
}
app.get(['/', '/:page'], (req, res, next) => {
  let name = req.params.page || 'index.html';
  if (!name.endsWith('.html')) name += '.html';
  if (!/^[a-z-]+\.html$/.test(name)) return next();
  const file = path.join(ROOT, 'public', name);
  if (!(name in htmlCache)) htmlCache[name] = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
  if (htmlCache[name] == null) return next();
  res.type('html').set('Cache-Control', 'no-cache').send(seoHead(req, name, htmlCache[name]));
});
app.use(express.static(path.join(ROOT, 'public'), { extensions: ['html'] }));

// Јавни податоци
app.get('/api/public', (req, res) => {
  res.json({
    settings: (({ orderEmail, ...s }) => ({ ...s, logo: s.logo || '/images/logo.svg' }))(db.settings),
    categories: db.categories,
    products: db.products.filter(p => p.active),
    packages: db.packages.filter(p => p.active).map(({ recipe, box, ...p }) => p),
    gallery: [...db.gallery].sort((a, b) => b.createdAt - a.createdAt),
    reviews: db.reviews.filter(r => r.approved).sort((a, b) => b.createdAt - a.createdAt)
      .map(({ id, name, rating, text, photo, createdAt }) => ({ id, name, rating, text, photo, createdAt }))
  });
});

// Име, презиме, телефон и е-пошта – задолжителни во сите форми
function personFields(b) {
  const firstName = str(b.firstName, 60), lastName = str(b.lastName, 60);
  const p = {
    firstName, lastName,
    name: (firstName || lastName) ? `${firstName} ${lastName}`.trim() : str(b.name, 100),
    phone: str(b.phone, 40), email: str(b.email, 120).toLowerCase()
  };
  if (!firstName) throw new Error('Внесете име.');
  if (!lastName) throw new Error('Внесете презиме.');
  if ((p.phone.match(/\d/g) || []).length < 6) throw new Error('Внесете валиден телефонски број.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email)) throw new Error('Внесете валидна е-пошта.');
  return p;
}
const mkToday = () => new Date(Date.now() + 2 * 3600e3).toISOString().slice(0, 10);
const earliestDate = () => new Date(Date.now() + 2 * 3600e3 + num(db.settings.minDays) * 864e5).toISOString().slice(0, 10);
const tooSoon = date => date && date < earliestDate()
  ? `Нарачките се примаат најмалку ${num(db.settings.minDays)} дена однапред – изберете датум од ${fmtDay(earliestDate())} натаму.` : '';
function customerFields(b) {
  const c = {
    ...personFields(b),
    delivery: b.delivery === 'delivery' ? 'delivery' : 'pickup',
    address: str(b.address, 300), city: str(b.city, 80),
    date: str(b.date, 20), note: str(b.note, 2000)
  };
  if (c.delivery === 'delivery') {
    if (!c.address) throw new Error('Внесете адреса за достава.');
    if (!c.city) throw new Error('Внесете град за достава.');
  } else { c.address = ''; c.city = ''; }
  if (c.date && !/^\d{4}-\d{2}-\d{2}$/.test(c.date)) throw new Error('Невалиден датум.');
  if (tooSoon(c.date)) throw new Error(tooSoon(c.date));
  if (!bool(b.consent)) throw new Error('Потребна е согласност со Политиката за приватност.');
  return c;
}
const fullAddress = c => [c.address, c.city].filter(Boolean).join(', ');

// Достава: се наплаќа (deliveryFee), освен во градовите со бесплатна достава (на кирилица или латиница)
const CYR = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', ѓ: 'g', е: 'e', ж: 'z', з: 'z', ѕ: 'dz', и: 'i', ј: 'j', к: 'k', л: 'l', љ: 'lj', м: 'm', н: 'n', њ: 'nj', о: 'o', п: 'p', р: 'r', с: 's', т: 't', ќ: 'k', у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'c', џ: 'dz', ш: 's' };
const normCity = t => [...String(t || '').toLowerCase()].map(ch => CYR[ch] ?? ch).join('')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ch/g, 'c').replace(/sh/g, 's').replace(/zh/g, 'z').replace(/[^a-z]/g, '');
const freeCity = city => { const n = normCity(city); return !!n && String(db.settings.freeDeliveryCities || '').split(',').map(normCity).some(f => f && n.includes(f)); };
const deliveryFeeFor = c => (c.delivery === 'delivery' && !freeCity(c.city) ? Math.max(0, num(db.settings.deliveryFee)) : 0);
const deliveryLine = o => o.customer?.delivery !== 'delivery' ? '' : o.deliveryFee ? `Достава: ${moneyTxt(o.deliveryFee)}` : (o.deliveryFee === 0 ? 'Достава: бесплатна' : '');
const deliveryNote = c => c.delivery !== 'delivery' ? '' : deliveryFeeFor(c) ? ` Доставата (${moneyTxt(deliveryFeeFor(c))}) е вклучена во цената.` : ' Доставата е бесплатна.';

// ---------- Известување по е-пошта за нова нарачка ----------
// Начин 1 (препорачан за бесплатен Render): Brevo преку HTTPS → BREVO_API_KEY (+ MAIL_FROM = потврдена адреса во Brevo)
// Начин 2: SMTP → SMTP_HOST, SMTP_USER, SMTP_PASS (не работи на бесплатниот Render – SMTP портите се блокирани)
let mailer = null;
if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
  mailer = require('nodemailer').createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 465),
    secure: Number(process.env.SMTP_PORT || 465) === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
  });
}
const BREVO_KEY = process.env.BREVO_API_KEY || '';
const mailEnabled = () => !!(BREVO_KEY || mailer);
const notifyTo = () => db.settings.orderEmail || db.admin.email;
async function sendMail(to, subject, text, html, replyTo) {
  if (BREVO_KEY) {
    const from = process.env.MAIL_FROM || notifyTo() || to;
    const body = { sender: { name: 'Sweet Moments', email: from }, to: [{ email: to }], subject, textContent: text };
    if (html) body.htmlContent = html;
    if (replyTo) body.replyTo = { email: replyTo };
    const r = await fetch(process.env.BREVO_API_URL || 'https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': BREVO_KEY, 'Content-Type': 'application/json', accept: 'application/json' },
      body: JSON.stringify(body)
    });
    if (!r.ok) throw new Error(`Brevo ${r.status}: ${(await r.text()).slice(0, 200)}`);
    return;
  }
  if (mailer) await mailer.sendMail({ from: `"Sweet Moments" <${process.env.SMTP_USER}>`, to, subject, text, html, replyTo });
}

// ---------- Мејлови до купувачот ----------
const escHtml = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MK_MONTHS = ['јануари', 'февруари', 'март', 'април', 'мај', 'јуни', 'јули', 'август', 'септември', 'октомври', 'ноември', 'декември'];
const fmtDay = s => { const [y, m, d] = String(s || '').split('-').map(Number); return y ? `${d} ${MK_MONTHS[m - 1]} ${y}` : ''; };
const moneyTxt = n => `${String(Math.round(Number(n || 0))).replace(/\B(?=(\d{3})+(?!\d))/g, '.')} ${db.settings.currency || 'ден'}`;
const validMail = e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e || ''));
const siteUrl = req => `${req.protocol}://${req.get('host')}`;

// Состав на нарачката (за мејл)
function orderSummary(o) {
  if (o.kind === 'custom') {
    return [`Прилика: ${o.occasion}`, `Количина: ${o.quantity} колачиња`, `Опис: ${o.design}`, o.cookieText && `Текст на колачињата: ${o.cookieText}`,
      o.deliveryFee ? `Достава: +${moneyTxt(o.deliveryFee)} (се додава на цената)` : deliveryLine(o)]
      .filter(Boolean);
  }
  const rows = o.lines.map(l => `${l.name}${l.design ? ' – ' + l.design : ''} × ${l.qty} = ${moneyTxt(l.sum)}${l.mixed ? ' (мешан пакет – дизајните ги бираме ние)' : ''}`);
  if (o.discount) rows.push(`Попуст ${o.discountPct}%: −${moneyTxt(o.discount)}`);
  if (o.wrapFee) rows.push(`Поединечно пакување: ${moneyTxt(o.wrapFee)}`);
  if (deliveryLine(o)) rows.push(deliveryLine(o));
  rows.push(`Вкупно: ${moneyTxt(o.total)}`);
  return rows;
}

// Пораки по статус (за мејлот при промена во админ)
const STATUS_MAIL = {
  'потврдена': o => ({ title: o.kind === 'custom' ? 'Вашата нарачка со сопствен дизајн е потврдена' : 'Вашата нарачка е потврдена',
    text: `Ја потврдивме вашата нарачка #${o.number}.${o.kind === 'custom' && o.total != null ? ` Договорена цена: ${moneyTxt(o.total)}.` : ''} Почнуваме со подготовка.` }),
  'во изработка': o => ({ title: 'Вашите колачиња се во изработка', text: `Колачињата од нарачка #${o.number} се украсуваат токму сега. 🍪` }),
  'готова': o => ({ title: 'Вашата нарачка е готова', text: o.customer.delivery === 'delivery'
    ? `Нарачката #${o.number} е готова и наскоро тргнува на достава. Плаќањето е при преземање.`
    : `Нарачката #${o.number} е готова за подигање. Плаќањето е при преземање.` }),
  'испорачана': o => ({ title: 'Ви благодариме!', text: `Нарачката #${o.number} е предадена. Ви благодариме што нè избравте – уживајте во слатките моменти! Ќе ни биде мило ако оставите рецензија.`, review: true }),
  'откажана': o => ({ title: 'Нарачката е откажана', text: `Нарачката #${o.number} е откажана. Ако ова е грешка или имате прашања, слободно јавете ни се.` })
};

function customerEmail(o, { title, text, extra = [], review = false }, base) {
  const s = db.settings;
  const contact = [s.phone && `Телефон: ${s.phone}`, (s.email || notifyTo()) && `Е-пошта: ${s.email || notifyTo()}`].filter(Boolean);
  const summary = orderSummary(o);
  const pickup = o.customer.delivery === 'delivery' ? `Достава${o.customer.address ? ': ' + fullAddress(o.customer) : ''}` : 'Лично подигање';
  const when = fmtDay(o.customer.date);
  const link = canChange(o) ? orderLink(o, base) : '';
  const plain = [`Здраво ${o.customer.name},`, '', text, ...extra, '', `Нарачка #${o.number}`, ...summary.map(r => '• ' + r),
    `Преземање: ${pickup}`, when && `Потребно до: ${when}`, link && `\nСакате нешто да смените? ${link}`, '', ...contact, '', 'Секој момент заслужува нешто слатко,', 'Sweet Moments']
    .filter(x => x !== undefined && x !== false && x !== null).join('\n');
  const li = summary.map(r => `<li style="margin:3px 0">${escHtml(r)}</li>`).join('');
  const html = `<!doctype html><html><body style="margin:0;background:#f6eae0;font-family:Arial,Helvetica,sans-serif;color:#2e2023">
  <div style="max-width:560px;margin:0 auto;padding:24px 16px">
    <div style="text-align:center;padding:10px 0 18px"><span style="font-family:Georgia,serif;font-size:34px;color:#8e1f2e;font-style:italic">Sweet</span><br><span style="font-family:Georgia,serif;letter-spacing:6px;color:#8e1f2e;font-size:13px">moments</span></div>
    <div style="background:#fffcf9;border:1px solid #e8d8cc;border-radius:14px;padding:26px">
      <h1 style="font-family:Georgia,serif;color:#5e1420;font-size:24px;margin:0 0 12px">${escHtml(title)}</h1>
      <p style="margin:0 0 10px">Здраво ${escHtml(o.customer.name)},</p>
      <p style="margin:0 0 10px;line-height:1.55;white-space:pre-line">${escHtml(text)}</p>
      ${extra.map(e => `<p style="margin:0 0 10px;line-height:1.55;white-space:pre-line">${escHtml(e)}</p>`).join('')}
      <div style="background:#f6eae0;border-radius:10px;padding:14px 16px;margin:16px 0">
        <b>Нарачка #${o.number}</b>
        <ul style="padding-left:18px;margin:8px 0">${li}</ul>
        <div style="font-size:14px;color:#7d6a68">Преземање: ${escHtml(pickup)}${when ? `<br>Потребно до: ${escHtml(when)}` : ''}</div>
      </div>
      ${link ? `<p style="text-align:center;margin:18px 0"><a href="${escHtml(link)}" style="background:#fff;color:#8e1f2e;border:2px solid #8e1f2e;text-decoration:none;padding:10px 20px;border-radius:10px;font-weight:bold">Види или промени ја нарачката</a></p>` : ''}
      ${review && base ? `<p style="text-align:center;margin:18px 0"><a href="${escHtml(base)}/reviews.html" style="background:#8e1f2e;color:#fff;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:bold">Остави рецензија</a></p>` : ''}
      <p style="margin:14px 0 0;font-size:14px;color:#7d6a68">${contact.map(escHtml).join('<br>')}</p>
    </div>
    <p style="text-align:center;font-size:12px;color:#7d6a68;margin:18px 0 0">Секој момент заслужува нешто слатко · ${escHtml(base || '')}</p>
  </div></body></html>`;
  return { subject: `${title} – #${o.number} · Sweet Moments`, text: plain, html };
}

// Таен линк до страната „Мојата нарачка“ (без најава – линкот е клучот)
const canChange = o => !['испорачана', 'откажана'].includes(o.status);
const orderLink = (o, base) => (base && o.token ? `${base.replace(/\/$/, '')}/order?k=${o.token}` : '');

// Праќа мејл до купувачот (ако оставил е-пошта) и бележи во нарачката
function mailCustomer(o, content, base, tag) {
  const to = o.customer?.email;
  if (!mailEnabled() || !validMail(to)) return false;
  const m = customerEmail(o, content, base);
  sendMail(to, m.subject, m.text, m.html, db.settings.email || notifyTo())
    .then(() => { (o.mails ||= []).push({ tag, at: Date.now() }); save(); })
    .catch(e => console.error('Мејл до купувач не е испратен:', e.message));
  return true;
}
function notify(subject, lines) {
  if (!mailEnabled() || !notifyTo()) return;
  const text = lines.filter(Boolean).join('\n') + '\n\n—\nДетали и статус: админ панел → Нарачки';
  sendMail(notifyTo(), subject, text).catch(e => console.error('Е-пошта не е испратена:', e.message));
}
function customerText(c) {
  return [`Име: ${c.name}`, `Телефон: ${c.phone}`, c.email && `Е-пошта: ${c.email}`,
    `Преземање: ${c.delivery === 'delivery' ? 'Достава' : 'Лично подигање'}`, c.address && `Адреса: ${fullAddress(c)}`,
    c.date && `Потребно до: ${c.date}`, c.note && `Забелешка: ${c.note}`];
}

// Попуст кога купувачот сам избира ТОЧНО одреден број колачиња (на пр. 6 → −10%, 12 → −15%)
// и тие се пакуваат ЗАЕДНО во кутија. Поединечно пакување = без попуст.
function discountFor(count, packing) {
  if (packing !== 'together') return 0;
  return ((db.settings.discounts || []).find(t => t.min > 0 && t.pct > 0 && t.min === count) || { pct: 0 }).pct;
}

// Нарачка од кошничка
app.post('/api/orders', rateLimit(10, 60 * 60 * 1000), (req, res) => {
  try {
    const b = req.body || {};
    const customer = customerFields(b);
    const packing = b.packing === 'individual' ? 'individual' : 'together';
    const items = Array.isArray(b.items) ? b.items.slice(0, 100) : [];
    if (!items.length) throw new Error('Кошничката е празна.');
    const lines = [];
    let total = 0, cookieCount = 0;
    let pickedSubtotal = 0, pickedCount = 0; // колачиња што купувачот сам ги избрал (за попуст)
    for (const it of items) {
      if (it.type === 'product') {
        const p = db.products.find(x => x.id === it.id && x.active);
        const qty = Math.min(500, Math.floor(num(it.qty)));
        if (!p || qty < 1) throw new Error('Невалиден производ во кошничката.');
        let design = '';
        if (p.designs?.length) {
          design = (p.designs.find(d => d.name === it.design) || {}).name || '';
          if (!design) throw new Error(`Изберете дизајн за „${p.name}“.`);
        }
        lines.push({ type: 'product', name: p.name, design, size: p.size, qty, unit: p.price, sum: p.price * qty });
        total += p.price * qty; cookieCount += qty;
        pickedSubtotal += p.price * qty; pickedCount += qty;
      } else if (it.type === 'package') {
        const pk = db.packages.find(x => x.id === it.id && x.active);
        if (!pk) throw new Error('Невалиден пакет.');
        const qty = Math.min(100, Math.max(1, Math.floor(num(it.qty, 1))));
        let names;
        if (pk.choose !== false) { // купувачот сам ги бира колачињата во пакетот
          const cookies = Array.isArray(it.cookies) ? it.cookies : [];
          if (cookies.length !== pk.count) throw new Error('Пакетот не е целосно пополнет.');
          names = cookies.map(id => {
            const p = db.products.find(x => x.id === id);
            if (!p) throw new Error('Невалидно колаче во пакетот.');
            return p.name;
          });
        }
        lines.push({ type: 'package', packageId: pk.id, name: pk.name, qty, unit: pk.price, sum: pk.price * qty, cookies: names, mixed: pk.choose === false });
        total += pk.price * qty; cookieCount += pk.count * qty;
      } else throw new Error('Невалидна ставка.');
    }
    const discountPct = discountFor(pickedCount, packing);
    const discount = Math.round(pickedSubtotal * discountPct / 100);
    const wrapFee = packing === 'individual' ? cookieCount * num(db.settings.individualWrapPrice) : 0;
    const deliveryFee = deliveryFeeFor(customer);
    const order = {
      id: uid(), number: nextNumber(), token: newToken(), kind: 'cart', status: 'нова',
      createdAt: Date.now(), customer, packing, lines, cookieCount, discountPct, discount, wrapFee, deliveryFee, total: total - discount + wrapFee + deliveryFee
    };
    db.orders.push(order); save();
    notify(`Нова нарачка #${order.number} – ${order.total} ${db.settings.currency}`, [
      `НОВА НАРАЧКА #${order.number}`, '', ...customerText(customer), '',
      ...lines.map(l => `• ${l.name}${l.design ? ' – ' + l.design : ''} × ${l.qty} = ${l.sum}${l.cookies ? `\n   (${l.cookies.join(', ')})` : ''}${l.mixed ? ' (мешан – дизајните ги бираме ние)' : ''}`),
      `Пакување: ${packing === 'individual' ? 'Секое посебно' : 'Заедно во кутија'}`,
      discount && `Попуст ${discountPct}%: −${discount}`,
      wrapFee && `Доплата за пакување: ${wrapFee}`, customer.delivery === 'delivery' && `Достава: ${deliveryFee || 'бесплатна'}`, `ВКУПНО: ${order.total} ${db.settings.currency}`
    ]);
    const mailed = mailCustomer(order, {
      title: 'Вашата нарачка е примена',
      text: 'Ви благодариме! Вашата нарачка е примена. Наскоро ќе ве контактираме по телефон за да ја потврдиме и да се договориме за преземањето.',
      extra: ['Плаќањето е при преземање.' + deliveryNote(customer)]
    }, siteUrl(req), 'примена');
    res.json({ ok: true, number: order.number, total: order.total, mailed, link: orderLink(order, siteUrl(req)) });
  } catch (e) { res.status(400).json({ error: e.message }); }
});

// Нарачка со сопствен дизајн (слики + текст + количина)
app.post('/api/custom-orders', rateLimit(10, 60 * 60 * 1000), upload.array('images', 5), (req, res) => {
  try {
    const b = req.body || {};
    const customer = customerFields(b);
    const quantity = Math.floor(num(b.quantity));
    if (quantity < 1) throw new Error('Внесете количина.');
    const order = {
      id: uid(), number: nextNumber(), token: newToken(), kind: 'custom', status: 'нова', createdAt: Date.now(),
      customer, quantity, occasion: str(b.occasion, 60), design: str(b.design, 3000),
      cookieText: str(b.cookieText, 300), packing: b.packing === 'individual' ? 'individual' : 'together',
      images: (req.files || []).map(fileUrl), total: null, deliveryFee: deliveryFeeFor(customer)
    };
    db.orders.push(order); save();
    notify(`Барање за сопствен дизајн #${order.number} – ${quantity} колачиња`, [
      `СОПСТВЕН ДИЗАЈН #${order.number}`, '', ...customerText(customer), '',
      `Прилика: ${order.occasion}`, `Количина: ${quantity}`, `Опис: ${order.design}`,
      order.cookieText && `Текст на колачињата: ${order.cookieText}`,
      `Пакување: ${order.packing === 'individual' ? 'Секое посебно' : 'Заедно во кутија'}`,
      order.images.length && `Прикачени слики: ${order.images.length} (види во админ панелот)`
    ]);
    const mailed = mailCustomer(order, {
      title: 'Вашето барање е примено',
      text: 'Ви благодариме за барањето за колачиња по ваш дизајн! Во најкраток можен рок ќе ви пишеме или ќе ве повикаме со понуда и цена.',
      extra: ['Со изработката почнуваме откако заедно ќе ги потврдиме деталите и цената.']
    }, siteUrl(req), 'примено барање');
    res.json({ ok: true, number: order.number, mailed, link: orderLink(order, siteUrl(req)) });
  } catch (e) {
    (req.files || []).forEach(f => removeUpload(fileUrl(f)));
    res.status(400).json({ error: e.message });
  }
});

// „Мојата нарачка“ – купувачот ја гледа нарачката преку тајниот линк и бара промена
const byToken = k => (/^[a-f0-9]{32}$/.test(String(k || '')) ? db.orders.find(o => o.token === k) : null);
function publicOrder(o) {
  const c = o.customer;
  return {
    number: o.number, kind: o.kind, status: o.status, createdAt: o.createdAt, canChange: canChange(o), canEdit: SELF_EDIT(o),
    customer: { name: c.name, phone: c.phone, email: c.email, delivery: c.delivery, address: c.address, city: c.city, date: c.date, note: c.note },
    packing: o.packing, lines: o.lines, cookieCount: o.cookieCount, discount: o.discount, discountPct: o.discountPct, wrapFee: o.wrapFee, deliveryFee: o.deliveryFee, total: o.total,
    occasion: o.occasion, quantity: o.quantity, design: o.design, cookieText: o.cookieText, images: o.images,
    replies: o.replies || [], changes: (o.changes || []).map(({ text, at, done, self }) => ({ text, at, done, self: !!self }))
  };
}
app.get('/api/order/:k', (req, res) => {
  const o = byToken(req.params.k);
  if (!o) return res.status(404).json({ error: 'Нарачката не е пронајдена. Проверете го линкот од мејлот.' });
  res.json({ order: publicOrder(o), settings: { phone: db.settings.phone, currency: db.settings.currency, minDays: db.settings.minDays, instagram: db.settings.instagram, facebook: db.settings.facebook } });
});
app.post('/api/order/:k/change', rateLimit(10, 60 * 60 * 1000), (req, res) => {
  const o = byToken(req.params.k);
  if (!o) return res.status(404).json({ error: 'Нарачката не е пронајдена.' });
  if (!canChange(o)) return res.status(400).json({ error: `Нарачката е ${o.status} и повеќе не може да се менува. Јавете ни се ако ви треба нешто.` });
  const text = str(req.body?.text, 2000);
  if (!text) return res.status(400).json({ error: 'Напишете што сакате да смените.' });
  if ((o.changes || []).filter(x => !x.done).length >= 5) return res.status(400).json({ error: 'Веќе имате неколку барања што чекаат. Ќе ви одговориме наскоро.' });
  (o.changes ||= []).push({ id: uid(), text, at: Date.now(), done: false });
  save();
  notify(`Барање за промена – нарачка #${o.number}`, [`БАРАЊЕ ЗА ПРОМЕНА #${o.number}`, '', `Од: ${o.customer.name} (${o.customer.phone})`,
    o.customer.date && `Потребно до: ${o.customer.date}`, `Статус: ${o.status}`, '', text]);
  res.json({ ok: true, order: publicOrder(o) });
});

// Купувачот сам менува додека нарачката е „нова“ (уште не е потврдена)
const SELF_EDIT = o => o.status === 'нова';
app.put('/api/order/:k', rateLimit(20, 60 * 60 * 1000), (req, res) => {
  const o = byToken(req.params.k);
  if (!o) return res.status(404).json({ error: 'Нарачката не е пронајдена.' });
  if (!SELF_EDIT(o)) return res.status(400).json({ error: canChange(o) ? 'Нарачката е веќе потврдена – испратете ни барање за промена.' : `Нарачката е ${o.status} и не може да се менува.` });
  const b = req.body || {}, c = o.customer, before = { ...c };
  const date = str(b.date, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return res.status(400).json({ error: 'Изберете датум.' });
  if (date !== c.date && tooSoon(date)) return res.status(400).json({ error: tooSoon(date) });
  const delivery = b.delivery === 'delivery' ? 'delivery' : 'pickup';
  const address = delivery === 'delivery' ? str(b.address, 300) : '', city = delivery === 'delivery' ? str(b.city, 80) : '';
  if (delivery === 'delivery' && !address) return res.status(400).json({ error: 'Внесете адреса за достава.' });
  if (delivery === 'delivery' && !city) return res.status(400).json({ error: 'Внесете град за достава.' });
  Object.assign(c, { date, delivery, address, city, note: str(b.note, 2000) });
  let feeTxt = '';
  if (before.delivery !== c.delivery || before.city !== c.city) {
    const oldFee = num(o.deliveryFee), newFee = deliveryFeeFor(c);
    if (o.kind !== 'custom' && o.total != null) o.total = o.total - oldFee + newFee;
    o.deliveryFee = newFee;
    if (oldFee !== newFee) feeTxt = `Достава: ${oldFee ? moneyTxt(oldFee) : 'без доплата'} → ${newFee ? moneyTxt(newFee) : 'без доплата'}${o.kind !== 'custom' && o.total != null ? ` (вкупно сега ${moneyTxt(o.total)})` : ''}`;
  }
  const diff = [
    before.date !== c.date && `Датум: ${fmtDay(before.date) || '—'} → ${fmtDay(c.date)}`,
    (before.delivery !== c.delivery || before.address !== c.address || before.city !== c.city) &&
      `Преземање: ${before.delivery === 'delivery' ? 'Достава ' + fullAddress(before) : 'Лично подигање'} → ${c.delivery === 'delivery' ? 'Достава ' + fullAddress(c) : 'Лично подигање'}`,
    feeTxt,
    before.note !== c.note && `Забелешка: „${c.note || '(празно)'}“`
  ].filter(Boolean);
  if (!diff.length) return res.json({ ok: true, order: publicOrder(o) });
  (o.changes ||= []).push({ id: uid(), text: 'Купувачот сам смени:\n' + diff.join('\n'), at: Date.now(), done: true, self: true });
  save();
  notify(`Купувачот ја смени нарачката #${o.number}`, [`ПРОМЕНА ОД КУПУВАЧОТ #${o.number}`, `Од: ${c.name} (${c.phone})`, '', ...diff]);
  res.json({ ok: true, order: publicOrder(o) });
});
app.post('/api/order/:k/cancel', rateLimit(10, 60 * 60 * 1000), (req, res) => {
  const o = byToken(req.params.k);
  if (!o) return res.status(404).json({ error: 'Нарачката не е пронајдена.' });
  if (!SELF_EDIT(o)) return res.status(400).json({ error: canChange(o) ? 'Нарачката е веќе потврдена – за откажување јавете ни се или испратете барање.' : `Нарачката е ${o.status}.` });
  const why = str(req.body?.reason, 500);
  o.status = 'откажана';
  (o.changes ||= []).push({ id: uid(), text: 'Купувачот сам ја откажа нарачката.' + (why ? `\nПричина: ${why}` : ''), at: Date.now(), done: true, self: true });
  save();
  notify(`Откажана нарачка #${o.number}`, [`КУПУВАЧОТ ЈА ОТКАЖА НАРАЧКАТА #${o.number}`, `Од: ${o.customer.name} (${o.customer.phone})`, why && `Причина: ${why}`]);
  res.json({ ok: true, order: publicOrder(o) });
});

// „Мои нарачки“ – најава без лозинка: линк на е-пошта (важи 1 час)
const myKey = () => (process.env.SESSION_SECRET || '') + '|my-orders|' + db.admin.salt;
const myToken = (email, exp) => `${Buffer.from(email).toString('base64url')}.${exp}.${crypto.createHmac('sha256', myKey()).update(email + '|' + exp).digest('hex').slice(0, 40)}`;
function readMyToken(t) {
  const [e, exp, sig] = String(t || '').split('.');
  if (!e || !exp || !sig || Number(exp) < Date.now()) return null;
  const email = Buffer.from(e, 'base64url').toString();
  const good = myToken(email, exp).split('.')[2];
  return good.length === sig.length && crypto.timingSafeEqual(Buffer.from(good), Buffer.from(sig)) ? email : null;
}
const ordersOf = email => db.orders.filter(o => String(o.customer?.email || '').toLowerCase() === email).sort((a, b) => b.createdAt - a.createdAt);
const listItem = o => ({ k: o.token, number: o.number, status: o.status, kind: o.kind, createdAt: o.createdAt, date: o.customer.date, total: o.total, cookieCount: o.cookieCount ?? o.quantity,
  openChanges: (o.changes || []).filter(x => !x.done).length, replies: (o.replies || []).length });
app.post('/api/my-orders/link', rateLimit(5, 60 * 60 * 1000), async (req, res) => {
  const email = str(req.body?.email, 120).toLowerCase();
  if (!validMail(email)) return res.status(400).json({ error: 'Внесете валидна е-пошта.' });
  if (!mailEnabled()) return res.status(400).json({ error: 'Моментално не можеме да испраќаме мејлови. Јавете ни се.' });
  const list = ordersOf(email);
  if (list.length) { // одговорот е ист и кога нема нарачки – да не се открива кој нарачувал
    const link = `${baseUrl(req)}/my-orders?t=${myToken(email, Date.now() + 3600e3)}`;
    const s = db.settings;
    const html = `<!doctype html><html><body style="margin:0;background:#f6eae0;font-family:Arial,Helvetica,sans-serif;color:#2e2023"><div style="max-width:520px;margin:0 auto;padding:24px 16px">
      <div style="text-align:center;padding:10px 0 18px"><span style="font-family:Georgia,serif;font-size:34px;color:#8e1f2e;font-style:italic">Sweet</span><br><span style="font-family:Georgia,serif;letter-spacing:6px;color:#8e1f2e;font-size:13px">moments</span></div>
      <div style="background:#fffcf9;border:1px solid #e8d8cc;border-radius:14px;padding:26px;text-align:center">
        <h1 style="font-family:Georgia,serif;color:#5e1420;font-size:24px;margin:0 0 12px">Вашите нарачки</h1>
        <p style="margin:0 0 18px;line-height:1.55">Кликнете на копчето за да ги видите вашите нарачки (${list.length}). Линкот важи 1 час.</p>
        <p style="margin:0 0 18px"><a href="${escHtml(link)}" style="background:#8e1f2e;color:#fff;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:bold">Мои нарачки</a></p>
        <p style="margin:0;font-size:13px;color:#7d6a68">Ако не го побаравте ова, само игнорирајте го мејлот.</p>
      </div></div></body></html>`;
    try { await sendMail(email, 'Вашите нарачки – Sweet Moments', `Вашите нарачки (${list.length}): ${link}\nЛинкот важи 1 час.\n\nАко не го побаравте ова, игнорирајте го мејлот.\n\nSweet Moments`, html, s.email || notifyTo()); }
    catch (e) { console.error('Линк за нарачки не е испратен:', e.message); return res.status(502).json({ error: 'Мејлот не се испрати. Обидете се повторно.' }); }
  }
  res.json({ ok: true });
});
app.get('/api/my-orders', (req, res) => {
  const email = readMyToken(req.query.t);
  if (!email) return res.status(401).json({ error: 'Линкот е истечен. Побарајте нов.' });
  res.json({ email, orders: ordersOf(email).map(listItem) });
});
app.post('/api/my-orders/keys', (req, res) => { // нарачки запаметени на овој уред
  const keys = Array.isArray(req.body?.keys) ? req.body.keys.slice(0, 50) : [];
  res.json({ orders: keys.map(byToken).filter(Boolean).sort((a, b) => b.createdAt - a.createdAt).map(listItem) });
});

// Рецензии (се објавуваат по одобрување од админ)
app.post('/api/reviews', rateLimit(5, 60 * 60 * 1000), upload.single('photo'), (req, res) => {
  const b = req.body || {};
  const name = str(b.name, 60), text = str(b.text, 1500);
  const rating = Math.min(5, Math.max(1, Math.round(num(b.rating, 5))));
  if (!name || !text) { removeUpload(fileUrl(req.file)); return res.status(400).json({ error: 'Внесете име и текст.' }); }
  db.reviews.push({ id: uid(), name, text, rating, photo: fileUrl(req.file), approved: false, createdAt: Date.now() });
  save(); res.json({ ok: true });
});

// Контакт порака
app.post('/api/messages', rateLimit(10, 60 * 60 * 1000), (req, res) => {
  const b = req.body || {};
  let p;
  try { p = personFields(b); } catch (e) { return res.status(400).json({ error: e.message }); }
  const text = str(b.text, 3000);
  if (!text) return res.status(400).json({ error: 'Напишете порака.' });
  const m = { id: uid(), ...p, contact: `${p.phone} · ${p.email}`, text, read: false, createdAt: Date.now() };
  db.messages.push(m); save();
  notify(`Нова порака од ${m.name}`, [`Име: ${m.name}`, `Телефон: ${p.phone}`, `Е-пошта: ${p.email}`, '', m.text]);
  res.json({ ok: true });
});

// ---------- Админ ----------
const validEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
const normEmail = e => str(e, 200).toLowerCase();
function checkPassword(pw) {
  if (!db.admin.hash) return false;
  return crypto.timingSafeEqual(Buffer.from(hashPw(pw, db.admin.salt), 'hex'), Buffer.from(db.admin.hash, 'hex'));
}
function setCredentials(email, pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  db.admin = { email, salt, hash: hashPw(pw, salt) }; // новиот hash ги поништува старите најави
}

app.get('/api/admin/status', (req, res) => res.json({ setup: !!(db.admin.hash && db.admin.email), loggedIn: isAdmin(req) }));

// Прво поставување: само додека нема админ профил
app.post('/api/admin/setup', rateLimit(10, 15 * 60 * 1000), (req, res) => {
  if (db.admin.hash && db.admin.email) return res.status(400).json({ error: 'Профилот е веќе поставен.' });
  // На Render (јавен сервер) профилот не смее да се креира преку страната – се пренесува од локалниот компјутер,
  // за никој друг да не може да го „присвои“ админ панелот.
  if (process.env.RENDER && process.env.ALLOW_ADMIN_SETUP !== 'true') return res.status(403).json({ error: 'Креирањето админ профил е исклучено на серверот.' });
  const email = normEmail(req.body?.email), pw = str(req.body?.password, 200);
  if (!validEmail(email)) return res.status(400).json({ error: 'Внесете валидна е-пошта.' });
  if (pw.length < 8) return res.status(400).json({ error: 'Лозинката мора да има најмалку 8 знаци.' });
  setCredentials(email, pw); save();
  startSession(res); res.json({ ok: true });
});

app.post('/api/admin/login', rateLimit(10, 15 * 60 * 1000), (req, res) => {
  const email = normEmail(req.body?.email), pw = str(req.body?.password, 200);
  if (!db.admin.hash) return res.status(400).json({ error: 'Профилот не е поставен.' });
  // проверка на лозинката секогаш, за да не се открие дали е-поштата е точна
  const pwOk = checkPassword(pw);
  if (!pwOk || email !== db.admin.email) return res.status(401).json({ error: 'Погрешна е-пошта или лозинка.' });
  startSession(res); res.json({ ok: true });
});

app.post('/api/admin/logout', (req, res) => {
  res.setHeader('Set-Cookie', 'sm_admin=; Path=/; Max-Age=0'); res.json({ ok: true });
});

app.use('/api/admin', requireAdmin);

// Промена на е-пошта и/или лозинка (бара тековна лозинка)
app.post('/api/admin/account', (req, res) => {
  const current = str(req.body?.current, 200);
  if (!checkPassword(current)) return res.status(401).json({ error: 'Тековната лозинка не е точна.' });
  const email = req.body?.email ? normEmail(req.body.email) : db.admin.email;
  const pw = str(req.body?.password, 200) || current;
  if (!validEmail(email)) return res.status(400).json({ error: 'Внесете валидна е-пошта.' });
  if (pw.length < 8) return res.status(400).json({ error: 'Лозинката мора да има најмалку 8 знаци.' });
  setCredentials(email, pw); save();
  startSession(res); res.json({ ok: true });
});

app.post('/api/admin/test-email', async (req, res) => {
  if (!mailEnabled()) return res.status(400).json({ error: 'Испраќањето е-пошта не е активирано (недостасува BREVO_API_KEY во Render).' });
  try {
    await sendMail(notifyTo(), 'Тест – Sweet Moments', 'Ова е тест порака. Известувањата за нови нарачки работат. 🍪');
    res.json({ ok: true, to: notifyTo() });
  } catch (e) { res.status(502).json({ error: 'Мејлот не е испратен: ' + e.message }); }
});

app.get('/api/admin/all', (req, res) => {
  const { admin, ...rest } = db;
  res.json({ ...rest, account: { email: admin.email, mailEnabled: mailEnabled() } });
});

app.put('/api/admin/settings', upload.single('logo'), (req, res) => {
  const b = req.body || {};
  const s = db.settings;
  for (const k of ['brand', 'sloganMk', 'sloganEn', 'heroText', 'about', 'phone', 'email', 'address',
    'instagram', 'facebook', 'mapQuery', 'mapsLink', 'googleVerification', 'deliveryInfo', 'announcement', 'currency', 'orderEmail', 'ingredients', 'priceNote']) {
    if (k in b) s[k] = str(b[k], 3000);
  }
  // ако е залепен целиот <meta ...> таг од Google, се зема само кодот
  if ('googleVerification' in b) s.googleVerification = ((s.googleVerification.match(/content="([^"]+)"/) || [])[1] || s.googleVerification).trim().slice(0, 200);
  if ('individualWrapPrice' in b) s.individualWrapPrice = num(b.individualWrapPrice);
  if ('minDays' in b) s.minDays = Math.min(60, Math.max(0, Math.floor(num(b.minDays))));
  if ('deliveryFee' in b) s.deliveryFee = Math.max(0, num(b.deliveryFee));
  if ('freeDeliveryCities' in b) s.freeDeliveryCities = str(b.freeDeliveryCities, 300);
  if ('festive' in b) s.festive = bool(b.festive);
  if ('disc1Min' in b) {
    s.discounts = [[b.disc1Min, b.disc1Pct], [b.disc2Min, b.disc2Pct]]
      .map(([m, p]) => ({ min: Math.floor(num(m)), pct: Math.min(90, num(p)) })).filter(t => t.min > 0 && t.pct > 0);
  }
  if (req.file) { removeUpload(s.logo); s.logo = fileUrl(req.file); }
  if (bool(b.removeLogo)) { removeUpload(s.logo); s.logo = ''; }
  save(); res.json(s);
});

// Производи (колачиња)
app.post('/api/admin/products', upload.single('image'), (req, res) => {
  const b = req.body;
  const p = { id: uid(), name: str(b.name, 100), price: num(b.price), size: str(b.size, 60), category: str(b.category, 60),
    description: str(b.description, 1000), image: fileUrl(req.file), active: b.active === undefined ? true : bool(b.active) };
  if (!p.name) return res.status(400).json({ error: 'Внесете име.' });
  db.products.push(p); save(); res.json(p);
});
app.put('/api/admin/products/:id', upload.single('image'), (req, res) => {
  const p = db.products.find(x => x.id === req.params.id);
  if (!p) return res.status(404).json({ error: 'Не постои.' });
  const b = req.body;
  if ('name' in b) p.name = str(b.name, 100);
  if ('price' in b) p.price = num(b.price);
  if ('size' in b) p.size = str(b.size, 60);
  if ('category' in b) p.category = str(b.category, 60);
  if ('description' in b) p.description = str(b.description, 1000);
  if ('active' in b) p.active = bool(b.active);
  if (req.file) { removeUpload(p.image); p.image = fileUrl(req.file); }
  save(); res.json(p);
});
app.delete('/api/admin/products/:id', (req, res) => {
  const p = db.products.find(x => x.id === req.params.id);
  if (p) { removeUpload(p.image); (p.designs || []).forEach(d => removeUpload(d.image)); }
  db.products = db.products.filter(x => x.id !== req.params.id); save(); res.json({ ok: true });
});

// Дизајни на колаче (на пр. „Круг – сите дизајни“: снегулка, снешко…)
app.post('/api/admin/products/:id/designs', upload.single('image'), (req, res) => {
  const p = db.products.find(x => x.id === req.params.id);
  if (!p) return res.status(404).json({ error: 'Не постои.' });
  const name = str(req.body.name, 80);
  if (!name) { removeUpload(fileUrl(req.file)); return res.status(400).json({ error: 'Внесете име на дизајнот.' }); }
  if ((p.designs || []).some(d => d.name === name)) { removeUpload(fileUrl(req.file)); return res.status(400).json({ error: 'Дизајн со тоа име веќе постои.' }); }
  const d = { id: uid(), name, image: fileUrl(req.file) };
  (p.designs ||= []).push(d); save(); res.json(d);
});
app.put('/api/admin/products/:id/designs/:did', upload.single('image'), (req, res) => {
  const p = db.products.find(x => x.id === req.params.id);
  const d = p?.designs?.find(x => x.id === req.params.did);
  if (!d) return res.status(404).json({ error: 'Не постои.' });
  const name = str(req.body.name, 80);
  if (name) d.name = name;
  if (req.file) { removeUpload(d.image); d.image = fileUrl(req.file); }
  save(); res.json(d);
});
app.delete('/api/admin/products/:id/designs/:did', (req, res) => {
  const p = db.products.find(x => x.id === req.params.id);
  const d = p?.designs?.find(x => x.id === req.params.did);
  if (d) { removeUpload(d.image); p.designs = p.designs.filter(x => x !== d); save(); }
  res.json({ ok: true });
});

// Пакети
const BOXES = ['small', 'large', 'bag'];
// Состав на пакет: [{ productId, design, qty }] (од формата доаѓа како JSON текст)
function packageRecipe(v) {
  let list = v;
  if (typeof v === 'string') { try { list = JSON.parse(v || '[]'); } catch { list = []; } }
  return (Array.isArray(list) ? list : []).slice(0, 60).map(r => {
    const p = db.products.find(x => x.id === r?.productId), qty = Math.min(100, Math.floor(num(r?.qty)));
    return p && qty > 0 ? { productId: p.id, design: (p.designs || []).some(d => d.name === r.design) ? r.design : '', qty } : null;
  }).filter(Boolean);
}
app.post('/api/admin/packages', upload.single('image'), (req, res) => {
  const b = req.body;
  const p = { id: uid(), name: str(b.name, 100), count: Math.max(1, Math.floor(num(b.count, 1))), price: num(b.price),
    description: str(b.description, 1000), active: b.active === undefined ? true : bool(b.active),
    choose: b.choose === undefined ? false : bool(b.choose), tag: str(b.tag, 30), image: fileUrl(req.file),
    box: BOXES.includes(b.box) ? b.box : '', recipe: packageRecipe(b.recipe) };
  if (!p.name) return res.status(400).json({ error: 'Внесете име.' });
  db.packages.push(p); save(); res.json(p);
});
app.put('/api/admin/packages/:id', upload.single('image'), (req, res) => {
  const p = db.packages.find(x => x.id === req.params.id);
  if (!p) return res.status(404).json({ error: 'Не постои.' });
  const b = req.body;
  if ('name' in b) p.name = str(b.name, 100);
  if ('count' in b) p.count = Math.max(1, Math.floor(num(b.count, 1)));
  if ('price' in b) p.price = num(b.price);
  if ('description' in b) p.description = str(b.description, 1000);
  if ('active' in b) p.active = bool(b.active);
  if ('choose' in b) p.choose = bool(b.choose);
  if ('box' in b) p.box = BOXES.includes(b.box) ? b.box : '';
  if ('recipe' in b) p.recipe = packageRecipe(b.recipe);
  if ('tag' in b) p.tag = str(b.tag, 30);
  if (bool(b.removeImage)) { removeUpload(p.image); p.image = ''; }
  if (req.file) { removeUpload(p.image); p.image = fileUrl(req.file); }
  save(); res.json(p);
});
app.delete('/api/admin/packages/:id', (req, res) => {
  removeUpload((db.packages.find(x => x.id === req.params.id) || {}).image);
  db.packages = db.packages.filter(x => x.id !== req.params.id); save(); res.json({ ok: true });
});

// Категории / прилики
app.post('/api/admin/categories', (req, res) => {
  const name = str(req.body?.name, 60);
  if (!name) return res.status(400).json({ error: 'Внесете име.' });
  const c = { id: uid(), name }; db.categories.push(c); save(); res.json(c);
});
app.put('/api/admin/categories/:id', (req, res) => {
  const c = db.categories.find(x => x.id === req.params.id);
  if (!c) return res.status(404).json({ error: 'Не постои.' });
  c.name = str(req.body?.name, 60) || c.name; save(); res.json(c);
});
app.delete('/api/admin/categories/:id', (req, res) => {
  db.categories = db.categories.filter(x => x.id !== req.params.id); save(); res.json({ ok: true });
});

// Галерија
app.post('/api/admin/gallery', upload.array('images', 5), (req, res) => {
  const added = (req.files || []).map(f => ({ id: uid(), image: fileUrl(f), caption: str(req.body.caption, 200),
    category: str(req.body.category, 60), createdAt: Date.now() }));
  db.gallery.push(...added); save(); res.json(added);
});
app.put('/api/admin/gallery/:id', (req, res) => {
  const g = db.gallery.find(x => x.id === req.params.id);
  if (!g) return res.status(404).json({ error: 'Не постои.' });
  if ('caption' in req.body) g.caption = str(req.body.caption, 200);
  if ('category' in req.body) g.category = str(req.body.category, 60);
  save(); res.json(g);
});
app.delete('/api/admin/gallery/:id', (req, res) => {
  const g = db.gallery.find(x => x.id === req.params.id);
  if (g) removeUpload(g.image);
  db.gallery = db.gallery.filter(x => x.id !== req.params.id); save(); res.json({ ok: true });
});

// Рецензии
app.put('/api/admin/reviews/:id', (req, res) => {
  const r = db.reviews.find(x => x.id === req.params.id);
  if (!r) return res.status(404).json({ error: 'Не постои.' });
  r.approved = bool(req.body?.approved); save(); res.json(r);
});
app.delete('/api/admin/reviews/:id', (req, res) => {
  const r = db.reviews.find(x => x.id === req.params.id);
  if (r) removeUpload(r.photo);
  db.reviews = db.reviews.filter(x => x.id !== req.params.id); save(); res.json({ ok: true });
});

// Нарачки
// Рачно внесена нарачка (од Instagram, Facebook, телефон...) – ја внесува админот
const SOURCES = ['Instagram', 'Facebook', 'Телефон', 'Лично', 'Друго'];
function manualOrder(b, o) {
  const name = str(b.name, 100);
  if (!name) throw new Error('Внесете име на купувачот.');
  const date = str(b.date, 20);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Изберете датум „потребно до“.');
  const delivery = b.delivery === 'delivery' ? 'delivery' : 'pickup';
  const lines = [];
  let sum = 0, cookieCount = 0;
  for (const it of (Array.isArray(b.lines) ? b.lines : []).slice(0, 50)) {
    const qty = Math.min(5000, Math.floor(num(it.qty)));
    if (qty < 1) continue;
    let line, count = qty;
    if (it.packageId) {
      const pk = db.packages.find(x => x.id === it.packageId);
      if (!pk) throw new Error('Невалиден пакет.');
      line = { type: 'package', packageId: pk.id, name: pk.name, qty, unit: num(pk.price), sum: num(pk.price) * qty, mixed: pk.choose === false };
      count = pk.count * qty;
    } else if (it.productId) {
      const p = db.products.find(x => x.id === it.productId);
      if (!p) throw new Error('Невалидно колаче.');
      const design = p.designs?.length ? ((p.designs.find(d => d.name === it.design) || {}).name || '') : '';
      line = { type: 'product', name: p.name, design, size: p.size, qty, unit: num(p.price), sum: num(p.price) * qty };
    } else {
      const lname = str(it.name, 200);
      if (!lname) continue;
      const unit = Math.max(0, num(it.unit));
      line = { type: 'other', name: lname, design: '', qty, unit, sum: unit * qty };
    }
    lines.push(line); sum += line.sum; cookieCount += count;
  }
  if (!lines.length) throw new Error('Додадете барем една ставка (колаче и количина).');
  const mDelivery = { delivery, city: delivery === 'delivery' ? str(b.city, 80) : '' };
  const deliveryFee = deliveryFeeFor(mDelivery);
  const total = b.total === '' || b.total == null ? sum + deliveryFee : Math.max(0, num(b.total));
  Object.assign(o, {
    source: SOURCES.includes(b.source) ? b.source : 'Друго',
    customer: {
      firstName: '', lastName: '', name, phone: str(b.phone, 40), email: str(b.email, 120).toLowerCase(),
      delivery, address: delivery === 'delivery' ? str(b.address, 300) : '', city: delivery === 'delivery' ? str(b.city, 80) : '',
      date, note: str(b.note, 2000)
    },
    packing: b.packing === 'individual' ? 'individual' : 'together',
    lines, cookieCount, discountPct: 0, discount: 0, wrapFee: 0, deliveryFee, total
  });
  return o;
}
app.post('/api/admin/orders', (req, res) => {
  try {
    const o = manualOrder(req.body || {}, { id: uid(), kind: 'manual', createdAt: Date.now() });
    o.number = nextNumber(); o.token = newToken();
    o.status = ['нова', 'потврдена', 'во изработка', 'готова'].includes(req.body.status) ? req.body.status : 'потврдена';
    db.orders.push(o); save(); res.json(o);
  } catch (e) { res.status(400).json({ error: e.message }); }
});
app.put('/api/admin/orders/:id/manual', (req, res) => {
  const o = db.orders.find(x => x.id === req.params.id && x.kind === 'manual');
  if (!o) return res.status(404).json({ error: 'Не постои.' });
  try { manualOrder(req.body || {}, o); save(); res.json(o); } catch (e) { res.status(400).json({ error: e.message }); }
});
app.put('/api/admin/orders/:id', (req, res) => {
  const o = db.orders.find(x => x.id === req.params.id);
  if (!o) return res.status(404).json({ error: 'Не постои.' });
  const before = o.status;
  if ('status' in req.body) o.status = str(req.body.status, 30);
  if ('total' in req.body) o.total = req.body.total === '' ? null : num(req.body.total);
  if ('adminNote' in req.body) o.adminNote = str(req.body.adminNote, 2000);
  if ('date' in req.body) {
    const d = str(req.body.date, 10);
    if (d && !/^\d{4}-\d{2}-\d{2}$/.test(d)) return res.status(400).json({ error: 'Невалиден датум.' });
    o.customer.date = d;
  }
  // Мејл до купувачот при промена на статус (ако е штиклирано во админ)
  let mailed = false;
  if (o.status !== before && req.body.notify !== false && STATUS_MAIL[o.status]) {
    mailed = mailCustomer(o, STATUS_MAIL[o.status](o), siteUrl(req), o.status);
  }
  save(); res.json({ ...o, mailed });
});
// Одговор до купувачот (на пр. на прашање од забелешката) – мејл + запис во нарачката
app.post('/api/admin/orders/:id/reply', async (req, res) => {
  const o = db.orders.find(x => x.id === req.params.id);
  if (!o) return res.status(404).json({ error: 'Не постои.' });
  const text = str(req.body?.text, 3000);
  if (!text) return res.status(400).json({ error: 'Напиши го одговорот.' });
  if (!validMail(o.customer?.email)) return res.status(400).json({ error: 'Купувачот нема оставено е-пошта – јави му се на телефон.' });
  if (!mailEnabled()) return res.status(400).json({ error: 'Испраќањето е-пошта не е активирано (недостасува BREVO_API_KEY во Render).' });
  const extra = o.customer.note ? [`Ваша забелешка: „${o.customer.note}“`] : [];
  const m = customerEmail(o, { title: 'Одговор на вашата нарачка', text, extra }, siteUrl(req));
  try { await sendMail(o.customer.email, m.subject, m.text, m.html, db.settings.email || notifyTo()); }
  catch (e) { console.error('Одговор не е испратен:', e.message); return res.status(502).json({ error: 'Мејлот не се испрати. Обиди се повторно.' }); }
  (o.replies ||= []).push({ text, at: Date.now() });
  (o.mails ||= []).push({ tag: 'одговор', at: Date.now() });
  save(); res.json(o);
});
// Барање за промена од купувачот → означи решено / врати
app.put('/api/admin/orders/:id/changes/:cid', (req, res) => {
  const o = db.orders.find(x => x.id === req.params.id);
  const ch = o?.changes?.find(x => x.id === req.params.cid);
  if (!ch) return res.status(404).json({ error: 'Не постои.' });
  ch.done = bool(req.body?.done); save(); res.json(o);
});
app.delete('/api/admin/orders/:id', (req, res) => {
  const o = db.orders.find(x => x.id === req.params.id);
  if (o && o.images) o.images.forEach(removeUpload);
  db.orders = db.orders.filter(x => x.id !== req.params.id); save(); res.json({ ok: true });
});

// Пораки
app.put('/api/admin/messages/:id', (req, res) => {
  const m = db.messages.find(x => x.id === req.params.id);
  if (!m) return res.status(404).json({ error: 'Не постои.' });
  m.read = bool(req.body?.read); save(); res.json(m);
});
app.delete('/api/admin/messages/:id', (req, res) => {
  db.messages = db.messages.filter(x => x.id !== req.params.id); save(); res.json({ ok: true });
});

app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) return res.status(400).json({ error: 'Сликата е преголема (макс. 8 MB) или има премногу слики.' });
  console.error(err); res.status(500).json({ error: 'Грешка на серверот.' });
});

(async () => {
  store = await createStore(ROOT);
  await loadDb();
  app.listen(PORT, () => console.log(`Sweet Moments работи на http://localhost:${PORT}  (складирање: ${store.kind === 'mongo' ? 'MongoDB' : 'локални датотеки'})`));
})().catch(e => { console.error('Серверот не може да стартува:', e.message); process.exit(1); });
