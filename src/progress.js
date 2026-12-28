// XP, niveaux, statistiques et badges : un peu de jeu pour donner envie de revenir.
import { hooks, today, diffDays, mastery } from './logic';
import { S, setAfterCommit } from './store';
import { toast } from './ui';
import { onXp, questEvent, boostOn, checkQuests } from './streak';
import { checkUnlocks, countOwned, own } from './shop';
import { reward } from './rewards';

/* ---------- XP et niveaux ---------- */
// Niveau n atteint à 50·(n-1)² XP : 0, 50, 200, 450, 800…
export const levelOf = (xp) => Math.floor(Math.sqrt((xp || 0) / 50)) + 1;
export const xpFor = (lvl) => 50 * (lvl - 1) * (lvl - 1);
export function levelInfo(xp = S.profil.xp || 0) {
  const lvl = levelOf(xp), a = xpFor(lvl), b = xpFor(lvl + 1);
  return { lvl, xp, into: xp - a, need: b - a, pct: Math.round(((xp - a) / (b - a)) * 100) };
}
const TITLES = ['Débutant', 'Curieux', 'Studieux', 'Motivé', 'Assidu', 'Bosseur', 'Expert', 'Crack', 'Génie', 'Légende'];
export const levelTitle = (lvl) => TITLES[Math.min(TITLES.length - 1, Math.floor((lvl - 1) / 2))];

export function addXp(n) {
  if (boostOn()) n *= 2;
  const before = levelOf(S.profil.xp || 0);
  S.profil.xp = (S.profil.xp || 0) + n;
  const after = levelOf(S.profil.xp);
  if (after > before) { S.profil.gems = (S.profil.gems || 0) + 10; reward({ type: 'level', n: after, title: levelTitle(after), msg: `⬆️ Niveau ${after} ! Tu passes « ${levelTitle(after)} » · +10 💎` }); }
  onXp(n);
}

/* ---------- statistiques ---------- */
function stats() {
  const P = S.profil;
  P.stats = P.stats || { a: 0, c: 0, days: {}, mats: {}, sessions: 0 };
  return P.stats;
}
// petits compteurs pour les succès
export const cnt = () => (S.profil.cnt = S.profil.cnt || {});
export const bump = (k, n = 1) => { const c = cnt(); c[k] = (c[k] || 0) + n; };
hooks.onGrade = (ok, ch, id, half, wasBad) => {
  const st = stats(), d = today();
  const c = cnt();
  if (c.lastDay && c.lastDay !== d) { if (diffDays(c.lastDay, d) >= 7) flag('comeback'); }
  if (c.lastDay !== d) { c.activeDays = (c.activeDays || 0) + 1; c.lastDay = d; }
  if (ok && id) bump('ok_' + id[0]);
  if (ok && !half) { c.run = (c.run || 0) + 1; if (c.run > (c.bestRun || 0)) c.bestRun = c.run; } else c.run = 0;
  if (S.settings.answer === 'tete') bump('tete');
  if (ok) { questEvent('ok'); if (id && id[0] === 'd') questEvent('ecrit'); if (wasBad) questEvent('erreurs'); }
  if (new Date().getHours() < 12) questEvent('matin');
  questEvent('run', c.run || 0, 'max');
  if (ch && ch.matiereId) questEvent('mats', ch.matiereId, 'set');
  const now = new Date(), md = `${now.getMonth() + 1}-${now.getDate()}`;
  if (md === '1-1') flag('newyear'); if (md === '12-25') flag('xmas'); if (md === '12-31') flag('nye');
  if (now.getDay() === 5 && now.getDate() === 13) flag('fri13');
  if (now.getDay() === 0 || now.getDay() === 6) flag('weekend');
  if (now.getHours() === 0) flag('midnight');
  st.a++; if (ok) st.c++;
  st.days[d] = st.days[d] || { a: 0, c: 0 }; st.days[d].a++; if (ok) st.days[d].c++;
  if (ch) ch.seenAt = Date.now();
  const mid = ch && ch.matiereId;
  if (mid) { st.mats[mid] = st.mats[mid] || { a: 0, c: 0 }; st.mats[mid].a++; if (ok) st.mats[mid].c++; }
  Object.keys(st.days).forEach((k) => { if (diffDays(k, d) > 90) delete st.days[k]; });
  addXp(ok ? 10 : 2);
};
export function sessionDone(n, ok) {
  const st = stats(); st.sessions++;
  questEvent('sess');
  const h = new Date().getHours();
  if (h >= 22 || h < 4) S.profil.flags = { ...(S.profil.flags || {}), night: 1 };
  if (h >= 4 && h < 8) S.profil.flags = { ...(S.profil.flags || {}), morning: 1 };
  if (n >= 10 && ok === n) questEvent('parfait');
  if (n >= 10 && ok === n) S.profil.flags = { ...(S.profil.flags || {}), perfect: 1 };
  if (n >= 20 && ok === n) flag('perfect20');
  if (n >= 30) flag('long');
  addXp(50);
}
export const flag = (k) => { S.profil.flags = { ...(S.profil.flags || {}), [k]: 1 }; };
export const getStats = () => stats();

