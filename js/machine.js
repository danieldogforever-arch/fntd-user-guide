(async function () {
  const F = await FNTD.load();
  if (F.inFrame) document.body.classList.add('framed');
  const $ = (id) => document.getElementById(id);
  const SPARK = `<svg viewBox="0 0 24 24"><path fill="#e6b8ff" d="M10 2c.6 4.6 2.4 6.4 7 7-4.6.6-6.4 2.4-7 7-.6-4.6-2.4-6.4-7-7 4.6-.6 6.4-2.4 7-7z"/><path fill="#f4dcff" d="M18.5 13c.3 2.2 1.1 3 3.3 3.3-2.2.3-3 1.1-3.3 3.3-.3-2.2-1.1-3-3.3-3.3 2.2-.3 3-1.1 3.3-3.3zM19 2.5c.2 1.4.7 1.9 2.1 2.1-1.4.2-1.9.7-2.1 2.1-.2-1.4-.7-1.9-2.1-2.1 1.4-.2 1.9-.7 2.1-2.1z"/></svg>`;
  const boosters = F.units.filter((u) => F.isBooster(u) && F.hasStats(u));
  const sorted = F.units.slice().sort((a, b) => a.name.localeCompare(b.name));

  /* ---------------- tabs ---------------- */
  document.querySelectorAll('.tab[data-mode]').forEach((b) =>
    b.addEventListener('click', () => {
      document.querySelectorAll('.tab[data-mode]').forEach((x) => x.classList.toggle('on', x === b));
      $('mode-unit').hidden = b.dataset.mode !== 'unit';
      $('mode-team').hidden = b.dataset.mode !== 'team';
      if (b.dataset.mode === 'team') renderTeam();
    })
  );

  /* ---------------- search ---------------- */
  const q = $('q'), sugg = $('sugg');
  let act = 0, results = [];
  function drawSugg() {
    sugg.innerHTML = results.slice(0, 8).map((u, i) => `<div class="sitem ${i === act ? 'act' : ''}" data-id="${u.id}">
      ${F.card(u, { size: 40, link: false })}<span class="nm">${F.esc(u.name)}</span>
      ${u.rarity ? `<span class="pill rar" style="--g:${F.grad(u)}">${u.rarity}</span>` : ''}</div>`).join('');
  }
  q.addEventListener('input', () => {
    results = F.search(q.value); act = 0; drawSugg();
    // spelled right? show it right away
    const exact = F.units.find((u) => u.name.toLowerCase() === q.value.trim().toLowerCase());
    if (exact) show(exact.id);
  });
  q.addEventListener('keydown', (e) => {
    if (!results.length) return;
    if (e.key === 'ArrowDown') { act = Math.min(act + 1, Math.min(results.length, 8) - 1); drawSugg(); e.preventDefault(); }
    if (e.key === 'ArrowUp') { act = Math.max(act - 1, 0); drawSugg(); e.preventDefault(); }
    if (e.key === 'Enter') { pick(results[act].id); }
    if (e.key === 'Escape') { results = []; drawSugg(); }
  });
  sugg.addEventListener('click', (e) => { const it = e.target.closest('.sitem'); if (it) pick(it.dataset.id); });
  document.addEventListener('click', (e) => { if (!e.target.closest('.searchbox')) { results = []; drawSugg(); } });
  function pick(id) { results = []; drawSugg(); q.value = F.byId[id].name; q.blur(); show(id, true); }

  /* ---------------- directory ---------------- */
  const dir = $('dir');
  const filt = { rarity: new Set(), stage: new Set(), type: new Set(), booster: false, slow: false };
  const types = [...new Set(F.units.flatMap((u) => (u.levels || []).map((l) => l.type)).filter(Boolean))];
  $('dirBtn').addEventListener('click', () => { dir.hidden = !dir.hidden; if (!dir.hidden) drawDir(); });
  function chips(group, items) {
    return items.map((x) => `<span class="chip ${filt[group].has(x) ? 'on' : ''}" data-g="${group}" data-v="${x}">${x}</span>`).join('');
  }
  function drawDir() {
    const list = sorted.filter((u) =>
      (!filt.rarity.size || filt.rarity.has(u.rarity)) &&
      (!filt.stage.size || filt.stage.has(u.category)) &&
      (!filt.type.size || filt.type.has(F.typeOf(u))) &&
      (!filt.booster || F.isBooster(u)) &&
      (!filt.slow || !!u.slow));
    list.sort((a, b) => ((F.rarity[b.rarity] || { order: -1 }).order - (F.rarity[a.rarity] || { order: -1 }).order) || a.name.localeCompare(b.name));
    dir.innerHTML = `<div class="row" style="justify-content:space-between"><h2 style="margin:0">Unit Directory</h2>
      <button class="btn" id="dirClose">Close</button></div>
      <div class="filters" style="margin-top:10px">
        <div class="row"><label>Rarity</label>${chips('rarity', F.game.rarities.map((r) => r.id))}</div>
        <div class="row"><label>Stage</label>${chips('stage', F.game.stages)}
          <span class="chip ${filt.booster ? 'on' : ''}" data-g="booster">Booster</span>
          <span class="chip ${filt.slow ? 'on' : ''}" data-g="slow">Slow</span></div>
        ${types.length ? `<div class="row"><label>Type</label>${chips('type', types)}</div>` : ''}
      </div>
      <div class="muted" style="margin-top:8px;font-weight:800">${list.length} unit${list.length === 1 ? '' : 's'}</div>
      <div class="dir-grid">${list.map((u) => F.card(u, { size: 96, name: true })).join('') || '<p class="muted">No units match those filters.</p>'}</div>`;
    $('dirClose').onclick = () => (dir.hidden = true);
  }
  dir.addEventListener('click', (e) => {
    const c = e.target.closest('.chip'); if (!c) return;
    if (c.dataset.g === 'booster' || c.dataset.g === 'slow') filt[c.dataset.g] = !filt[c.dataset.g];
    else { const s = filt[c.dataset.g]; s.has(c.dataset.v) ? s.delete(c.dataset.v) : s.add(c.dataset.v); }
    drawDir();
  });

  /* ---------------- unit view ---------------- */
  const st = { id: null, lv: 0, enchant: 'none', shiny: false, dmgB: 'none', rngB: 'none', customDmg: 1.5, customRng: 1.25, vsBoss: false };
  window.FNTD_MACHINE = { show: (id, scroll) => { document.querySelector('.tab[data-mode=unit]').click(); dir.hidden = true; show(id, scroll); } };

  function boostVal(kind) {
    const sel = kind === 'dmg' ? st.dmgB : st.rngB;
    if (sel === 'none') return 1;
    if (sel === 'custom') return Number(kind === 'dmg' ? st.customDmg : st.customRng) || 1;
    const [id, sh] = sel.split('|');
    const b = F.buffOf(F.byId[id], null, sh === 's');
    return kind === 'dmg' ? b.dmg : b.rng;
  }
  function boostOptions(kind, cur) {
    const opts = [`<option value="none">None</option>`];
    boosters.forEach((u) => {
      ['', 's'].forEach((sh) => {
        const b = F.buffOf(u, null, sh === 's'); const m = kind === 'dmg' ? b.dmg : b.rng;
        if (m === 1) return;
        const v = u.id + '|' + sh;
        opts.push(`<option value="${v}" ${cur === v ? 'selected' : ''}>${F.esc(u.name)}${sh ? ' (Shiny)' : ''} · ${F.num(m, 3)}x</option>`);
      });
    });
    opts.push(`<option value="custom" ${cur === 'custom' ? 'selected' : ''}>Custom…</option>`);
    return opts.join('').replace(`value="${cur}"`, `value="${cur}" selected`);
  }

  function show(id, scroll) {
    const u = F.byId[id]; if (!u) return;
    if (st.id !== id) { st.id = id; st.lv = F.maxLv(u); }
    q.value = u.name;
    history.replaceState(null, '', '#unit=' + id);
    drawUnit();
    if (scroll) $('unit').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function drawUnit() {
    const u = F.byId[st.id]; const el = $('unit');
    const type = F.typeLabel(u, st.lv);
    const badges = [
      u.rarity ? `<span class="pill rar" style="--g:${F.grad(u)}">${u.rarity}</span>` : '',
      type ? `<span class="pill type">${F.esc(type)}</span>` : '',
      u.category ? `<span class="pill">${u.category}</span>` : '',
      F.isBooster(u) ? '<span class="pill boost">Booster</span>' : '',
      u.slow ? '<span class="pill slow">Slow</span>' : '',
      u.stun ? '<span class="pill" style="color:#ffd27a;border-color:rgba(255,210,122,.5)">Stun</span>' : '',
    ].join('');
    const left = `<div><div class="bigcard">${F.card(u, { link: false, size: 300 })}
        <button class="shiny-btn ${st.shiny ? 'on' : ''}" id="shiny" title="Shiny: +${F.game.shinyBonus * 100}% ${F.isBooster(u) ? 'boost' : 'damage'}">${SPARK}</button></div>
      <div class="uname">${F.esc(u.name)}${st.shiny ? ' ✦' : ''}</div><div class="badges">${badges}</div></div>`;

    if (!F.hasStats(u)) {
      el.innerHTML = `<div class="unit-view">${left}<div class="panel"><h2 style="margin-top:0">Stats coming soon</h2>
        <p class="muted">This unit's stats haven't been added to the guide yet.</p></div></div>`;
      $('shiny').onclick = () => { st.shiny = !st.shiny; drawUnit(); };
      return;
    }
    const o = { enchant: st.enchant, shiny: st.shiny, dmgBoost: boostVal('dmg'), rngBoost: boostVal('rng'), vsBoss: st.vsBoss };
    const s = F.stats(u, st.lv, o);
    const ench = F.enchant[st.enchant];
    const cls = (k) => (s.mod[k] ? 'boosted' : '');
    const buff = F.isBooster(u) ? F.buffOf(u, st.lv, st.shiny) : null;

    const support = F.isSupport(u);
    const tiles = support ? `<div class="tiles">
      <div class="tile hi" style="grid-column:span 2"><div class="k">Boost to nearby units</div><div class="v" style="color:#7dffcf">${F.buffText(buff)}</div></div>
      <div class="tile"><div class="k">Placements</div><div class="v">${s.placements}</div></div>
      <div class="tile"><div class="k">Range</div><div class="v ${cls('rng')}">${F.num(s.rng, 1)}</div></div>
      <div class="tile"><div class="k">Cooldown</div><div class="v">${F.cd(u.levels[st.lv].cd)}</div></div>
      <div class="tile"><div class="k">Placement cost</div><div class="v" style="color:#ffe27a">${F.money(F.placeCost(u))}</div></div>
      <div class="tile"><div class="k">Cost to max (1 unit)</div><div class="v" style="color:#ffe27a">${F.money(F.totalCost(u))}</div></div>
      <div class="tile"><div class="k">Cost to max (all)</div><div class="v" style="color:#ffe27a">${F.money(F.totalCost(u) * s.placements)}</div></div>
    </div>` : `<div class="tiles">
      <div class="tile hi"><div class="k">Total DPS (×${s.placements})</div><div class="v ${s.mod.dmg || s.mod.cd ? 'boosted' : ''}">${F.num(s.total)}</div></div>
      <div class="tile"><div class="k">DPS per unit</div><div class="v ${s.mod.dmg || s.mod.cd ? 'boosted' : ''}">${F.num(s.dps)}</div></div>
      <div class="tile"><div class="k">Damage</div><div class="v ${cls('dmg')}">${F.num(s.dmg, 2)}</div></div>
      <div class="tile"><div class="k">Cooldown</div><div class="v ${cls('cd')}">${F.cd(s.cd)}</div></div>
      <div class="tile"><div class="k">Range</div><div class="v ${cls('rng')}">${F.num(s.rng, 1)}</div></div>
      <div class="tile"><div class="k">Placements</div><div class="v">${s.placements}</div></div>
      <div class="tile"><div class="k">Placement DPS (Lv 1, all)</div><div class="v">${F.num(F.stats(u, 0, o).total)}</div></div>
      ${u.stun ? `<div class="tile"><div class="k">Stun</div><div class="v" style="color:#ffd27a">${u.stun.dur}s</div></div>` : ''}
      ${u.slow ? `<div class="tile"><div class="k">Slow</div><div class="v" style="color:#8fd8ff">${F.esc(F.slowText(u))}</div></div>` : ''}
      <div class="tile"><div class="k">Placement cost</div><div class="v" style="color:#ffe27a">${F.money(F.placeCost(u))}</div></div>
      <div class="tile"><div class="k">Cost to max (1 unit)</div><div class="v" style="color:#ffe27a">${F.money(F.totalCost(u))}</div></div>
      <div class="tile"><div class="k">Cost to max (all)</div><div class="v" style="color:#ffe27a">${F.money(F.totalCost(u) * s.placements)}</div></div>
      ${buff ? `<div class="tile" style="grid-column:1/-1;border-color:rgba(125,255,207,.6)"><div class="k">Boost to nearby units</div><div class="v" style="color:#7dffcf">
        ${[buff.dmg !== 1 ? 'Damage ' + F.num(buff.dmg, 3) + 'x' : '', buff.cd !== 1 ? 'Cooldown ' + F.num(buff.cd, 3) + 'x' : '', buff.rng !== 1 ? 'Range ' + F.num(buff.rng, 3) + 'x' : ''].filter(Boolean).join(' · ')}</div></div>` : ''}
    </div>`;

    const lvls = u.levels.map((l, i) => `<span class="chip ${i === st.lv ? 'on' : ''}" data-lv="${i}">Lv ${i + 1}</span>`).join('');
    const opts = `<div class="opts">
      <div class="opt"><label>Level</label><div class="lvls" id="lvls">${lvls}</div></div>
      <div class="opt"><label>Enchant</label><select id="ench">${F.game.enchants.map((e) => `<option value="${e.id}" ${e.id === st.enchant ? 'selected' : ''}>${F.esc(e.name)}</option>`).join('')}</select></div>
      ${support ? '' : `<div class="opt"><label>Damage boost (booster)</label><select id="dmgB">${boostOptions('dmg', st.dmgB)}</select>
        ${st.dmgB === 'custom' ? `<input class="num-in" id="cDmg" type="number" step="0.05" min="1" value="${st.customDmg}" style="margin-top:6px" title="Damage multiplier, like 1.5">` : ''}</div>
      <div class="opt"><label>Range boost (booster)</label><select id="rngB">${boostOptions('rng', st.rngB)}</select>
        ${st.rngB === 'custom' ? `<input class="num-in" id="cRng" type="number" step="0.01" min="1" value="${st.customRng}" style="margin-top:6px" title="Range multiplier, like 1.25">` : ''}</div>`}
      ${ench && ench.boss ? `<div class="opt"><label>Target</label><div class="row"><span class="chip ${!st.vsBoss ? 'on' : ''}" data-boss="0">Normal</span><span class="chip ${st.vsBoss ? 'on' : ''}" data-boss="1">Boss</span></div></div>` : ''}
    </div>`;

    const rows = u.levels.map((l, i) => {
      const x = F.stats(u, i, o);
      return `<tr class="${i === st.lv ? 'sel' : ''}"><td>${i + 1}</td><td>${F.money(l.cost)}</td>
        <td class="${cls('dmg')}">${F.num(x.dmg, 2)}</td><td class="${cls('cd')}">${F.cd(x.cd)}</td><td class="${cls('rng')}">${F.num(x.rng, 1)}</td>
        <td>${F.num(x.dps)}</td><td>${F.num(x.total)}</td><td>${F.esc(F.typeLabel(u, i))}</td></tr>`;
    }).join('');
    const table = support ? `<div class="tscroll"><table class="up"><thead><tr><th>Lv</th><th>Cost</th><th>Boost</th><th>Cooldown</th><th>Range</th><th>Type</th></tr></thead><tbody>
      ${u.levels.map((l, i) => `<tr class="${i === st.lv ? 'sel' : ''}"><td>${i + 1}</td><td>${F.money(l.cost)}</td><td style="color:#7dffcf">${F.buffText(F.buffOf(u, i, st.shiny))}</td><td>${F.cd(l.cd)}</td><td class="${cls('rng')}">${F.num(F.stats(u, i, o).rng, 1)}</td><td>${F.esc(l.type || '')}</td></tr>`).join('')}</tbody></table></div>`
      : `<div class="tscroll"><table class="up"><thead><tr><th>Lv</th><th>Cost</th><th>Damage</th><th>Cooldown</th><th>Range</th><th>DPS / Unit</th><th>Total DPS</th><th>Type</th></tr></thead>
      <tbody>${rows}</tbody></table></div>`;
    const texts = ['passive', 'ability', 'notes'].filter((k) => u[k]).map((k) => `<div class="textbox"><h3>${k === 'passive' && u.passiveName ? 'Passive: ' + F.esc(u.passiveName) : k[0].toUpperCase() + k.slice(1)}</h3>${F.esc(u[k])}</div>`).join('');

    const warn = u.outdated ? `<div class="textbox" style="border-color:rgba(255,200,90,.6)">⚠️ ${F.esc(u.outdated)}</div>` : '';
    el.innerHTML = `<div class="unit-view">${left}<div class="panel">${tiles}${opts}</div></div>${warn}${table}${texts}`;

    $('shiny').onclick = () => { st.shiny = !st.shiny; drawUnit(); };
    $('lvls').onclick = (e) => { const c = e.target.closest('[data-lv]'); if (c) { st.lv = +c.dataset.lv; drawUnit(); } };
    $('ench').onchange = (e) => { st.enchant = e.target.value; if (!F.enchant[st.enchant].boss) st.vsBoss = false; drawUnit(); };
    if ($('dmgB')) $('dmgB').onchange = (e) => { st.dmgB = e.target.value; drawUnit(); };
    if ($('rngB')) $('rngB').onchange = (e) => { st.rngB = e.target.value; drawUnit(); };
    if ($('cDmg')) $('cDmg').onchange = (e) => { st.customDmg = e.target.value; drawUnit(); };
    if ($('cRng')) $('cRng').onchange = (e) => { st.customRng = e.target.value; drawUnit(); };
    el.querySelectorAll('[data-boss]').forEach((c) => (c.onclick = () => { st.vsBoss = c.dataset.boss === '1'; drawUnit(); }));
  }

  /* ---------------- team builder ---------------- */
  let team = [null, null, null, null, null];
  try { const t = JSON.parse(localStorage.getItem('fntd_team') || 'null'); if (Array.isArray(t) && t.length === 5) team = t.map((m) => (m && F.byId[m.id] ? m : null)); } catch (e) {}
  let pickSlot = null;
  const saveTeam = () => { try { localStorage.setItem('fntd_team', JSON.stringify(team)); } catch (e) {} };

  function renderTeam() {
    document.querySelectorAll('#tmode [data-mode]').forEach((c) => c.classList.toggle('on', c.dataset.mode === teamMode));
    $('tmodeHint').textContent = teamMode === 'endless' ? 'A starter or midgame unit can start the run.' : 'Needs a starter unit (under $1,000).';
    const calc = F.teamCalc(team);
    const rowOf = (m) => calc.rows.find((r) => r.m === m);
    $('slots').innerHTML = team.map((m, i) => {
      if (!m) return `<div class="slot"><button class="add" data-add="${i}" title="Add a unit">+</button><span class="muted jua">Slot ${i + 1}</span></div>`;
      const u = F.byId[m.id]; const r = rowOf(m);
      const boostTxt = r && (r.boost.dmg !== 1 || r.boost.cd !== 1)
        ? `<span class="pill boost" title="${[r.boost.from.dmg && 'Damage from ' + r.boost.from.dmg, r.boost.from.cd && 'Speed from ' + r.boost.from.cd].filter(Boolean).join(', ')}">Boosted</span>` : '';
      return `<div class="slot filled"><button class="x" data-rm="${i}" title="Remove">×</button>
        ${F.card(u, { size: 84 })}<div class="ucard-name">${F.esc(u.name)}</div>
        <div class="sdps">${r && r.s ? F.num(r.s.total) + ' DPS' : '<span class="muted">No stats yet</span>'}</div>${boostTxt}
        <select data-ench="${i}">${F.game.enchants.map((e) => `<option value="${e.id}" ${e.id === m.enchant ? 'selected' : ''}>${F.esc(e.name)}</option>`).join('')}</select>
        <label class="mini-shiny"><input type="checkbox" data-sh="${i}" ${m.shiny ? 'checked' : ''}> Shiny</label></div>`;
    }).join('');
    const placed = calc.rows.reduce((a, r) => a + (r.s ? r.s.placements : 0), 0);
    $('ttotal').innerHTML = `<div class="tile hi"><div class="k">Total team DPS</div><div class="v">${F.num(calc.total)}</div></div>
      <div class="tile" title="AOE units counted as hitting ${aoeHits} enemies"><div class="k">Crowd DPS (AOE ×${aoeHits})</div><div class="v">${F.num(crowdOf(calc))}</div></div>
      <div class="tile"><div class="k">Units placed</div><div class="v">${placed}</div></div>
      <div class="tile"><div class="k">Cost to max everything</div><div class="v" style="color:#ffe27a">${F.money(calc.cost)}</div></div>`;
    $('tsugg').innerHTML = suggestions(calc).map((s) => `<div class="sg ${s.k}"><span class="ic">${s.k === 'good' ? '✅' : s.k === 'warn' ? '⚠️' : '💡'}</span><span>${s.t}</span></div>`).join('');
  }

  let aoeHits = 2;
  try { aoeHits = +(localStorage.getItem('fntd_aoe_hits') || 2); } catch (e) {}
  $('aoeHits').value = String(aoeHits);
  $('aoeHits').onchange = (e) => { aoeHits = +e.target.value; try { localStorage.setItem('fntd_aoe_hits', aoeHits); } catch (err) {} renderTeam(); };
  // Crowd DPS: AOE units count as hitting several enemies, so boosts on them are worth more
  const crowdOf = (calc) => calc.rows.reduce((a, r) => a + (r.s ? r.s.total * (isAoe(r.u) ? aoeHits : 1) : 0), 0);
  const totalOf = (t) => crowdOf(F.teamCalc(t));
  // AOE units are kept for crowd control, so we never suggest swapping them out
  const isAoe = (u) => (F.game.aoeTypes || []).map((t) => t.toLowerCase()).includes(F.typeOf(u).toLowerCase()) && !F.isSupport(u);
  // Every team needs a starter: the only starter on a team can only be swapped for another starter
  let teamMode = 'story';
  try { teamMode = localStorage.getItem('fntd_team_mode') || 'story'; } catch (e) {}
  // Story needs a starter; in Endless a midgame unit can open the game too
  const isStarter = (u) => u && (u.category === 'Starter' || (teamMode === 'endless' && u.category === 'Midgame'));
  const earlyWord = () => (teamMode === 'endless' ? 'starter or midgame unit' : 'starter unit');
  $('tmode').addEventListener('click', (e) => {
    const c = e.target.closest('[data-mode]'); if (!c) return;
    teamMode = c.dataset.mode; try { localStorage.setItem('fntd_team_mode', teamMode); } catch (err) {}
    renderTeam();
  });
  const starterCount = (t) => t.filter((m) => m && isStarter(F.byId[m.id])).length;
  const lockedStarter = (t, idx) => t[idx] && isStarter(F.byId[t[idx].id]) && starterCount(t) === 1;
  function bestSwap(t, idx, onlyStarters) {
    const inTeam = new Set(t.filter(Boolean).map((m) => m.id));
    const needStarter = onlyStarters || lockedStarter(t, idx);
    let best = null;
    F.units.forEach((u) => {
      if (!F.hasStats(u) || inTeam.has(u.id)) return;
      if (needStarter && !isStarter(u)) return;
      const t2 = t.slice(); t2[idx] = { id: u.id, enchant: t[idx] ? t[idx].enchant : 'none', shiny: false };
      const v = totalOf(t2);
      if (!best || v > best.v) best = { u, v };
    });
    return best;
  }
  function suggestions(calc) {
    const out = []; const cur = crowdOf(calc); const b = (s) => `<b>${F.esc(s)}</b>`;
    const filled = team.map((m, i) => (m ? i : -1)).filter((i) => i >= 0);
    if (!filled.length) return [{ k: 'info', t: 'Add units to the slots above to see your team DPS and tips.' }];

    team.forEach((m) => { if (m && !F.hasStats(F.byId[m.id])) out.push({ k: 'info', t: `${b(F.byId[m.id].name)} doesn't have stats in the guide yet, so it isn't counted.` }); });

    const empty = team.findIndex((m) => !m);
    const noStarter = starterCount(team) === 0;
    if (empty >= 0) {
      const s = bestSwap(team, empty, noStarter);
      if (s) out.push({ k: noStarter ? 'warn' : 'info', t: noStarter
        ? `Your team has no ${earlyWord()}. Every ${teamMode === 'endless' ? 'Endless' : 'Story'} team needs one to get going. ${b(s.u.name)} is the best one for your empty slot (+${F.num(s.v - cur)} crowd DPS).`
        : `You have an empty slot. ${b(s.u.name)} would add the most: +${F.num(s.v - cur)} crowd DPS.` });
    } else if (noStarter) {
      out.push({ k: 'warn', t: `Your team has no ${earlyWord()}. Every ${teamMode === 'endless' ? 'Endless' : 'Story'} team needs one to get going, so swap one in.` });
    }
    // boosters on the team: worth the slot?
    filled.forEach((i) => {
      const u = F.byId[team[i].id]; if (!F.isBooster(u) || !F.hasStats(u)) return;
      const bb = F.buffOf(u, null, team[i].shiny);
      if (bb.dmg === 1 && bb.cd === 1) { out.push({ k: 'info', t: `${b(u.name)} boosts range (${F.buffText(bb)}), which doesn't change DPS. Keep it if your units need the extra reach.` }); return; }
      const s = bestSwap(team, i); if (!s) return;
      const t0 = team.slice(); t0[i] = null; const gain = cur - totalOf(t0);
      if (s.v > cur) out.push({ k: 'warn', t: `${b(u.name)} isn't worth the slot on this team. Its boost adds +${F.num(gain)} DPS, but ${b(s.u.name)} in that slot would add +${F.num(s.v - totalOf(t0))}.` });
      else out.push({ k: 'good', t: `${b(u.name)} is worth it here. Its boost adds +${F.num(gain)} DPS, more than the best damage unit you could put in that slot (${F.esc(s.u.name)}, +${F.num(s.v - totalOf(t0))}).` });
    });
    // no booster? try each one
    if (!filled.some((i) => F.isBooster(F.byId[team[i].id])) && boosters.length) {
      let best = null;
      boosters.forEach((bu) => team.forEach((m, i) => {
        if (m ? isAoe(F.byId[m.id]) || lockedStarter(team, i) : noStarter) return;
        const t2 = team.slice(); t2[i] = { id: bu.id, enchant: 'none', shiny: false };
        if (team.some((x) => x && x.id === bu.id)) return;
        const v = totalOf(t2); if (!best || v > best.v) best = { bu, i, v };
      }));
      if (best && best.v > cur) out.push({ k: 'info', t: `Try ${b(best.bu.name)} ${team[best.i] ? 'instead of ' + b(F.byId[team[best.i].id].name) : 'in the empty slot'}: +${F.num(best.v - cur)} crowd DPS from its boost.` });
    }
    // weakest damage unit
    const dmgRows = calc.rows.filter((r) => r.s && !F.isBooster(r.u) && !isAoe(r.u));
    if (dmgRows.length && empty < 0) {
      const weak = dmgRows.reduce((a, r) => (r.s.total < a.s.total ? r : a));
      const i = team.indexOf(weak.m); const s = bestSwap(team, i);
      if (s && s.v > cur && !F.isBooster(s.u)) out.push({ k: 'info', t: lockedStarter(team, i)
        ? `${b(weak.u.name)} is your only ${teamMode === 'endless' ? 'early unit' : 'starter'}. If you want a stronger one, ${b(s.u.name)} gives +${F.num(s.v - cur)} crowd DPS.`
        : `${b(weak.u.name)} is your weakest single-target unit. ${b(s.u.name)} in its place gives +${F.num(s.v - cur)} crowd DPS.` });
    }
    // coverage
    const aoe = (F.game.aoeTypes || []).map((t) => t.toLowerCase());
    const dmgTypes = calc.rows.filter((r) => r.s && !F.isSupport(r.u)).map((r) => (r.s.type || '').toLowerCase());
    if (dmgTypes.length >= 2 && !dmgTypes.some((t) => aoe.includes(t)))
      out.push({ k: 'warn', t: 'Your team has no crowd damage. Add an AOE or Explosion unit to handle groups of enemies.' });
    if (dmgTypes.length >= 3 && dmgTypes.every((t) => aoe.includes(t)))
      out.push({ k: 'info', t: 'No single-target units. A strong single-target unit helps a lot against bosses.' });
    if (!out.length) out.push({ k: 'good', t: 'This team looks solid. No better swaps found with the units in the guide.' });
    return out;
  }

  $('slots').addEventListener('click', (e) => {
    const a = e.target.closest('[data-add]'), r = e.target.closest('[data-rm]');
    if (a) { pickSlot = +a.dataset.add; $('picker').hidden = false; $('pq').value = ''; drawPicker(); $('pq').focus(); }
    if (r) { team[+r.dataset.rm] = null; saveTeam(); renderTeam(); }
  });
  $('slots').addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.ench != null) team[+t.dataset.ench].enchant = t.value;
    if (t.dataset.sh != null) team[+t.dataset.sh].shiny = t.checked;
    saveTeam(); renderTeam();
  });
  function drawPicker() {
    const inTeam = new Set(team.filter(Boolean).map((m) => m.id));
    const list = ($('pq').value.trim() ? F.search($('pq').value) : sorted).filter((u) => !inTeam.has(u.id));
    $('pgrid').innerHTML = list.map((u) => `<div data-pick="${u.id}" style="cursor:pointer">${F.card(u, { size: 84, name: true, link: false })}</div>`).join('');
  }
  $('pq').addEventListener('input', drawPicker);
  $('pq').addEventListener('keydown', (e) => { if (e.key === 'Enter') { const f = $('pgrid').querySelector('[data-pick]'); if (f) f.click(); } });
  $('pclose').onclick = () => ($('picker').hidden = true);
  $('pgrid').addEventListener('click', (e) => {
    const p = e.target.closest('[data-pick]'); if (!p || pickSlot == null) return;
    team[pickSlot] = { id: p.dataset.pick, enchant: 'none', shiny: false };
    $('picker').hidden = true; saveTeam(); renderTeam();
  });

  /* ---------------- start ---------------- */
  const open = F.takeOpenRequest();
  if (open && F.byId[open]) show(open);
  else {
    const first = F.units.find((u) => F.hasStats(u)) || F.units[0];
    show(first.id);
  }
  F.reportHeight();
})();
