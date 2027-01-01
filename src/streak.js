// 🔥 Série, objectif du jour, gels, quêtes du jour, coffre et gemmes.
// Inspiré de ce qui marche dans Duolingo :
//  - un objectif du jour tout petit (quelques questions suffisent) : commencer doit être facile ;
//  - la série compte les jours où l'objectif est atteint, quelle que soit l'activité (session, défi, maths…) ;
//  - les gels protègent la série un jour de pause, et une série perdue peut être rattrapée :
//    une seule journée manquée ne doit pas tout faire abandonner ;
//  - des paliers et un objectif de série auquel on s'engage ;
//  - 3 quêtes par jour, 4 par semaine et d'autres sans limite de temps, avec des coffres.
import { S, commit } from './store';
import { today, addDays, diffDays, mastery } from './logic';
import { toast } from './ui';
import { reward } from './rewards';
import { reschedule } from './notifs';
import { JOUR, SEMAINE, LONGUES, questHooks } from './quests-data';
import { partsOf, partDone } from './apprendre';
import { chestItem, give, fullName } from './shop';

export const GOALS = [[30, '🌱 Tranquille', '≈ 3 bonnes réponses'], [50, '🙂 Normal', '≈ 5 questions'], [100, '💪 Sérieux', '≈ 10 questions'], [150, '🔥 Intense', '≈ 15 questions']];
export const MILESTONES = [3, 7, 10, 14, 21, 30, 50, 75, 100, 150, 200, 250, 300, 365, 500, 730, 1000];
export const SGOALS = [7, 14, 30, 50, 100, 365];
export const PRICES = { gel: 50, boost: 30, repair: 150 };
export const MAX_GELS = 2;

const P = () => S.profil;
const count = (k) => { const c = (S.profil.cnt = S.profil.cnt || {}); c[k] = (c[k] || 0) + 1; };
const flagS = (k) => { S.profil.flags = { ...(S.profil.flags || {}), [k]: 1 }; };
export const xpGoal = () => P().xpGoal || 50;
export const xpToday = () => ((P().xpd || {})[today()] || 0);
export const doneToday = () => P().lastDay === today();
export const gems = () => P().gems || 0;
export const gels = () => P().gels || 0;
export const boostOn = () => (P().boost || 0) > Date.now();
export const nextMilestone = (n) => MILESTONES.find((m) => m > n) || n + 100;
export const streakGoal = () => { const g = P().sgoal; return g && g > (P().streak || 0) ? g : SGOALS.find((x) => x > (P().streak || 0)) || (P().streak || 0) + 100; };

// premier lancement : 1 gel et quelques gemmes offerts pour démarrer
export function initStreak() {
  const p = P();
  if (p.streakInit) return;
  p.streakInit = 1;
  p.gems = (p.gems || 0) + 20;
  p.gels = Math.max(p.gels || 0, 1);
  p.sdays = p.sdays || {};
  if (p.lastDay) p.sdays[p.lastDay] = 'ok';
  p.bestStreak = Math.max(p.bestStreak || 0, p.streak || 0);
}

// À l'ouverture : utilise les gels pour les jours manqués, sinon la série s'arrête (et peut être rattrapée).
export function settleStreak() {
  initStreak();
  const p = P(), t = today();
  if (!p.lastDay || !(p.streak > 0)) return false;
  const gap = diffDays(p.lastDay, t);
  if (gap <= 1) return false;
  let used = 0;
  for (let i = 1; i < gap; i++) {
    const d = addDays(p.lastDay, 1);
    if ((p.gels || 0) > 0) { p.gels--; used++; p.sdays[d] = 'gel'; p.lastDay = d; } else break;
  }
  if (used) { p.frozeNote = { n: used, day: t }; flagS('gel'); }
  if (diffDays(p.lastDay, t) > 1) {
    // série perdue : on garde de quoi la rattraper pendant 2 jours
    p.lost = { n: p.streak, day: t, until: addDays(t, 1) };
    p.streak = 0;
  }
  pruneDays();
  commit();
  return true;
}
const pruneDays = () => {
  const p = P(), t = today();
  Object.keys(p.sdays || {}).forEach((d) => { if (diffDays(d, t) > 400) delete p.sdays[d]; });
  Object.keys(p.xpd || {}).forEach((d) => { if (diffDays(d, t) > 60) delete p.xpd[d]; });
};
export const lostActive = () => { const l = P().lost; return l && l.n >= 2 && today() <= l.until ? l : null; };

// appelé à chaque gain d'XP (progress.js)
export function onXp(n) {
  initStreak();
  const p = P(), t = today();
  p.xpd = p.xpd || {};
  p.xpd[t] = (p.xpd[t] || 0) + n;
  questEvent('xp', n);
  if (!doneToday() && p.xpd[t] >= xpGoal()) extendStreak();
  const l = lostActive();
  if (l && p.xpd[t] >= 2 * xpGoal()) repairStreak(true);
}

