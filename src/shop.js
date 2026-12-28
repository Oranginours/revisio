// 🛍️ Tout ce qui se débloque : tenues du personnage, compagnons, thèmes de l'appli.
// Un objet : [nom, prix]  ·  prix 0 = offert, nombre = gemmes, texte = condition (voir COND).
import { S, commit } from './store';
import { toast } from './ui';
import { mastery } from './logic';
import { reward } from './rewards';
import { AMB, INK, WORLDS } from './themes';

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
  serie7: ['Garde ta série 7 jours', streak, 7],
  sess10: ['Termine 10 sessions', () => (P().stats || {}).sessions || 0, 10],
  parfait3: ['Termine 3 sessions sans erreur', () => (P().life || {}).parfait || 0, 3],
  quetes50: ['Réussis 50 quêtes', () => cnt('quests'), 50],
  maths100: ['Réussis 100 exercices de maths', () => Math.max((P().maths || {}).good || 0, (P().life || {}).maths || 0), 100],
  eclair20: ['Fais 20 au défi 60 secondes', () => (P().best || {}).eclair || 0, 20],
  coffres10: ['Ouvre 10 coffres', () => cnt('chests') + cnt('wchests'), 10],
  ecrit50: ['Réussis 50 réponses écrites', () => Math.max(cnt('ok_d'), (P().life || {}).ecrit || 0), 50],
  niv10: ['Atteins le niveau 10', () => Math.floor(Math.sqrt((P().xp || 0) / 50)) + 1, 10],
  rep1000: ['Donne 1 000 bonnes réponses', () => (P().stats || {}).c || 0, 1000],
};
const TINTS = { '': ["D'origine", 0], ambre: ['Ambre', 0], bleu: ['Bleu', 0], vert: ['Vert', 0], rouge: ['Rouge', 0], violet: ['Violet', 30], nuit: ['Nuit', 30], creme: ['Crème', 30] };
export const SLOTS = [
  ['base', 'Coiffure', { court: ['Court', 0], degrade: ['Dégradé', 0], boucle: ['Bouclé', 0], long: ['Long', 0], tresses: ['Tresses', 0], chignon: ['Chignon', 0] }],
  ['hair', 'Cheveux', { noir: ['Noir', 0], brun: ['Brun', 0], chatain: ['Châtain', 0], blond: ['Blond', 0], roux: ['Roux', 0], bleu: ['Bleu', 40], rose: ['Rose', 40] }],
  ['peau', 'Peau', { a: ['Teinte 1', 0], b: ['Teinte 2', 0], c: ['Teinte 3', 0], d: ['Teinte 4', 0], e: ['Teinte 5', 0], f: ['Teinte 6', 0] }],
  ['haut', 'Haut', { hoodie: ['Sweat', 0], tshirt: ['T-shirt', 0], mariniere: ['Marinière', 60], maillot: ['Maillot', 90], salopette: ['Salopette', 100], varsity: ['Veste universitaire', 120], cuir: ['Veste en cuir', 150], doudoune: ['Doudoune', 180], long: ['Manteau long', 'quetes20'], costume: ['Costume', 'examen16'] }],
  ['teinte', 'Couleur du haut', { ambre: ['Ambre', 0], bleu: ['Bleu', 0], vert: ['Vert', 0], rouge: ['Rouge', 0], violet: ['Violet', 40], nuit: ['Nuit', 40], creme: ['Crème', 40] }],
  ['bas', 'Bas', { jean: ['Jean', 0], jogging: ['Jogging', 0], short: ['Short', 0], jupe: ['Jupe', 0], cargo: ['Cargo', 60], clair: ['Pantalon clair', 60] }],
  ['basc', 'Couleur du bas', TINTS],
  ['pied', 'Chaussures', { baskets: ['Baskets', 0], noires: ['Noires', 0], bleues: ['Bleues', 40], montantes: ['Montantes', 70], bottes: ['Bottes', 80], dorees: ['Dorées', 'niv10'] }],
  ['tete', 'Tête', { '': ['Rien', 0], bonnet: ['Bonnet', 60], bandana: ['Bandana', 50], bob: ['Bob', 60], serretete: ['Oreilles', 70], capuche: ['Capuche', 70], fleurs: ['Fleurs', 80], casque: ['Casque audio', 80], cowboy: ['Chapeau de cow-boy', 120], hautforme: ['Haut-de-forme', 160], fete: ['Chapeau de fête', 'serie7'], casquette: ['Casquette', 'coffre'], sorcier: ['Chapeau de sorcier', 'coffre'], beret: ['Béret', 'redac5'], laurier: ['Lauriers', 'examen16'], viking: ['Casque viking', 'coffres10'], aureole: ['Auréole', 'parfait3'], couronne: ['Couronne', 'serie30'] }],
  ['tetec', 'Couleur du chapeau', TINTS],
  ['yeux', 'Lunettes', { '': ['Rien', 0], rondes: ['Lunettes rondes', 50], carrees: ['Lunettes carrées', 50], coeur: ['Lunettes cœur', 80], '3d': ['Lunettes 3D', 90], ski: ['Masque de ski', 110], monocle: ['Monocle', 'ecrit50'], pirate: ['Cache-œil', 'coffre'], noires: ['Lunettes noires', 'coffre'] }],
  ['cou', 'Dos et cou', { '': ['Rien', 0], noeud: ['Nœud papillon', 40], cravate: ['Cravate', 50], echarpe: ['Écharpe', 70], collier: ['Collier', 80], sac: ['Sac à dos', 90], cape: ['Cape', 200], guitare: ['Guitare', 'coffre'], medaille: ['Médaille', 'semaine'], ailes: ['Ailes', 'quetes50'] }],
  ['couc', "Couleur de l'accessoire", TINTS],
  ['main', 'Dans la main', { '': ['Rien', 0], livre: ['Livre', 30], boisson: ['Boisson', 50], ballon: ['Ballon', 60], manette: ['Manette', 100], fanion: ['Fanion', 'sess10'], baguette: ['Baguette', 'coffre'], epee: ['Épée', 'eclair20'], trophee: ['Trophée', 'maths100'] }],
  ['pet', 'Compagnon', { '': ['Aucun', 0], canard: ['Canard', 150], lapin: ['Lapin', 200], chat: ['Chat', 250], chien: ['Chien', 250], pingouin: ['Pingouin', 300], renard: ['Renard', 'serie21'], hibou: ['Hibou', 'rep1000'], robot: ['Robot', 'maths100'], fantome: ['Fantôme', 'coffre'], dragon: ['Dragon', 'serie30'] }],
  ['decor', 'Décor', { '': ['Uni', 0], chambre: ['Chambre', 0], foret: ['Forêt', 80], plage: ['Plage', 120], neige: ['Montagne', 120], biblio: ['Bibliothèque', 'sess10'], arcade: ['Salle d\'arcade', 200], espace: ['Espace', 'quetes50'] }],
  ['flamme', 'Flamme', { '': ['Orange', 0], bleue: ['Bleue', 60], verte: ['Verte', 60], rose: ['Rose', 60], violette: ['Violette', 'serie14'] }],
  ['gemme', 'Gemmes', { '': ['Diamant', 0], rubis: ['Rubis', 60], emeraude: ['Émeraude', 60], ambre: ['Ambre', 60], amethyste: ['Améthyste', 'quetes20'] }],
  ['coffre', 'Coffre', { '': ['Bois', 0], royal: ['Royal', 80], glace: ['Glace', 80], ombre: ['Ombre', 'coffres10'], or: ['Or', 'semaine'] }],
];
// Rayons de l'onglet Perso
export const CATS = [['Visage', ['base', 'hair', 'peau', 'yeux']], ['Tenue', ['haut', 'teinte', 'bas', 'basc', 'pied']], ['Accessoires', ['tete', 'tetec', 'cou', 'couc', 'main']], ['Compagnon', ['pet']], ['Univers', ['decor', 'flamme', 'gemme', 'coffre']], ['Thème', ['skin', 'ui', 'accent', 'amb', 'ink']]];
// Une couleur de chapeau ou d'accessoire n'est utile que s'il peut changer de couleur
export const TINTABLE = { tetec: ['tete', ['bonnet', 'casquette', 'beret', 'casque', 'bob', 'bandana', 'cowboy', 'sorcier', 'fete', 'serretete']], couc: ['cou', ['echarpe', 'cape', 'cravate', 'noeud', 'sac']] };
export const slotName = (k) => (SLOTS.find((x) => x[0] === k) || { skin: [0, 'Thème de l\'appli'], ui: [0, 'Allure'], accent: [0, 'Couleur'], amb: [0, 'Ambiance'], ink: [0, 'Encres'] }[k])[1];
export const SKINS = { base: ['Révisio', 0], ville: ['La ville', 'serie14'], cartes: ['Les cartes', 'chap5'], affiche: ["L'affiche", 'sess50'],
  ...Object.fromEntries(Object.entries({ console: 0, foret: 80, chambre: 0, bonbon: 100, plage: 120, neige: 120, biblio: 'sess10', terminal: 120, arcade: 200, espace: 'quetes50' }).map(([k, p]) => [k, [WORLDS[k][0], p]])) };
