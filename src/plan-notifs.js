// 🗓️ Décide quelles notifications programmer pour un jour donné (aucun accès au téléphone ici : testable à part).
import { today, addDays, diffDays, isArchived, mastery, dstr } from './logic';

export const CATS = [
  ['notes', 'Nouvelles notes', 'Dès qu\'une note arrive dans Pronote'],
  ['devoirs', 'Devoirs et leçons', 'Nouveaux devoirs, puis après les cours et à 20 h 30 s\'il en reste pour le lendemain'],
  ['ds', 'Contrôles', '7 jours, 3 jours et la veille d\'un DS, puis le matin même'],
  ['cours', 'Cours annulés', 'Quand un cours des prochains jours est annulé'],
  ['trou', 'Heures libres', 'Une session courte quand tu as un trou dans ta journée'],
  ['oubli', 'Chapitres à revoir', 'Le mercredi et le samedi, un chapitre que tu risques d\'oublier'],
  ['coffre', 'Coffres et quêtes', 'Un coffre prêt, ou les quêtes de la semaine le dimanche'],
];
export const LEVELS = { peu: 2, normal: 4, max: 6 };
export const catOn = (S, k) => ((S.settings || {}).nt || {})[k] !== false;
const SIGLE = /\b(svt|ses|eps|nsi|snt|emc|hggsp|lv[abc123]|llce|ap|td|tp)\b/gi;
const ACC = [['mathematiques', 'mathématiques'], ['francais', 'français'], ['geographie', 'géographie'], ['education', 'éducation'], ['numeriques', 'numériques'], ['economiques', 'économiques'], ['generale', 'générale']];
export const pretty = (s) => { const x = ACC.reduce((t, [a, b]) => t.replace(a, b), String(s || '').trim().toLowerCase()); return (x.charAt(0).toUpperCase() + x.slice(1)).replace(SIGLE, (m) => m.toUpperCase()); };
const pl = (n, w) => `${n} ${w}${n > 1 ? 's' : ''}`;
const at = (day, h, m = 0) => { const d = new Date(day + 'T12:00:00'); d.setHours(h, m, 0, 0); return d; };
const plus = (d, min) => new Date(+new Date(d) + min * 60000);

export function lessonsOf(S, day) {
  return Object.values((S.cache || {}).edt || {}).flatMap((w) => w.lessons || []).filter((l) => dstr(new Date(l.start)) === day).sort((a, b) => (a.start < b.start ? -1 : 1));
}
// Devoirs non faits pour un jour (Pronote, ENT et ajoutés à la main)
export function hwFor(S, day) {
  const dv = S.devoirs || {}, doneP = dv.doneP || {}, doneE = dv.doneE || {}, out = [];
  ((S.cache || {}).hw || []).forEach((h) => { const done = doneP[h.id] !== undefined ? doneP[h.id] : h.done; if (!done && h.due === day) out.push(h.subject); });
  if (S.sko) ((S.cache || {}).hwEnt || []).forEach((h) => { const done = doneE[h.id] !== undefined ? doneE[h.id] : h.done; if (!done && h.due === day) out.push(h.subject); });
  (dv.manual || []).forEach((h) => { if (!h.done && h.due === day) out.push(((S.profil.matieres || []).find((m) => m.id === h.mid) || {}).nom || 'Autre'); });
  return out.map(pretty);
}
const list = (a) => { const u = [...new Set(a)]; return u.slice(0, 3).join(', ') + (u.length > 3 ? '…' : ''); };
export const lastSeen = (c) => Math.max(c.seenAt || 0, c.created || 0);

// Heures libres entre deux cours (hors pause de midi)
export function gaps(S, day) {
  const ls = lessonsOf(S, day).filter((l) => !l.canceled), out = [];
  for (let i = 1; i < ls.length; i++) {
    const a = new Date(ls[i - 1].end), b = new Date(ls[i].start), min = (b - a) / 60000, noon = +at(day, 12, 30);
    if (min >= 45 && min <= 180 && !(+a < noon && +b > noon)) out.push({ from: a, min, next: ls[i] });
  }
  return out;
}

