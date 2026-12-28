// 🔎 Compare ce que Pronote et l'ENT viennent de renvoyer avec ce qui était déjà connu : notes, devoirs, cours annulés, DS.
// Les identifiants de Pronote peuvent changer d'une connexion à l'autre : on compare le contenu, pas l'identifiant.
import { S } from './store';
import { today, diffDays, fmtDate, dstr } from './logic';
import { catOn, pretty } from './plan-notifs';

export const fpGrade = (g) => ['n', g.subject, String(g.date).slice(0, 10), g.comment || '', g.outOf, g.coef, g.kind, g.value].join('|');
const fpHw = (h) => ['d', h.subject, h.due, String(h.text || '').replace(/\s+/g, ' ').slice(0, 80)].join('|');
const fpLes = (l) => ['c', l.subject, l.start].join('|');
const fpDs = (l) => ['t', l.subject, l.start].join('|');
export const allGrades = () => Object.values(S.cache.grades || {}).flatMap((p) => p.grades || []);
const lessons = () => Object.values(S.cache.edt || {}).flatMap((w) => w.lessons || []);

const dayWord = (day) => { const n = diffDays(today(), day); return n === 0 ? "aujourd'hui" : n === 1 ? 'demain' : fmtDate(day).toLowerCase(); };
const hour = (iso) => { const d = new Date(iso); return `${d.getHours()} h${d.getMinutes() ? ' ' + String(d.getMinutes()).padStart(2, '0') : ''}`; };
const names = (a) => { const u = [...new Set(a.map((x) => pretty(x.subject)))]; return u.slice(0, 3).join(', ') + (u.length > 3 ? '…' : ''); };

function current() {
  const now = new Date().toISOString();
  return {
    notes: S.cache.gradesAt ? allGrades().map((g) => [fpGrade(g), g]) : null,
    devoirs: S.cache.hwAt || S.cache.hwEntAt ? [...(S.cache.hw || []), ...(S.sko ? S.cache.hwEnt || [] : [])].map((h) => [fpHw(h), h]) : null,
    cours: lessons().length ? lessons().filter((l) => l.canceled && l.start > now).map((l) => [fpLes(l), l]) : null,
    ds: lessons().length ? lessons().filter((l) => l.test && !l.canceled && l.start > now).map((l) => [fpDs(l), l]) : null,
  };
}

// Renvoie la liste des nouveautés { cat, title, body, to } et les marque comme vues.
// La toute première fois, on note seulement ce qui existe : pas d'avalanche de messages.
export function detect() {
  const seen = (S.cache.seen = S.cache.seen || {}), cur = current(), neu = {};
  Object.keys(cur).forEach((k) => {
    if (!cur[k]) return;
    const old = seen[k] && new Set(seen[k]), fresh = [];
    if (old) cur[k].forEach(([f, v]) => { if (!old.has(f)) { old.add(f); fresh.push([f, v]); } });
    seen[k] = [...new Set([...(seen[k] || []), ...cur[k].map((x) => x[0])])].slice(-600);
    neu[k] = fresh;
  });
  const t = today(), out = [];
  const notes = (neu.notes || []).filter(([, g]) => g.kind !== -1 && diffDays(String(g.date).slice(0, 10), t) <= 21);
  if (notes.length) {
    S.cache.fresh = [...new Set([...(S.cache.fresh || []), ...notes.map((x) => x[0])])];
    const g = notes.map((x) => x[1]);
    if (catOn(S, 'notes')) out.push({ cat: 'notes', title: g.length === 1 ? `Nouvelle note en ${pretty(g[0].subject)}` : `${g.length} nouvelles notes`, body: g.length === 1 ? (S.settings.hideNote === false && g[0].kind === 0 ? `${String(g[0].value).replace('.', ',')}/${g[0].outOf}${g[0].comment ? ' : ' + g[0].comment : ''}` : 'Touche pour la découvrir.') : names(g) + '.', to: { name: 'notes' } });
  }
  const hw = (neu.devoirs || []).map((x) => x[1]).filter((h) => !h.done && h.due >= t);
  if (hw.length && catOn(S, 'devoirs')) out.push({ cat: 'devoirs', title: hw.length === 1 ? `Nouveau devoir en ${pretty(hw[0].subject)}` : `${hw.length} nouveaux devoirs`, body: hw.length === 1 ? `Pour ${dayWord(hw[0].due)} : ${String(hw[0].text || '').replace(/\s+/g, ' ').slice(0, 90)}` : names(hw) + '.', to: { name: 'devoirs' } });
  const an = (neu.cours || []).map((x) => x[1]).filter((l) => diffDays(t, dstr(new Date(l.start))) <= 7);
  if (an.length && catOn(S, 'cours')) out.push({ cat: 'cours', title: an.length === 1 ? `Cours annulé : ${pretty(an[0].subject)}` : `${an.length} cours annulés`, body: an.slice(0, 3).map((l) => `${an.length > 1 ? pretty(l.subject) + ', ' : ''}${dayWord(dstr(new Date(l.start)))} à ${hour(l.start)}`).join(' ; ').replace(/^./, (c) => c.toUpperCase()) + '.', to: { name: 'edt' } });
  const ds = (neu.ds || []).map((x) => x[1]);
  if (ds.length && catOn(S, 'ds')) out.push({ cat: 'ds', title: ds.length === 1 ? `DS annoncé en ${pretty(ds[0].subject)}` : `${ds.length} DS annoncés`, body: ds.slice(0, 3).map((l) => `${ds.length > 1 ? pretty(l.subject) + ', ' : ''}${dayWord(dstr(new Date(l.start)))}`).join(' ; ').replace(/^./, (c) => c.toUpperCase()) + '. Prépare le chapitre dès maintenant.', to: { name: 'home' } });
  return out;
}

export const isFresh = (g) => (S.cache.fresh || []).includes(fpGrade(g));
export const freshGrades = () => { const f = S.cache.fresh || []; return f.length ? allGrades().filter((g) => f.includes(fpGrade(g))) : []; };
export const reveal = (g) => { const k = fpGrade(g); S.cache.fresh = (S.cache.fresh || []).filter((x) => x !== k); };
