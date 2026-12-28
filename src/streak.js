// 🔥 Série, objectif du jour, gels, quêtes du jour, coffre et gemmes.
// Inspiré de ce qui marche dans Duolingo :
//  - un objectif du jour tout petit (quelques questions suffisent) : commencer doit être facile ;
//  - la série compte les jours où l'objectif est atteint, quelle que soit l'activité (session, défi, maths…) ;
//  - les gels protègent la série un jour de pause, et une série perdue peut être rattrapée :
//    une seule journée manquée ne doit pas tout faire abandonner ;
//  - des paliers et un objectif de série auquel on s'engage ;
//  - 3 quêtes qui changent chaque jour, et un coffre à la récompense surprise.
import { S, commit } from './store';
import { today, addDays, diffDays } from './logic';
import { toast } from './ui';
import { reward } from './rewards';
import { reschedule } from './notifs';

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
  qc().xp = (qc().xp || 0) + n;
  if (!doneToday() && p.xpd[t] >= xpGoal()) extendStreak();
  const l = lostActive();
  if (l && p.xpd[t] >= 2 * xpGoal()) repairStreak(true);
  checkQuests();
}

function extendStreak() {
  settleStreak();
  const p = P(), t = today();
  if (p.lastDay === t) return;
  p.streak = p.lastDay === addDays(t, -1) ? (p.streak || 0) + 1 : 1;
  p.lastDay = t;
  p.sdays = p.sdays || {}; p.sdays[t] = 'ok';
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

/* ---------- 🎯 Quêtes du jour ---------- */
// compteurs du jour
export function qd() {
  const p = P(), t = today();
  if (!p.qd || p.qd.day !== t) p.qd = { day: t, c: {}, done: {}, chest: 0 };
  return p.qd;
}
const qc = () => qd().c;
export function questEvent(k, n = 1, mode = 'add') {
  const c = qc();
  if (mode === 'max') c[k] = Math.max(c[k] || 0, n);
  else if (mode === 'set') { c[k] = { ...(c[k] || {}), [n]: 1 }; } else c[k] = (c[k] || 0) + n;
}
const val = (k) => { const v = qc()[k]; return v && typeof v === 'object' ? Object.keys(v).length : v || 0; };

const hasDefs = () => Object.values(S.chs).some((c) => ((c.pack && c.pack.defs) || []).length);
const hasChs = () => Object.keys(S.chs).length > 0;
const POOL = [
  { id: 'xp', icon: '⭐', n: [60, 100, 150], txt: (n) => `Gagne ${n} XP`, k: 'xp' },
  { id: 'ok', icon: '✅', n: [10, 15, 20], txt: (n) => `Réponds juste à ${n} questions`, k: 'ok', need: hasChs },
  { id: 'run', icon: '🎯', n: [5, 8, 10], txt: (n) => `Enchaîne ${n} bonnes réponses d'affilée`, k: 'run', need: hasChs },
  { id: 'sess', icon: '📚', n: [1, 2], txt: (n) => (n > 1 ? `Termine ${n} sessions` : 'Termine une session'), k: 'sess', need: hasChs },
  { id: 'defi', icon: '⏱️', n: [1], txt: () => 'Fais un défi 60 s', k: 'defi', need: hasChs },
  { id: 'mats', icon: '🌈', n: [2, 3], txt: (n) => `Révise ${n} matières différentes`, k: 'mats', need: () => new Set(Object.values(S.chs).map((c) => c.matiereId)).size >= 3 },
  { id: 'maths', icon: '🧮', n: [3, 5], txt: (n) => `Réussis ${n} exos de maths`, k: 'maths' },
  { id: 'def', icon: '✍️', n: [3, 5], txt: (n) => `Réussis ${n} réponses écrites`, k: 'def', need: hasDefs },
  { id: 'early', icon: '🌅', n: [5], txt: (n) => `Réponds à ${n} questions avant midi`, k: 'early', need: hasChs },
];
// tirage pseudo-aléatoire fixé par la date : 3 quêtes différentes chaque jour
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
export function quests() {
  const t = today();
  let h = hash(t + (P().prenom || ''));
  const pool = POOL.filter((q) => !q.need || q.need());
  const out = [];
  // la 1re quête est toujours facile : gagner un peu plus que l'objectif du jour
  out.push({ id: 'xp', icon: '⭐', goal: Math.round(xpGoal() * 1.4 / 10) * 10, txt: (n) => `Gagne ${n} XP`, k: 'xp' });
  const rest = pool.filter((q) => q.id !== 'xp');
  while (out.length < 3 && rest.length) {
    h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
    const q = rest.splice(h % rest.length, 1)[0];
    out.push({ ...q, goal: q.n[(h >>> 8) % q.n.length] });
  }
  return out.map((q) => ({ ...q, label: q.txt(q.goal), v: Math.min(val(q.k), q.goal), ok: val(q.k) >= q.goal }));
}
export const questReward = (i) => [5, 10, 15][i] || 10;
export function checkQuests() {
  const d = qd();
  quests().forEach((q, i) => {
    if (q.ok && !d.done[q.id]) {
      d.done[q.id] = 1;
      count('quests');
      P().gems = gems() + questReward(i);
      reward({ type: 'quest', label: q.label, gems: questReward(i), all: quests().every((x) => x.ok), msg: `🎯 Quête réussie : ${q.label} · +${questReward(i)} 💎` });
    }
  });
}
export const chestReady = () => { const q = quests(); return q.length && q.every((x) => x.ok) && !qd().chest; };

// 🎁 coffre : la récompense est une surprise
export function openChest() {
  if (!chestReady()) return null;
  const p = P(), r = Math.random();
  let res;
  if (r < 0.15 && gels() < MAX_GELS) { p.gels = gels() + 1; res = { kind: 'gel', n: 1, txt: 'Un gel de série !', sub: 'Il protège ta série un jour de pause.' }; }
  else if (r < 0.3) { p.boost = Math.max(Date.now(), p.boost || 0) + 15 * 60000; res = { kind: 'boost', n: 15, txt: 'Double XP !', sub: 'Toutes tes XP comptent double pendant 15 minutes.' }; }
  else if (r < 0.38) { p.gems = gems() + 60; res = { kind: 'jackpot', n: 60, txt: 'JACKPOT !', sub: '60 gemmes d\'un coup.' }; }
  else { const g = 10 + Math.floor(Math.random() * 21); p.gems = gems() + g; res = { kind: 'gems', n: g, txt: `${g} gemmes`, sub: 'Dépense-les dans la boutique de ta série.' }; }
  qd().chest = 1;
  count('chests');
  commit();
  return res;
}
