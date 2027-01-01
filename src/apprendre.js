// 📖 Ce qui est appris et ce qui ne l'est pas encore : on n'interroge que sur ce qui a été lu.
// Fonctions pures (testables à part), sans accès à l'écran.
const strip = (t) => String(t || '').replace(/<[^>]+>/g, '');
const norm = (t) => strip(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const STOP = new Set('dans avec pour sont cette plus entre elle leur leurs comme mais tout tous sans sous chez quelle quel quels quelles est ce que les des une qui par sur aux ses ces son nous vous ils elles fait faire etre avoir peut'.split(' '));
const words = (t) => norm(t).split(' ').filter((w) => w.length > 2 && !STOP.has(w)).map((w) => (w.length > 5 ? w.replace(/(s|x|es|ent)$/, '') : w));

/* ---------- blocs libres du cours ---------- */
const s = (v) => (typeof v === 'string' ? v : v == null ? '' : String(v));
const arr = (v) => (Array.isArray(v) ? v : []);
const clampBox = (b) => { const n = arr(b).map(Number); if (n.length !== 4 || n.some((x) => !isFinite(x))) return null; const c = n.map((x) => Math.max(0, Math.min(1000, x))); return c[2] - c[0] > 4 && c[3] - c[1] > 4 ? c : null; };
export const BLOCS = ['texte', 'tableau', 'frise', 'chaine', 'carte', 'schema', 'methode', 'attention', 'astuce', 'analogie'];
export function normBlocs(list) {
  return arr(list).map((b) => {
    if (!b || !BLOCS.includes(b.type)) return null;
    const o = { type: b.type }; if (b.titre) o.titre = s(b.titre);
    const steps = () => arr(b.etapes).map((e) => (typeof e === 'string' ? { t: e, d: '' } : e && e.t ? { t: s(e.t), d: s(e.d) } : null)).filter(Boolean).slice(0, 12);
    if (['texte', 'attention', 'astuce', 'analogie'].includes(b.type)) { o.t = s(b.t || b.texte); return o.t ? o : null; }
    if (b.type === 'tableau') {
      o.colonnes = arr(b.colonnes).map(s).slice(0, 5); const n = o.colonnes.length;
      o.lignes = arr(b.lignes).filter(Array.isArray).map((l) => [...l.map(s), ...Array(5).fill('')].slice(0, n)).slice(0, 14);
      return n >= 2 && o.lignes.length ? o : null;
    }
    if (b.type === 'carte') { o.centre = s(b.centre); o.branches = arr(b.branches).filter((x) => x && x.t).map((x) => ({ t: s(x.t), l: arr(x.l).map(s).filter(Boolean).slice(0, 6) })).slice(0, 8); return o.centre && o.branches.length > 1 ? o : null; }
    if (b.type === 'schema') {
      o.photo = Number(b.photo) || 1; const box = clampBox(b.box); if (box) o.box = box;
      if (b.img) { o.img = s(b.img); o.w = Number(b.w) || 1; o.h = Number(b.h) || 1; }
      if (b.pid) o.pid = s(b.pid);
      o.legendes = arr(b.legendes).filter((x) => x && x.n).map((x) => { const l = { n: s(x.n), role: s(x.role) }, bx = clampBox(x.box); if (bx) l.box = bx; if (x.rel) l.rel = arr(x.rel).map(Number); return l; }).slice(0, 16);
      o.explication = s(b.explication);
      return o.box || o.img || o.legendes.length ? o : null;
    }
    o.etapes = steps(); if (b.type === 'chaine' && b.boucle) o.boucle = true;
    return o.etapes.length > 1 ? o : null;
  }).filter(Boolean).slice(0, 8);
}
const TYPES = ['coeur', 'comprendre', 'refaire'];
export const normHow = (a) => (a && typeof a === 'object' && a.comment ? { type: TYPES.includes(a.type) ? a.type : 'comprendre', comment: s(a.comment) } : null);
export function blocText(b) {
  return [b.titre, b.t, b.centre, ...(b.colonnes || []), ...(b.lignes || []).flat(), ...(b.branches || []).flatMap((x) => [x.t, ...x.l]), ...(b.etapes || []).flatMap((e) => [e.t, e.d]), ...(b.legendes || []).flatMap((l) => [l.n, l.role]), b.explication].filter(Boolean).join('\n');
}

/* ---------- parties et questions ---------- */
const resume = (ch) => ((ch.pack || {}).resume || []);
export const partsOf = (ch) => resume(ch).map((r, i) => ({ r, i })).filter((o) => !(ch.skip || {})['r' + o.i]);
// known : nombre de parties déjà connues (les parties ajoutées ensuite restent à apprendre)
export const partDone = (ch, i) => i < (ch.known || 0) || !!(((ch.guide || {}).done || {})[i]);
export const learned = (ch) => partsOf(ch).every((o) => partDone(ch, o.i));
export const learnPct = (ch) => { const p = partsOf(ch); return p.length ? Math.round((p.filter((o) => partDone(ch, o.i)).length / p.length) * 100) : 100; };
export const setKnown = (ch) => { ch.known = resume(ch).length; };

const memo = new WeakMap();
function bags(ch) {
  const r = resume(ch), m = memo.get(r);
  if (m && m.n === r.length) return m.b;
  const b = r.map((x) => new Set(words([x.titre, x.texte, ...(x.points || []), x.retenir, x.exemple, ...(x.blocs || []).map(blocText)].join(' '))));
  memo.set(r, { n: r.length, b }); return b;
}
const textOf = (it) => { const x = it.x; return it.t === 'v' ? [x.terme, x.terme, x.def] : it.t === 'd' ? [x.q, x.rep, ...(x.mots || []).map((g) => g[0])] : it.t === 'q' ? [x.q, ...(Array.isArray(x.bonnes) ? x.bonnes : [x.bonne]).map((k) => x.choix[k]), x.expl] : [x.corr || x.a, x.expl]; };
// Partie du cours à laquelle se rattache une question (-1 si on ne sait pas)
export function partOf(ch, it) {
  const B = bags(ch), w = [...new Set(words(textOf(it).join(' ')))];
  // un mot présent dans peu de parties compte plus qu'un mot présent partout
  let best = -1, top = 0;
  B.forEach((b, i) => { const v = w.reduce((a, x) => a + (b.has(x) ? 1 / B.filter((c) => c.has(x)).length : 0), 0); if (v > top + 1e-9) { top = v; best = i; } });
  return top >= 0.9 ? best : -1;
}
// Peut-on poser cette question ? Oui si sa partie est apprise, si elle a déjà été posée, ou si c'est un mot ajouté par l'élève.
export function ready(ch, it) {
  if (learned(ch)) return true;
  if ((ch.srs || {})[it.id] || (it.x && it.x.me)) return true;
  const p = partOf(ch, it);
  return p >= 0 && partDone(ch, p);
}
// Chapitres travaillés avant la lecture guidée : leur cours compte comme appris
export const migrateKnown = (chs) => Object.values(chs || {}).forEach((c) => { if (c.known == null && Object.keys(c.srs || {}).length) setKnown(c); });
