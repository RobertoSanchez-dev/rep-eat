// ============================================================
//  Recetario — lógica del cliente (sin framework, sin build)
// ============================================================

const appEl = document.getElementById('app');
const sheetEl = document.getElementById('sheet');
const sheetContent = document.getElementById('sheet-content');

// ---------- API ----------
const api = {
  async get(url) { const r = await fetch(url); if (!r.ok) throw new Error(await errMsg(r)); return r.json(); },
  async post(url, body) {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error(await errMsg(r)); return r.json();
  },
  async put(url, body) {
    const r = await fetch(url, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error(await errMsg(r)); return r.json();
  },
  async del(url) { const r = await fetch(url, { method: 'DELETE' }); if (!r.ok) throw new Error(await errMsg(r)); return r.json(); },
  async upload(file, tipo, padreId) {
    const fd = new FormData();
    fd.append('foto', file); fd.append('tipo_padre', tipo); fd.append('padre_id', padreId);
    const r = await fetch('/api/fotos', { method: 'POST', body: fd });
    if (!r.ok) throw new Error(await errMsg(r)); return r.json();
  },
};
async function errMsg(r) { try { return (await r.json()).error || r.statusText; } catch { return r.statusText; } }

// ---------- utils ----------
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function fecha(s) {
  if (!s) return '';
  const d = new Date(s.replace(' ', 'T') + (s.includes('Z') ? '' : 'Z'));
  return d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });
}
function scoreClass(n) { return n == null ? 'score score--none' : 'score'; }
function scoreText(n) { return n == null ? 's/n' : n; }
function tagsHtml(str) {
  const t = (str || '').split(',').map((x) => x.trim()).filter(Boolean);
  return t.length ? `<div class="tags">${t.map((x) => `<span class="tag">${esc(x)}</span>`).join('')}</div>` : '';
}
function toast(msg) {
  const el = document.createElement('div');
  el.className = 'toast'; el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2200);
}
function spinner() { appEl.innerHTML = '<div class="spinner">cargando…</div>'; }

// ---------- Bottom sheet ----------
function openSheet(html) {
  sheetContent.innerHTML = html;
  sheetEl.hidden = false;
  document.body.style.overflow = 'hidden';
}
function closeSheet() {
  sheetEl.hidden = true;
  sheetContent.innerHTML = '';
  document.body.style.overflow = '';
}
sheetEl.addEventListener('click', (e) => { if (e.target.dataset.close !== undefined) closeSheet(); });

// selector de nota reutilizable (1..10)
function ratingWidget(name, current) {
  let b = '';
  for (let i = 1; i <= 10; i++) {
    b += `<button type="button" data-rate="${name}" data-val="${i}" aria-pressed="${current === i}">${i}</button>`;
  }
  return `<div class="rating" data-rating="${name}">${b}<input type="hidden" name="${name}" value="${current ?? ''}"></div>`;
}
// activa la lógica del selector dentro de un contenedor
function wireRatings(root) {
  root.querySelectorAll('[data-rating]').forEach((group) => {
    group.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-rate]');
      if (!btn) return;
      const val = Number(btn.dataset.val);
      const hidden = group.querySelector('input[type=hidden]');
      const already = hidden.value === String(val);
      hidden.value = already ? '' : val;
      group.querySelectorAll('[data-rate]').forEach((b) => b.setAttribute('aria-pressed', !already && Number(b.dataset.val) === val));
    });
  });
}

// ---------- Navegación ----------
let currentView = 'recetas';
const tabsEl = document.getElementById('tabs');
tabsEl.addEventListener('click', (e) => {
  const t = e.target.closest('.tab'); if (!t) return;
  go(t.dataset.view);
});
function setTab(v) {
  tabsEl.querySelectorAll('.tab').forEach((t) => t.setAttribute('aria-selected', t.dataset.view === v));
}
function go(view, param) {
  currentView = view;
  if (view === 'recetas') { setTab('recetas'); renderRecetas(); }
  else if (view === 'receta') { setTab('recetas'); renderReceta(param); }
  else if (view === 'restaurantes') { setTab('restaurantes'); renderRestaurantes(); }
  else if (view === 'restaurante') { setTab('restaurantes'); renderRestaurante(param); }
  window.scrollTo(0, 0);
}

