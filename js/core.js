/* FNTD User Guide — shared code (data, math, cards, navigation) */
(function () {
  const F = (window.FNTD = {});
  F.units = []; F.byId = {}; F.lists = null; F.game = null;

  F.inFrame = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();

  F.load = async function () {
    const get = (p) => fetch(p + '?v=' + Math.floor(Date.now() / 60000), { cache: 'no-cache' }).then((r) => r.json());
    const [u, l, g] = await Promise.all([get('data/units.json'), get('data/lists.json'), get('data/game.json')]);
    F.units = u.units; F.lists = l; F.game = g;
    F.units.forEach((x) => (F.byId[x.id] = x));
    F.rarity = {}; g.rarities.forEach((r, i) => (F.rarity[r.id] = { ...r, order: i }));
    F.enchant = {}; g.enchants.forEach((e) => (F.enchant[e.id] = e));
    return F;
  };

  F.img = (u) => 'images/units/' + u.id + '.png';
  F.hasStats = (u) => u && u.levels && u.levels.length > 0;
  F.maxLv = (u) => (F.hasStats(u) ? u.levels.length - 1 : 0);
  F.isBooster = (u) => !!(u && (u.booster || (u.levels || []).some((l) => l.buffDmg || l.buffCd)));
  F.isSupport = (u) => F.isBooster(u) && F.hasStats(u) && u.levels.every((l) => !l.dmg);
  F.typeOf = (u, lv) => (F.hasStats(u) ? u.levels[lv == null ? F.maxLv(u) : lv].type || '' : '');
  F.typeLabel = (u, lv) => {
    if (!F.hasStats(u)) return '';
    const L = u.levels[lv == null ? F.maxLv(u) : lv];
    if (!L.size) return L.type || '';
    return L.size === 'Full' ? 'Full ' + L.type : L.type + ' ' + L.size;
  };
  F.slowText = (u) => (u && u.slow ? (u.slow.text || u.slow.pct + '% for ' + u.slow.dur + 's') : '');
  F.placeCost = (u) => (F.hasStats(u) ? u.levels[0].cost : null);
  F.totalCost = (u) => (F.hasStats(u) ? u.levels.reduce((a, l) => a + (l.cost || 0), 0) : null);

  /* Booster ability at a level, shiny multiplies the boost by 1.1 (1.24x -> 1.364x) */
  F.buffOf = function (u, lv, shiny) {
    if (!F.hasStats(u)) return { dmg: 1, cd: 1, rng: 1 };
    const L = u.levels[lv == null ? F.maxLv(u) : lv];
    const s = shiny ? 1 + F.game.shinyBonus : 1;
    return {
      dmg: L.buffDmg ? L.buffDmg * s : 1,
      cd: L.buffCd ? L.buffCd / s : 1,
      rng: L.buffRng ? L.buffRng * s : 1,
    };
  };

  /* Stats for one level with all modifiers applied
     o = { enchant, shiny, dmgBoost, cdBoost, rngBoost, vsBoss } */
  F.stats = function (u, lv, o = {}) {
    if (!F.hasStats(u)) return null;
    lv = lv == null ? F.maxLv(u) : lv;
    const L = u.levels[lv];
    const e = F.enchant[o.enchant || 'none'] || {};
    const booster = F.isBooster(u);
    let dm = (e.dmg || 1) * (o.dmgBoost || 1) * (o.shiny && !booster ? 1 + F.game.shinyBonus : 1);
    if (o.vsBoss && e.boss) dm *= e.boss;
    const cm = (e.cd || 1) * (o.cdBoost || 1);
    const rm = (e.rng || 1) * (o.rngBoost || 1);
    const dmg = (L.dmg || 0) * dm, cd = (L.cd || 0) * cm, rng = (L.rng || 0) * rm;
    const dps = cd > 0 ? dmg / cd : 0;
    const n = u.maxPlacements || 1;
    return { lv, dmg, cd, rng, dps, total: dps * n, placements: n, cost: L.cost, type: L.type || '',
      mod: { dmg: dm !== 1, cd: cm !== 1, rng: rm !== 1 } };
  };

  /* Team math: highest damage boost and highest speed boost from other boosters count */
  F.teamCalc = function (team) {
    const members = team.filter((m) => m && F.byId[m.id]);
    const out = members.map((m) => {
      const u = F.byId[m.id];
      let bd = 1, bc = 1, br = 1, from = { dmg: null, cd: null };
      members.forEach((o) => {
        if (o === m) return;
        const ou = F.byId[o.id];
        if (!F.isBooster(ou)) return;
        const b = F.buffOf(ou, null, o.shiny);
        if (b.dmg > bd) { bd = b.dmg; from.dmg = ou.name; }
        if (b.cd < bc) { bc = b.cd; from.cd = ou.name; }
        if (b.rng > br) br = b.rng;
      });
      const s = F.stats(u, null, { enchant: m.enchant, shiny: m.shiny, dmgBoost: bd, cdBoost: bc, rngBoost: br });
      return { m, u, s, boost: { dmg: bd, cd: bc, from } };
    });
    const total = out.reduce((a, x) => a + (x.s ? x.s.total : 0), 0);
    const cost = out.reduce((a, x) => a + (F.hasStats(x.u) ? F.totalCost(x.u) * (x.u.maxPlacements || 1) : 0), 0);
    return { rows: out, total, cost };
  };

  /* number formatting */
  F.num = (n, d = 1) => {
    if (n == null || isNaN(n)) return '—';
    const r = Math.round(n * Math.pow(10, d)) / Math.pow(10, d);
    return r.toLocaleString('en-US', { maximumFractionDigits: d });
  };
  F.cd = (n) => (n == null ? '—' : F.num(n, n < 1 ? 3 : 2) + 's');
  F.money = (n) => (n == null ? '—' : '$' + Number(n).toLocaleString('en-US'));
  F.buffText = (b) => [b.dmg !== 1 ? F.num(b.dmg, 3) + 'x damage' : '', b.cd !== 1 ? F.num(b.cd, 3) + 'x cooldown' : '', b.rng !== 1 ? F.num(b.rng, 3) + 'x range' : ''].filter(Boolean).join(' · ');
  F.mult = (m) => (m >= 1 ? '+' + F.num((m - 1) * 100, 1) + '%' : '-' + F.num((1 - m) * 100, 1) + '%');

  F.grad = (u) => {
    const r = F.rarity[u.rarity];
    return r ? `linear-gradient(135deg, ${r.from}, ${r.to})` : 'linear-gradient(135deg,#ffffff,#9a9ab0)';
  };
  F.rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
  F.glow = (u) => { const r = F.rarity[u.rarity]; return r ? r.from : '#888'; };

  F.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* Unit card (rarity border + image). opts: {size, name, link, shiny} */
  F.card = function (u, opts = {}) {
    const size = opts.size || 72;
    const r = F.rarity[u.rarity] || { from: '#ffffff', to: '#9a9ab0' };
    const frame = opts.plain
      ? `background:transparent;padding:0;border:3px solid;border-color:${r.from} ${r.to} ${r.to} ${r.from}`
      : `--g:${F.grad(u)}`;
    const inner = `<div class="ucard" style="${frame};width:${size}px;height:${size}px">
      <div class="ucard-in" style="background:${opts.plain ? 'transparent' : `radial-gradient(circle at 50% 65%, ${F.rgba(F.glow(u),0.3)} 0%, #07060c 72%)`}"><img src="${F.img(u)}" alt="${F.esc(u.name)}" loading="lazy" crossorigin="anonymous"></div></div>`;
    const name = opts.name ? `<div class="ucard-name">${F.esc(u.name)}</div>` : '';
    if (opts.link === false) return `<div class="ucard-wrap" title="${F.esc(u.name)}">${inner}${name}</div>`;
    return `<a class="ucard-wrap" ${F.linkAttrs(u.id)} title="${F.esc(u.name)}">${inner}${name}</a>`;
  };

  /* Clicking a unit opens it in the Unit Machine */
  F.linkAttrs = function (id) {
    if (F.inFrame && F.game && F.game.machineUrl)
      return `href="${F.game.machineUrl}" target="_top" data-unit="${id}"`;
    return `href="machine.html#unit=${id}" data-unit="${id}"`;
  };
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[data-unit]');
    if (!a) return;
    try { localStorage.setItem('fntd_open', JSON.stringify({ id: a.dataset.unit, t: Date.now() })); } catch (err) {}
    if (document.body.dataset.page === 'machine' && window.FNTD_MACHINE) {
      e.preventDefault(); window.FNTD_MACHINE.show(a.dataset.unit, true);
    }
  });
  F.takeOpenRequest = function () {
    const h = location.hash.match(/unit=([\w-]+)/);
    if (h) return h[1];
    try {
      const r = JSON.parse(localStorage.getItem('fntd_open') || 'null');
      localStorage.removeItem('fntd_open');
      if (r && Date.now() - r.t < 120000) return r.id;
    } catch (e) {}
    return null;
  };

  /* Search helper: starts-with first, then contains */
  F.search = function (q, pool) {
    q = q.trim().toLowerCase().replace(/[^a-z0-9 ]/g, '');
    pool = pool || F.units;
    if (!q) return [];
    const norm = (s) => s.toLowerCase().replace(/[^a-z0-9 ]/g, '');
    const a = [], w = [], b = [];
    pool.forEach((u) => {
      const n = norm(u.name);
      if (n.startsWith(q)) a.push(u);
      else if (n.split(' ').some((x) => x.startsWith(q))) w.push(u);
      else if (n.includes(q)) b.push(u);
    });
    const by = (x, y) => x.name.length - y.name.length || x.name.localeCompare(y.name);
    return a.sort(by).concat(w.sort(by), b.sort(by));
  };

  /* Tell the Webador page how tall we are, so the embed can fit */
  F.reportHeight = function () {
    if (!F.inFrame) return;
    let last = 0;
    const send = () => {
      const h = Math.ceil(document.documentElement.getBoundingClientRect().height);
      if (Math.abs(h - last) > 2) { last = h; parent.postMessage({ fntdHeight: h, fntdPage: document.body.dataset.page }, '*'); }
    };
    new ResizeObserver(send).observe(document.body);
    window.addEventListener('load', send);
    send();
  };

  /* Save an element as a PNG (always rendered at desktop width) */
  F.saveImage = async function (el, filename, btn) {
    const old = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = 'Saving…'; }
    try {
      await document.fonts.ready;
      const canvas = await html2canvas(el, {
        backgroundColor: '#05040a', scale: 2, useCORS: true, windowWidth: 1200,
        onclone: (doc) => { const c = doc.getElementById(el.id); if (c) c.classList.add('capture-mode'); },
      });
      const url = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    } catch (err) {
      console.error(err); alert('Could not save the image. Try again or take a screenshot.');
    }
    if (btn) { btn.disabled = false; btn.textContent = old; }
  };

  F.brandHeader = function (title, subtitle) {
    return `<div class="cap-head">
      <img class="cap-logo" src="images/logo.png" alt="" crossorigin="anonymous">
      <div class="cap-titles"><div class="cap-brand">FNTD USER GUIDE</div>
      <div class="cap-title">${F.esc(title)}</div>
      <div class="cap-sub">${F.esc(subtitle || '')}</div></div>
      <div class="cap-site">${F.esc(F.game.siteName)}<br><span>FNTD Legacy</span></div></div>`;
  };
})();