// x : infos calculées ailleurs { chest, weekChest, tpl(d) }
export function candidates(S, d, x = {}) {
  const set = S.settings || {}, t = today(), day = addDays(t, d), P = S.profil || {}, out = [];
  const add = (cat, prio, date, title, body, to, key) => out.push({ cat, prio, date, title, body, to, id: `p:${day}:${key || cat}` });
  const chs = Object.values(S.chs || {}).filter((c) => !isArchived(c));
  const mat = (c) => ((P.matieres || []).find((m) => m.id === c.matiereId) || {}).nom || '';
  const done = d === 0 && P.lastDay === t;
  const ls = lessonsOf(S, day).filter((l) => !l.canceled), wd = new Date(day + 'T12:00:00').getDay();
  const out1 = ls.length ? new Date(ls[ls.length - 1].end) : at(day, wd === 0 || wd === 6 ? 11 : 16);
  const [h, m] = (set.notifTime || '18:00').split(':').map((v) => parseInt(v, 10));
  const main = at(day, isNaN(h) ? 18 : h, isNaN(m) ? 0 : m);

  // Contrôles
  const dsDone = new Set();
  if (catOn(S, 'ds')) {
    const up = chs.filter((c) => c.ds && [0, 1, 3, 7].includes(diffDays(day, c.ds))).sort((a, b) => (a.ds < b.ds ? -1 : 1)).slice(0, 2);
    up.forEach((c, i) => {
      const n = diffDays(day, c.ds), w = mat(c), to = { name: 'ch', id: c.id, tab: 'cours' };
      dsDone.add(c.id);
      if (n === 0) add('ds', 1, ls.length ? plus(ls[0].start, -35) : at(day, 7, 30), `DS de ${w} aujourd'hui`, `Relis la fiche « ${c.titre} » avant d'y aller. Bon courage !`, to, 'ds' + i);
      else add('ds', n === 1 ? 1 : 2, plus(out1, 75), n === 1 ? `DS de ${w} demain` : `DS de ${w} dans ${n} jours`, n === 7 ? `« ${c.titre} » : commencer maintenant, c'est quelques minutes par jour.` : `« ${c.titre} » est maîtrisé à ${mastery(c)} %. Une session fait monter le score.`, to, 'ds' + i);
    });
  }
  // Rappel du jour, à l'heure choisie
  const next = hwFor(S, addDays(day, 1));
  if (set.notifOn && !done) {
    let [title, body] = x.tpl ? x.tpl(d) : ['C\'est l\'heure de réviser', 'Quelques minutes suffisent.'];
    const soon = chs.filter((c) => c.ds && !dsDone.has(c.id) && diffDays(day, c.ds) >= 0 && diffDays(day, c.ds) <= 3).sort((a, b) => (a.ds < b.ds ? -1 : 1))[0];
    if (soon) { const n = diffDays(day, soon.ds); title = n === 0 ? `DS aujourd'hui : ${mat(soon)}` : n === 1 ? `DS demain : ${mat(soon)}` : `DS dans ${n} jours : ${mat(soon)}`; body = `Révise « ${soon.titre} ». Ta session met l'accent dessus.`; }
    if (!catOn(S, 'devoirs') && next.length) body = `${pl(next.length, 'devoir')} pour demain : ${list(next)}. ` + body;
    add('rappel', 1, main, title, body, { name: 'home' });
  }
  // Devoirs pour le lendemain : à la sortie des cours, puis à 20 h 30
  if (catOn(S, 'devoirs')) {
    const mon = wd === 6 ? hwFor(S, addDays(day, 2)) : [];
    if (next.length) {
      add('devoirs', 2, plus(out1, 30), `${pl(next.length, 'devoir')} pour demain`, `${list(next)}. Coche-les une fois finis.`, { name: 'devoirs' });
      add('devoirs', 1, at(day, 20, 30), next.length === 1 ? `Encore un devoir pour demain : ${next[0]}` : `Encore ${next.length} devoirs pour demain`, next.length === 1 ? 'Il est encore temps.' : list(next) + '.', { name: 'devoirs' }, 'devoirs2');
    } else if (mon.length) add('devoirs', 3, at(day, 11), `${pl(mon.length, 'devoir')} pour lundi`, `${list(mon)}. Fais-les aujourd'hui et ton dimanche est libre.`, { name: 'devoirs' });
  }
  if (catOn(S, 'trou') && !done && chs.length) {
    const g = gaps(S, day)[0];
    if (g) add('trou', 4, plus(g.from, 6), `${g.min >= 100 ? `${Math.round(g.min / 60)} heures libres` : 'Une heure libre'} avant ${pretty(g.next.subject)}`, 'Cinq questions maintenant, et ta série est assurée pour ce soir.', { name: 'home' });
  }
  if (catOn(S, 'oubli') && (wd === 3 || wd === 6) && !dsDone.size) {
    const c = chs.filter((c) => c.pack && !(c.ds && c.ds < day) && lastSeen(c) && (+at(day, 12) - lastSeen(c)) / 864e5 >= 7 && mastery(c) < 85).sort((a, b) => lastSeen(a) - lastSeen(b))[0];
    if (c) add('oubli', 4, at(day, 15), `Te souviens-tu de « ${c.titre} » ?`, `${mat(c)} : pas revu depuis ${Math.round((+at(day, 12) - lastSeen(c)) / 864e5)} jours. C'est le bon moment pour vérifier.`, { name: 'ch', id: c.id, tab: 'cours' });
  }
  if (catOn(S, 'coffre')) {
    if (d === 0 && (x.chest || x.weekChest)) add('coffre', 3, at(day, 19, 15), x.weekChest ? 'Ton coffre de la semaine est prêt' : 'Ton coffre du jour est prêt', x.weekChest ? 'Ouvre-le avant lundi.' : 'Ouvre-le avant minuit.', { name: 'quetes', seg: x.weekChest ? 'semaine' : 'jour' });
    else if (wd === 0 && d < 7 && x.weekLeft) add('coffre', 3, at(day, 17, 15), 'Dernier jour pour les quêtes de la semaine', 'Le coffre de la semaine contient toujours un objet ou 120 gemmes.', { name: 'quetes', seg: 'semaine' });
  }
  // Série en danger
  const st = (P.streak || 0) + (d > 0 && P.lastDay === t ? d : 0);
  if (set.lateOn !== false && set.notifOn && st > 0 && !done) add('serie', 1, at(day, 21, 30), `Ta série de ${pl(st, 'jour')} s'arrête à minuit`, P.gels ? 'Un gel la protégera, mais 5 questions suffisent pour la prolonger vraiment.' : '5 questions (1 minute) suffisent pour la garder.', { name: 'home' });
  return out;
}

// Garde les plus importantes : nombre limité par jour, au moins 50 minutes d'écart, jamais la nuit.
export function planDay(S, d, x, now = Date.now()) {
  const max = LEVELS[(S.settings || {}).notifMax] || LEVELS.normal, kept = [];
  candidates(S, d, x).sort((a, b) => a.prio - b.prio || a.date - b.date).forEach((c) => {
    const hm = c.date.getHours() * 60 + c.date.getMinutes();
    if (kept.length >= max || +c.date < now + 60000 || hm < 6 * 60 + 30 || hm > 21 * 60 + 45) return;
    if (kept.some((k) => Math.abs(k.date - c.date) < 50 * 60000)) return;
    kept.push(c);
  });
  return kept.sort((a, b) => a.date - b.date);
}
