(async function () {
  const F = await FNTD.load();
  const $ = (id) => document.getElementById(id);
  let lists = F.lists, meta = {};
  F.units.forEach((u) => (meta[u.id] = { rarity: u.rarity, category: u.category, booster: !!u.booster, maxPlacements: u.maxPlacements }));
  try {
    const d = JSON.parse(localStorage.getItem('fntd_editor_draft') || 'null');
    if (d && d.lists) { lists = d.lists; Object.assign(meta, d.meta || {}); toast('Loaded your unsaved draft'); }
  } catch (e) {}
  const save = () => { try { localStorage.setItem('fntd_editor_draft', JSON.stringify({ lists, meta })); } catch (e) {} };
  function toast(t) { const el = $('toast'); el.textContent = t; el.classList.add('on'); setTimeout(() => el.classList.remove('on'), 1600); }

  const views = [
    ...lists.tierlists.map((t) => ({ key: 't:' + t.id, label: t.title, kind: 'tier', d: t })),
    ...lists.charts.map((c) => ({ key: 'c:' + c.id, label: c.title, kind: 'chart', d: c })),
    { key: 'units', label: 'Unit Info', kind: 'units' },
  ];
  let cur = views[0];
  const item = (id) => `<div class="ed-item" data-id="${id}">${F.card(F.byId[id], { size: 64, name: true, link: false })}</div>`;
  const byName = (a, b) => F.byId[a].name.localeCompare(F.byId[b].name);

  function render() {
    $('tabs').innerHTML = views.map((v) => `<button class="tab ${v === cur ? 'on' : ''}" data-k="${v.key}">${F.esc(v.label)}</button>`).join('');
    const d = cur.d;
    if (cur.kind === 'tier') {
      const placed = new Set(Object.values(d.tiers).flat());
      const pool = F.units.map((u) => u.id).filter((id) => !placed.has(id)).sort(byName);
      $('view').innerHTML = metaInputs(d) + F.game.tiers.map((t) => `<div class="tier"><div class="tier-label" style="--tg:linear-gradient(160deg,${t.from},${t.to})"><span>${t.id}</span></div>
        <div class="ed-zone" data-tier="${t.id}">${(d.tiers[t.id] || []).filter((id) => F.byId[id]).map(item).join('')}</div></div>`).join('')
        + `<div class="pool"><h3>Not ranked (${pool.length})</h3><div class="ed-zone" data-tier="">${pool.map(item).join('')}</div></div>`;
    } else if (cur.kind === 'chart') {
      const inChart = new Set(d.units);
      const pool = F.units.map((u) => u.id).filter((id) => !inChart.has(id)).sort(byName);
      $('view').innerHTML = metaInputs(d) + `<div class="panel"><h3 style="margin:0">Ranked (first 8 show on the chart)</h3>
        <div class="ed-zone ranked" data-chart="1">${d.units.filter((id) => F.byId[id]).map(item).join('')}</div></div>
        <div class="pool"><h3>All other units</h3><div class="ed-zone" data-chart="0">${pool.map(item).join('')}</div></div>`;
    } else {
      $('view').innerHTML = `<div class="panel" style="overflow-x:auto"><table class="uinfo"><tr><th></th><th>Unit</th><th>Rarity</th><th>Stage</th><th>Booster</th><th>Max placements</th></tr>
        ${F.units.slice().sort((a, b) => a.name.localeCompare(b.name)).map((u) => { const m = meta[u.id]; return `<tr data-u="${u.id}"><td>${F.card(u, { size: 40, link: false })}</td><td class="jua">${F.esc(u.name)}</td>
          <td><select data-f="rarity"><option value="">?</option>${F.game.rarities.map((r) => `<option ${m.rarity === r.id ? 'selected' : ''}>${r.id}</option>`).join('')}</select></td>
          <td><select data-f="category"><option value="">?</option>${F.game.stages.map((s) => `<option ${m.category === s ? 'selected' : ''}>${s}</option>`).join('')}</select></td>
          <td><input type="checkbox" data-f="booster" ${m.booster ? 'checked' : ''} style="width:auto"></td>
          <td><input type="number" data-f="maxPlacements" min="1" value="${m.maxPlacements || ''}" style="max-width:90px"></td></tr>`; }).join('')}</table></div>`;
    }
    wire();
  }
  function metaInputs(d) {
    return `<div class="meta"><div><label class="jua muted">Title</label><input data-meta="title" value="${F.esc(d.title)}"></div>
      <div><label class="jua muted">Subtitle</label><input data-meta="subtitle" value="${F.esc(d.subtitle || '')}"></div></div>`;
  }
  function collect() {
    const d = cur.d;
    if (cur.kind === 'tier') {
      document.querySelectorAll('[data-tier]').forEach((z) => { if (z.dataset.tier) d.tiers[z.dataset.tier] = [...z.children].map((c) => c.dataset.id); });
    } else if (cur.kind === 'chart') {
      d.units = [...document.querySelector('[data-chart="1"]').children].map((c) => c.dataset.id);
    }
    save();
  }
  function wire() {
    document.querySelectorAll('.ed-zone').forEach((z) => new Sortable(z, {
      group: 'units', animation: 150, delay: 120, delayOnTouchOnly: true, ghostClass: 'sortable-ghost',
      onEnd: () => { collect(); if (cur.kind === 'tier') { const n = document.querySelector('.pool h3'); n.textContent = `Not ranked (${document.querySelector('[data-tier=""]').children.length})`; } },
    }));
    document.querySelectorAll('[data-meta]').forEach((i) => (i.oninput = () => { cur.d[i.dataset.meta] = i.value; save(); }));
    document.querySelectorAll('tr[data-u] [data-f]').forEach((i) => (i.onchange = () => {
      const m = meta[i.closest('tr').dataset.u], f = i.dataset.f;
      m[f] = f === 'booster' ? i.checked : f === 'maxPlacements' ? (i.value ? +i.value : null) : (i.value || null);
      save();
    }));
  }
  $('tabs').onclick = (e) => { const b = e.target.closest('.tab'); if (b) { cur = views.find((v) => v.key === b.dataset.k); render(); } };

  const listsJson = () => JSON.stringify(lists, null, 1);
  const unitsJson = () => JSON.stringify({ units: F.units.map((u) => ({ ...u, ...meta[u.id] })) }, null, 1);
  const download = (name, text) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; a.click(); };
  $('dlLists').onclick = () => download('lists.json', listsJson());
  $('dlUnits').onclick = () => download('units.json', unitsJson());
  $('cpLists').onclick = async () => { try { await navigator.clipboard.writeText(listsJson()); toast('Copied!'); } catch (e) { toast('Copy failed, use Download'); } };
  $('reset').onclick = () => { if (confirm('Throw away your draft and load the live data?')) { localStorage.removeItem('fntd_editor_draft'); location.reload(); } };
  render();
})();
