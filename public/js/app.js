/* Edifolio — lógica de la interfaz.
   Vista de administración (computador) y vista del consejo (celular).
   Los datos vienen de la API (/api/expediente). Los consejeros solo ven la vista
   del consejo; para la administración se elige según el ancho de pantalla, y un
   enlace con #admin-… o #consejero-… la fuerza. */
(() => {
// U: usuario, E: edificio, A: activos, H: historial, P: plan, V: vencimientos, I: informe
let U = null, E, A, H, P, V, I;

const ST = { u: ['Urgente', 'u', '#D64933'], r: ['Revisar', 'r', '#E5A100'], b: ['Bien', 'b', '#2E9B6A'] };
const MO = ['ene.', 'feb.', 'mar.', 'abr.', 'may.', 'jun.', 'jul.', 'ago.', 'sep.', 'oct.', 'nov.', 'dic.'];
const VENTANA_ALERTA = 15; // días antes de un mantenimiento para mostrar la alerta

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const act = id => A.find(a => a.id === id);
const an = id => act(id).nombre;
const cop = v => '$' + Math.round(v).toLocaleString('es-CO');
const st = s => `<span class="st ${ST[s][1]}">${ST[s][0]}</span>`;
const cnt = s => A.filter(a => a.estado === s).length;
const lower1 = s => s.charAt(0).toLowerCase() + s.slice(1);

/* Fechas */
const parse = iso => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
const fmt = iso => { if (!iso) return '—'; const d = parse(iso); return `${d.getDate()} ${MO[d.getMonth()]} ${d.getFullYear()}`; };
const hoyISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const dias = iso => Math.round((parse(iso) - parse(hoyISO())) / 864e5);
const faltan = iso => { const n = dias(iso); return n > 1 ? `faltan ${n} días` : n === 1 ? 'es mañana' : n === 0 ? 'es hoy' : `fue hace ${-n} día${n === -1 ? '' : 's'}`; };
const enDias = iso => { const n = dias(iso); return n > 1 ? `en ${n} días` : n === 1 ? 'mañana' : n === 0 ? 'hoy' : `hace ${-n} día${n === -1 ? '' : 's'}`; };

/* Cálculos */
const total = () => P.reduce((s, p) => s + p.costo, 0);
const pendientes = () => H.filter(h => !h.verificado);
function cubiertasPorFondo() {
  let saldo = E.fondoImprevistos; const r = [];
  P.forEach((p, i) => { if (p.fuente.startsWith('Fondo') && p.costo <= saldo) { saldo -= p.costo; r.push(i + 1); } });
  return r;
}
const lista = n => n.length < 2 ? n.join('') : n.slice(0, -1).join(', ') + ' y ' + n[n.length - 1];
function proximosMantenimientos() {
  return A.filter(a => a.mantenimiento && dias(a.mantenimiento) >= 0 && dias(a.mantenimiento) <= VENTANA_ALERTA)
    .sort((x, y) => x.mantenimiento.localeCompare(y.mantenimiento));
}
function alertas() {
  const out = [];
  V.forEach(v => out.push([dias(v.fecha) <= 60 ? 'var(--r)' : '#E5A100', `${v.titulo} vence el ${fmt(v.fecha)}`, v.accion]));
  proximosMantenimientos().forEach(a => out.push(['#E5A100', `Mantenimiento de ${lower1(a.nombre)} ${enDias(a.mantenimiento)}`, `${a.responsable} · ${fmt(a.mantenimiento)}`]));
  const pd = pendientes();
  if (pd.length) out.push(['#E5A100', `${pd.length} soporte${pd.length > 1 ? 's' : ''} pendiente${pd.length > 1 ? 's' : ''}`, pd.map(h => `${h.soporte} de ${lower1(h.tipo)}`).join(' · ')]);
  const cub = cubiertasPorFondo();
  out.push(['var(--p)', 'Fondo de imprevistos: ' + cop(E.fondoImprevistos), !P.length ? 'El plan aún no tiene prioridades' : cub.length ? `Cubre ${cub.length > 1 ? 'las prioridades' : 'la prioridad'} ${lista(cub)} del plan` : 'No alcanza para las prioridades del plan']);
  return out;
}
const alertaHTML = a => `<div class="al"><i style="background:${a[0]}"></i><div>${esc(a[1])}<small>${esc(a[2])}</small></div></div>`;

/* Íconos */
const IC = {
  panel: '<path d="M3 13h8V3H3zm10 8h8V11h-8zM3 21h8v-6H3zm10-18v6h8V3z"/>',
  activos: '<path d="M4 21V5l8-3 8 3v16h-6v-5h-4v5z"/>',
  historial: '<path d="M12 4a8 8 0 1 1-7.4 5H2l3.5-4L9 9H6.7A6 6 0 1 0 12 6zm-1 3h2v5l4 2-1 2-5-3z"/>',
  plan: '<path d="M4 20h16v2H2V2h2zm3-3V9h3v8zm5 0V5h3v12zm5 0v-6h3v6z"/>',
  informe: '<path d="M6 2h9l5 5v15H6zm8 1v5h5M9 12h8v2H9zm0 4h8v2H9z"/>',
  inicio: '<path d="M3 11 12 3l9 8v10h-6v-6H9v6H3z"/>'
};
const ico = k => `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${IC[k]}</svg>`;

/* Código QR del informe (decorativo hasta que exista el enlace público del expediente) */
function qr() {
  let s = 7, o = ''; const N = 25, r = () => (s = s * 16807 % 2147483647) / 2147483647;
  const fin = (x, y) => `<rect x="${x}" y="${y}" width="7" height="7" fill="#1E3A35"/><rect x="${x + 1}" y="${y + 1}" width="5" height="5" fill="#fff"/><rect x="${x + 2}" y="${y + 2}" width="3" height="3" fill="#1E3A35"/>`;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { if ((x < 8 && y < 8) || (x > 16 && y < 8) || (x < 8 && y > 16)) continue; if (r() > .52) o += `<rect x="${x}" y="${y}" width="1" height="1" fill="#1E3A35"/>`; }
  return `<svg viewBox="-1 -1 27 27" aria-hidden="true"><rect x="-1" y="-1" width="27" height="27" fill="#fff"/>${o}${fin(0, 0)}${fin(18, 0)}${fin(0, 18)}</svg>`;
}

/* Estado de la interfaz */
const SCR = [['panel', 'Panel'], ['activos', 'Fichas técnicas'], ['historial', 'Historial técnico'], ['plan', 'Plan de inversión'], ['informe', 'Informe para la asamblea']];
const CT = [['inicio', 'Inicio'], ['activos', 'Activos'], ['informe', 'Informe']];
const movil = window.matchMedia('(max-width: 760px)');
let view = 'admin', scr = 'panel', sel = null, filt = 'todos', cTab = 'inicio', cAsset = null;

/* API */
async function api(metodo, ruta, cuerpo) {
  let r;
  try {
    r = await fetch('/api' + ruta, cuerpo
      ? { method: metodo, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) }
      : { method: metodo });
  } catch { throw new Error('No hay conexión con el servidor.'); }
  if (r.status === 204) return null;
  const d = await r.json().catch(() => null);
  if (!r.ok || !d) throw Object.assign(new Error((d && d.error) || 'El servidor no está disponible. Intenta de nuevo.'), { estado: r.status });
  return d;
}
function recibir(d) {
  U = d.usuario; E = d.edificio; A = d.activos; H = d.historial; P = d.plan; V = d.vencimientos; I = d.informe;
  if (!A.some(a => a.id === sel)) sel = A.length ? A[0].id : null;
}
/* Envía un cambio y recibe el expediente actualizado. Devuelve true si se guardó. */
let ocupado = false;
async function guardar(metodo, ruta, cuerpo) {
  if (ocupado) return false;
  ocupado = true;
  try { recibir(await api(metodo, ruta, cuerpo)); return true; }
  catch (e) { if (e.estado === 401) mostrarIngreso('Tu sesión terminó. Ingresa de nuevo.'); else toast(e.message); return false; }
  finally { ocupado = false; }
}

/* ---------- Administración ---------- */
const head = (t, sub, btn) => `<div class="hd"><div><h1>${t}</h1><p>${sub}</p></div>${btn || ''}</div>`;
const S = {
  panel() {
    return head('Panel del edificio', E.asamblea ? `Próxima asamblea: ${fmt(E.asamblea.fecha)} · ${faltan(E.asamblea.fecha)}` : 'Sin asamblea programada', '<button class="btn" data-go="informe">Preparar informe</button>') +
    `<div class="grid k4">${[[A.length, 'activos con ficha técnica'], [cnt('u'), cnt('u') === 1 ? 'requiere atención urgente' : 'requieren atención urgente', 'var(--r)'], [cnt('r'), 'por revisar', '#9A6B00'], [H.length, 'intervenciones documentadas']]
      .map(k => `<div class="card kpi"><b style="color:${k[2] || 'var(--ink)'}">${k[0]}</b><span>${k[1]}</span></div>`).join('')}</div>
    <div class="grid two"><div class="card"><h3>Estado de los activos</h3><div class="scroll"><table class="stack"><thead><tr><th>Activo</th><th>Estado</th><th>Última intervención</th><th>Próximo paso</th></tr></thead><tbody>${A.map(a => `<tr class="click" data-asset="${a.id}"><td data-l="Activo"><b>${esc(a.nombre)}</b></td><td data-l="Estado">${st(a.estado)}</td><td data-l="Última" class="nw">${fmt(a.ultima)}</td><td data-l="Próximo">${esc(a.proximo)}</td></tr>`).join('')}</tbody></table></div></div>
    <div class="card"><h3>Alertas</h3>${alertas().map(alertaHTML).join('')}</div></div>`;
  },
  activos() {
    if (!sel) return head('Fichas técnicas', 'El edificio aún no tiene activos registrados');
    const a = act(sel); const hs = H.filter(h => h.activo === sel);
    return head('Fichas técnicas', 'Inventario y condición de los activos revisados', '<button class="btn" id="reg">Registrar intervención</button>') +
    `<div class="fl"><div class="list">${A.map(x => `<button data-sel="${x.id}" aria-pressed="${x.id === sel}"><span>${esc(x.nombre)}</span>${st(x.estado)}</button>`).join('')}</div>
    <div class="card"><div class="hd" style="margin:0"><div><h2 style="font-size:22px">${esc(a.nombre)}</h2><p>${esc(a.zona)}</p></div>${st(a.estado)}</div>
    <div class="dl">${a.datos.map(d => `<div><small>${esc(d[0])}</small><b>${esc(d[1])}</b></div>`).join('')}</div>
    <h3>Hallazgos del diagnóstico</h3><ul class="h">${a.hallazgos.map(h => `<li>${esc(h)}</li>`).join('')}</ul>
    <h3 style="margin-top:16px">Intervenciones</h3>${hs.length ? `<table class="stack"><tbody>${hs.map(h => `<tr><td data-l="Fecha" class="nw">${fmt(h.fecha)}</td><td data-l="Tipo">${esc(h.tipo)}</td><td data-l="Responsable">${esc(h.responsable)}</td><td data-l="Soporte" class="${h.verificado ? 'ok' : 'pd'}">${esc(h.soporte)}${h.verificado ? '' : ' pendiente'}</td></tr>`).join('')}</tbody></table>` : '<p class="note">Sin intervenciones registradas después del diagnóstico.</p>'}
    <p class="note">Diagnóstico del ${fmt(E.diagnostico.fecha)} · firmado por ${esc(E.diagnostico.firma)}. Registra una inspección visual de los activos contratados; no es una certificación de seguridad estructural.</p></div></div>`;
  },
  historial() {
    const rows = H.filter(h => filt === 'todos' || h.activo === filt);
    return head('Historial técnico', 'Cada intervención con fecha, responsable y soporte', '<button class="btn" id="reg">Registrar intervención</button>') +
    `<div class="chips">${[['todos', 'Todos']].concat(A.map(a => [a.id, a.nombre])).map(c => `<button data-f="${c[0]}" aria-pressed="${filt === c[0]}">${esc(c[1])}</button>`).join('')}</div>
    <div class="card scroll"><table class="stack"><thead><tr><th>Fecha</th><th>Activo</th><th>Intervención</th><th>Responsable</th><th>Soporte</th><th>Verificación</th></tr></thead><tbody>${rows.map(h => `<tr><td data-l="Fecha" class="nw">${fmt(h.fecha)}</td><td data-l="Activo"><b>${esc(an(h.activo))}</b></td><td data-l="Intervención">${esc(h.tipo)}</td><td data-l="Responsable">${esc(h.responsable)}</td><td data-l="Soporte">${esc(h.soporte)}</td><td data-l="Verificación" class="${h.verificado ? 'ok' : 'pd'}">${h.verificado ? 'Confirmado por el proveedor' : 'Soporte pendiente'}</td></tr>`).join('') || '<tr><td colspan="6">No hay intervenciones de este activo.</td></tr>'}</tbody></table></div>`;
  },
  plan() {
    const tot = total(), fd = P.filter(p => p.fuente.startsWith('Fondo')).reduce((s, p) => s + p.costo, 0), mx = Math.max(...P.map(p => p.costo));
    return head('Plan de inversión', 'Prioridades y costos estimados para la asamblea') +
    `<div class="grid two" style="margin-top:0"><div class="card"><h3>Prioridades</h3>${P.map((p, i) => { const a = act(p.activo); return `<div class="pr"><span class="n" style="background:${ST[a.estado][2]}">${i + 1}</span><div><b>${esc(a.nombre)}</b> · ${esc(p.titulo)}<div class="note" style="margin:2px 0 0">${esc(p.plazo)} · ${esc(p.fuente)}</div><div class="bart"><i style="width:${p.costo / mx * 100}%;background:${ST[a.estado][2]}"></i></div></div><div class="money">${cop(p.costo)}<small>estimado</small></div></div>`; }).join('')}</div>
    <div class="card"><h3>Cómo se financia</h3><div class="kpi"><b>${cop(tot)}</b><span>total estimado del plan</span></div>
    <div class="meter"><i style="width:${fd / (tot || 1) * 100}%;background:var(--g)"></i><i style="width:${(tot - fd) / (tot || 1) * 100}%;background:var(--o)"></i></div>
    <div class="leg"><span style="--c:var(--g)">Fondo de imprevistos: ${cop(fd)}</span><span style="--c:var(--o)">Por decidir: ${cop(tot - fd)}</span></div>
    <p class="note">Saldo del fondo: ${cop(E.fondoImprevistos)}. La Ley 675 de 2001 (art. 35) exige que el fondo reciba al menos el 1% del presupuesto anual: ${cop(E.presupuestoAnual * .01)} sobre ${cop(E.presupuestoAnual)}.</p>
    <p class="note">Costos estimados a partir del diagnóstico; se confirman con cotizaciones.</p></div></div>`;
  },
  informe() {
    const tot = total(), cub = cubiertasPorFondo(), resto = P.map((p, i) => i + 1).filter(n => !cub.includes(n));
    return head('Informe para la asamblea', 'Una página para proyectar y compartir con el consejo', E.asamblea && `<button class="btn${I.compartido ? ' done' : ''}" id="share"${I.compartido ? ' disabled' : ''}>${I.compartido ? `Compartido · ${I.revisiones} de ${E.consejeros} lo revisaron` : 'Compartir con el consejo'}</button>`) +
    `<div class="paper"><header><div><b style="font-size:19px">Informe técnico · ${esc(E.nombre)}</b><div class="note" style="margin:2px 0 0">${E.asamblea ? `${esc(E.asamblea.tipo)} · ${fmt(E.asamblea.fecha)}` : 'Sin asamblea programada'}</div></div><img src="img/edifolio-logo.png" alt="Edifolio"></header>
    <p style="margin:0">De ${A.length} activos revisados, ${cnt('u')} ${cnt('u') === 1 ? 'requiere' : 'requieren'} atención urgente y ${cnt('r')} ${cnt('r') === 1 ? 'debe' : 'deben'} revisarse.${cub.length ? ` ${cub.length > 1 ? 'Las prioridades' : 'La prioridad'} ${lista(cub)} ${cub.length > 1 ? 'caben' : 'cabe'} en el fondo de imprevistos` : ''}${resto.length ? `; ${resto.length > 1 ? 'las' : 'la'} ${lista(resto)} ${resto.length > 1 ? 'requieren' : 'requiere'} decisión de la asamblea.` : '.'}</p>
    <h4>Estado de los activos</h4><div class="sum">${['u', 'r', 'b'].map(s => `<div class="${ST[s][1]}"><b>${cnt(s)}</b>${ST[s][0]}</div>`).join('')}</div>
    <h4>Prioridades propuestas</h4><table class="stack"><thead><tr><th>#</th><th>Activo e intervención</th><th>Plazo</th><th>Costo estimado</th></tr></thead><tbody>${P.map((p, i) => `<tr><td data-l="#">${i + 1}</td><td data-l="Intervención"><b>${esc(an(p.activo))}</b> · ${esc(p.titulo)}</td><td data-l="Plazo">${esc(p.plazo)}</td><td data-l="Costo" class="nw">${cop(p.costo)}</td></tr>`).join('')}<tr><td></td><td data-l=""><b>Total</b></td><td></td><td data-l="Total" class="nw"><b>${cop(tot)}</b></td></tr></tbody></table>
    <div class="sign"><div>Diagnóstico firmado por ingeniera civil con matrícula profesional vigente · BRIICU<br>Inspección visual de los activos contratados.</div><div class="qr">${qr()}<span>Hecho con Edifolio<br>Escanea para ver el expediente</span></div></div></div>`;
  }
};
function nav() { $('nav').innerHTML = SCR.map(s => `<button class="nav" data-go="${s[0]}" ${scr === s[0] ? 'aria-current="page"' : ''}>${ico(s[0])}${s[1]}</button>`).join(''); }
function admin() { nav(); $('main').innerHTML = `<div class="wrap">${S[scr]()}</div>`; document.title = `${SCR.find(s => s[0] === scr)[1]} · Edifolio`; }

/* ---------- Consejo ---------- */
function ring() {
  const t = A.length; let a0 = 0, o = '';
  ['u', 'r', 'b'].forEach(s => { const v = cnt(s) / t * Math.PI * 2, a1 = a0 + v, R = 36, c = 43; if (!v) return; const x0 = c + R * Math.sin(a0), y0 = c - R * Math.cos(a0), x1 = c + R * Math.sin(a1 - .04), y1 = c - R * Math.cos(a1 - .04); o += `<path d="M${x0} ${y0}A${R} ${R} 0 ${v > Math.PI ? 1 : 0} 1 ${x1} ${y1}" fill="none" stroke="${ST[s][2]}" stroke-width="11"/>`; a0 = a1; });
  return `<svg viewBox="0 0 86 86" aria-hidden="true">${o}<text x="43" y="49" text-anchor="middle" font-size="19" font-weight="700" fill="#16231F">${t}</text></svg>`;
}
const C = {
  inicio() {
    const mant = proximosMantenimientos();
    return `<div class="card" style="background:var(--g);color:#fff;border:0"><div style="font-size:13px;color:#BFD8D5">Próxima asamblea</div><b style="font-size:20px">${E.asamblea ? `${fmt(E.asamblea.fecha)} · ${enDias(E.asamblea.fecha)}` : 'Por programar'}</b><div style="font-size:13px;color:#D5E6E3;margin-top:4px">${I.compartido ? 'El informe técnico ya está listo' : 'La administración está preparando el informe'}</div></div>
    <div class="card"><div class="ring">${ring()}<div><b>Estado del edificio</b><div style="font-size:13.5px;margin-top:4px">${['u', 'r', 'b'].map(s => `<div><span class="st ${ST[s][1]}">${cnt(s)} ${ST[s][0].toLowerCase()}</span></div>`).join('')}</div></div></div></div>
    <div class="card"><b>Prioridades para la asamblea</b>${P.map((p, i) => `<button class="mrow" data-ca="${p.activo}"><span><b>${i + 1}. ${esc(an(p.activo))}</b><br><span class="note" style="margin:0">${esc(p.titulo)}</span></span><span class="money" style="font-size:14px">${cop(p.costo)}</span></button>`).join('')}</div>
    ${mant.length ? `<div class="card">${mant.map(a => `<div class="al" style="padding:4px 0;border:0"><i style="background:#E5A100"></i><div>Mantenimiento de ${esc(lower1(a.nombre))} ${enDias(a.mantenimiento)}<small>${esc(a.responsable)} · ${fmt(a.mantenimiento)}</small></div></div>`).join('')}</div>` : ''}`;
  },
  activos() {
    if (cAsset) {
      const a = act(cAsset);
      return `<button class="back" data-cb>‹ Activos</button><div class="card"><div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start"><div><b style="font-size:18px">${esc(a.nombre)}</b><div class="note" style="margin:0">${esc(a.zona)}</div></div>${st(a.estado)}</div><div class="dl" style="grid-template-columns:1fr 1fr">${a.datos.slice(0, 2).map(d => `<div><small>${esc(d[0])}</small><b>${esc(d[1])}</b></div>`).join('')}</div><b>Hallazgos</b><ul class="h" style="font-size:14px">${a.hallazgos.map(h => `<li>${esc(h)}</li>`).join('')}</ul></div>
      <div class="card"><b>Última intervención</b><div style="font-size:14px;margin-top:4px">${fmt(a.ultima)} · ${esc(a.responsable)}</div><div class="note">Próximo paso: ${esc(a.proximo)}</div></div>`;
    }
    return `<div class="card">${A.map(a => `<button class="mrow" data-ca="${a.id}"><b>${esc(a.nombre)}</b>${st(a.estado)}</button>`).join('')}</div>`;
  },
  informe() {
    return `<div class="card"><b style="font-size:17px">Informe técnico para la asamblea</b><div class="note" style="margin:2px 0 10px">${esc(E.nombre)}${E.asamblea ? ` · ${fmt(E.asamblea.fecha)}` : ''}</div><div class="sum" style="grid-template-columns:repeat(3,1fr)">${['u', 'r', 'b'].map(s => `<div class="${ST[s][1]}" style="padding:8px 4px"><b style="font-size:22px">${cnt(s)}</b><span style="font-size:12px">${ST[s][0]}</span></div>`).join('')}</div>
    ${P.map((p, i) => `<div class="mrow" style="cursor:default"><span><b>${i + 1}. ${esc(an(p.activo))}</b><br><span class="note" style="margin:0">${esc(p.fuente)}</span></span><span class="money" style="font-size:14px">${cop(p.costo)}</span></div>`).join('')}
    <div class="mrow" style="cursor:default"><b>Total estimado</b><span class="money" style="font-size:15px">${cop(total())}</span></div></div>
    <div class="card"><div class="qr">${qr()}<span style="font-size:13px">Diagnóstico firmado por ingeniera de BRIICU.<br>Hecho con Edifolio.</span></div></div>
    ${!E.asamblea ? '' : U.rol === 'consejero'
      ? `<button class="btn${I.revisadoPorMi ? ' done' : ''}" id="rev" style="width:100%;justify-content:center">${I.revisadoPorMi ? 'Revisado' : 'Confirmo que revisé el informe'}</button>`
      : `<p class="note" style="text-align:center">${I.revisiones} de ${E.consejeros} consejeros confirmaron la revisión.</p>`}`;
  }
};
function cons(top = true) {
  $('tabs').innerHTML = CT.map(t => `<button data-ct="${t[0]}" ${cTab === t[0] ? 'aria-current="page"' : ''}>${ico(t[0])}${t[1]}</button>`).join('');
  $('phb').innerHTML = C[cTab]();
  document.title = `${CT.find(t => t[0] === cTab)[1]} · Edifolio`;
  if (top) window.scrollTo(0, 0);
}

/* ---------- Navegación ---------- */
function render() {
  $('loginView').hidden = $('errorView').hidden = true;
  $('adminView').hidden = view !== 'admin';
  $('consView').hidden = view !== 'cons';
  document.body.classList.toggle('v-cons', view === 'cons');
  view === 'admin' ? admin() : cons();
}
function fromHash() {
  if (!U) return;
  const m = location.hash.slice(1).match(/^(admin|consejero)-([a-z]+)$/);
  if (m && m[1] === 'admin' && S[m[2]] && U.rol === 'admin') { view = 'admin'; scr = m[2]; }
  else if (m && m[1] === 'consejero' && C[m[2]]) { view = 'cons'; cTab = m[2]; cAsset = null; }
  else view = U.rol === 'admin' && !movil.matches ? 'admin' : 'cons';
  render();
}
const go = h => { if (location.hash === '#' + h) fromHash(); else location.hash = h; };
// Al cruzar el ancho de celular, pasa a la vista que corresponde al dispositivo.
movil.addEventListener('change', () => { if (!U) return; history.replaceState(null, '', location.pathname + location.search); fromHash(); });

function toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2600); }