// ============================================================
//  RECETAS
// ============================================================
async function renderRecetas() {
  spinner();
  let recetas;
  try { recetas = await api.get('/api/recetas'); }
  catch (e) { appEl.innerHTML = `<div class="empty"><p>No se pudo cargar. ${esc(e.message)}</p></div>`; return; }

  const lista = recetas.length ? `<div class="cards">${recetas.map((r) => `
    <div class="card" data-open-receta="${r.id}">
      <div class="${scoreClass(r.ultima_nota)}">${scoreText(r.ultima_nota)}</div>
      <div class="card__body">
        <div class="card__title">${esc(r.nombre)}</div>
        <div class="card__meta">${r.veces ? `Cocinada ${r.veces}× · última ${fecha(r.ultima_fecha)}` : 'Aún no cocinada'}</div>
      </div>
      <span class="stamp stamp--${r.estado}">${r.estado === 'final' ? 'final' : 'probando'}</span>
    </div>`).join('')}</div>`
    : `<div class="empty"><div class="empty__mark">🥘</div><p>Tu cuaderno está vacío. Apunta la primera receta y ve puntuándola cada vez que la cocines.</p></div>`;

  appEl.innerHTML = `
    <div class="view-head"><h2>Recetas</h2><span class="count">${recetas.length} en el cuaderno</span></div>
    ${lista}
    <button class="fab" data-new-receta>+ Nueva receta</button>`;

  appEl.querySelectorAll('[data-open-receta]').forEach((el) => el.addEventListener('click', () => go('receta', el.dataset.openReceta)));
  appEl.querySelector('[data-new-receta]').addEventListener('click', formNuevaReceta);
}