function extendStreak() {
  settleStreak();
  const p = P(), t = today();
  if (p.lastDay === t) return;
  p.streak = p.lastDay === addDays(t, -1) ? (p.streak || 0) + 1 : 1;
  p.lastDay = t;
  p.sdays = p.sdays || {}; p.sdays[t] = 'ok';
  questEvent('jours');
  p.bestStreak = Math.max(p.bestStreak || 0, p.streak);
  if (xpGoal() >= 150) flagS('intense');
  let g = 5, extra = '';
  if (MILESTONES.includes(p.streak)) {
    const bonus = p.streak >= 100 ? 100 : p.streak >= 30 ? 50 : p.streak >= 7 ? 20 : 10;
    g += bonus;
    if ([7, 30, 100, 365].includes(p.streak) && (p.gels || 0) < MAX_GELS) { p.gels = (p.gels || 0) + 1; extra = ' + 1 🧊'; }
    p.celebrate = { n: p.streak, day: t, gems: bonus, gel: !!extra };
  }
  if (p.sgoal && p.streak >= p.sgoal) { g += 30; p.sgoalDone = { n: p.sgoal, day: t }; p.sgoal = 0; }
  p.gems = (p.gems || 0) + g;
  const n = p.streak, l = lostActive();
  const msg = l ? `🔥 Objectif du jour atteint · +${g} 💎. Va jusqu'à ${2 * xpGoal()} XP aujourd'hui pour récupérer ta série de ${l.n} jours !` : `🔥 Objectif du jour atteint ! Série : ${n} jour${n > 1 ? 's' : ''} · +${g} 💎${extra}`;
  reward({ type: 'streak', n, gems: g, gel: !!extra, milestone: MILESTONES.includes(n), msg });
  setTimeout(() => reschedule(S), 50);
}

export function repairStreak(free) {
  const p = P(), l = lostActive();
  if (!l) return false;
  if (!free) { if (gems() < PRICES.repair) return false; p.gems -= PRICES.repair; }
  const t = today(), done = p.lastDay === t;
  // on reprend la série perdue, comme si les jours manqués avaient été gelés
  p.streak = l.n + (done ? 1 : 0);
  p.lastDay = done ? t : addDays(t, -1);
  p.bestStreak = Math.max(p.bestStreak || 0, p.streak);
  delete p.lost;
  flagS('rescue');
  const n = p.streak;
  if (free) reward({ type: 'repair', n, msg: `🔧 Série récupérée : ${n} jour${n > 1 ? 's' : ''} 🔥` }); else toast(`🔧 Série récupérée : ${n} jour${n > 1 ? 's' : ''} 🔥`);
  if (!free) commit();
  return true;
}

export function buy(what) {
  const p = P(), price = PRICES[what];
  if (gems() < price) { toast(`Il te faut ${price} 💎 (tu en as ${gems()}).`, 'bad'); return false; }
  if (what === 'gel') {
    if (gels() >= MAX_GELS) { toast(`Tu as déjà ${MAX_GELS} gels, le maximum.`, 'bad'); return false; }
    p.gels = gels() + 1; p.gems -= price; toast('🧊 Gel acheté : ta série est protégée un jour de pause.');
  } else if (what === 'boost') {
    p.boost = Math.max(Date.now(), p.boost || 0) + 15 * 60000; p.gems -= price; toast('⚡ Double XP pendant 15 minutes !');
  } else if (what === 'repair') return repairStreak(false);
  commit();
  return true;
}