/* Registrar intervención */
function abrirRegistro() {
  if (!A.length) return toast('El edificio aún no tiene activos registrados');
  const a0 = scr === 'activos' ? sel : (filt !== 'todos' ? filt : A[0].id);
  $('f-a').innerHTML = A.map(a => `<option value="${a.id}" ${a.id === a0 ? 'selected' : ''}>${esc(a.nombre)}</option>`).join('');
  $('f-d').value = hoyISO(); $('f-d').max = hoyISO();
  $('f-t').value = ''; $('f-s').value = '';
  $('f-w').value = act(a0).responsable;
  $('modal').classList.add('on'); $('f-t').focus();
}
const cerrar = () => $('modal').classList.remove('on');
$('f-a').addEventListener('change', () => { $('f-w').value = act($('f-a').value).responsable; });
$('f-c').onclick = cerrar;
$('modal').addEventListener('click', e => { if (e.target.id === 'modal') cerrar(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') cerrar(); });
$('form').addEventListener('submit', async e => {
  e.preventDefault();
  const id = $('f-a').value;
  if (!await guardar('POST', '/intervenciones', { activo: id, fecha: $('f-d').value, tipo: $('f-t').value, responsable: $('f-w').value, soporte: $('f-s').value })) return;
  cerrar(); sel = id; admin(); toast('Intervención guardada en el expediente de ' + an(id));
});

document.addEventListener('click', async e => {
  const t = e.target.closest('button,tr'); if (!t) return;
  if (t.dataset.go) go('admin-' + t.dataset.go);
  else if (t.dataset.asset) { sel = t.dataset.asset; go('admin-activos'); }
  else if (t.dataset.sel) { sel = t.dataset.sel; admin(); }
  else if (t.dataset.f) { filt = t.dataset.f; admin(); }
  else if (t.id === 'reg') abrirRegistro();
  else if (t.hasAttribute('data-salir')) salir();
  else if (t.id === 'retry') iniciar();
  else if (t.id === 'share') { if (await guardar('POST', '/informe/compartir')) { admin(); toast(`Informe compartido con los ${E.consejeros} consejeros`); } }
  else if (t.dataset.ct) { cTab = t.dataset.ct; cAsset = null; go('consejero-' + cTab); }
  else if (t.dataset.ca) { cTab = 'activos'; cAsset = t.dataset.ca; cons(); }
  else if (t.hasAttribute('data-cb')) { cAsset = null; cons(); }
  else if (t.id === 'rev') { if (await guardar(I.revisadoPorMi ? 'DELETE' : 'PUT', '/informe/revision')) { cons(false); if (I.revisadoPorMi) toast('Tu revisión quedó registrada'); } }
});

/* ---------- Sesión ---------- */
function mostrarSolo(id) {
  cerrar();
  ['adminView', 'consView', 'loginView', 'errorView'].forEach(v => { $(v).hidden = v !== id; });
  document.body.classList.remove('v-cons');
  document.title = 'Edifolio';
}
function mostrarIngreso(mensaje = '') {
  U = null;
  mostrarSolo('loginView');
  $('l-e').textContent = mensaje;
  $('l-p').value = '';
  $($('l-c').value ? 'l-p' : 'l-c').focus();
}
async function iniciar() {
  try { recibir(await api('GET', '/expediente')); }
  catch (e) {
    if (e.estado === 401) return mostrarIngreso();
    mostrarSolo('errorView');
    $('err').textContent = e.message;
    return;
  }
  document.querySelectorAll('[data-e="nombre"]').forEach(n => n.textContent = E.nombre);
  $('bldSub').textContent = `${E.apartamentos} apartamentos · ${E.ciudad}`;
  $('adminName').textContent = E.administracion;
  fromHash();
}
async function salir() {
  try { await api('DELETE', '/sesion'); } catch (e) { return toast(e.message); }
  history.replaceState(null, '', location.pathname);
  scr = 'panel'; filt = 'todos'; sel = null; cTab = 'inicio'; cAsset = null;
  mostrarIngreso();
}
$('login').addEventListener('submit', async e => {
  e.preventDefault();
  const b = $('l-b'); b.disabled = true; $('l-e').textContent = '';
  try {
    await api('POST', '/sesion', { correo: $('l-c').value, clave: $('l-p').value });
    $('l-p').value = '';
    await iniciar();
  } catch (err) { $('l-e').textContent = err.message; }
  finally { b.disabled = false; }
});

window.addEventListener('hashchange', fromHash);
iniciar();
})();
