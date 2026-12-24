// Подготовка: колку колачиња треба да се направат и колку кутии/кесички се потрошени.
// Чиста пресметка (без DOM) – истата се користи во админ и во тестовите.
const Prep = (() => {
  const OPEN = ['нова', 'потврдена', 'во изработка']; // уште треба да се направат
  const DONE = ['готова', 'испорачана'];              // веќе спакувани
  const LOOSE_SMALL = 9, LOOSE_LARGE = 12;            // колку колачиња собира мала / голема кутија

  // Пакетот на една ставка: по id, по име, а за преименувани – по бројот на колачиња во името
  function packageOf(line, packages) {
    const n = Number((String(line.name).match(/(\d+)\s*колач/) || [])[1]);
    return packages.find(p => p.id === line.packageId) || packages.find(p => p.name === line.name)
      || (n && packages.find(p => p.count === n && p.box !== 'bag')) || null;
  }
  // Кутии за колачиња што не се во пакет, спакувани заедно
  function looseBoxes(n) {
    const r = { small: 0, large: 0 };
    while (n > LOOSE_SMALL) { r.large++; n -= LOOSE_LARGE; }
    if (n > 0) r.small++;
    return r;
  }
  const emptyPack = () => ({ small: 0, large: 0, bag: 0, wraps: 0, looseSmall: 0, looseLarge: 0, unknown: 0 });

  function packaging(o, packages, sum) {
    if (o.kind === 'custom') { if (o.packing === 'individual') sum.wraps += Number(o.quantity) || 0; return; }
    let loose = 0;
    for (const l of o.lines || []) {
      const qty = Number(l.qty) || 0;
      if (l.type !== 'package') { loose += qty; continue; }
      const box = packageOf(l, packages)?.box;
      if (['small', 'large', 'bag'].includes(box)) sum[box] += qty; else sum.unknown += qty;
    }
    if (o.packing === 'individual') { sum.wraps += Number(o.cookieCount) || loose; return; }
    const b = looseBoxes(loose);
    sum.small += b.small; sum.large += b.large; sum.looseSmall += b.small; sum.looseLarge += b.large;
  }

  function compute({ orders, products, packages }, statuses = OPEN) {
    const items = new Map(); // производ → { total, designs: дизајн → { total, orders } }
    const custom = [], unknown = [];
    const small = { total: 0, packs: 0, orders: new Map(), items: new Map() }; // мали колачиња за кесички – никогаш не се мешаат со големите
    let total = 0;
    const add = (o, name, design, qty) => {
      const p = products.find(x => x.name === name);
      if (!design && p?.designs?.length === 1) design = p.designs[0].name;
      if (!items.has(name)) items.set(name, { name, product: p || null, total: 0, designs: new Map() });
      const it = items.get(name);
      if (!it.designs.has(design || '')) it.designs.set(design || '', { name: design || '', total: 0, orders: new Map() });
      const d = it.designs.get(design || '');
      it.total += qty; d.total += qty; total += qty;
      d.orders.set(o.number, (d.orders.get(o.number) || 0) + qty);
    };
    const open = orders.filter(o => statuses.includes(o.status));
    for (const o of open) {
      if (o.kind === 'custom') { custom.push({ order: o, qty: Number(o.quantity) || 0 }); continue; }
      for (const l of o.lines || []) {
        const qty = Number(l.qty) || 0;
        if (l.type !== 'package') { add(o, l.name, l.design, qty); continue; }
        if (l.cookies?.length) { for (const n of l.cookies) add(o, n, '', qty); continue; } // купувачот сам избирал
        const pk = packageOf(l, packages);
        let left = (Number(pk?.count) || Number((String(l.name).match(/(\d+)\s*колач/) || [])[1]) || 0) * qty;
        if (pk?.box === 'bag') {
          small.total += left; small.packs += qty;
          small.orders.set(o.number, (small.orders.get(o.number) || 0) + qty);
          for (const r of pk.recipe || []) {
            const p = products.find(x => x.id === r.productId);
            const n = p && p.name + (r.design ? ' – ' + r.design : '');
            if (n) small.items.set(n, (small.items.get(n) || 0) + r.qty * qty);
          }
          continue;
        }
        for (const r of pk?.recipe || []) {
          const p = products.find(x => x.id === r.productId);
          if (!p) continue;
          add(o, p.name, r.design, r.qty * qty); left -= r.qty * qty;
        }
        if (left !== 0 || !pk) unknown.push({ order: o, name: l.name, packs: qty, qty: Math.max(0, left) });
      }
    }
    const need = emptyPack(), used = emptyPack();
    for (const o of open) packaging(o, packages, need);
    for (const o of orders) if (DONE.includes(o.status)) packaging(o, packages, used);
    const list = [...items.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name))
      .map(i => ({ ...i, designs: [...i.designs.values()].sort((a, b) => b.total - a.total) }));
    return { list, total, small, custom, customTotal: custom.reduce((s, x) => s + x.qty, 0), unknown, unknownTotal: unknown.reduce((s, x) => s + x.qty, 0), orders: open.length, need, used };
  }
  return { OPEN, DONE, compute, looseBoxes };
})();
if (typeof module !== 'undefined') module.exports = Prep;