async function renderReceta(id) {
  spinner();
  let r;
  try { r = await api.get(`/api/recetas/${id}`); }
  catch (e) { appEl.innerHTML = `<div class="empty"><p>${esc(e.message)}</p></div>`; return; }

  const cocinados = r.cocinados || [];
  const media = cocinados.filter((c) => c.nota != null);
  const avg = media.length ? (media.reduce((a, c) => a + c.nota, 0) / media.length).toFixed(1) : null;

  const bitacora = cocinados.length ? `<div class="log">${cocinados.map((c, i) => `
    <div class="log__entry">
      <div class="log__dot"></div>
      <div class="log__card">
        <div class="log__top">
          <div class="${scoreClass(c.nota)}">${scoreText(c.nota)}</div>
          <div>
            <div class="log__n">Intento nº ${cocinados.length - i}</div>
            <div class="log__date">${fecha(c.fecha)}</div>
          </div>
        </div>
        ${c.comentarios ? `<div class="log__field"><div class="log__label">Notas</div><div class="prose">${esc(c.comentarios)}</div></div>` : ''}
        ${c.mejoras ? `<div class="log__improve"><div class="log__label">Para la próxima</div><div class="prose">${esc(c.mejoras)}</div></div>` : ''}
        ${c.fotos && c.fotos.length ? `<div class="log__photos">${c.fotos.map((f) => `<img src="${f.thumb}" loading="lazy">`).join('')}</div>` : ''}
        <div style="margin-top:12px;display:flex;gap:8px">
          <label class="btn btn--ghost btn--sm">📷 Foto<input type="file" accept="image/*" hidden data-photo-cocinado="${c.id}"></label>
          <button class="btn btn--danger btn--sm" data-del-cocinado="${c.id}">Borrar</button>
        </div>
      </div>
    </div>`).join('')}</div>` : '<p class="prose" style="color:var(--ink-soft)">Todavía no la has cocinado. Cuando la pruebes, registra el intento con su nota.</p>';

  appEl.innerHTML = `
    <button class="back" data-back>← Recetas</button>
    <div class="detail-head">
      <span class="stamp stamp--${r.estado}">${r.estado === 'final' ? 'receta final' : 'en pruebas'}</span>
      <h1 class="detail-title">${esc(r.nombre)}</h1>
      <div class="detail-sub">
        ${avg ? `<span>media <b class="log__n">${avg}</b></span>` : ''}
        <span>${cocinados.length} ${cocinados.length === 1 ? 'intento' : 'intentos'}</span>
      </div>
      ${tagsHtml(r.etiquetas)}
    </div>
    ${r.ingredientes ? `<div class="detail-block"><h3>Ingredientes</h3><div class="prose">${esc(r.ingredientes)}</div></div>` : ''}
    ${r.pasos ? `<div class="detail-block"><h3>Preparación</h3><div class="prose">${esc(r.pasos)}</div></div>` : ''}
    <div class="detail-block">
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:16px">
        <button class="btn btn--honey" data-new-cocinado>+ Registrar intento</button>
        <button class="btn btn--ghost btn--sm" data-edit-receta>Editar</button>
        ${r.estado === 'probando'
          ? `<button class="btn btn--ghost btn--sm" data-estado="final">Marcar como final</button>`
          : `<button class="btn btn--ghost btn--sm" data-estado="probando">Reabrir pruebas</button>`}
      </div>
      <h3>Bitácora</h3>
      ${bitacora}
    </div>`;

  appEl.querySelector('[data-back]').addEventListener('click', () => go('recetas'));
  appEl.querySelector('[data-new-cocinado]').addEventListener('click', () => formNuevoCocinado(r.id));
  appEl.querySelector('[data-edit-receta]').addEventListener('click', () => formEditarReceta(r));
  appEl.querySelector('[data-estado]')?.addEventListener('click', async (e) => {
    await api.put(`/api/recetas/${r.id}`, { estado: e.target.dataset.estado });
    renderReceta(r.id);
  });
  appEl.querySelectorAll('[data-del-cocinado]').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm('¿Borrar este intento?')) return;
    await api.del(`/api/cocinados/${b.dataset.delCocinado}`); toast('Intento borrado'); renderReceta(r.id);
  }));
  appEl.querySelectorAll('[data-photo-cocinado]').forEach((inp) => inp.addEventListener('change', async () => {
    if (!inp.files[0]) return;
    toast('Subiendo foto…');
    try { await api.upload(inp.files[0], 'cocinado', inp.dataset.photoCocinado); renderReceta(r.id); }
    catch (e) { toast('Error: ' + e.message); }
  }));
}

function formNuevaReceta() {
  openSheet(`
    <h2>Nueva receta</h2>
    <form data-form="receta">
      <div class="field"><label>Nombre</label><input name="nombre" required autofocus placeholder="Lentejas de la abuela"></div>
      <div class="field"><label>Etiquetas <span style="font-weight:400">(separadas por comas)</span></label><input name="etiquetas" placeholder="legumbres, invierno, rápida"></div>
      <div class="field"><label>Ingredientes</label><textarea name="ingredientes" placeholder="300 g de lentejas&#10;1 cebolla&#10;…"></textarea></div>
      <div class="field"><label>Preparación</label><textarea name="pasos" placeholder="1. Sofreír la cebolla…"></textarea></div>
      <div class="sheet-actions">
        <button type="button" class="btn btn--ghost btn--block" data-close>Cancelar</button>
        <button type="submit" class="btn btn--primary btn--block">Guardar receta</button>
      </div>
    </form>`);
  sheetContent.querySelector('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    try {
      const { id } = await api.post('/api/recetas', Object.fromEntries(f));
      closeSheet(); toast('Receta guardada'); go('receta', id);
    } catch (err) { toast('Error: ' + err.message); }
  });
}

