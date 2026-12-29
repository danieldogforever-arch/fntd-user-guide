(async function () {
  const F = await FNTD.load();
  if (F.inFrame) document.body.classList.add('framed');
  const tabsEl = document.getElementById('tabs'), view = document.getElementById('view');

  const views = [];
  F.lists.tierlists.forEach((t) => views.push({ key: 'tier-' + t.id, label: t.tabLabel || 'Tier List', kind: 'tier', d: t }));
  F.lists.charts.forEach((c) => views.push({ key: 'chart-' + c.id, label: c.tabLabel || c.id[0].toUpperCase() + c.id.slice(1), kind: 'chart', d: c }));

  const want = (location.hash.match(/view=([\w-]+)/) || [])[1];
  let cur = views.find((v) => v.key === want) || views[0];

  function tabs() {
    tabsEl.innerHTML = views.map((v) => `<button class="tab ${v === cur ? 'on' : ''}" data-k="${v.key}">${F.esc(v.label)}</button>`).join('');
  }
  tabsEl.addEventListener('click', (e) => {
    const b = e.target.closest('.tab'); if (!b) return;
    cur = views.find((v) => v.key === b.dataset.k); render();
  });

  function tierHTML(t) {
    const sizeFor = (n) => (n <= 4 ? 84 : n <= 10 ? 72 : n <= 18 ? 62 : 54);
    const mobile = window.innerWidth < 560;
    const rows = F.game.tiers.map((tier) => {
      const ids = (t.tiers[tier.id] || []).filter((id) => F.byId[id]);
      let size = sizeFor(ids.length); if (mobile) size = Math.round(size * 0.72);
      const units = ids.length ? ids.map((id) => F.card(F.byId[id], { size })).join('') : '<span class="tier-empty">—</span>';
      return `<div class="tier"><div class="tier-label"><span style="color:${tier.from}">${tier.id}</span></div>
        <div class="tier-units">${units}</div></div>`;
    }).join('');
    const legend = F.game.tiers.map((tier) => `<div><b style="color:${tier.from};border-color:${tier.from}">${tier.id}</b><span>${F.esc(tier.desc)}</span></div>`).join('');
    return `<div class="capture" id="cap">${F.brandHeader(t.title, t.subtitle)}${rows}</div>
      <div class="save-row"><button class="btn primary" id="save">Save as image</button></div>
      <div class="panel legend" style="margin-top:14px"><h3 style="margin:0">What the tiers mean</h3>${legend}</div>`;
  }

  function chartHTML(c) {
    const items = c.units.slice(0, 8).map((id, i) => {
      const u = F.byId[id]; if (!u) return '';
      const s = F.stats(u);
      const type = F.typeLabel(u);
      const corner = [type ? `<span class="pill type">${F.esc(type)}</span>` : '', F.isBooster(u) ? '<span class="pill boost">Booster</span>' : ''].join('');
      const buff = F.isSupport(u) ? F.buffOf(u) : null;
      const s1 = F.stats(u, 0);
      const mode = c.mode || '';
      const body = s && mode === 'starter' && !buff
        ? `<div class="cstats">
            <div class="cstat big">Placement DPS<b>${F.num(s1.total)}</b></div>
            <div class="cstat">Total DPS<b>${F.num(s.total)}</b></div>
            <div class="cstat">Placements<b>${s.placements}</b></div>
            <div class="cstat">Damage<b>${F.num(s.dmg, 2)}</b></div>
            <div class="cstat">Cooldown<b>${F.cd(s.cd)}</b></div>
            <div class="cstat">Range<b>${F.num(s.rng, 1)}</b></div>
          </div>`
        : s && mode === 'slow' && !buff
        ? `<div class="cstats">
            <div class="cstat big">Slow<b>${u.slow ? F.esc(F.slowText(u)) : '—'}</b></div>
            <div class="cstat">Total DPS<b>${F.num(s.total)}</b></div>
            <div class="cstat">Placements<b>${s.placements}</b></div>
            <div class="cstat">Damage<b>${F.num(s.dmg, 2)}</b></div>
            <div class="cstat">Cooldown<b>${F.cd(s.cd)}</b></div>
            <div class="cstat">Range<b>${F.num(s.rng, 1)}</b></div>
          </div>`
        : buff
        ? `<div class="cstats">
            <div class="cstat big" style="grid-column:span 2">Boost<b>${F.buffText(buff)}</b></div>
            <div class="cstat">Placements<b>${s.placements}</b></div>
            <div class="cstat">Range<b>${F.num(s.rng, 1)}</b></div>
            <div class="cstat">Cooldown<b>${F.cd(s.cd)}</b></div>
            <div class="cstat">Cost to max<b>${F.money(F.totalCost(u) * s.placements)}</b></div>
          </div>`
        : s
        ? `<div class="cstats">
            <div class="cstat big">Total DPS<b>${F.num(s.total)}</b></div>
            <div class="cstat">DPS / Unit<b>${F.num(s.dps)}</b></div>
            <div class="cstat">Placements<b>${s.placements}</b></div>
            <div class="cstat">Damage<b>${F.num(s.dmg, 2)}</b></div>
            <div class="cstat">Cooldown<b>${F.cd(s.cd)}</b></div>
            <div class="cstat">Range<b>${F.num(s.rng, 1)}</b></div>
          </div>`
        : `<div class="nostats">Stats coming soon</div>`;
      return `<div class="centry"><span class="rank r${i + 1}">#${i + 1}</span>
        ${corner ? `<div class="corner">${corner}</div>` : ''}
        <div class="cpic">${F.card(u, { size: 108 })}${F.hasStats(u) ? `<span class="pill cost">${F.money(F.placeCost(u))}</span>` : ''}</div>
        <div class="cinfo"><div class="cname"><a ${F.linkAttrs(u.id)}>${F.esc(u.name)}</a></div>${body}</div></div>`;
    }).join('');
    return `<div class="capture" id="cap">${F.brandHeader(c.title, (c.subtitle ? c.subtitle + ' · ' : '') + (c.mode === 'starter' ? 'Placement DPS = all placements at level 1, other stats at max level' : 'Stats at max level'))}
      <div class="chart-grid">${items}</div></div>
      <div class="save-row"><button class="btn primary" id="save">Save as image</button></div>`;
  }

  function render() {
    tabs();
    view.innerHTML = cur.kind === 'tier' ? tierHTML(cur.d) : chartHTML(cur.d);
    document.getElementById('save').onclick = (e) =>
      F.saveImage(document.getElementById('cap'), 'FNTD ' + cur.d.title + '.png', e.currentTarget);
  }
  let lastMobile = window.innerWidth < 560;
  window.addEventListener('resize', () => { const m = window.innerWidth < 560; if (m !== lastMobile) { lastMobile = m; render(); } });
  render();
  F.reportHeight();
})();