const AMBP = { bleue: 0, couchant: 0, neige: 'coffre', pluie: 300, nuit: 'serie30', aube: 'chap5' };
const INKP = { rouge: 0, bleu: 0, vert: 'coffre', noir: 'serie30', rose: 300, jaune: 'chap5' };
// Allure des boutons et des titres, et couleur du thème Révisio : gratuites
const UI = { '': ['Classique', 0], pixel: ['Rétro', 0] };
const ACC = { indigo: ['Indigo', 0], perso: ['Assortie au haut', 0], violet: ['Violet', 0], bleu: ['Bleu', 0], turquoise: ['Turquoise', 0], vert: ['Vert', 0], rose: ['Rose', 0], rouge: ['Rouge', 0], orange: ['Orange', 0], ardoise: ['Ardoise', 0] };
export const GROUPS = {
  ...Object.fromEntries(SLOTS.map(([k, , o]) => [k, o])), skin: SKINS, ui: UI, accent: ACC,
  amb: Object.fromEntries(Object.keys(AMB).map((k) => [k, [AMB[k][0], AMBP[k]]])),
  ink: Object.fromEntries(Object.keys(INK).map((k) => [k, [INK[k][0], INKP[k]]])),
};
const need = { amb: 'ville', ink: 'affiche' }; // utile seulement avec ce thème
export const item = (g, k) => GROUPS[g][k];
export const fullName = (g, k) => ({ ui: 'Allure : ', accent: 'Couleur : ', amb: 'Ambiance : ', ink: 'Encres : ', skin: 'Thème : ', decor: 'Décor : ', flamme: 'Flamme : ', gemme: 'Gemmes : ', coffre: 'Coffre : ', hair: 'Cheveux : ', teinte: 'Haut : ', basc: 'Bas : ', tetec: 'Chapeau : ', couc: 'Accessoire : ', pied: 'Chaussures : ' }[g] || '') + item(g, k)[0];
// Un décor et le thème du même nom se débloquent ensemble
const TWIN = { skin: 'decor', decor: 'skin' };
export const own = (g, k) => item(g, k)[1] === 0 || !!(P().own || {})[g + ':' + k];
export const give = (g, k) => { const t = TWIN[g]; P().own = { ...(P().own || {}), [g + ':' + k]: 1, ...(t && k && GROUPS[t][k] ? { [t + ':' + k]: 1 } : {}) }; };
export const condOf = (g, k) => { const c = COND[item(g, k)[1]]; return c ? { txt: c[0], v: Math.min(c[1](), c[2]), goal: c[2], chest: item(g, k)[1] === 'coffre' } : null; };
export const countOwned = () => Object.keys(P().own || {}).length;

export function equip(g, k) {
  if (!own(g, k)) return;
  if (g === 'skin') S.settings.ui = WORLDS[k] ? 'pixel' : ''; // les univers rétro arrivent avec leur allure
  if (['skin', 'amb', 'ink', 'ui', 'accent'].includes(g)) S.settings[g] = k; else P().av = { ...(P().av || {}), [g]: k };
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
  Object.keys(P().own || {}).forEach((x) => { const [g, k] = x.split(':'), t = TWIN[g]; if (t && k && GROUPS[t][k] && !P().own[t + ':' + k]) P().own[t + ':' + k] = 1; });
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
    if (pr === 'coffre' || (big && typeof pr === 'number' && pr >= 40 && pr <= 120)) all.push([g, k]);
  }));
  const chest = all.filter(([g, k]) => GROUPS[g][k][1] === 'coffre');
  const from = chest.length ? chest : all;
  return from.length ? from[Math.floor(Math.random() * from.length)] : null;
}