/* ---------- succès ---------- */
const chs = () => Object.values(S.chs);
const F = (k) => !!(S.profil.flags || {})[k];
const C_ = (k) => cnt()[k] || 0;
const st_ = () => stats();
const maxDay = () => Math.max(0, ...Object.values(st_().days || {}).map((x) => x.a || 0));
const exams = () => chs().flatMap((c) => c.exams || []);
const works = () => (S.redac || []).flatMap((w) => (w.tries || []).map((t) => t.corr || {}));
const improved = () => (S.redac || []).some((w) => { const t = (w.tries || []).filter((x) => x.corr && x.corr.note != null); return t.length > 1 && t[t.length - 1].corr.note > t[0].corr.note; });
const mstats = () => S.profil.maths || { best: {}, done: 0, good: 0 };
const mbest = (id) => (mstats().best || {})[id] || 0;
const pack = (k) => chs().reduce((a, c) => a + ((c.pack && c.pack[k]) || []).length, 0);
const myVocab = () => chs().reduce((a, c) => a + ((c.pack && c.pack.vocab) || []).filter((v) => v.me).length, 0);
const langs = () => new Set(chs().map((c) => c.voc && c.voc.lang).filter(Boolean)).size;
const subjectsUsed = () => new Set(chs().map((c) => c.matiereId)).size;
const reported = () => chs().reduce((a, c) => a + Object.values(c.why || {}).filter((w) => w === 'faux').length, 0);
const edited = () => chs().reduce((a, c) => a + ['qcm', 'vf', 'defs'].reduce((b, k) => b + ((c.pack && c.pack[k]) || []).filter((x) => x.me).length, 0), 0);
const annotated = () => chs().some((c) => (c.photos || []).some((p) => (p.marks || []).length));
const hwDone = () => { const d = S.devoirs || {}; return (d.manual || []).filter((h) => h.done).length + Object.values(d.doneP || {}).filter(Boolean).length; };
const overall = () => { const g = (S.cache && S.cache.grades) || {}; return Math.max(0, ...Object.values(g).map((p) => (p && p.overall) || 0)); };
const masteredN = (n) => chs().filter((c) => mastery(c) >= n).length;
const keyDays = () => Object.keys(st_().days || {});

