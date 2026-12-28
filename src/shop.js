// 🛍️ Tout ce qui se débloque : tenues du personnage, compagnons, thèmes de l'appli.
// Un objet : [nom, prix]  ·  prix 0 = offert, nombre = gemmes, texte = condition (voir COND).
import { S, commit } from './store';
import { toast } from './ui';
import { mastery } from './logic';
import { reward } from './rewards';
import { AMB, INK } from './themes';

const P = () => S.profil;
const cnt = (k) => (P().cnt || {})[k] || 0;
const streak = () => Math.max(P().bestStreak || 0, P().streak || 0);
const mastered = () => Object.values(S.chs).filter((c) => mastery(c) >= 80).length;
const works = () => Math.max(((P().life || {}).redaction || 0), (S.redac || []).reduce((a, w) => a + (w.tries || []).length, 0));
const bestExam = () => Math.max(0, ...Object.values(S.chs).flatMap((c) => (c.exams || []).map((e) => e.note || 0)));
// condition : [texte, valeur actuelle, objectif]
export const COND = {
  coffre: ['À trouver dans un coffre', () => 0, 1],
  serie14: ['Garde ta série 14 jours', streak, 14],
  serie21: ['Garde ta série 21 jours', streak, 21],
  serie30: ['Garde ta série 30 jours', streak, 30],
  chap5: ['Maîtrise 5 chapitres à 80 %', mastered, 5],
  sess50: ['Termine 50 sessions', () => (P().stats || {}).sessions || 0, 50],
  quetes20: ['Réussis 20 quêtes', () => cnt('quests'), 20],
  examen16: ['Obtiens 16/20 à un examen blanc', bestExam, 16],
  redac5: ['Fais corriger 5 rédactions', works, 5],
  semaine: ['Ouvre un coffre de la semaine', () => cnt('wchests'), 1],
  rep1000: ['Donne 1 000 bonnes réponses', () => (P().stats || {}).c || 0, 1000],
};
export const SLOTS = [
  ['base', 'Coiffure', { court: ['Court', 0], degrade: ['Dégradé', 0], boucle: ['Bouclé', 0], long: ['Long', 0], tresses: ['Tresses', 0], chignon: ['Chignon', 0] }],
  ['hair', 'Cheveux', { noir: ['Noir', 0], brun: ['Brun', 0], chatain: ['Châtain', 0], blond: ['Blond', 0], roux: ['Roux', 0], bleu: ['Bleu', 40], rose: ['Rose', 40] }],
  ['peau', 'Peau', { a: ['Teinte 1', 0], b: ['Teinte 2', 0], c: ['Teinte 3', 0], d: ['Teinte 4', 0], e: ['Teinte 5', 0], f: ['Teinte 6', 0] }],
  ['haut', 'Haut', { hoodie: ['Sweat', 0], tshirt: ['T-shirt', 0], varsity: ['Veste universitaire', 120], doudoune: ['Doudoune', 180], long: ['Manteau long', 'quetes20'], costume: ['Costume', 'examen16'] }],
  ['teinte', 'Couleur', { ambre: ['Ambre', 0], bleu: ['Bleu', 0], vert: ['Vert', 0], rouge: ['Rouge', 0], violet: ['Violet', 40], nuit: ['Nuit', 40], creme: ['Crème', 40] }],
  ['bas', 'Bas', { jean: ['Jean', 0], jogging: ['Jogging', 0], cargo: ['Cargo', 60], clair: ['Pantalon clair', 60] }],
  ['tete', 'Tête', { '': ['Rien', 0], bonnet: ['Bonnet', 60], capuche: ['Capuche', 70], casque: ['Casque audio', 80], casquette: ['Casquette', 'coffre'], beret: ['Béret', 'redac5'], couronne: ['Couronne', 'serie30'] }],
  ['yeux', 'Lunettes', { '': ['Rien', 0], rondes: ['Lunettes rondes', 50], carrees: ['Lunettes carrées', 50], noires: ['Lunettes noires', 'coffre'] }],
  ['cou', 'Accessoire', { '': ['Rien', 0], echarpe: ['Écharpe', 70], sac: ['Sac à dos', 90], medaille: ['Médaille', 'semaine'] }],
  ['pet', 'Compagnon', { '': ['Aucun', 0], chat: ['Chat', 250], renard: ['Renard', 'serie21'], hibou: ['Hibou', 'rep1000'] }],
];
export const SKINS = { base: ['Révisio', 0], ville: ['La ville', 'serie14'], cartes: ['Les cartes', 'chap5'], affiche: ["L'affiche", 'sess50'] };
const AMBP = { bleue: 0, couchant: 0, neige: 'coffre', pluie: 300, nuit: 'serie30', aube: 'chap5' };
const INKP = { rouge: 0, bleu: 0, vert: 'coffre', noir: 'serie30', rose: 300, jaune: 'chap5' };
export const GROUPS = {
  ...Object.fromEntries(SLOTS.map(([k, , o]) => [k, o])), skin: SKINS,
  amb: Object.fromEntries(Object.keys(AMB).map((k) => [k, [AMB[k][0], AMBP[k]]])),
  ink: Object.fromEntries(Object.keys(INK).map((k) => [k, [INK[k][0], INKP[k]]])),
};
const need = { amb: 'ville', ink: 'affiche' }; // utile seulement avec ce thème
export const item = (g, k) => GROUPS[g][k];
export const fullName = (g, k) => ({ amb: 'Ambiance : ', ink: 'Encres : ', skin: 'Thème : ' }[g] || '') + item(g, k)[0];
export const own = (g, k) => item(g, k)[1] === 0 || !!(P().own || {})[g + ':' + k];
export const give = (g, k) => { P().own = { ...(P().own || {}), [g + ':' + k]: 1 }; };
export const condOf = (g, k) => { const c = COND[item(g, k)[1]]; return c ? { txt: c[0], v: Math.min(c[1](), c[2]), goal: c[2], chest: item(g, k)[1] === 'coffre' } : null; };
export const countOwned = () => Object.keys(P().own || {}).length;