/* ---------- 🎯 Quêtes : jour, semaine, long terme ---------- */
const hash = (x) => { let h = 2166136261; for (let i = 0; i < x.length; i++) h = Math.imul(h ^ x.charCodeAt(i), 16777619); h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; };
const chs = () => Object.values(S.chs);
const nItems = () => chs().reduce((a, c) => { const k = c.pack || {}; return a + (k.vocab || []).length + (k.defs || []).length + (k.qcm || []).length + (k.vf || []).length; }, 0);
// Une quête n'est proposée que si elle est faisable avec les cours de l'élève
const CAN = {
  xp: () => true, maths: () => true, pomodoro: () => true, jours: () => true, serie: () => true, maitrise: () => true,
  ok: (n) => nItems() >= Math.min(n, 15), run: (n) => nItems() >= Math.min(n, 15), sess: () => nItems() >= 5, parfait: () => nItems() >= 10, defi: () => nItems() >= 5, examen: () => nItems() >= 15,
  mats: (n) => new Set(chs().map((c) => c.matiereId)).size >= n,
  ecrit: (n) => chs().reduce((a, c) => a + ((c.pack && c.pack.defs) || []).length, 0) >= Math.min(n, 10),
  matin: (n, week) => nItems() >= 5 && (week || new Date().getHours() < 11),
  erreurs: (n) => chs().reduce((a, c) => a + Object.values(c.srs || {}).filter((x) => x.l === 0 && x.m > 0).length, 0) >= Math.min(n, 10),
  devoirs: (n, week) => questHooks.todo() >= n && (!week || n <= 6),
  redaction: () => !!S.settings.apiKey,
  guide: (n) => chs().reduce((a, c) => a + partsOf(c).filter((o) => !partDone(c, o.i)).length, 0) >= n,
};
const can = (q, week) => { try { return CAN[q[3]](q[4], week); } catch (e) { return false; } };
// Tire une quête par difficulté voulue, sans répéter la même mesure ; le tirage dépend de la date
function draw(list, seed, wants, week, skip = []) {
  const out = [], used = new Set(skip.map((q) => q[3]));
  wants.forEach((w, i) => {
    const ok = (q) => !used.has(q[3]) && !skip.includes(q) && can(q, week);
    let pool = list.filter((q) => ok(q) && w.d.includes(q[5]) && (!w.m || w.m.includes(q[3])));
    if (!pool.length) pool = list.filter((q) => ok(q) && w.d.includes(q[5]));
    if (!pool.length) pool = list.filter(ok);
    if (!pool.length) return;
    const q = pool[hash(seed + ':' + i) % pool.length]; used.add(q[3]); out.push(q);
  });
  return out.map((q) => q[0]);
}
const DAYW = [{ d: [1], m: ['sess', 'ok', 'xp'] }, { d: [1, 2] }, { d: [2, 3] }];
const WEEKW = [{ d: [1] }, { d: [1, 2] }, { d: [2] }, { d: [3] }];
export const monday = () => { const t = today(); return addDays(t, -((new Date(t + 'T12:00:00').getDay() + 6) % 7)); };
export function qd() {
  const p = P(), t = today();
  if (!p.qd || p.qd.day !== t) p.qd = { day: t, c: {}, done: {}, chest: 0 };
  if (!p.qd.ids) p.qd.ids = draw(JOUR, t + (p.prenom || ''), DAYW, false);
  return p.qd;
}
export function qw() {
  const p = P(), m = monday();
  if (!p.qw || p.qw.mon !== m) p.qw = { mon: m, c: { jours: [...Array(7)].filter((_, i) => (p.sdays || {})[addDays(m, i)] === 'ok').length }, done: {}, chest: 0 };
  if (!p.qw.ids) p.qw.ids = draw(SEMAINE, m + (p.prenom || ''), WEEKW, true);
  return p.qw;
}
// Une action vient d'être faite. mode : 'add' (compte), 'max' (record), 'set' (choses différentes)
export function questEvent(k, n = 1, mode = 'add') {
  const p = P(); p.life = p.life || {};
  [qd().c, qw().c, p.life].forEach((c, i) => {
    if (mode === 'max') c[k] = Math.max(c[k] || 0, n);
    else if (mode === 'set') { if (i < 2) c[k] = { ...(c[k] || {}), [n]: 1 }; }
    else c[k] = Math.max(0, (c[k] || 0) + n);
  });
}
const cv = (c, k) => { const v = c[k]; return v && typeof v === 'object' ? Object.keys(v).length : v || 0; };
// Total depuis le début (réutilise ce que l'appli comptait déjà)
function lifeVal(k) {
  const p = P(), st = p.stats || {}, c = p.cnt || {}, l = (p.life || {})[k] || 0;
  if (k === 'xp') return p.xp || 0;
  if (k === 'ok') return st.c || 0;
  if (k === 'sess') return st.sessions || 0;
  if (k === 'run') return c.bestRun || 0;
  if (k === 'ecrit') return Math.max(l, c.ok_d || 0);
  if (k === 'maths') return Math.max(l, (p.maths || {}).good || 0);
  if (k === 'serie') return Math.max(p.bestStreak || 0, p.streak || 0);
  if (k === 'maitrise') return chs().filter((x) => mastery(x) >= 80).length;
  if (k === 'examen') return Math.max(l, chs().reduce((a, x) => a + (x.exams || []).length, 0));
  if (k === 'redaction') return Math.max(l, (S.redac || []).reduce((a, w) => a + (w.tries || []).length, 0));
  return l;
}
const view = (q, v, done) => ({ id: q[0], title: q[1], label: q[2], k: q[3], goal: q[4], lvl: q[5], gems: q[6], bravo: q[7], v: done ? q[4] : Math.min(v, q[4]), ok: !!done || v >= q[4] });
const pick = (list, ids) => ids.map((id) => list.find((q) => q[0] === id)).filter(Boolean);
export const quests = () => { const d = qd(); return pick(JOUR, d.ids).map((q) => view(q, cv(d.c, q[3]), d.done[q[0]])); };
export const weekQuests = () => { const w = qw(); return pick(SEMAINE, w.ids).map((q) => view(q, cv(w.c, q[3]), w.done[q[0]])); };
export const longQuests = () => { const d = P().ql || {}; return LONGUES.map((q) => view(q, lifeVal(q[3]), d[q[0]])); };
export const daysLeft = () => 7 - diffDays(monday(), today());