function formEditarReceta(r) {
  openSheet(`
    <h2>Editar receta</h2>
    <form data-form="editar">
      <div class="field"><label>Nombre</label><input name="nombre" required value="${esc(r.nombre)}"></div>
      <div class="field"><label>Etiquetas</label><input name="etiquetas" value="${esc(r.etiquetas)}"></div>
      <div class="field"><label>Ingredientes</label><textarea name="ingredientes">${esc(r.ingredientes)}</textarea></div>
      <div class="field"><label>Preparación</label><textarea name="pasos">${esc(r.pasos)}</textarea></div>
      <div class="sheet-actions">
        <button type="button" class="btn btn--danger" data-del>Eliminar</button>
        <button type="submit" class="btn btn--primary btn--block">Guardar cambios</button>
      </div>
    </form>`);
  const form = sheetContent.querySelector('form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    await api.put(`/api/recetas/${r.id}`, Object.fromEntries(new FormData(e.target)));
    closeSheet(); toast('Guardado'); renderReceta(r.id);
  });
  form.querySelector('[data-del]').addEventListener('click', async () => {
    if (!confirm('¿Eliminar la receta y toda su bitácora?')) return;
    await api.del(`/api/recetas/${r.id}`); closeSheet(); toast('Receta eliminada'); go('recetas');
  });
}

function formNuevoCocinado(recetaId) {
  openSheet(`
    <h2>Registrar intento</h2>
    <form data-form="cocinado">
      <div class="field"><label>¿Qué nota le pones? (1–10)</label>${ratingWidget('nota', null)}</div>
      <div class="field"><label>Notas de esta vez</label><textarea name="comentarios" placeholder="Quedó un poco espesa, buen sabor…"></textarea></div>
      <div class="field"><label>Mejoras para la próxima</label><textarea name="mejoras" placeholder="Menos caldo, añadir comino…"></textarea></div>
      <div class="sheet-actions">
        <button type="button" class="btn btn--ghost btn--block" data-close>Cancelar</button>
        <button type="submit" class="btn btn--honey btn--block">Guardar intento</button>
      </div>
    </form>`);
  wireRatings(sheetContent);
  sheetContent.querySelector('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    d.nota = d.nota ? Number(d.nota) : null;
    try { await api.post(`/api/recetas/${recetaId}/cocinados`, d); closeSheet(); toast('Intento registrado'); renderReceta(recetaId); }
    catch (err) { toast('Error: ' + err.message); }
  });
}

// ============================================================
//  RESTAURANTES
// ============================================================
async function renderRestaurantes() {
  spinner();
  let rest;
  try { rest = await api.get('/api/restaurantes'); }
  catch (e) { appEl.innerHTML = `<div class="empty"><p>No se pudo cargar. ${esc(e.message)}</p></div>`; return; }

  const lista = rest.length ? `<div class="cards">${rest.map((x, i) => {
    const nota = x.nota_global ?? x.media;
    return `<div class="card" data-open-rest="${x.id}">
      <div class="rank">${i + 1}</div>
      <div class="${scoreClass(nota)}">${scoreText(nota)}</div>
      <div class="card__body">
        <div class="card__title">${esc(x.nombre)}</div>
        <div class="card__meta">${[x.tipo_cocina, x.ciudad].filter(Boolean).join(' · ') || '—'}${x.visitas_n ? ` · ${x.visitas_n} ${x.visitas_n === 1 ? 'visita' : 'visitas'}` : ''}</div>
      </div>
    </div>`;
  }).join('')}</div>`
    : `<div class="empty"><div class="empty__mark">🍽️</div><p>Aún no habéis apuntado ningún restaurante. Añadid el primero y empezad el ranking.</p></div>`;

  appEl.innerHTML = `
    <div class="view-head"><h2>Ranking de restaurantes</h2><span class="count">${rest.length} sitios</span></div>
    ${lista}
    <button class="fab" data-new-rest>+ Nuevo sitio</button>`;

  appEl.querySelectorAll('[data-open-rest]').forEach((el) => el.addEventListener('click', () => go('restaurante', el.dataset.openRest)));
  appEl.querySelector('[data-new-rest]').addEventListener('click', formNuevoRestaurante);
}

