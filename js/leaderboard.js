(async function () {
  const F = await FNTD.load();
  if (F.inFrame) document.body.classList.add('framed');
  const st = { stage: 'All', mode: 'total', enchant: 'none', shiny: false, boss: false };
  const $ = (id) => document.getElementById(id);
  const chipRow = (el, items, key) => {
    el.innerHTML = items.map(([v, l]) => `<span class="chip ${st[key] === v ? 'on' : ''}" data-v="${v}">${l}</span>`).join('');
    el.onclick = (e) => { const c = e.target.closest('.chip'); if (c) { st[key] = c.dataset.v; draw(); } };
  };
  $('ench').innerHTML = F.game.enchants.map((e) => `<option value="${e.id}">${F.esc(e.name)}</option>`).join('');
  $('ench').onchange = (e) => { st.enchant = e.target.value; if (!F.enchant[st.enchant].boss) st.boss = false; draw(); };
  $('shiny').onclick = () => { st.shiny = !st.shiny; draw(); };
  $('boss').onclick = () => { st.boss = !st.boss; draw(); };

  function draw() {
    chipRow($('stage'), [['All', 'All'], ...F.game.stages.map((s) => [s, s])], 'stage');
    if ($('powerNote')) $('powerNote').hidden = st.mode !== 'power';
    chipRow($('mode'), [['total', 'Total DPS'], ['unit', 'DPS per placement'], ['power', 'Power']], 'mode');
    $('shiny').classList.toggle('on', st.shiny);
    $('boss').hidden = !F.enchant[st.enchant].boss; $('boss').classList.toggle('on', st.boss);
    const pool = F.units.filter((u) => st.stage === 'All' || u.category === st.stage);
    const rows = pool.filter((u) => F.hasStats(u)).map((u) => {
      const s = F.stats(u, null, { enchant: st.enchant, shiny: st.shiny, vsBoss: st.boss });
      return { u, s, v: st.mode === 'power' ? (s.total * s.rng) / 100 : st.mode === 'total' ? s.total : s.dps };
    }).filter((r) => r.v > 0).sort((a, b) => b.v - a.v);
    const max = rows.length ? rows[0].v : 1;
    $('lb').innerHTML = rows.map((r, i) => `<a class="lbrow" ${F.linkAttrs(r.u.id)}>
      <span class="pos">${i + 1}</span>${F.card(r.u, { size: 54, link: false })}
      <div><div class="nm">${F.esc(r.u.name)}</div>
        <div class="row" style="gap:5px;margin-top:3px">${r.s.type ? `<span class="pill type">${F.esc(F.typeLabel(r.u))}</span>` : ''}<span class="pill">×${r.s.placements}</span><span class="pill cost">${F.money(F.placeCost(r.u))}</span></div>
        <div class="bar"><i style="width:${(r.v / max) * 100}%"></i></div></div>
      <div class="val">${F.num(r.v)}<small>${st.mode === 'power' ? 'power (' + F.num(r.s.total) + ' DPS × ' + F.num(r.s.rng, 1) + ' range)' : st.mode === 'total' ? 'total DPS' : 'DPS / unit'}</small></div></a>`).join('')
      || '<div class="panel muted">No units with stats in this group yet.</div>';
    const missing = pool.filter((u) => !F.hasStats(u)).length;
    const boosters = pool.filter((u) => F.hasStats(u) && F.isBooster(u) && !(F.stats(u).dps > 0)).length;
    $('foot').textContent = [missing ? `${missing} unit${missing > 1 ? 's' : ''} don't have stats in the guide yet.` : '',
      boosters ? `${boosters} booster${boosters > 1 ? 's' : ''} with no damage ${boosters > 1 ? 'are' : 'is'} hidden.` : ''].filter(Boolean).join(' ');
  }
  draw();
  F.reportHeight();
})();
