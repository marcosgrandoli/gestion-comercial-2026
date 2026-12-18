/* Gestión Comercial 2026 — presentación interactiva
   Todo se arma a partir de window.DATA (data.js).
   Cada clic abre un panel de detalle que permite ir "acercándose" nivel por nivel. */
(function () {
  const D = window.DATA;
  const cssv = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const C = { s1: cssv('--s1'), s2: cssv('--s2'), s3: cssv('--s3'), s4: cssv('--s4'), prev: cssv('--prev'), ink: cssv('--ink'), ink2: cssv('--ink-2'), line: cssv('--line-2'), gold: cssv('--gold') };
  const SEGC = [C.s1, C.s2, C.s3, C.s4];

  // ---------- utilidades ----------
  const nf = new Intl.NumberFormat('es-AR');
  const num = v => nf.format(Math.round(v));
  const money = v => D.moneda + ' ' + nf.format(Math.round(v));
  const moneyK = v => v >= 1e6 ? D.moneda + ' ' + (v / 1e6).toFixed(2).replace('.', ',') + ' M' : D.moneda + ' ' + nf.format(Math.round(v / 1000)) + ' k';
  const sum = a => a.reduce((x, y) => x + y, 0);
  const pct = (a, b) => b ? (a - b) / b * 100 : null;
  const pctS = p => (p >= 0 ? '+' : '') + p.toFixed(1).replace('.', ',') + '%';
  const varPlain = (x, y) => { const p = pct(x, y); return p === null ? 'cliente nuevo' : (p >= 0 ? '▲ ' : '▼ ') + pctS(p) + ' vs 2025'; };
  const varTxt = (a, b, suf = ' vs 2025') => { const p = pct(a, b); if (p === null) return '<span class="up">Cliente nuevo</span>'; return `<span class="${p >= 0 ? 'up' : 'down'}">${p >= 0 ? '▲' : '▼'} ${pctS(p)}</span>${suf}`; };
  const MES = D.meses, MESL = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
  const F = D.mesDatosFiables - 1; // índice del primer mes con datos exactos
  const aprox = i => i === 8; // septiembre 2026: falta parte del sistema anterior
  const aprox25 = i => i === 9; // octubre 2025: sin informe, estimado
  const pill = e => `<span class="pill ${/Cerrado|Confirmado|Reservó/.test(e) ? 'p-ok' : /Perdido|No avanzó/.test(e) ? 'p-no' : 'p-mid'}">${e}</span>`;
  const plural = (n, s, p) => n + ' ' + (n === 1 ? s : p);

  const y5 = D.produccion['2025'], y6 = D.produccion['2026'];
  const T = { rn5: sum(y5.rn), rn6: sum(y6.rn) };
  const SEGS = Object.keys(D.segmentosMes['2026']);
  const segTot = (y, s) => sum(D.segmentosMes[y][s]);
  const segTipo = s => /Corp/.test(s) ? 'Corporativo' : /Agenc/.test(s) ? 'Agencia de viaje' : null;
  const cerr = D.grupos.filter(g => g.estado === 'Cerrado');
  const cRN = sum(cerr.map(g => g.rn || 0)), cUSD = sum(cerr.map(g => g.monto || 0)), cPend = cerr.filter(g => g.rn == null).length;
  const gRN = g => g.estado === 'Cerrado' ? (g.rn == null ? 'RN pendientes' : num(g.rn) + ' RN') : '≈ ' + num(g.rn) + ' RN';
  const gUSD = g => g.monto == null ? '—' : 'USD ' + num(g.monto);
  const gTip = `USD ${num(cUSD)} ganados (netos)\n${num(cRN)} room nights${cPend ? `\n${plural(cPend, 'grupo todavía sin datos cargados', 'grupos todavía sin datos cargados')}` : ''}`;
  const sitesOk = D.sites.filter(s => s.resultado === 'Reservó');
  const activas = D.cuentas.filter(c => c.rn2026 > 0);
  const nuevos = D.cuentas.filter(c => c.nuevo).sort((a, b) => b.rn2026 - a.rn2026);
  const esDe = (c, n) => c.nombre === n || (c.aka || []).includes(n);
  const cuentaPor = n => D.cuentas.find(c => esDe(c, n));
  const hasSites = D.sites.length > 0;
  const METRIC = {
    rn: { name: 'Room nights', a: y5.rn, b: y6.rn, f: num, tot: [T.rn5, T.rn6] }
  };

  // ---------- registro de clics (data-nav) ----------
  const NAV = new Map(); let navId = 0;
  const nav = fn => { const id = 'n' + (++navId); NAV.set(id, fn); return id; };
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-nav]'); if (!t) return;
    const fn = NAV.get(t.dataset.nav); if (!fn) return;
    t.closest('.sheet') ? Drill.push(fn) : Drill.open(fn);
  });
  const row = (label, value, fn, sub = '', vsub = '') =>
    `<button class="drow" ${fn ? `data-nav="${nav(fn)}"` : ''}><span class="l">${label}${sub ? `<small>${sub}</small>` : ''}</span><span class="v">${value}${vsub ? `<small>${vsub}</small>` : ''}</span><span class="chev">${fn ? '›' : ''}</span></button>`;
  const stats = items => `<div class="stats">${items.map(([l, v, d]) => `<div class="stat"><div class="s-l">${l}</div><div class="s-v">${v}</div>${d ? `<div class="s-d">${d}</div>` : ''}</div>`).join('')}</div>`;
  const sec = (title, inner, aside = '') => `<div class="v-sec"><h4>${title}<span>${aside}</span></h4>${inner}</div>`;

  // ---------- gráficos ----------
  Chart.defaults.font.family = cssv('--font');
  Chart.defaults.font.size = 14;
  Chart.defaults.color = C.ink2;
  Chart.defaults.maintainAspectRatio = false;
  if (Chart.defaults.transitions) Chart.defaults.transitions.resize = { animation: { duration: 0 } };
  Chart.defaults.plugins.legend.display = false;
  Object.assign(Chart.defaults.plugins.tooltip, { backgroundColor: 'rgba(29,29,31,.92)', titleFont: { size: 13, weight: '600' }, padding: 12, cornerRadius: 10, displayColors: true, boxPadding: 4 });
  const hatchCache = {};
  const hatchOf = col => hatchCache[col] || (hatchCache[col] = (() => { const c = document.createElement('canvas'); c.width = c.height = 8; const x = c.getContext('2d'); x.fillStyle = col; x.globalAlpha = .18; x.fillRect(0, 0, 8, 8); x.globalAlpha = 1; x.strokeStyle = col; x.lineWidth = 2.2; x.beginPath(); x.moveTo(-2, 10); x.lineTo(10, -2); x.moveTo(-2, 2); x.lineTo(2, -2); x.moveTo(6, 10); x.lineTo(10, 6); x.stroke(); return x.createPattern(c, 'repeat'); })());
  const hatch = hatchOf(C.s1);
  const scales = (fmt = num, horiz = false, stacked = false) => {
    const val = { stacked, grid: { color: C.line }, border: { display: false }, ticks: { callback: v => fmt(v), maxTicksLimit: 6 } };
    const cat = { stacked, grid: { display: false }, border: { color: cssv('--line') } };
    return horiz ? { x: val, y: cat } : { x: cat, y: val };
  };
  const vbar = { borderRadius: 6, borderSkipped: 'start', maxBarThickness: 26, categoryPercentage: .7, barPercentage: .85 };
  const hbar = { ...vbar, maxBarThickness: 16 };
  const hover = (e, els) => { e.native.target.style.cursor = els.length ? 'pointer' : 'default'; };
  // corrige la posición del mouse cuando la pantalla está ajustada con zoom
  if (Chart.register) Chart.register({ id: 'zfix', beforeEvent(chart, args) {
    const e = args.event, n = e && e.native;
    if (!n || n.clientX == null) return;
    const r = chart.canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    e.x = (n.clientX - r.left) / r.width * chart.width;
    e.y = (n.clientY - r.top) / r.height * chart.height;
    args.inChartArea = chart.isPointInArea(e);
  } });
  function mkChart(canvas, type, data, opts, onPick) {
    const ax = (opts && opts.indexAxis === 'y') ? 'y' : 'x';
    const ch = new Chart(canvas, { type, data, options: { ...opts, interaction: { mode: type === 'doughnut' ? 'nearest' : 'index', axis: ax, intersect: type === 'doughnut' }, onHover: hover, onClick: (e) => {
      const els = ch.getElementsAtEventForMode(e, 'nearest', { axis: ax, intersect: type === 'doughnut' }, true);
      if (els.length && onPick) { const fn = onPick(els[0].index, els[0].datasetIndex); if (fn) (canvas.closest('.sheet') ? Drill.push : Drill.open)(fn); } } } });
    return ch;
  }
  const c26 = idxs => idxs.map(i => aprox(i) ? hatch : C.s1);

  // ======================================================
  //  PANEL DE DETALLE (zoom por niveles + migas de pan)
  // ======================================================
  const Drill = (() => {
    const sheet = document.getElementById('sheet'), body = document.getElementById('sheet-body'), crumbs = document.getElementById('crumbs'), bd = document.getElementById('backdrop'), back = document.getElementById('sheet-back');
    let stack = [], charts = [];
    function render(dir = 'in') {
      charts.forEach(c => c.destroy()); charts = [];
      const v = stack[stack.length - 1]();
      body.innerHTML = `<div class="view ${dir === 'back' ? 'back' : ''}"><div class="eyebrow">${v.kicker}</div><h2 class="v-title">${v.title}</h2>${v.sub ? `<p class="v-sub">${v.sub}</p>` : ''}${v.html}</div>`;
      body.scrollTop = 0;
      if (v.mount) charts = [].concat(v.mount(body) || []);
      crumbs.innerHTML = stack.map((f, i) => i === stack.length - 1 ? `<span class="cur">${f.crumb}</span>` : `<button data-i="${i}">${f.crumb}</button><span class="sep">›</span>`).join('');
      crumbs.querySelectorAll('button').forEach(b => b.onclick = () => { stack = stack.slice(0, +b.dataset.i + 1); render('back'); });
      back.disabled = stack.length < 2;
    }
    const api = {
      open(fn) { stack = [fn]; sheet.classList.add('open'); bd.classList.add('open'); render(); },
      push(fn) { stack.push(fn); render(); },
      pop() { if (stack.length > 1) { stack.pop(); render('back'); } },
      close() { sheet.classList.remove('open'); bd.classList.remove('open'); setTimeout(() => { if (!sheet.classList.contains('open')) { charts.forEach(c => c.destroy()); charts = []; } }, 500); },
      get isOpen() { return sheet.classList.contains('open'); }
    };
    back.onclick = api.pop; bd.onclick = api.close; document.getElementById('sheet-close').onclick = api.close;
    return api;
  })();
  // Un "view" es una función con .crumb que devuelve {kicker,title,sub,html,mount}
  const view = (crumb, build) => { build.crumb = crumb; return build; };

  // ---------- vistas ----------
  const vYear = m => view(METRIC[m].name, () => {
    const M = METRIC[m], f = M.ff || M.f;
    return {
      kicker: 'Producción 2026', title: M.name,
      sub: 'Mes a mes contra 2025. Las barras rayadas son meses con datos incompletos o estimados (septiembre 2026 y octubre 2025). Elegí un mes para acercarte.',
      html: stats([['2026', f(M.tot[1])], ['2025', f(M.tot[0])], ['Variación', varTxt(M.tot[1], M.tot[0], '')]]) +
        `<div class="v-chart"><canvas></canvas></div>` +
        sec('Meses', `<div class="drows">${MES.map((_, i) => row(MESL[i], M.f(M.b[i]), vMonth(i), aprox(i) ? 'Dato incompleto' : 'Dato exacto', varTxt(M.b[i], M.a[i], ''))).join('')}</div>`),
      mount: n => mkChart(n.querySelector('canvas'), 'bar', { labels: MES, datasets: [{ label: '2025', data: M.a, backgroundColor: MES.map((_, i) => aprox25(i) ? hatchOf(C.prev) : C.prev), ...vbar }, { label: '2026', data: M.b, backgroundColor: c26(MES.map((_, i) => i)), ...vbar }] },
        { scales: scales(M.f), plugins: { tooltip: { callbacks: { label: c => ` ${c.dataset.label}: ${M.f(c.raw)}` } } } }, (i, d) => vMonth(i, d === 0 ? 2025 : 2026))
    };
  });

  const vMonth = (i, yr = 2026) => view(MESL[i] + (yr === 2025 ? ' 2025' : ''), () => {
    const y = String(yr), cur = yr === 2025 ? y5 : y6, oth = yr === 2025 ? y6 : y5, k = yr === 2025 ? 'mes2025' : 'mes2026';
    const segRows = SEGS.map((s, q) => row(`<span class="dot" style="background:${SEGC[q]}"></span>${s}`, num(D.segmentosMes[y][s][i]) + ' RN', vSegment(s), '', `${num(D.segmentosMes[yr === 2025 ? '2026' : '2025'][s][i])} en ${yr === 2025 ? 2026 : 2025}`)).join('');
    const act = D.cuentas.filter(c => c[k] && c[k][i] > 0), top = act.slice().sort((p, q) => q[k][i] - p[k][i]).slice(0, 5);
    const gs = yr === 2025 ? [] : D.grupos.filter(g => g.mes === i + 1), ss = yr === 2025 ? [] : D.sites.filter(s => s.mes === i + 1);
    return {
      kicker: yr === 2025 ? `Producción 2025 · ${i === 9 ? 'dato estimado' : 'dato del año anterior'}` : `Producción · ${aprox(i) ? 'dato incompleto' : 'dato exacto'}`, title: `${MESL[i]} <em>${yr}</em>`,
      html: stats([['Room nights', num(cur.rn[i]), yr === 2025 ? '' : varTxt(y6.rn[i], y5.rn[i])], ['Clientes con producción', act.length]].concat(yr === 2025 ? [[`${MESL[i]} 2026`, num(oth.rn[i]), varTxt(y6.rn[i], y5.rn[i])]] : [])) +
        `<div class="v-chart" style="height:200px"><canvas></canvas></div>` +
        sec('Por segmento', `<div class="drows">${segRows}</div>`) +
        sec('Clientes que más produjeron', `<div class="drows">${top.map(c => row(c.nombre, num(c[k][i]) + ' RN', vAccount(c), c.tipo)).join('')}</div>`) +
        (yr === 2025 ? '' : sec('Grupos del mes', gs.length ? `<div class="drows">${gs.map(g => row(g.nombre, pill(g.estado), vGroup(g), `${g.tipo} · ${g.cliente}`)).join('')}</div>` : '<p class="empty">Sin grupos este mes.</p>', plural(gs.length, 'grupo', 'grupos'))) +
        (!hasSites || yr === 2025 ? '' : sec('Site inspections del mes', ss.length ? `<div class="drows">${ss.map(s => row(s.cliente, pill(s.resultado), vSite(s), s.motivo)).join('')}</div>` : '<p class="empty">Sin site inspections este mes.</p>', plural(ss.length, 'visita', 'visitas'))),
      mount: n => mkChart(n.querySelector('canvas'), 'bar', { labels: SEGS, datasets: [{ label: '2025', data: SEGS.map(s => D.segmentosMes['2025'][s][i]), backgroundColor: C.prev, ...hbar }, { label: '2026', data: SEGS.map(s => D.segmentosMes['2026'][s][i]), backgroundColor: SEGC, ...hbar }] },
        { indexAxis: 'y', scales: scales(num, true), plugins: { tooltip: { callbacks: { label: c => ` ${c.dataset.label}: ${num(c.raw)} RN` } } } }, q => vSegment(SEGS[q]))
    };
  });

  const vSegment = s => view(s, () => {
    const k = SEGS.indexOf(s), sin25 = /Grupo/.test(s), a = sin25 ? MES.map(() => 0) : D.segmentosMes['2025'][s], b = D.segmentosMes['2026'][s], tipo = segTipo(s);
    const t6 = sum(b), t5 = sum(a), all6 = sum(SEGS.map(x => segTot('2026', x)));
    let extra = '';
    if (tipo) { const cs = D.cuentas.filter(c => c.tipo === tipo && c.rn2026 > 0).sort((x, y) => y.rn2026 - x.rn2026); extra = sec('Clientes', `<div class="drows">${cs.map(c => row(c.nombre + (c.nuevo ? ' <span class="pill p-mid">Nueva</span>' : ''), num(c.rn2026) + ' RN', vAccount(c), '', c.rn2025 ? varTxt(c.rn2026, c.rn2025, '') : '')).join('')}</div>`, plural(cs.length, 'cuenta', 'cuentas')); }
    else if (/Grupo/.test(s)) extra = sec('Grupos cerrados', `<div class="drows">${cerr.map(g => row(g.nombre, gRN(g), vGroup(g), `${MESL[g.mes - 1]} · ${g.tipo}`, gUSD(g))).join('')}</div>`);
    else extra = sec('Detalle', '<p class="empty">Reservas directas y de OTAs: no se asignan a un cliente comercial.</p>');
    return {
      kicker: 'Segmento', title: s,
      html: stats([['Room nights 2026', num(t6), sin25 ? '' : varTxt(t6, t5)], ['Participación', (t6 / all6 * 100).toFixed(1).replace('.', ',') + '%', 'del total del hotel']].concat(sin25 ? [] : [['2025', num(t5)]])) +
        `<div class="v-chart"><canvas></canvas></div>` + extra,
      mount: n => mkChart(n.querySelector('canvas'), 'bar', { labels: MES, datasets: [...(sin25 ? [] : [{ label: '2025', data: a, backgroundColor: MES.map((_, i) => aprox25(i) ? hatchOf(C.prev) : C.prev), ...vbar }]), { label: '2026', data: b, backgroundColor: MES.map((_, i) => aprox(i) ? hatchOf(SEGC[k]) : SEGC[k]), ...vbar }] },
        { scales: scales(), plugins: { tooltip: { callbacks: { label: c => ` ${c.dataset.label}: ${num(c.raw)} RN` } } } }, (i, d) => vMonth(i, !sin25 && d === 0 ? 2025 : 2026))
    };
  });

  const vAccounts = tipo => view(tipo === 'Corporativo' ? 'Empresas' : tipo === 'Todos' ? 'Clientes activos' : tipo ? 'Agencias' : 'Clientes nuevos', () => {
    const rowsOf = cs => `<div class="drows">${cs.map((c, i) => row(`<span style="color:var(--ink-3);margin-right:12px;font-variant-numeric:tabular-nums;font-size:13px">${String(i + 1).padStart(2, '0')}</span>${c.nombre}`, num(c.rn2026) + ' RN', vAccount(c), c.nuevo ? `Nueva · desde ${fdesde(c.desde)}` : c.tipo, c.rn2025 ? varTxt(c.rn2026, c.rn2025, '') : '')).join('')}</div>`;
    const byRn = l => l.slice().sort((a, b) => b.rn2026 - a.rn2026);
    if (tipo === 'Todos') {
      const emp = byRn(D.cuentas.filter(c => c.tipo === 'Corporativo' && c.rn2026 > 0)), ag = byRn(D.cuentas.filter(c => c.tipo !== 'Corporativo' && c.rn2026 > 0));
      return {
        kicker: 'Cartera', title: 'Clientes activos 2026',
        html: stats([['Empresas', emp.length], ['Agencias de viaje', ag.length], ['Room nights 2026', num(sum(emp.concat(ag).map(c => c.rn2026)))]]) +
          sec(`Empresas · ${emp.length}`, rowsOf(emp), `${num(sum(emp.map(c => c.rn2026)))} RN`) + sec(`Agencias de viaje · ${ag.length}`, rowsOf(ag), `${num(sum(ag.map(c => c.rn2026)))} RN`)
      };
    }
    const cs = (tipo ? D.cuentas.filter(c => c.tipo === tipo && c.rn2026 > 0) : nuevos).slice().sort((a, b) => b.rn2026 - a.rn2026);
    return {
      kicker: tipo ? 'Cartera' : 'Crecimiento de cartera', title: tipo === 'Corporativo' ? 'Todas las empresas' : tipo ? 'Todas las agencias' : 'Clientes nuevos 2026',
      html: stats([['Clientes', cs.length], ['Room nights 2026', num(sum(cs.map(c => c.rn2026)))]]) + rowsOf(cs)
    };
  });

  const vAccount = c => view(c.nombre, () => {
    const gs = D.grupos.filter(g => esDe(c, g.cliente)), ss = D.sites.filter(s => esDe(c, s.cliente));
    const rank = D.cuentas.filter(x => x.tipo === c.tipo).sort((a, b) => b.rn2026 - a.rn2026).indexOf(c) + 1;
    return {
      kicker: c.tipo + (c.nuevo ? ' · cliente nuevo' : ''), title: c.nombre,
      sub: c.nuevo ? `Empezó a reservar en ${fdesde(c.desde)}.` : `Puesto #${rank} entre los clientes de su segmento.`,
      html: stats([['Room nights 2026', num(c.rn2026), c.rn2025 ? varTxt(c.rn2026, c.rn2025) : (c.nuevo ? 'Cliente nuevo' : 'Sin producción en 2025')]]) +
        `<div class="v-chart"><canvas></canvas></div>` +
        sec('Grupos de este cliente', gs.length ? `<div class="drows">${gs.map(g => row(g.nombre, pill(g.estado), vGroup(g), `${MESL[g.mes - 1]} · ${g.tipo} · ${gRN(g)}`)).join('')}</div>` : '<p class="empty">Sin grupos cotizados.</p>') +
        (!hasSites ? '' : sec('Site inspections', ss.length ? `<div class="drows">${ss.map(s => row(MESL[s.mes - 1], pill(s.resultado), vSite(s), s.motivo)).join('')}</div>` : '<p class="empty">Sin visitas registradas.</p>')),
      mount: n => mkChart(n.querySelector('canvas'), 'bar', { labels: MES, datasets: [...(c.mes2025 ? [{ label: '2025', data: c.mes2025, backgroundColor: MES.map((_, i) => aprox25(i) ? hatchOf(C.prev) : C.prev), ...vbar }] : []), { label: '2026', data: c.mes2026, backgroundColor: c26(MES.map((_, i) => i)), ...vbar }] },
        { scales: scales(), plugins: { tooltip: { callbacks: { label: x => ` ${x.dataset.label}: ${num(x.raw)} RN` } } } }, (i, d) => vMonth(i, c.mes2025 && d === 0 ? 2025 : 2026))
    };
  });

  const vGroups = (filt = {}) => view(filt.tipo || (filt.estado === 'Perdido' ? 'No se concretaron' : filt.estado ? filt.estado + 's' : 'Grupos'), () => {
    const gs = D.grupos.filter(g => (!filt.tipo || g.tipo === filt.tipo) && (!filt.estado || g.estado === filt.estado));
    const ok = gs.filter(g => g.estado === 'Cerrado');
    return {
      kicker: 'Grupos 2026', title: filt.tipo ? (filt.tipo === 'Corporativo' ? 'Grupos de empresas' : 'Grupos de agencias') : filt.estado === 'Perdido' ? 'Grupos que no se concretaron' : filt.estado === 'Cerrado' ? 'Grupos cerrados' : 'Todos los grupos',
      html: stats([['Cotizados', gs.length], ['Cerrados', ok.length, gs.length ? Math.round(ok.length / gs.length * 100) + '% de conversión' : ''], ['Room nights', num(sum(ok.map(g => g.rn || 0)))], ['Monto ganado', 'USD ' + num(sum(ok.map(g => g.monto || 0))), 'netos']]) +
        (ok.length ? sec(`Cerrados · ${ok.length}`, `<div class="drows">${ok.slice().sort((x, y) => (y.monto || 0) - (x.monto || 0)).map(g => row(g.nombre, pill(g.estado), vGroup(g), `${MESL[g.mes - 1]} · ${g.tipo} · ${g.cliente}`, gRN(g) + ' · ' + gUSD(g))).join('')}</div>`) : '') +
        (gs.length > ok.length ? sec(`No se concretaron · ${gs.length - ok.length}`, `<div class="drows">${gs.filter(g => g.estado !== 'Cerrado').map(g => row(g.nombre, pill(g.estado), vGroup(g), `${MESL[g.mes - 1]} · ${g.tipo} · ${g.cliente}`, gRN(g))).join('')}</div>`) : '')
    };
  });

  const vGroup = g => view(g.nombre, () => {
    const c = cuentaPor(g.cliente);
    return {
      kicker: 'Grupo · ' + g.tipo, title: g.nombre, sub: pill(g.estado),
      html: stats(g.estado === 'Cerrado' ? [['Room nights', g.rn == null ? 'Pendiente' : num(g.rn)], ['Monto ganado', g.monto == null ? 'Pendiente' : 'USD ' + num(g.monto), 'netos']] : [['Habitaciones cotizadas', g.habitaciones], ['Noches', g.noches], ['Room nights estimados', num(g.rn)]]) +
        sec('Más información', `<div class="drows">${row('Cliente', g.cliente, c ? vAccount(c) : null, c ? c.tipo : '')}${row('Mes de estadía', MESL[g.mes - 1], vMonth(g.mes - 1))}${row('Ver otros grupos tipo ' + g.tipo.toLowerCase(), '', vGroups({ tipo: g.tipo }))}</div>`)
    };
  });

  const vSites = (filt = {}) => view(filt.mes ? 'Sites de ' + MESL[filt.mes - 1] : filt.resultado || 'Site inspections', () => {
    const ss = D.sites.filter(s => (!filt.mes || s.mes === filt.mes) && (!filt.resultado || s.resultado === filt.resultado));
    const ok = ss.filter(s => s.resultado === 'Reservó').length;
    return {
      kicker: 'Site inspections', title: filt.mes ? MESL[filt.mes - 1] : filt.resultado || 'Todas las visitas',
      html: stats([['Visitas', ss.length], ['Terminaron en reserva', ok], ['Conversión', ss.length ? Math.round(ok / ss.length * 100) + '%' : '—']]) +
        `<div class="drows">${ss.map(s => row(s.cliente, pill(s.resultado), vSite(s), `${MESL[s.mes - 1]} · ${s.motivo}`)).join('')}</div>`
    };
  });

  const vSite = s => view('Visita ' + s.cliente, () => {
    const c = cuentaPor(s.cliente);
    return {
      kicker: 'Site inspection · ' + MESL[s.mes - 1], title: s.cliente, sub: pill(s.resultado),
      html: sec('Detalle', `<div class="drows">${row('Mercado y perfil', s.motivo, null)}${row('Tipo de cliente', s.tipo, null)}${row('Cliente', c ? num(c.rn2026) + ' RN en 2026' : '—', c ? vAccount(c) : null, 'Ver producción de la cuenta')}${row('Mes', MESL[s.mes - 1], vMonth(s.mes - 1))}${row('Otras visitas con resultado “' + s.resultado + '”', '', vSites({ resultado: s.resultado }))}</div>`)
    };
  });

  const vPipe = p => view(p.nombre, () => ({
    kicker: 'Para 2027 · ' + p.mes, title: p.nombre, sub: pill(p.estado) + ' <span style="color:var(--ink-2)">Todavía no está confirmado.</span>',
    html: '<p class="empty">Todavía no está confirmado. Cuando el cliente confirme, pasa a ser un grupo cerrado.</p>'
  }));

  // ======================================================
  //  SLIDES
  // ======================================================
  const S = [];
  const P1 = 'Reportes de reservas detalladas del sistema anterior (2025 y enero a agosto 2026), reporte de producción 2025 y reporte Producción por canal de Cloudbeds (septiembre a diciembre 2026). Solo empresas y agencias de viaje, sin OTAs ni reservas online.';
  const FUENTES = {
    resumen: P1, produccion: P1, segmentos: P1, corporativo: P1, agencias: P1,
    grupos: 'Planilla de cotizaciones de grupos 2026 (reservas confirmadas). Montos netos en USD.',
    sites: 'Planilla de site inspections 2026. El resultado de cada visita se definió comparando con la producción y los grupos cerrados.',
    embudo: 'Base de datos de clientes (Relevo 2026 y Relevo 2024-2025), reportes de producción 2022 a 2025, planilla de site inspections y producción 2026.',
    rubros: 'Base de datos de clientes (relevo 2026), datos públicos de cada empresa y producción 2026. La clasificación por rubro es nuestra; los clientes sin rubro claro figuran como "A confirmar". 2025 incluye octubre estimado.',
    nuevos: 'Producción 2026 comparada con los reportes de producción de 2022 a 2025 y la base de datos de clientes.',
    pipeline: 'Producción y clientes 2025 y 2026 de este informe y planilla de cotizaciones de grupos 2026 (incluye los grupos tentativos para 2027). Las metas son propuestas.'
  };
  const slide = (id, label, cls, html, init) => S.push({ id, label, cls, html: FUENTES[id] ? html + `<p class="src">Fuente: ${FUENTES[id]}</p>` : html, init, done: false });
  const head = (n, eyebrow, title, lead) => `<div class="reveal">${eyebrow ? `<div class="eyebrow">${eyebrow}</div>` : ''}<h2 class="title">${title}</h2>${lead ? `<p class="lead">${lead}</p>` : ''}</div>`;
  const legend26 = (extra = '') => `<div class="legend"><span><i class="sw" style="background:${C.prev}"></i>2025</span><span><i class="sw" style="background:${C.s1}"></i>2026</span><span><i class="sw hatch"></i>Incompleto o estimado</span>${extra}</div>`;

  slide('portada', 'Portada', D.fotoPortada ? 'cover has-foto' : 'cover', (D.fotoPortada ? `<div class="cover-photo" style="background-image:url('${D.fotoPortada}')"></div>` : '') + `
    <div class="cv cv-b"><div class="reveal eyebrow">${D.hotel}</div>
    <h1 class="reveal">Informe Anual Comercial</h1></div>
    <div class="reveal meta"><div><b>Período</b>${D.periodo}</div><div><b>Áreas</b>Corporativo · Agencias · Grupos</div></div>`);

  const tp = t => String(t).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  const kpi = (label, value, delta, fn, tip) => `<button class="kpi" data-nav="${nav(fn)}" data-tip="${tp(tip)}"><div class="k-l">${label}</div><div class="k-v">${value}</div><div class="k-d">${delta}</div></button>`;
  const nEmp = activas.filter(c => c.tipo === 'Corporativo').length, nAg = activas.length - nEmp;
  const rnAg = segTot('2026', 'Agencias de viaje'), rnEm = segTot('2026', 'Corporativo');
  const mxm = Math.max(...y6.rn, 1);
  const spark = `<div class="spark" aria-hidden="true">${y6.rn.map(v => `<i style="height:${Math.max(3, v / mxm * 100).toFixed(1)}%"></i>`).join('')}</div>`;
  const mini = (label, value, sub, fn, tip) => `<button class="mini" data-nav="${nav(fn)}" data-tip="${tp(tip)}"><span class="m-l">${label}</span><span class="m-v">${value}</span><span class="m-s">${sub}</span></button>`;
  slide('resumen', 'El año en números', '', head(1, 'Gestión comercial', 'El año 2026 en números') + `
    <div class="hero2 reveal">
      <button class="h2-big" data-nav="${nav(vYear('rn'))}" data-tip="${tp(`Empresas: ${num(rnEm)} RN (${varPlain(rnEm, segTot('2025', 'Corporativo'))})\nAgencias de viaje: ${num(rnAg)} RN\nTotal 2025: ${num(T.rn5)} RN`)}">
        <span class="h2-l">Room nights</span>
        <span class="h2-n" data-count="${T.rn6}">${num(T.rn6)}</span>
        <span class="h2-d"><b>${varPlain(T.rn6, T.rn5)}</b><em>${num(T.rn5)} el año pasado</em></span>
        ${spark}
        <span class="h2-m"><i>Ene</i><i>Dic</i></span>
      </button>
      <div class="h2-side">
        ${mini('Clientes activos', `<span data-count="${activas.length}">${activas.length}</span>`, `${nEmp} empresas · ${nAg} agencias`, vAccounts('Todos'), `${nEmp} empresas\n${nAg} agencias de viaje`)}
        ${mini('Grupos cerrados', `<span data-count="${cerr.length}">${cerr.length}</span>`, `de ${D.grupos.length} cotizados · ≈ USD ${num(Math.round(cUSD / 1000) * 1000)} netos`, vGroups(), gTip)}
        ${mini('Clientes nuevos', `<span data-count="${nuevos.length}">${nuevos.length}</span>`, `${nuevos.filter(c => c.tipo === 'Corporativo').length} empresas · ${nuevos.filter(c => c.tipo !== 'Corporativo').length} agencias`, vAccounts(null), `${num(sum(nuevos.map(c => c.rn2026)))} room nights generados`)}
      </div>
    </div>`, animateCounts);

  slide('produccion', 'Producción', '', head(3, 'Producción', '2026 frente a 2025, <em>mes a mes</em>') + `
    <div class="prod-sum reveal"><div><span>2026</span><b>${num(sum(y6.rn))}</b><small>room nights</small></div><div><span>2025</span><b>${num(sum(y5.rn))}</b><small>room nights</small></div><div class="ps-v">${varTxt(sum(y6.rn), sum(y5.rn), '')}</div></div>
    <div class="panel grow reveal" style="display:flex;flex-direction:column">
      <div class="panel-h"><span class="panel-t">Room nights por mes</span>${legend26()}</div>
      <div class="chart-wrap" style="flex:1"><canvas id="ch-prod"></canvas></div>
      <p class="hint" style="margin-top:10px">Diciembre 2026 incluye datos hasta el 17 de diciembre.</p>
    </div>`, initProduccion);

  slide('segmentos', 'Mix de negocio', '', head(4, '', '¿De dónde vienen <em>las reservas</em>?') + `
    <div class="cols grow reveal" style="grid-template-columns:1.6fr 1fr">
      <div class="panel" style="display:flex;flex-direction:column"><div class="panel-h"><span class="panel-t" id="seg-title">Room nights por segmento</span><div class="seg-tog" id="seg-tog"><button class="on" data-v="tot">Total del año</button><button data-v="mes">Mes a mes</button></div></div>
        <div class="legend" id="seg-leg" style="margin-bottom:6px"><span><i class="sw" style="background:${C.prev}"></i>2025</span><span><i class="sw" style="background:${C.ink}"></i>2026</span></div>
        <div class="chart-wrap" id="wrap-tot" style="flex:1"><canvas id="ch-seg"></canvas></div><div class="chart-wrap" id="wrap-mes" style="flex:1;display:none"><canvas id="ch-segm"></canvas></div></div>
      <div class="panel" style="display:flex;flex-direction:column"><div class="panel-h"><span class="panel-t">Participación 2026</span></div><div class="seg-cards" id="seg-rows"></div></div>
    </div>`, initSegmentos);

  const topSlide = (id, label, tipo, n, eyebrow, title) => slide(id, label, '', head(n, eyebrow, title, `<span id="${id}-lead"></span>`) + `
    <div class="panel grow reveal" style="display:flex;flex-direction:column">
      <div class="panel-h"><span class="panel-t">Top 5 · room nights</span><div class="legend"><span><i class="sw" style="background:${C.prev}"></i>2025</span><span><i class="sw" style="background:${C.s1}"></i>2026</span><button class="nav-btn" style="padding:0" data-nav="${nav(vAccounts(tipo))}">Ver todas ›</button></div></div>
      <div class="chart-wrap" style="flex:1"><canvas id="ch-${id}"></canvas></div>
    </div>`, () => initTop(id, tipo));
  topSlide('corporativo', 'Corporativo', 'Corporativo', 5, 'Clientes corporativos', 'Las empresas que <em>más nos eligieron</em>');

  topSlide('agencias', 'Agencias de viaje', 'Agencia de viaje', 6, 'Agencias de viaje', 'Las agencias que <em>más nos eligieron</em>');
  // ---------- Rubros de los clientes corporativos ----------
  const RB = (() => {
    const emp = D.cuentas.filter(c => c.tipo === 'Corporativo' && c.rn2026 > 0 && c.rubro);
    const tot = sum(emp.map(c => c.rn2026)), by = {};
    emp.forEach(c => (by[c.rubro] = by[c.rubro] || []).push(c));
    const list = Object.entries(by).map(([nombre, cs]) => ({
      nombre, cs: cs.slice().sort((a, b) => b.rn2026 - a.rn2026), n: cs.length, rn26: sum(cs.map(c => c.rn2026)), rn25: sum(cs.map(c => c.rn2025 || 0)),
      nuevos: cs.filter(c => c.nuevo).length, meses: sum(cs.map(c => c.mes2026.filter(v => v > 0).length)) / cs.length
    })).sort((a, b) => (a.nombre === 'A confirmar') - (b.nombre === 'A confirmar') || b.rn26 - a.rn26);
    return { list, tot, get: n => list.find(r => r.nombre === n) };
  })();
  const vRubro = r => view(r.nombre, () => ({
    kicker: 'Rubros de clientes', title: r.nombre,
    html: stats([['Clientes', r.n], ['Room nights 2026', num(r.rn26), `${Math.round(r.rn26 / RB.tot * 100)}% de las noches corporativas`], ['Room nights 2025', num(r.rn25)], ['Meses activos', r.meses.toFixed(1).replace('.', ','), 'promedio por cliente']]) +
      `<div class="drows">${r.cs.map((c, i) => row(`<span style="color:var(--ink-3);margin-right:12px;font-variant-numeric:tabular-nums;font-size:13px">${String(i + 1).padStart(2, '0')}</span>${c.nombre}`, num(c.rn2026) + ' RN', vAccount(c), c.nuevo ? `Nueva · desde ${fdesde(c.desde)}` : c.tipo, c.rn2025 ? varTxt(c.rn2026, c.rn2025, '') : '')).join('')}</div>` +
      (r.nombre === 'A confirmar' ? '<p class="hint" style="margin-top:14px">Todavía no tenemos claro a qué se dedican estos clientes. Cuando se confirme, pasan a su rubro.</p>' : '')
  }));
  const rbTip = r => tp(`${r.nombre}\n${plural(r.n, 'cliente', 'clientes')} · ${num(r.rn26)} room nights (${Math.round(r.rn26 / RB.tot * 100)}%)\n2025: ${num(r.rn25)} room nights\nActivos ${r.meses.toFixed(1).replace('.', ',')} meses al año en promedio\n${r.cs.slice(0, 3).map(c => c.nombre).join(', ')}`);
  (() => {
    const mx = Math.max(...RB.list.map(r => Math.max(r.rn26, r.rn25)), 1);
    const top5 = RB.list.filter(r => r.nombre !== 'A confirmar').slice(0, 5), top5rn = sum(top5.map(r => r.rn26));
    const agro = RB.get('Agro, alimentos y salud animal'), emb = RB.get('Embajadas y diplomacia'), srv = RB.get('Servicios profesionales'), fin = RB.get('Finanzas y seguros');
    const rus = emb ? emb.cs[0] : null, pc = (a, b) => (b ? Math.round((a / b - 1) * 100) : 0);
    const rows = RB.list.map(r => `<button class="grow-r rb-r${r.nombre === 'A confirmar' ? ' rb-pend' : ''}" data-nav="${nav(vRubro(r))}" data-tip="${rbTip(r)}"><span class="gr-n">${r.nombre}<small>${r.n}</small></span><span class="gr-b"><i style="width:${Math.max(3, r.rn26 / mx * 100)}%"></i><u style="left:${r.rn25 / mx * 100}%"></u></span><span class="gr-v">${num(r.rn26)} RN · ${Math.round(r.rn26 / RB.tot * 100)}%</span></button>`).join('');
    const card = (k, t, txt, r) => `<button class="rb-card" ${r ? `data-nav="${nav(vRubro(r))}" data-tip="${tp('Ver los clientes de este rubro')}"` : ''}><span class="rb-k">${k}</span><span class="rb-t">${t}</span><span class="rb-x">${txt}</span></button>`;
    slide('rubros', 'Rubros', '', head(7, 'Clientes corporativos', 'Los rubros de <em>nuestras empresas</em>') + `
      <div class="cols grow reveal" style="grid-template-columns:1.55fr 1fr">
        <div class="panel rb-list"><div class="panel-h"><span class="panel-t">Room nights 2026 por rubro</span><span class="dot-leg"><u class="rb-tick"></u>marca = noches en 2025</span></div>${rows}</div>
        <div class="rb-cards">
          ${card('Dónde está el fuerte', `${Math.round(top5rn / RB.tot * 100)}% de las noches`, `${top5.map(r => r.nombre.split(',')[0].toLowerCase()).join(', ')} suman ${num(top5rn)} de ${num(RB.tot)} noches. Ojo: eventos, fundaciones y gobierno dependen de grupos puntuales, con pocos meses de actividad al año.`, top5[0])}
          ${card('A cuál apuntar', agro ? 'Agro y alimentos' : '', agro ? `${agro.n} clientes, activos ${agro.meses.toFixed(1).replace('.', ',')} meses al año y ${pc(agro.rn26, agro.rn25) >= 0 ? '+' : ''}${pc(agro.rn26, agro.rn25)}% frente a 2025 (${num(agro.rn25)} a ${num(agro.rn26)} noches). Segundo foco: embajadas, que vuelven más que el resto (${emb.meses.toFixed(1).replace('.', ',')} meses al año), aunque ${rus ? Math.round(rus.rn2026 / emb.rn26 * 100) + '% de sus noches es una sola (' + rus.nombre.replace('Embajada de ', '') + ')' : ''}.` : '', agro)}
          ${card('A recuperar', 'Servicios y finanzas', `${srv ? 'Servicios profesionales: ' + num(srv.rn25) + ' a ' + num(srv.rn26) + ' noches. ' : ''}${fin ? 'Finanzas y seguros: ' + num(fin.rn25) + ' a ' + num(fin.rn26) + '.' : ''} Bajaron frente a 2025.`, srv)}
        </div>
      </div>`, null);
  })();

  const gSec = (tipo, titulo, max) => {
    const all = D.grupos.filter(g => g.tipo === tipo), l = cerr.filter(g => g.tipo === tipo).sort((x, y) => (y.monto || 0) - (x.monto || 0)), top = l.slice(0, max), mx = Math.max(...l.map(g => g.monto || 0), 1);
    return `<div class="gsec"><div class="gsec-h"><span class="panel-t">${titulo} · ${plural(l.length, 'grupo', 'grupos')}</span><span class="gsec-s">${num(sum(l.map(g => g.rn || 0)))} RN · USD ${num(sum(l.map(g => g.monto || 0)))}</span></div>
      ${top.map(g => `<button class="grow-r" data-nav="${nav(vGroup(g))}" data-tip="${tp(`${g.nombre}\n${g.habitaciones || '–'} habitaciones · ${g.noches || '–'} noches\n${g.rn == null ? 'Room nights pendientes' : num(g.rn) + ' room nights'}\nUSD ${num(g.monto || 0)} netos`)}"><span class="gr-n">${g.nombre}</span><span class="gr-b"><i style="width:${Math.max(4, (g.monto || 0) / mx * 100)}%"></i></span><span class="gr-v">USD ${num(g.monto || 0)}</span></button>`).join('')}
      <button class="gsec-more" data-nav="${nav(vGroups({ tipo }))}">${l.length > max ? `Ver los ${l.length - max} grupos que siguen y los que no se concretaron ›` : `Ver el detalle: ${plural(l.length, 'cerrado', 'cerrados')} y ${all.length - l.length} que no se concretaron ›`}</button></div>`;
  };
  slide('grupos', 'Grupos', '', head(7, 'Grupos', 'Grupos <em>cerrados en el año</em>') + `
    <div class="cols grow reveal" style="grid-template-columns:1fr 1.6fr">
      <button class="panel" data-nav="${nav(vGroups())}" data-tip="${tp(`${cerr.length} cerrados de ${D.grupos.length} cotizados\n` + gTip)}" style="text-align:left"><span class="panel-t">Resumen del año</span>
        <div class="bigstat" style="margin-top:14px;font-size:76px">${cerr.length}</div>
        <p style="color:var(--ink-2);margin-top:6px">${Math.round(cerr.length / D.grupos.length * 100)}% de los ${D.grupos.length} grupos cotizados</p>
        <div class="serif" style="font-size:44px;line-height:1;margin-top:22px;color:var(--blue)">≈ USD ${num(Math.round(cUSD / 1000) * 1000)}</div>
        <p style="color:var(--ink-2);margin-top:6px">ganados en grupos, netos</p>
      </button>
      <div class="panel gtop">${gSec('Agencia de viaje', 'Agencias de viaje', 5)}${gSec('Corporativo', 'Empresas', 7)}</div>
    </div>`);

  const stN = D.sites.length, stR = sitesOk.length, stNeg = D.sites.filter(s => s.resultado === 'En negociación').length, stNo = D.sites.filter(s => s.resultado === 'No avanzó').length;
  const stNames = r => D.sites.filter(s => s.resultado === r).map(s => `${s.cliente} · ${MESL[s.mes - 1]}`).join('\n');
  slide('sites', 'Site inspections', '', head(8, 'Site inspections', 'Quiénes <em>nos visitaron</em>') + `
    <div class="sites-wrap reveal">
      <div class="panel sdona"><span class="panel-t">Site inspections 2026</span>
        <div class="donut-w"><canvas id="ch-sdona"></canvas><button class="donut-c" data-nav="${nav(vSites({}))}" data-tip="${tp('Ver todas las visitas')}"><b>${stN}</b><span>visitas al hotel</span></button></div>
        <p class="gres-p">${Math.round(stR / stN * 100)}% terminó en reserva</p>
      </div>
      <div class="sites-r">
        <p class="sites-sent">De esas ${stN} visitas, <b>${stR} terminaron en reserva</b> (${Math.round(stR / stN * 100)}%), <b>${stNeg}</b> siguen en negociación y <b>${stNo}</b> todavía no llegaron a nada.</p>
        <div class="kpis">${[['Reservó', 'var(--s3)'], ['En negociación', 'var(--s2)'], ['No avanzó', 'var(--prev)']].map(([r, col]) => { const l = D.sites.filter(s => s.resultado === r); return `<button class="kpi" data-nav="${nav(vSites({ resultado: r }))}" data-tip="${tp(stNames(r))}"><div class="k-l"><i class="sw" style="background:${col};margin-right:8px"></i>${r}</div><div class="k-v">${l.length}</div><div class="k-d">visitas</div></button>`; }).join('')}</div>
      </div>
    </div>`, initSDona);

  const E = D.embudo;
  if (E) {
    const etapas = [
      ['Contactadas por primera vez', E.contactadas, 'Empresas y agencias que contactamos en 2026 y que no habían producido entre 2022 y 2025 ni habían sido contactadas en 2024-2025.'],
      ['Respondieron', E.respondieron, 'Contestaron el mail o la llamada.'],
      ['Vinieron a conocer el hotel', E.site, E.listaSite.join('\n')],
      ['Reservaron en 2026', E.reservaron, E.listaReservaron.join('\n')]
    ];
    slide('embudo', 'Del contacto a la reserva', '', head(8, 'Gestión comercial', 'Del primer contacto <em>a la reserva</em>', `Seguimos a las ${E.contactadas} empresas y agencias que contactamos por primera vez en 2026: cuántas respondieron, cuántas vinieron a conocer el hotel y cuántas terminaron reservando.`) + `
      <div class="funnel reveal">${etapas.map((e, q) => `<div class="fun-row" data-tip="${tp(e[2])}"><div class="fun-l">${e[0]}</div><div class="fun-bar"><span style="width:${Math.max(6, e[1] / E.contactadas * 100)}%;opacity:${1 - q * .17}"></span></div><div class="fun-v">${e[1]}<small>${q ? Math.round(e[1] / E.contactadas * 100) + '%' : ''}</small></div></div>`).join('')}</div>
      <p class="hint reveal">Los porcentajes son sobre las ${E.contactadas} contactadas por primera vez. Quedaron afuera ${E.previas} que ya habían producido entre 2022 y 2025 o ya habían sido contactadas en 2024-2025. Las etapas no son consecutivas: algunas reservaron sin haber contestado el mail. Además, ${nuevos.length - E.reservaron} de las ${nuevos.length} cuentas nuevas del año no estaban en esta lista. Pasá el mouse por cada barra para ver los nombres.</p>`);
  }

  const fdesde = d => d ? MESL[+d.slice(5) - 1] + ' ' + d.slice(0, 4) : '';
  const nuevasEmp = nuevos.filter(c => c.tipo === 'Corporativo'), nuevasAg = nuevos.filter(c => c.tipo !== 'Corporativo');
  const siteDe = c => D.sites.filter(s => esDe(c, s.cliente));
  const chip = c => { const st = siteDe(c), sv = st.length || c.siteNota; return `<button class="chip${sv ? ' site' : ''}" data-nav="${nav(vAccount(c))}" data-tip="${tp(`${num(c.rn2026)} room nights · desde ${fdesde(c.desde)}` + (st.length ? '\nSite inspection en el hotel: ' + st.map(s => MESL[s.mes - 1]).join(', ') : c.siteNota ? '\nSite inspection en el hotel: ' + c.siteNota : ''))}">${c.nombre}</button>`; };
  slide('nuevos', 'Clientes nuevos', '', head(9, `${nuevos.length} clientes nuevos en 2026`, 'Crecimiento de la base de datos de clientes') + `
    <div class="cols grow reveal nuevos-lists" style="grid-template-columns:1.6fr 1fr">
      <div class="panel"><div class="panel-h"><span class="panel-t">Empresas · ${nuevasEmp.length}</span><span class="dot-leg"><i></i>visitó el hotel antes de reservar</span></div><div class="chips sm">${nuevasEmp.map(chip).join('')}</div></div>
      <div class="panel"><div class="panel-h"><span class="panel-t">Agencias de viaje · ${nuevasAg.length}</span></div><div class="chips sm">${nuevasAg.map(chip).join('')}</div></div>
    </div>`);

  slide('q4', 'Último trimestre', '', head(10, 'Último trimestre · datos exactos', `${MESL[F]} a diciembre, <em>sin aproximaciones</em>`, '') + `
    <div class="cols grow reveal" style="grid-template-columns:1fr 1.6fr">
      <div class="panel" id="q4-kpi"></div>
      <div class="panel" style="display:flex;flex-direction:column"><div class="panel-h"><span class="panel-t">Room nights</span><div class="legend"><span><i class="sw" style="background:${C.prev}"></i>2025</span><span><i class="sw" style="background:${C.s1}"></i>2026</span></div></div><div class="chart-wrap" style="flex:1"><canvas id="ch-q4"></canvas></div></div>
    </div>`, initQ4);

  const pMeses = [...new Set(D.pipeline2027.map(p => p.mes))];
  // ---------- Objetivos 2027 (todo calculado con los datos de 2026) ----------
  const gTot = D.grupos.length, gOk = cerr.length, gPct = Math.round(gOk / gTot * 100);
  const gGrandes = D.grupos.filter(g => (g.rn || 0) >= 50), gGrandesOk = gGrandes.filter(g => g.estado === 'Cerrado').length;
  const gChicos = D.grupos.filter(g => (g.rn || 0) < 50), gChicosOk = gChicos.filter(g => g.estado === 'Cerrado').length;
  const ag = D.grupos.filter(g => g.tipo === 'Agencia de viaje'), agOk = ag.filter(g => g.estado === 'Cerrado').length;
  const cEmp = D.grupos.filter(g => g.tipo === 'Corporativo'), cEmpOk = cEmp.filter(g => g.estado === 'Cerrado').length;
  const noVolvieron = D.cuentas.filter(c => c.rn2025 > 0 && !(c.rn2026 > 0)).sort((x, y) => y.rn2025 - x.rn2025);
  const activos = D.cuentas.filter(c => c.rn2026 > 0), repiten = activos.filter(c => c.rn2025 > 0).length;
  const agAct = activos.filter(c => c.tipo === 'Agencia de viaje').sort((x, y) => y.rn2026 - x.rn2026), agRN = sum(agAct.map(c => c.rn2026));
  const agTop5 = Math.round(sum(agAct.slice(0, 5).map(c => c.rn2026)) / agRN * 100);
  const agroR = RB.get('Agro, alimentos y salud animal'), embR = RB.get('Embajadas y diplomacia');
  const bajoG = D.grupos.filter(g => g.mes === 9 || g.mes === 10), bajoOk = bajoG.filter(g => g.estado === 'Cerrado').length;
  const metaG = Math.round(gTot * 0.30), metaC = Math.round(activos.length / 10) * 10 + 10;
  const vLost = view('Clientes de 2025 que no volvieron', () => ({
    kicker: 'Objetivos 2027', title: 'Clientes de 2025 que no volvieron',
    html: stats([['Clientes', noVolvieron.length], ['Room nights en 2025', num(sum(noVolvieron.map(c => c.rn2025)))], ['Empresas', noVolvieron.filter(c => c.tipo === 'Corporativo').length], ['Agencias', noVolvieron.filter(c => c.tipo !== 'Corporativo').length]]) +
      `<div class="drows">${noVolvieron.map(c => row(c.nombre, num(c.rn2025) + ' RN', vAccount(c), c.tipo === 'Corporativo' ? 'Empresa' : 'Agencia de viaje', '2025')).join('')}</div>`
  }));
  const objs = [
    ['Cerrar más de los grupos que cotizamos', `${gPct}% → 30%`, `Cotizamos ${gTot} grupos y cerramos ${gOk}.`, 'Seguimiento sistemático de cada cotización, con fecha de contacto, y atención especial a los grupos grandes.', vGroups({ estado: 'Perdido' }), `${gOk} cerrados de ${gTot} cotizados\nGrandes (50 RN o más): ${gGrandesOk} de ${gGrandes.length}\nChicos (menos de 50 RN): ${gChicosOk} de ${gChicos.length}\nMeta 30% = unos ${metaG} grupos cerrados\n\nClic para ver los que no se concretaron`],
    ['Enfocarnos en los rubros que más rinden', agroR ? `+${Math.round((agroR.rn26 / agroR.rn25 - 1) * 100)}% agro` : 'Rubros', `Agro y alimentos duplicó sus noches y las embajadas son las que vuelven en más meses. Hay rubros con muchos clientes y pocas noches.`, 'Elegir 2 o 3 rubros prioritarios, buscar clientes similares.', RB.get('Agro, alimentos y salud animal') ? vRubro(agroR) : null, 'Clic para ver los clientes de agro y alimentos'],
    ['Sumar clientes y recuperar a los que no volvieron', `${activos.length} → ${metaC}`, `Este año trabajamos con ${activos.length} clientes. ${noVolvieron.length} de 2025 no volvieron (${num(sum(noVolvieron.map(c => c.rn2025)))} noches) y solo ${repiten} repitieron.`, 'Retomar el contacto con los clientes de 2025 que no volvieron y sumar clientes nuevos de los rubros prioritarios.', vLost, `${noVolvieron.length} clientes de 2025 sin reservas en 2026\n\nClic para ver cuáles son`],
    ['Saber de dónde nos conocen', `${nuevos.length} clientes nuevos`, `En 2026 sumamos ${nuevos.length} clientes nuevos.`, 'Preguntarle a cada cliente nuevo cómo nos conoció y registrarlo en la base de datos.', vAccounts(null), 'Clic para ver los clientes nuevos']
  ];
  slide('pipeline', 'Objetivos 2027', '', head(11, 'Próximo año', 'Objetivos para <em>2027</em>', 'Metas propuestas, calculadas sobre los números de 2026.') + `
    <div class="obj-row reveal" style="grid-template-columns:repeat(${objs.length},minmax(0,1fr))">${objs.map((o, k) => `<${o[4] ? 'button' : 'div'} class="obj" ${o[4] ? `data-nav="${nav(o[4])}" data-tip="${tp(o[5])}"` : ''}><i>${String(k + 1).padStart(2, '0')}</i><b>${o[0]}</b><em class="obj-n">${o[1]}</em><span>${o[2]}</span><small><u>Cómo</u> ${o[3]}</small></${o[4] ? 'button' : 'div'}>`).join('')}</div>
    <div class="panel pgr reveal"><div class="panel-h"><span class="panel-t">Grupos tentativos para 2027</span></div>
      <div class="cards">${pMeses.map(m => { const g = D.pipeline2027.filter(p => p.mes === m); return `<div class="ccard" style="cursor:default"><div class="c-n">${m.replace(' 2027', '')}</div><div class="chips">${g.map(p => `<button class="chip" data-nav="${nav(vPipe(p))}" data-tip="Todavía no está confirmado">${p.nombre}</button>`).join('')}</div></div>`; }).join('')}</div></div>`);

  slide('objetivos', 'Aprendizajes y objetivos', '', head(12, 'Cierre', 'Aprendizajes y <em>objetivos 2027</em>') + `
    <div class="cols reveal" style="grid-template-columns:1fr 1fr">
      <div class="panel"><span class="panel-t">Aprendizajes del año</span><ol class="quote-list">${D.aprendizajes.map(a => `<li>${a}</li>`).join('')}</ol></div>
      <div class="panel"><span class="panel-t">Objetivos 2027</span><ol class="quote-list">${D.objetivos.map(a => `<li>${a}</li>`).join('')}</ol></div>
    </div>`);

  slide('gracias', 'Gracias', 'cover', `<div class="reveal eyebrow">${D.hotel}</div><h1 class="reveal"><em>Gracias</em></h1><div class="reveal meta"><div><b>${D.autora}</b>${D.cargo}</div></div>`);

  ['datos', 'q4', 'embudo', !hasSites && 'sites', !(D.aprendizajes.length || D.objetivos.length) && 'objetivos'].filter(Boolean).forEach(id => { const k = S.findIndex(x => x.id === id); if (k >= 0) S.splice(k, 1); });

  // ---------- inicializadores de slides ----------
  function initProduccion() {
    let m = 'rn';
    const ch = mkChart(document.getElementById('ch-prod'), 'bar', { labels: MES, datasets: [{ label: '2025', data: [], backgroundColor: MES.map((_, i) => aprox25(i) ? hatchOf(C.prev) : C.prev), ...vbar }, { label: '2026', data: [], backgroundColor: c26(MES.map((_, i) => i)), ...vbar }] },
      { scales: scales(), plugins: { tooltip: { callbacks: {
        label: c => ` ${c.dataset.label}: ${METRIC[m].f(c.raw)}${c.datasetIndex === 1 && aprox(c.dataIndex) ? ' (incompleto)' : c.datasetIndex === 0 && aprox25(c.dataIndex) ? ' (estimado)' : ''}`,
        footer: it => { const i = it[0].dataIndex; return 'Variación: ' + pctS(pct(METRIC[m].b[i], METRIC[m].a[i])) + '\nClic para explorar'; } } } } }, (i, d) => vMonth(i, d === 0 ? 2025 : 2026));
    const set = k => { m = k; ch.data.datasets[0].data = METRIC[k].a; ch.data.datasets[1].data = METRIC[k].b; ch.options.scales.y.ticks.callback = v => METRIC[k].f(v); ch.update();
      document.querySelectorAll('#metric button').forEach(b => b.classList.toggle('on', b.dataset.m === k)); };
    document.querySelectorAll('#metric button').forEach(b => b.onclick = () => set(b.dataset.m));
    set('rn');
  }
  function initSegmentos() {
    const t5 = SEGS.map(s => segTot('2025', s)), t6 = SEGS.map(s => segTot('2026', s)), s6 = sum(t6), s5 = sum(t5);
    mkChart(document.getElementById('ch-seg'), 'bar', { labels: SEGS, datasets: [{ label: '2025', data: t5, backgroundColor: C.prev, ...hbar, maxBarThickness: 22 }, { label: '2026', data: t6, backgroundColor: SEGC, ...hbar, maxBarThickness: 22 }] },
      { indexAxis: 'y', scales: scales(num, true), plugins: { tooltip: { callbacks: { label: c => ` ${c.dataset.label}: ${num(c.raw)} RN` } } } }, k => vSegment(SEGS[k]));
    let chM = null;
    const legTot = document.getElementById('seg-leg').innerHTML;
    const legMes = `<span><i class="sw" style="background:${SEGC[0]}"></i>Empresas</span><span><i class="sw" style="background:${SEGC[1]}"></i>Agencias de viaje</span><span style="color:var(--ink-3)">Septiembre incompleto</span>`;
    document.querySelectorAll('#seg-tog button').forEach(b => b.onclick = () => {
      const mes = b.dataset.v === 'mes';
      document.querySelectorAll('#seg-tog button').forEach(x => x.classList.toggle('on', x === b));
      document.getElementById('wrap-tot').style.display = mes ? 'none' : '';
      document.getElementById('wrap-mes').style.display = mes ? '' : 'none';
      document.getElementById('seg-title').textContent = mes ? 'Room nights por mes, 2026' : 'Room nights por segmento';
      document.getElementById('seg-leg').innerHTML = mes ? legMes : legTot;
      if (mes && !chM) chM = mkChart(document.getElementById('ch-segm'), 'bar', { labels: MES, datasets: SEGS.map((sg, k) => ({ label: sg === 'Corporativo' ? 'Empresas' : sg, data: D.segmentosMes['2026'][sg], backgroundColor: MES.map((_, i) => aprox(i) ? hatchOf(SEGC[k]) : SEGC[k]), ...vbar, maxBarThickness: 20 })) },
        { scales: scales(), plugins: { tooltip: { callbacks: { label: c => ` ${c.dataset.label}: ${num(c.raw)} RN${aprox(c.dataIndex) ? ' (incompleto)' : ''}`, footer: it => 'Clic para explorar' } } } }, i => vMonth(i, 2026));
      else if (mes) chM.resize();
    });
    document.getElementById('seg-rows').innerHTML = SEGS.map((s, k) => { const p6 = t6[k] / s6 * 100, p5 = t5[k] / s5 * 100; return `<button class="seg-card" data-nav="${nav(vSegment(s))}" data-tip="${tp(`${s}\n${num(t6[k])} RN en 2026 (${varPlain(t6[k], t5[k])})\n${num(t5[k])} RN en 2025`)}">
      <span class="sc-top"><i class="dot" style="background:${SEGC[k]}"></i>${s}</span>
      <span class="sc-pct">${p6.toFixed(0)}<small>%</small></span>
      <span class="sc-bar"><i style="width:${p6}%;background:${SEGC[k]}"></i></span>
      <span class="sc-sub"><b>${num(t6[k])} room nights</b><em>${p5.toFixed(0)}% en 2025</em></span></button>`; }).join('');
  }
  function initNuevos() {
    const por = (tp, m) => nuevos.filter(c => (tp === 'E' ? c.tipo === 'Corporativo' : c.tipo !== 'Corporativo') && c.desde && +c.desde.slice(5) === m + 1);
    const ds = [['Empresas', 'E', C.s1], ['Agencias de viaje', 'A', C.s2]].map(([n, t, col]) => ({ label: n, data: MES.map((_, m) => por(t, m).length), backgroundColor: col, borderColor: cssv('--gray') || '#f6f1e9', borderWidth: { top: 2 }, borderSkipped: 'bottom', maxBarThickness: 30, borderRadius: 4 }));
    mkChart(document.getElementById('ch-nuevos'), 'bar', { labels: MES, datasets: ds },
      { scales: { ...scales(num, false, true), x: { ...scales(num, false, true).x, ticks: { ...(scales(num, false, true).x.ticks || {}), autoSkip: false, maxRotation: 90, minRotation: 90, font: { size: 10 } } }, y: { ...scales(num, false, true).y, ticks: { stepSize: 2 } } }, plugins: { tooltip: { callbacks: { label: c => ` ${c.dataset.label}: ${c.raw}`, afterBody: it => { const m = it[0].dataIndex, l = [...por('E', m), ...por('A', m)].map(c => '· ' + c.nombre); return l.length > 9 ? l.slice(0, 9).concat('· y ' + (l.length - 9) + ' más') : l; } } } } });
  }
  function initTop(id, tipo) {
    const all = D.cuentas.filter(c => c.tipo === tipo).sort((a, b) => b.rn2026 - a.rn2026), top = all.slice(0, 5), nn = all.filter(c => c.nuevo).length;
    document.getElementById(id + '-lead').textContent = `${all.filter(c => c.rn2026 > 0).length} clientes activos · ${num(sum(all.map(c => c.rn2026)))} room nights en 2026`;
    mkChart(document.getElementById('ch-' + id), 'bar', { labels: top.map(c => c.nombre), datasets: [{ label: '2025', data: top.map(c => c.rn2025), backgroundColor: C.prev, ...hbar }, { label: '2026', data: top.map(c => c.rn2026), backgroundColor: C.s1, ...hbar }] },
      { indexAxis: 'y', scales: scales(num, true), plugins: { tooltip: { callbacks: { label: c => ` ${c.dataset.label}: ${num(c.raw)} RN`, footer: () => 'Clic para ver la ficha' } } } }, i => vAccount(top[i]));
  }
  function initSDona() {
    const R = [['Reservó', C.s3], ['En negociación', C.s2], ['No avanzó', C.prev]];
    mkChart(document.getElementById('ch-sdona'), 'doughnut', { labels: R.map(r => r[0]), datasets: [{ data: R.map(([r]) => D.sites.filter(s => s.resultado === r).length), backgroundColor: R.map(r => r[1]), borderWidth: 3, borderColor: cssv('--gray') || '#f6f1e9', hoverOffset: 6 }] },
      { cutout: '72%', plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => ` ${c.label}: ${c.raw} visitas (${Math.round(c.raw / stN * 100)}%)`, footer: () => 'Clic para ver la lista' } } } }, k => vSites({ resultado: R[k][0] }));
  }
  function initSites() {
    const R = [['Reservó', C.s1], ['En negociación', C.s2], ['No avanzó', C.prev]];
    mkChart(document.getElementById('ch-sites'), 'bar', { labels: MES, datasets: R.map(([r, col]) => ({ label: r, data: MES.map((_, i) => D.sites.filter(s => s.mes === i + 1 && s.resultado === r).length), backgroundColor: col, borderColor: cssv('--paper'), borderWidth: { top: 2 }, borderSkipped: 'bottom', maxBarThickness: 26, borderRadius: 4 })) },
      { scales: { ...scales(num, false, true), y: { ...scales(num, false, true).y, ticks: { stepSize: 1 } } } }, i => vSites({ mes: i + 1 }));
  }
  function initQ4() {
    const idx = MES.map((_, i) => i).filter(i => i >= F), s = a => sum(idx.map(i => a[i]));
    const r5 = s(y5.rn), r6 = s(y6.rn);
    document.getElementById('q4-kpi').innerHTML = `<span class="panel-t">${MES[F]} – Dic 2026</span><div class="drows" style="margin-top:10px">` +
      [['Room nights', num(r6), varTxt(r6, r5, '')]].map(([l, v, d]) => `<div class="drow static"><span class="l">${l}</span><span class="v"><span class="serif" style="font-size:28px;color:var(--ink)">${v}</span><small>${d} vs 2025</small></span><span></span></div>`).join('') + '</div>';
    mkChart(document.getElementById('ch-q4'), 'bar', { labels: idx.map(i => MESL[i]), datasets: [{ label: '2025', data: idx.map(i => y5.rn[i]), backgroundColor: C.prev, ...vbar, maxBarThickness: 54 }, { label: '2026', data: idx.map(i => y6.rn[i]), backgroundColor: C.s1, ...vbar, maxBarThickness: 54 }] },
      { scales: scales(), plugins: { tooltip: { callbacks: { label: c => ` ${c.dataset.label}: ${num(c.raw)} RN` } } } }, (i, d) => vMonth(idx[i], d === 0 ? 2025 : 2026));
  }
  function animateCounts() {
    document.querySelectorAll('#s-resumen [data-count]').forEach(el => {
      const to = +el.dataset.count, t0 = performance.now(), dur = 1100;
      const tick = t => { const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3); el.textContent = num(to * e); if (p < 1) requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    });
  }

  const tipEl = document.createElement('div'); tipEl.id = 'tip'; document.body.appendChild(tipEl);
  document.addEventListener('mouseover', e => { const t = e.target.closest && e.target.closest('[data-tip]'); if (!t) { tipEl.classList.remove('on'); return; } tipEl.textContent = t.dataset.tip; tipEl.classList.add('on'); });
  document.addEventListener('mousemove', e => { if (!tipEl.classList.contains('on')) return; const w = tipEl.offsetWidth, h = tipEl.offsetHeight; let x = e.clientX + 16, y = e.clientY + 16; if (x + w > innerWidth - 8) x = e.clientX - w - 16; if (y + h > innerHeight - 8) y = e.clientY - h - 16; tipEl.style.transform = `translate(${Math.max(8, x)}px,${Math.max(8, y)}px)`; });
  document.addEventListener('click', () => tipEl.classList.remove('on'));

  // ======================================================
  //  NAVEGACIÓN
  // ======================================================
  document.getElementById('mono').textContent = D.hotel.replace(/^Hotel\s+/i, '').split(/\s+/).map(w => w[0]).join('').slice(0, 2);
  document.getElementById('brand-name').innerHTML = D.hotel + '<br>Comercial';
  document.getElementById('rail-foot').innerHTML = D.esEjemplo ? '<span class="tag-demo">DATOS DE EJEMPLO</span><p style="margin-top:8px">Reemplazar en data.js</p>' : `${D.periodo}`;

  const stage = document.getElementById('stage'), idxEl = document.getElementById('index');
  S.forEach((s, i) => {
    const el = document.createElement('section');
    el.className = 'slide ' + s.cls; el.id = 's-' + s.id; el.innerHTML = s.html;
    if (s.bg) el.style.backgroundImage = `linear-gradient(rgba(17,22,30,.55),rgba(17,22,30,.55)),url("${s.bg}")`;
    stage.appendChild(el); s.el = el;
    const li = document.createElement('li');
    li.innerHTML = `<button><span class="n">${String(i + 1).padStart(2, '0')}</span>${s.label}</button>`;
    li.firstChild.onclick = () => show(i); idxEl.appendChild(li);
  });
  let cur = -1;
  function show(i) {
    i = Math.max(0, Math.min(S.length - 1, i)); if (i === cur) return; cur = i;
    S.forEach((s, j) => s.el.classList.toggle('active', j === i));
    [...idxEl.children].forEach((li, j) => li.firstChild.classList.toggle('on', j === i));
    document.getElementById('count').textContent = `${String(i + 1).padStart(2, '0')} / ${String(S.length).padStart(2, '0')}`;
    document.getElementById('progress-bar').style.width = ((i + 1) / S.length * 100) + '%';
    document.body.classList.toggle('on-cover', /\bcover\b/.test(S[i].cls));
    const s = S[i];
    if (s.init && (!s.done || s.id === 'resumen')) { const first = !s.done; s.done = true; requestAnimationFrame(() => first || s.id === 'resumen' ? s.init() : null); }
    history.replaceState(null, '', '#' + s.id);
    Drill.close();
  }
  document.getElementById('prev').onclick = () => show(cur - 1);
  document.getElementById('next').onclick = () => show(cur + 1);
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') return Drill.isOpen ? Drill.close() : null;
    if (Drill.isOpen) { if (e.key === 'Backspace' || e.key === 'ArrowLeft') { e.preventDefault(); Drill.pop(); } return; }
    if (['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); show(cur + 1); }
    if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); show(cur - 1); }
  });
  const fromHash = () => S.findIndex(s => '#' + s.id === location.hash);
  window.addEventListener('hashchange', () => { const i = fromHash(); if (i >= 0) show(i); });
  window.goTo = id => show(S.findIndex(s => s.id === id));
  const _show = show; show = function (i) { _show(i); if (window.__refit) window.__refit(); };
  show(Math.max(0, fromHash()));
  // ajuste automático: cada lámina se achica lo necesario para verse completa, sin scroll
  const fit = () => {
    const el = document.querySelector('.slide.active'); if (!el) return;
    const root = document.documentElement; document.body.classList.add('measuring');
    const inner = [...el.querySelectorAll('*')];
    const fits = z => {
      root.style.setProperty('--z', z.toFixed(3));
      if (el.scrollHeight > el.clientHeight + 1) return false;
      for (const e of inner) if (e.clientHeight > 0 && e.scrollHeight > e.clientHeight + 10) return false;
      return true;
    };
    let z = 1;
    if (/^s-(portada|gracias)$/.test(el.id)) { root.style.setProperty('--z', '1'); document.body.classList.remove('measuring'); return; }
    if (!fits(1)) {
      let lo = 0.35, hi = 1;
      for (let k = 0; k < 9; k++) { const mid = (lo + hi) / 2; if (fits(mid)) lo = mid; else hi = mid; }
      z = lo;
    }
    root.style.setProperty('--z', z.toFixed(3)); document.body.classList.remove('measuring');
  };
  window.fitSlide = fit;
  let rt = 0;
  const refit = () => { fit(); clearTimeout(rt); rt = setTimeout(fit, 350); };
  window.__refit = refit;
  let rs = 0; window.addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(fit, 120); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  refit();
})();