async function renderRestaurante(id) {
  spinner();
  let r;
  try { r = await api.get(`/api/restaurantes/${id}`); }
  catch (e) { appEl.innerHTML = `<div class="empty"><p>${esc(e.message)}</p></div>`; return; }

  const visitas = r.visitas || [];
  const notas = visitas.filter((v) => v.nota != null);
  const avg = notas.length ? (notas.reduce((a, v) => a + v.nota, 0) / notas.length).toFixed(1) : null;

  const bitacora = visitas.length ? `<div class="log">${visitas.map((v, i) => `
    <div class="log__entry">
      <div class="log__dot"></div>
      <div class="log__card">
        <div class="log__top">
          <div class="${scoreClass(v.nota)}">${scoreText(v.nota)}</div>
          <div>
            <div class="log__n">Visita nº ${visitas.length - i}</div>
            <div class="log__date">${fecha(v.fecha)}${v.precio_por_persona ? ` · ${v.precio_por_persona}€/persona` : ''}</div>
          </div>
        </div>
        ${v.platos ? `<div class="log__field"><div class="log__label">Platos</div><div class="prose">${esc(v.platos)}</div></div>` : ''}
        ${v.comentarios ? `<div class="log__field"><div class="log__label">Comentarios</div><div class="prose">${esc(v.comentarios)}</div></div>` : ''}
        ${v.fotos && v.fotos.length ? `<div class="log__photos">${v.fotos.map((f) => `<img src="${f.thumb}" loading="lazy">`).join('')}</div>` : ''}
        <div style="margin-top:12px;display:flex;gap:8px">
          <label class="btn btn--ghost btn--sm">📷 Foto<input type="file" accept="image/*" hidden data-photo-visita="${v.id}"></label>
          <button class="btn btn--danger btn--sm" data-del-visita="${v.id}">Borrar</button>
        </div>
      </div>
    </div>`).join('')}</div>` : '<p class="prose" style="color:var(--ink-soft)">Sin visitas registradas todavía.</p>';

  appEl.innerHTML = `
    <button class="back" data-back>← Ranking</button>
    <div class="detail-head">
      <h1 class="detail-title">${esc(r.nombre)}</h1>
      <div class="detail-sub">
        ${avg ? `<span>media <b class="log__n">${avg}</b></span>` : ''}
        ${r.nota_global != null ? `<span>vuestro top <b class="log__n">${r.nota_global}</b></span>` : ''}
        <span>${[r.tipo_cocina, r.ciudad].filter(Boolean).join(' · ')}</span>
      </div>
      ${tagsHtml(r.etiquetas)}
    </div>
    <div class="detail-block">
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:16px">
        <button class="btn btn--honey" data-new-visita>+ Registrar visita</button>
        <button class="btn btn--ghost btn--sm" data-edit-rest>Editar</button>
      </div>
      <h3>Bitácora de visitas</h3>
      ${bitacora}
    </div>`;

  appEl.querySelector('[data-back]').addEventListener('click', () => go('restaurantes'));
  appEl.querySelector('[data-new-visita]').addEventListener('click', () => formNuevaVisita(r.id));
  appEl.querySelector('[data-edit-rest]').addEventListener('click', () => formEditarRestaurante(r));
  appEl.querySelectorAll('[data-del-visita]').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm('¿Borrar esta visita?')) return;
    await api.del(`/api/visitas/${b.dataset.delVisita}`); toast('Visita borrada'); renderRestaurante(r.id);
  }));
  appEl.querySelectorAll('[data-photo-visita]').forEach((inp) => inp.addEventListener('change', async () => {
    if (!inp.files[0]) return;
    toast('Subiendo foto…');
    try { await api.upload(inp.files[0], 'visita', inp.dataset.photoVisita); renderRestaurante(r.id); }
    catch (e) { toast('Error: ' + e.message); }
  }));
}