export function equip(g, k) {
  if (!own(g, k)) return;
  if (g === 'skin' || g === 'amb' || g === 'ink') S.settings[g] = k; else P().av = { ...(P().av || {}), [g]: k };
  commit();
}
export function buyItem(g, k) {
  const pr = item(g, k)[1];
  if (typeof pr !== 'number' || own(g, k)) return false;
  if ((P().gems || 0) < pr) { toast(`Il te manque ${pr - (P().gems || 0)} gemmes.`, 'bad'); return false; }
  P().gems -= pr; give(g, k); equip(g, k);
  return true;
}
// Appelé après chaque modification : donne les objets dont la condition vient d'être remplie
export function checkUnlocks() {
  Object.keys(GROUPS).forEach((g) => Object.keys(GROUPS[g]).forEach((k) => {
    const name = fullName(g, k), pr = GROUPS[g][k][1];
    if (typeof pr !== 'string' || pr === 'coffre' || own(g, k)) return;
    const c = COND[pr];
    if (c[1]() >= c[2]) { give(g, k); reward({ type: 'item', g, k, name, msg: `Débloqué : ${name}. À essayer dans l'onglet Perso.` }); }
  }));
}
// Objet surprise d'un coffre (null s'il n'en reste plus)
export function chestItem(big) {
  const all = [];
  Object.keys(GROUPS).forEach((g) => Object.keys(GROUPS[g]).forEach((k) => {
    const pr = GROUPS[g][k][1];
    if (own(g, k) || (need[g] && !own('skin', need[g]))) return;
    if (pr === 'coffre' || (big && typeof pr === 'number' && pr <= 120)) all.push([g, k]);
  }));
  const chest = all.filter(([g, k]) => GROUPS[g][k][1] === 'coffre');
  const from = chest.length ? chest : all;
  return from.length ? from[Math.floor(Math.random() * from.length)] : null;
}