// [id, icône, nom, description, valeur actuelle, objectif, catégorie, caché ?]
// (les identifiants des anciens badges sont gardés : ce qui était débloqué le reste)
export const CATS = [['regu', '🔥 Régularité'], ['rep', '🧠 Réponses'], ['sess', '🎯 Sessions et défis'], ['chap', '📚 Chapitres'], ['ecrit', '✍️ Écrit et rédaction'], ['maths', '🧮 Maths'], ['vie', '🏫 Vie scolaire'], ['niv', '🚀 Niveaux'], ['secret', '🤫 Secrets']];
const A = [
  // Régularité
  ['first', '🌱', 'Premier pas', 'Finir une première session', () => st_().sessions, 1, 'regu'],
  ['s3', '🔥', 'En feu', '3 jours de suite', () => S.profil.streak || 0, 3, 'regu'],
  ['s7', '⚡', 'Une semaine', '7 jours de suite', () => S.profil.streak || 0, 7, 'regu'],
  ['s14', '🌟', 'Deux semaines', '14 jours de suite', () => S.profil.streak || 0, 14, 'regu'],
  ['s30', '🏆', 'Inarrêtable', '30 jours de suite', () => S.profil.streak || 0, 30, 'regu'],
  ['s60', '💎', 'Diamant', '60 jours de suite', () => S.profil.streak || 0, 60, 'regu'],
  ['s100', '🌋', 'Volcan', '100 jours de suite', () => S.profil.streak || 0, 100, 'regu'],
  ['s365', '🪐', 'Une année entière', '365 jours de suite', () => S.profil.streak || 0, 365, 'regu'],
  ['d10', '📅', 'Habitué', 'Réviser 10 jours différents', () => C_('activeDays') || keyDays().length, 10, 'regu'],
  ['d50', '🗓️', 'Pilier', 'Réviser 50 jours différents', () => C_('activeDays') || keyDays().length, 50, 'regu'],
  ['d150', '🏛️', 'Monument', 'Réviser 150 jours différents', () => C_('activeDays') || keyDays().length, 150, 'regu'],
  ['comeback', '🔁', 'Le retour', 'Revenir réviser après une pause d\'au moins 7 jours', () => +F('comeback'), 1, 'regu'],
  ['weekend', '🛋️', 'Même le week-end', 'Réviser un samedi ou un dimanche', () => +F('weekend'), 1, 'regu'],
  ['quest10', '🎯', 'Aventurier', 'Réussir 10 quêtes du jour', () => C_('quests'), 10, 'regu'],
  ['quest100', '🗺️', 'Explorateur', 'Réussir 100 quêtes du jour', () => C_('quests'), 100, 'regu'],
  ['chest1', '🎁', 'Premier coffre', 'Ouvrir un coffre du jour', () => C_('chests'), 1, 'regu'],
  ['chest30', '🧰', 'Chasseur de trésors', 'Ouvrir 30 coffres', () => C_('chests'), 30, 'regu'],
  ['wchest', '🗃️', 'Belle semaine', 'Ouvrir un coffre de la semaine', () => C_('wchests'), 1, 'regu'],
  ['wchest10', '🏦', 'Dix belles semaines', 'Ouvrir 10 coffres de la semaine', () => C_('wchests'), 10, 'regu'],
  ['long5', '🧭', 'Au long cours', 'Réussir 5 quêtes de long terme', () => Object.keys(S.profil.ql || {}).length, 5, 'regu'],
  ['gel', '🧊', 'Sauvé par le gel', 'Un gel a protégé ta série', () => +F('gel'), 1, 'regu'],
  ['rescue', '🔧', 'Remis sur les rails', 'Récupérer une série perdue', () => +F('rescue'), 1, 'regu'],
  ['intense', '💪', 'Mode intense', 'Atteindre l\'objectif du jour « Intense »', () => +F('intense'), 1, 'regu'],
  ['night', '🦉', 'Couche-tard', 'Réviser après 22 h', () => +F('night'), 1, 'regu'],
  ['morning', '🐦', 'Lève-tôt', 'Réviser avant 8 h', () => +F('morning'), 1, 'regu'],
  // Réponses
  ['c10', '👍', 'Bien parti', '10 bonnes réponses', () => st_().c, 10, 'rep'],
  ['c100', '💯', 'Centurion', '100 bonnes réponses', () => st_().c, 100, 'rep'],
  ['c500', '🧠', 'Cerveau', '500 bonnes réponses', () => st_().c, 500, 'rep'],
  ['c1000', '🎓', 'Diplômé', '1 000 bonnes réponses', () => st_().c, 1000, 'rep'],
  ['c2500', '📜', 'Érudit', '2 500 bonnes réponses', () => st_().c, 2500, 'rep'],
  ['c5000', '🦄', 'Encyclopédie', '5 000 bonnes réponses', () => st_().c, 5000, 'rep'],
  ['c10000', '🌌', 'Puits de science', '10 000 bonnes réponses', () => st_().c, 10000, 'rep'],
  ['run10', '🎯', 'Dans le mille', '10 bonnes réponses d\'affilée', () => C_('bestRun'), 10, 'rep'],
  ['run25', '🏹', 'Tireur d\'élite', '25 bonnes réponses d\'affilée', () => C_('bestRun'), 25, 'rep'],
  ['run50', '🔮', 'Infaillible', '50 bonnes réponses d\'affilée', () => C_('bestRun'), 50, 'rep'],
  ['day50', '🏃', 'Grosse journée', '50 questions dans la même journée', maxDay, 50, 'rep'],
  ['day150', '🏋️', 'Marathon', '150 questions dans la même journée', maxDay, 150, 'rep'],
  ['prec', '🔬', 'Précision', '90 % de réussite sur au moins 200 réponses', () => (st_().a >= 200 ? Math.round((st_().c / st_().a) * 100) : 0), 90, 'rep'],
  ['tete', '💭', 'Sans filet', '100 réponses en mode « sans QCM »', () => C_('tete'), 100, 'rep'],
  ['cards', '🃏', 'Collectionneur', '200 fiches sues', () => C_('ok_v'), 200, 'rep'],
  ['vf', '⚖️', 'Juge', '200 vrai/faux réussis', () => C_('ok_f'), 200, 'rep'],
  ['qcm', '☑️', 'Roi du QCM', '300 QCM réussis', () => C_('ok_q'), 300, 'rep'],
  // Sessions et défis
  ['ss10', '🎒', 'Assidu', '10 sessions terminées', () => st_().sessions, 10, 'sess'],
  ['ss50', '🧗', 'Grimpeur', '50 sessions terminées', () => st_().sessions, 50, 'sess'],
  ['ss200', '🏔️', 'Au sommet', '200 sessions terminées', () => st_().sessions, 200, 'sess'],
  ['perfect', '✨', 'Sans faute', 'Une session d\'au moins 10 questions sans erreur', () => +F('perfect'), 1, 'sess'],
  ['perfect20', '🌠', 'Perfection', 'Une session d\'au moins 20 questions sans erreur', () => +F('perfect20'), 1, 'sess'],
  ['long', '🐢', 'Endurance', 'Une session d\'au moins 30 questions', () => +F('long'), 1, 'sess'],
  ['eclair10', '💨', 'Rapide', '10 bonnes réponses au défi 60 s', () => (S.profil.best || {}).eclair || 0, 10, 'sess'],
  ['eclair', '⏱️', 'Éclair', '20 bonnes réponses au défi 60 s', () => (S.profil.best || {}).eclair || 0, 20, 'sess'],
  ['eclair30', '⚡', 'Supersonique', '30 bonnes réponses au défi 60 s', () => (S.profil.best || {}).eclair || 0, 30, 'sess'],
  ['exam1', '📝', 'Premier examen', 'Terminer un examen blanc', () => exams().length, 1, 'sess'],
  ['exam', '🥇', 'Major', '16/20 ou plus à un examen blanc', () => +exams().some((e) => e.note >= 16), 1, 'sess'],
  ['exam18', '🏅', 'Mention très bien', '18/20 ou plus à un examen blanc', () => +exams().some((e) => e.note >= 18), 1, 'sess'],
  ['exam20', '👑', 'Copie parfaite', '20/20 à un examen blanc', () => +exams().some((e) => e.note >= 20), 1, 'sess'],
  ['exam10', '📚', 'Habitué des examens', '10 examens blancs', () => exams().length, 10, 'sess'],
  ['pomo', '🍅', 'Concentré', '4 pomodoros dans la journée', () => Math.max(0, ...Object.values(S.profil.pomo || {})), 4, 'sess'],
  ['pomo8', '🧘', 'Zen absolu', '8 pomodoros dans la journée', () => Math.max(0, ...Object.values(S.profil.pomo || {})), 8, 'sess'],
  ['pomo50', '⏳', 'Maître du temps', '50 pomodoros au total', () => Object.values(S.profil.pomo || {}).reduce((a, b) => a + b, 0), 50, 'sess'],
  // Chapitres
  ['ch1', '📗', 'Premier chapitre', 'Créer un chapitre', () => chs().length, 1, 'chap'],
  ['lib', '📚', 'Bibliothèque', '5 chapitres', () => chs().length, 5, 'chap'],
  ['ch15', '🗄️', 'Archiviste', '15 chapitres', () => chs().length, 15, 'chap'],
  ['ch40', '🏫', 'Médiathèque', '40 chapitres', () => chs().length, 40, 'chap'],
  ['mats5', '🌈', 'Touche-à-tout', 'Des chapitres dans 5 matières', subjectsUsed, 5, 'chap'],
  ['master', '⭐', 'Maîtrise', 'Un chapitre maîtrisé à 80 %', () => masteredN(80), 1, 'chap'],
  ['master5', '🌟', 'Expert', '5 chapitres maîtrisés à 80 %', () => masteredN(80), 5, 'chap'],
  ['master100', '💫', 'Chapitre parfait', 'Un chapitre maîtrisé à 100 %', () => masteredN(100), 1, 'chap'],
  ['voc50', '📒', 'Lexique', 'Ajouter 50 mots de vocabulaire à tes listes', myVocab, 50, 'chap'],
  ['voc200', '📖', 'Dictionnaire', 'Ajouter 200 mots de vocabulaire', myVocab, 200, 'chap'],
  ['poly', '🌍', 'Polyglotte', 'Des listes de vocabulaire dans 2 langues', langs, 2, 'chap'],
  ['report', '🚩', 'Œil de lynx', 'Signaler 5 questions fausses', reported, 5, 'chap'],
  ['edit', '✏️', 'Correcteur', 'Modifier 5 questions toi-même', edited, 5, 'chap'],
  ['audit', '🧹', 'Grand ménage', 'Lancer « Vérifier ce chapitre »', () => +F('audit'), 1, 'chap'],
  ['photo', '🖍️', 'Annotateur', 'Masquer ou annoter une photo de cours', () => +annotated(), 1, 'chap'],
  // Écrit et rédaction
  ['def25', '✍️', 'Plume', '25 définitions écrites réussies', () => C_('ok_d'), 25, 'ecrit'],
  ['def100', '🖋️', 'Calligraphe', '100 définitions écrites réussies', () => C_('ok_d'), 100, 'ecrit'],
  ['redac1', '📄', 'Première copie', 'Faire corriger une rédaction', () => works().length, 1, 'ecrit'],
  ['redac10', '🗂️', 'Écrivain', 'Faire corriger 10 rédactions', () => works().length, 10, 'ecrit'],
  ['redac15', '🏆', 'Belle copie', 'Obtenir 15/20 ou plus en rédaction', () => +works().some((r) => r.note >= 15), 1, 'ecrit'],
  ['redac18', '🎖️', 'Prix littéraire', 'Obtenir 18/20 ou plus en rédaction', () => +works().some((r) => r.note >= 18), 1, 'ecrit'],
  ['redacup', '📈', 'En progrès', 'Améliorer sa note en réécrivant une copie', () => +improved(), 1, 'ecrit'],
  // Maths
  ['m50', '➕', 'Calculateur', '50 exos de maths', () => mstats().done || 0, 50, 'maths'],
  ['m300', '✖️', 'Machine à calculer', '300 exos de maths', () => mstats().done || 0, 300, 'maths'],
  ['mnormal', '🙂', 'Niveau Normal', 'Débloquer le niveau Normal', () => mbest('noob'), 7, 'maths'],
  ['mpro', '😎', 'Niveau Pro', 'Débloquer le niveau Pro', () => mbest('normal'), 7, 'maths'],
  ['mhacker', '💻', 'Niveau Hacker', 'Débloquer le niveau Hacker', () => mbest('pro'), 7, 'maths'],
  ['mgod', '🔱', 'Niveau God', 'Débloquer le niveau God', () => mbest('hacker'), 7, 'maths'],
  ['mgod10', '⚜️', 'Divin', '10/10 au niveau God', () => mbest('god'), 10, 'maths'],
  // Vie scolaire
  ['pronote', '🔗', 'Connecté', 'Connecter Pronote', () => +!!S.pronote, 1, 'vie'],
  ['hw10', '✅', 'Devoirs faits', 'Cocher 10 devoirs faits', hwDone, 10, 'vie'],
  ['hw50', '📋', 'Toujours à jour', 'Cocher 50 devoirs faits', hwDone, 50, 'vie'],
  ['avg14', '🎗️', 'Tableau d\'honneur', 'Une moyenne générale d\'au moins 14', overall, 14, 'vie'],
  ['avg16', '🏵️', 'Félicitations', 'Une moyenne générale d\'au moins 16', overall, 16, 'vie'],
  ['sim', '🧮', 'Stratège', 'Utiliser le simulateur de moyenne', () => +F('sim'), 1, 'vie'],
  ['class', '🏫', 'Esprit de classe', 'Rejoindre ou créer une classe', () => +!!(S.cls && S.cls.id), 1, 'vie'],
  ['share', '🤝', 'Entraide', 'Partager un chapitre', () => +F('share'), 1, 'vie'],
  ['import', '📥', 'Bien entouré', 'Importer un chapitre', () => +F('import'), 1, 'vie'],
  // Niveaux
  ['lvl3', '🛫', 'Échauffement', 'Atteindre le niveau 3', () => levelOf(S.profil.xp), 3, 'niv'],
  ['lvl5', '🚀', 'Décollage', 'Atteindre le niveau 5', () => levelOf(S.profil.xp), 5, 'niv'],
  ['lvl10', '👑', 'Légende', 'Atteindre le niveau 10', () => levelOf(S.profil.xp), 10, 'niv'],
  ['lvl15', '🛸', 'Hors orbite', 'Atteindre le niveau 15', () => levelOf(S.profil.xp), 15, 'niv'],
  ['lvl20', '☄️', 'Mythique', 'Atteindre le niveau 20', () => levelOf(S.profil.xp), 20, 'niv'],
  ['xp5000', '💰', 'Trésor', 'Gagner 5 000 XP', () => S.profil.xp || 0, 5000, 'niv'],
  ['badges25', '🏅', 'Chasseur de succès', 'Débloquer 25 succès', () => Object.keys(S.profil.badges || {}).length, 25, 'niv'],
  ['badges60', '🏆', 'Collection complète… ou presque', 'Débloquer 60 succès', () => Object.keys(S.profil.badges || {}).length, 60, 'niv'],
  ['look', '🧍', 'À ton image', 'Personnaliser ton personnage', () => +!!S.profil.av, 1, 'niv'],
  ['wear10', '👕', 'Garde-robe', 'Débloquer 10 objets', countOwned, 10, 'niv'],
  ['wear25', '🛍️', 'Grande collection', 'Débloquer 25 objets', countOwned, 25, 'niv'],
  ['skins', '🎨', 'Trois styles', 'Débloquer les 3 thèmes', () => ['ville', 'cartes', 'affiche'].filter((k) => own('skin', k)).length, 3, 'niv'],
  // Secrets (cachés tant qu'ils ne sont pas débloqués)
  ['newyear', '🎆', 'Bonne année', 'Réviser le 1er janvier', () => +F('newyear'), 1, 'secret', true],
  ['nye', '🥂', 'Dernier jour', 'Réviser le 31 décembre', () => +F('nye'), 1, 'secret', true],
  ['xmas', '🎄', 'Esprit de Noël', 'Réviser le jour de Noël', () => +F('xmas'), 1, 'secret', true],
  ['fri13', '🍀', 'Porte-bonheur', 'Réviser un vendredi 13', () => +F('fri13'), 1, 'secret', true],
  ['midnight', '🕛', 'Minuit pile', 'Répondre à une question entre minuit et 1 h', () => +F('midnight'), 1, 'secret', true],
  ['news', '🗞️', 'Curieux', 'Lire les nouveautés de l\'appli', () => +F('news'), 1, 'secret', true],
  ['dark', '🌙', 'Côté obscur', 'Passer l\'appli en thème sombre', () => +(S.settings.theme === 'dark'), 1, 'secret', true],
];
export const ACH = A.map(([id, icon, name, desc, val, goal, cat, hidden]) => ({ id, icon, name, desc, val, goal, cat, hidden: !!hidden }));
// compatibilité avec l'ancien format [id, icône, nom, description]
export const BADGES = ACH.map((a) => [a.id, a.icon, a.name, a.desc]);
export function progressOf(a) { let v = 0; try { v = Number(a.val()) || 0; } catch (e) {} return { v: Math.min(v, a.goal), pct: Math.min(100, Math.round((v / a.goal) * 100)) }; }
const reward_ = (a) => (a.goal >= 100 || a.cat === 'secret' ? 100 : a.goal >= 10 ? 50 : 25);

