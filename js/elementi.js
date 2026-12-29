// Elementi della pagina usati da tutte le viste.
export const $ = id => document.getElementById(id);

/** Crea un elemento. Il testo passa sempre da nodi di testo: i dati importati non diventano mai HTML. */
export function h(tag, attr = {}, ...figli) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attr)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (['value', 'checked', 'disabled', 'open', 'max'].includes(k) && !(k === 'max' && tag !== 'progress')) e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...figli.flat(Infinity).filter(f => f != null && f !== false));
  return e;
}
export function icona(d) {
  const [s, t] = ['svg', 'path'].map(n => document.createElementNS('http://www.w3.org/2000/svg', n));
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); t.setAttribute('d', d); s.append(t); return s;
}
export const bottone = (t, onclick, classe) => h('button', { type: 'button', class: classe, onclick }, t);
export const campo = (t, ctrl) => h('label', { class: 'campo' }, h('span', {}, t), ctrl);
export const spunte = (titolo, voci, scelti) => h('fieldset', {}, h('legend', {}, titolo), h('div', { class: 'scelte' }, voci.map(([v, t]) => h('label', {}, h('input', { type: 'checkbox', value: v, checked: scelti.includes(v) }), t))));
export const lette = fs => [...fs.querySelectorAll('input:checked')].map(i => i.value);
export const elenco = t => t.split(/[,\n;]/).map(x => x.trim()).filter(Boolean);

let timer;
const avvisoBreve = $('messaggio');
export function messaggio(t) {
  const m = avvisoBreve, d = $('finestra');
  // Con una finestra aperta il resto della pagina e' inerte: il messaggio va messo li' dentro.
  (d.open ? d : document.body).append(m); m.textContent = t;
  if (m.showPopover) { if (m.matches(':popover-open')) m.hidePopover(); m.showPopover(); }
  clearTimeout(timer); timer = setTimeout(() => { m.textContent = ''; m.hidePopover?.(); }, 4500);
}
export function apri(...figli) { const d = $('finestra'); d.replaceChildren(...figli.flat(Infinity).filter(Boolean));
  // I pulsanti finali restano visibili anche nelle finestre lunghe.
  const u = d.lastElementChild, fine = u.matches('form') ? u.lastElementChild : u; if (fine.matches('.azioni')) fine.classList.add('fondo');
  if (!d.open) d.showModal(); d.scrollTop = 0; }
export const chiudi = () => $('finestra').close();
export const annulla = () => bottone('Chiudi', chiudi);
export async function copia(t) {
  try { await navigator.clipboard.writeText(t); messaggio('Testo copiato'); }
  catch { apri(h('h2', {}, 'Copia questo testo'), h('textarea', { readonly: true, value: t }), annulla()); }
}