function formNuevoRestaurante() {
  openSheet(`
    <h2>Nuevo restaurante</h2>
    <form data-form="rest">
      <div class="field"><label>Nombre</label><input name="nombre" required autofocus placeholder="Casa Paco"></div>
      <div class="field"><label>Tipo de cocina</label><input name="tipo_cocina" placeholder="Japonesa, tapas…"></div>
      <div class="field"><label>Ciudad</label><input name="ciudad" placeholder="Santa Cruz"></div>
      <div class="field"><label>Etiquetas</label><input name="etiquetas" placeholder="terraza, familiar"></div>
      <div class="sheet-actions">
        <button type="button" class="btn btn--ghost btn--block" data-close>Cancelar</button>
        <button type="submit" class="btn btn--primary btn--block">Añadir</button>
      </div>
    </form>`);
  sheetContent.querySelector('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const { id } = await api.post('/api/restaurantes', Object.fromEntries(new FormData(e.target)));
      closeSheet(); toast('Restaurante añadido'); go('restaurante', id);
    } catch (err) { toast('Error: ' + err.message); }
  });
}

function formEditarRestaurante(r) {
  openSheet(`
    <h2>Editar restaurante</h2>
    <form data-form="editar-rest">
      <div class="field"><label>Nombre</label><input name="nombre" required value="${esc(r.nombre)}"></div>
      <div class="field"><label>Tipo de cocina</label><input name="tipo_cocina" value="${esc(r.tipo_cocina)}"></div>
      <div class="field"><label>Ciudad</label><input name="ciudad" value="${esc(r.ciudad)}"></div>
      <div class="field"><label>Etiquetas</label><input name="etiquetas" value="${esc(r.etiquetas)}"></div>
      <div class="field"><label>Vuestra nota "top" personal <span style="font-weight:400">(opcional, manda sobre la media en el ranking)</span></label>${ratingWidget('nota_global', r.nota_global)}</div>
      <div class="sheet-actions">
        <button type="button" class="btn btn--danger" data-del>Eliminar</button>
        <button type="submit" class="btn btn--primary btn--block">Guardar</button>
      </div>
    </form>`);
  wireRatings(sheetContent);
  const form = sheetContent.querySelector('form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    d.nota_global = d.nota_global ? Number(d.nota_global) : null;
    await api.put(`/api/restaurantes/${r.id}`, d);
    closeSheet(); toast('Guardado'); renderRestaurante(r.id);
  });
  form.querySelector('[data-del]').addEventListener('click', async () => {
    if (!confirm('¿Eliminar el restaurante y sus visitas?')) return;
    await api.del(`/api/restaurantes/${r.id}`); closeSheet(); toast('Eliminado'); go('restaurantes');
  });
}

function formNuevaVisita(restId) {
  openSheet(`
    <h2>Registrar visita</h2>
    <form data-form="visita">
      <div class="field"><label>Nota (1–10)</label>${ratingWidget('nota', null)}</div>
      <div class="field"><label>Platos que probasteis</label><textarea name="platos" placeholder="Croquetas, tartar, tarta de queso…"></textarea></div>
      <div class="field"><label>Comentarios</label><textarea name="comentarios" placeholder="Servicio lento pero comida top…"></textarea></div>
      <div class="field"><label>Precio por persona (€)</label><input name="precio_por_persona" type="number" inputmode="decimal" step="0.5" placeholder="35"></div>
      <div class="sheet-actions">
        <button type="button" class="btn btn--ghost btn--block" data-close>Cancelar</button>
        <button type="submit" class="btn btn--honey btn--block">Guardar visita</button>
      </div>
    </form>`);
  wireRatings(sheetContent);
  sheetContent.querySelector('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    d.nota = d.nota ? Number(d.nota) : null;
    d.precio_por_persona = d.precio_por_persona ? Number(d.precio_por_persona) : null;
    try { await api.post(`/api/restaurantes/${restId}/visitas`, d); closeSheet(); toast('Visita registrada'); renderRestaurante(restId); }
    catch (err) { toast('Error: ' + err.message); }
  });
}

// ---------- arranque ----------
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}
go('recetas');