// Vérifié après chaque modification : annonce les nouveaux succès (et donne de l'XP)
setAfterCommit(() => {
  try { checkQuests(); checkUnlocks(); } catch (e) {}
  const got = (S.profil.badges = S.profil.badges || {});
  const fresh = [];
  const init = !!S.profil.badgesInit;
  for (let pass = 0; pass < 2; pass++) { // 2 passes : les succès « débloquer N succès » suivent
    ACH.forEach((a) => {
      if (got[a.id]) return;
      let ok = false; try { ok = Number(a.val()) >= a.goal; } catch (e) {}
      if (ok) { got[a.id] = today(); fresh.push(a); if (init) S.profil.xp = (S.profil.xp || 0) + reward_(a); }
    });
  }
  if (!fresh.length) { S.profil.badgesInit = 1; return; }
  const first = !init; // première fois avec la nouvelle liste : un seul message, et pas d'XP rétroactive
  S.profil.badgesInit = 1;
  if (first && fresh.length > 3) toast(`🏅 ${fresh.length} succès déjà débloqués ! Va voir « Mes progrès ».`);
  else fresh.forEach((a) => reward({ type: 'badge', icon: a.icon, name: a.name, desc: a.desc, xp: reward_(a), msg: `🏅 Succès débloqué : ${a.icon} ${a.name} (+${reward_(a)} XP)` }));
});