// Appelé après chaque modification : valide les quêtes terminées et donne les gemmes
export function checkQuests() {
  const p = P(), d = qd(), w = qw(), first = !p.ql;
  p.ql = p.ql || {};
  let old = 0, n = 0;
  [[quests(), d.done, 'Quête du jour'], [weekQuests(), w.done, 'Quête de la semaine'], [longQuests(), p.ql, 'Quête de long terme']].forEach(([list, done, kind], i) => list.forEach((q) => {
    if (!q.ok || done[q.id]) return;
    done[q.id] = 1; count('quests'); p.gems = gems() + q.gems;
    if (first && i === 2) { old += q.gems; n++; return; } // déjà réussies avant l'arrivée des quêtes longues
    reward({ type: 'quest', kind, title: q.title, label: q.label, bravo: q.bravo, gems: q.gems, msg: `${kind} réussie : ${q.title} · +${q.gems} gemmes` });
  }));
  if (n) reward({ type: 'quest', kind: 'Long terme', title: `${n} quête${n > 1 ? 's' : ''} déjà réussie${n > 1 ? 's' : ''}`, label: '', gems: old, msg: `${n} quête${n > 1 ? 's' : ''} de long terme déjà réussie${n > 1 ? 's' : ''} : +${old} gemmes` });
}
// Changer une quête du jour qui ne convient pas (une fois par jour)
export const canSwap = () => !qd().swap;
export function swapQuest(id) {
  const d = qd(), i = d.ids.indexOf(id);
  if (d.swap || i < 0 || d.done[id]) return;
  const nw = draw(JOUR, today() + 'autre' + id, [{ d: i === 2 ? [2, 3] : [1, 2] }], false, pick(JOUR, d.ids))[0];
  if (!nw) { toast('Pas d\'autre quête possible avec tes cours actuels.', 'info'); return; }
  d.ids = d.ids.map((x) => (x === id ? nw : x)); d.swap = 1; commit();
}

/* ---------- 🎁 coffres ---------- */
export const chestReady = () => { const q = quests(); return q.length > 0 && q.every((x) => x.ok) && !qd().chest; };
export const WEEK_NEED = 3; // quêtes de la semaine à réussir pour le grand coffre
export const weekChestReady = () => weekQuests().filter((q) => q.ok).length >= WEEK_NEED && !qw().chest;
export function openChest(big) {
  const week = big === 'semaine';
  if (week ? !weekChestReady() : !chestReady()) return null;
  const p = P(), r = Math.random(), it = week || r < 0.25 ? chestItem(week) : null;
  let res;
  if (it) { give(it[0], it[1]); const g = week ? 40 : 10; p.gems = gems() + g; res = { kind: 'item', g: it[0], k: it[1], n: g, txt: fullName(it[0], it[1]), sub: `Et ${g} gemmes. À essayer dans l'onglet Perso.` }; }
  else if (week) { p.gems = gems() + 120; res = { kind: 'jackpot', n: 120, txt: 'Grand coffre', sub: 'De quoi t\'offrir une nouvelle tenue.' }; }
  else if (r < 0.38 && gels() < MAX_GELS) { p.gels = gels() + 1; res = { kind: 'gel', n: 1, txt: 'Un gel de série', sub: 'Il protège ta série un jour de pause.' }; }
  else if (r < 0.5) { p.boost = Math.max(Date.now(), p.boost || 0) + 15 * 60000; res = { kind: 'boost', n: 15, txt: 'Double XP', sub: 'Toutes tes XP comptent double pendant 15 minutes.' }; }
  else if (r < 0.58) { p.gems = gems() + 60; res = { kind: 'jackpot', n: 60, txt: 'Jackpot', sub: 'Beaucoup plus que d\'habitude.' }; }
  else { const g = 15 + Math.floor(Math.random() * 21); p.gems = gems() + g; res = { kind: 'gems', n: g, txt: 'gemmes', sub: 'À dépenser dans l\'onglet Perso.' }; }
  if (week) { qw().chest = 1; count('wchests'); } else { qd().chest = 1; count('chests'); }
  commit();
  return res;
}
