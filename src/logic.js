// Logique partagée : dates, révision espacée, format des chapitres, prompts pour l'IA.
import { ready, learned, partsOf, normBlocs, normHow, blocText } from './apprendre';

export const uid = () => Math.random().toString(36).slice(2, 10);
const pad = (n) => String(n).padStart(2, '0');
export const dstr = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
export const today = () => dstr(new Date());
export const addDays = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return dstr(d); };
export const diffDays = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
const JOURS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
export const fmtDate = (s) => { const d = new Date(s + 'T12:00:00'); return `${JOURS[d.getDay()]} ${d.getDate()} ${MOIS[d.getMonth()]}`; };
const JOURS_L = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const MOIS_L = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
export const longDate = (d = new Date()) => { const x = new Date(d); return `${JOURS_L[x.getDay()]} ${x.getDate()} ${MOIS_L[x.getMonth()]}`; };
export const dayLetter = (s) => 'DLMMJVS'[new Date(s + 'T12:00:00').getDay()];
// "12/12/2026", "12/12" ou "12-12-26" -> "2026-12-12" (null si invalide)
export const parseFr = (s) => {
  const m = String(s || '').trim().match(/^(\d{1,2})[\/.\-](\d{1,2})(?:[\/.\-](\d{2,4}))?$/);
  if (!m) return null;
  let y = m[3] ? +m[3] : new Date().getFullYear();
  if (y < 100) y += 2000;
  const d = new Date(y, +m[2] - 1, +m[1], 12);
  if (d.getMonth() !== +m[2] - 1) return null;
  if (!m[3] && dstr(d) < today()) d.setFullYear(y + 1);
  return dstr(d);
};
export const toFr = (s) => (s ? s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) : '');
export const num = (s) => parseFloat(String(s).replace(/\s/g, '').replace(',', '.'));
export const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const clone = (o) => JSON.parse(JSON.stringify(o));
export const COLORS = ['#2563eb', '#c2410c', '#15803d', '#7c3aed', '#be185d', '#0e7490', '#a16207', '#4d7c0f'];

/* ---------- format d'un chapitre ---------- */
export const SCHEMA = `{
 "titre": "titre court du chapitre",
 "alertes": ["point des notes qui semble faux, incomplet ou illisible, à vérifier"],
 "resume": [{"titre":"titre de la partie (suivre le plan du cours)","intro":"une phrase qui situe la partie","points":["idée clé courte avec les <b>mots importants</b> en gras","..."],"retenir":"LA phrase à savoir par cœur pour cette partie","exemple":"exemple ou cas concret donné dans le cours (facultatif)","apprendre":{"type":"coeur | comprendre | refaire","comment":"comment apprendre CETTE partie, concrètement"},"blocs":[ ...blocs au choix, voir la règle 5... ]}],
 "formules": [{"nom":"...","formule":"...","note":"unités, conditions d'utilisation"}],
 "vocab": [{"terme":"...","def":"définition des notes","src":"court extrait des notes"}],
 "defs": [{"q":"Qu'est-ce que … ? / Définis … / Explique …","rep":"réponse modèle complète en 1 à 3 phrases","mots":[["mot-clé 1","synonyme accepté","abréviation"],["mot-clé 2"],["mot-clé 3","équivalent"]],"min":2,"niv":1,"src":"court extrait des notes"}],
 "qcm": [{"q":"question qui se comprend seule","variantes":["la même question posée autrement"],"choix":["...","...","...","..."],"bonnes":[0],"expl":"pourquoi c'est la bonne réponse et pourquoi les autres sont fausses","niv":2,"src":"court extrait des notes"}],
 "vf": [{"a":"affirmation","vrai":false,"corr":"si l'affirmation est fausse : la phrase corrigée (vraie)","expl":"explication courte","niv":2,"src":"court extrait des notes"}],
 "ordres": [{"titre":"Remets dans l'ordre : ...","etapes":[{"t":"étape ou événement SANS sa date","d":"date ou précision montrée après correction (peut être vide)"}]}],
 "exercices": [{"enonce":"...","niveau":1,"methode":["indice 1 : quelle formule ou quelle étape utiliser","indice 2 : ..."],"reponse":"20","unite":"g/L","numerique":true,"correction":"correction détaillée, étape par étape"}],
 "ouvertes": [{"q":"question de rédaction type contrôle","attendus":"éléments attendus dans une bonne réponse"}],
 "competences": ["Je sais ..."],
 "ecartes": [{"type":"qcm | vf | defs","item":{"...":"l'élément complet, au même format que ci-dessus"},"raison":"pourquoi tu ne l'as pas gardé"}]
}`;

// Ce qui compte dans chaque matière, pour faire des questions vraiment utiles
const GUIDES = [
  [/math/, `Mathématiques : l'essentiel est dans "exercices" (BEAUCOUP, tous les types d'exercices du cours, avec méthode). "defs" pour chaque définition, propriété et théorème (mots-clés : hypothèses et conclusion). QCM et vrai/faux sur les conditions d'application, les réciproques fausses, les erreurs de calcul classiques. Pas de vocabulaire banal.`],
  [/physique|chimie|\bpc\b/, `Physique-chimie : formules avec unités dans "formules" ; beaucoup d'"exercices" (calculs, conversions d'unités, applications de lois) ; "defs" pour chaque grandeur, loi et définition (mots-clés : grandeur, unité, relation) ; QCM sur les unités, les relations entre grandeurs et l'interprétation d'un phénomène ; "ordres" pour les protocoles. Pour une expérience du cours : demande le principe, le rôle du matériel ou la conclusion, jamais les valeurs mesurées.`],
  [/svt|\bvie\b|terre|biolog/, `SVT : priorité aux "defs" (définitions avec mots-clés précis, ex. photosynthèse → lumière, CO2 / dioxyde de carbone, eau, matière organique / glucose, dioxygène), aux mécanismes (étapes dans "ordres", causes → conséquences) et aux relations structure-fonction. Pour une expérience ou un document : demande la démarche (hypothèse, témoin, variable testée) ou la conclusion GÉNÉRALE qu'on en tire, jamais une valeur, une pente ou une lecture de graphique.`],
  [/hist|g[eé]o/, `Histoire-géographie : dates et repères (chronologie dans "ordres"), acteurs, notions ("defs" avec mots-clés), causes et conséquences, localisation (« dans quel pays / quelle région… » sans carte). "ouvertes" : sujets de type contrôle (développement construit). Jamais de question sur l'auteur, la source ou les détails d'un document étudié en classe, sauf s'il est à connaître.`],
  [/\bses\b|[eé]co|social/, `SES / économie : "defs" pour chaque notion (mots-clés exacts du programme) ; mécanismes (« si … alors … », effets en chaîne) en QCM et vrai/faux ; calculs (taux de variation, coefficient multiplicateur, indice, part en %) dans "exercices" ; savoir lire une donnée de façon GÉNÉRALE (« que signifie un indice de 120 ? ») mais jamais les chiffres d'un document précis.`],
  [/philo/, `Philosophie : notions et distinctions conceptuelles (repères) dans "defs" avec mots-clés ; thèses des auteurs vus en cours (QCM « quel auteur soutient… », vrai/faux) ; "ouvertes" : sujets de dissertation et problématiques. Rien hors du cours.`],
  [/fran[cç]ais|litt/, `Français : notions (figures de style, registres, genres, mouvements littéraires) dans "defs" avec mots-clés ; QCM pour reconnaître une figure de style dans un court exemple écrit dans la question ; auteurs et œuvres du cours ; grammaire et règles d'orthographe vues en cours. Pas de question sur une page précise d'un texte.`],
  [/anglais|espagnol|allemand|italien|latin|portugais|chinois|arabe|\blv\b|langue/, `Langue vivante : vocabulaire ("terme" = mot dans la langue, "def" = traduction), grammaire et conjugaison du cours (QCM « complète la phrase », "exercices" de conjugaison avec "numerique": false), points de civilisation des notes. Les consignes et explications sont en français.`],
  [/nsi|snt|info|techno|\bsi\b/, `Informatique / technologie : "defs" pour chaque notion, QCM sur le fonctionnement et le vocabulaire technique, "exercices" pour les conversions, calculs et petits algorithmes du cours.`],
  [/emc|civique/, `EMC : notions et valeurs dans "defs" avec mots-clés, institutions et droits vus en cours, QCM sur des situations concrètes.`],
];
export function guideFor(matiere) {
  const m = norm(matiere);
  const g = GUIDES.find(([re]) => re.test(m));
  return g ? g[1] : 'Matière générale : définitions avec mots-clés, notions, mécanismes, causes et conséquences, exemples du cours.';
}
const DIFF = {
  facile: 'Niveau demandé : ACCESSIBLE. Surtout des questions de niveau 1 et 2, des QCM à 4 choix, des réponses multiples seulement sur 1 QCM sur 5.',
  normal: 'Niveau demandé : NORMAL. Environ 35 % de niveau 1, 45 % de niveau 2, 20 % de niveau 3. QCM à 4 choix, avec environ 1 QCM sur 4 à plusieurs bonnes réponses.',
  exigeant: 'Niveau demandé : EXIGEANT (niveau contrôle difficile). Environ 20 % de niveau 1, 45 % de niveau 2, 35 % de niveau 3. QCM à 5 choix très proches, avec environ 1 QCM sur 3 à plusieurs bonnes réponses ; pièges classiques ; questions « pourquoi » et applications à des cas nouveaux.',
};
// Règle du cours : l'IA choisit librement la forme de chaque partie (schéma, tableau, frise…)
export const RESUME_RULE = `5. "resume" : le COURS, que l'élève va lire pour APPRENDRE avant d'être interrogé. Il doit suffire à comprendre et à retenir le chapitre, même sans les notes.
- TOUT ce qui est à savoir dans les notes doit y être : textes, mais aussi schémas, tableaux, frises, cartes mentales, encadrés, méthodes. Ne laisse rien de côté parce que c'est un dessin. Suis le plan des notes, autant de parties que nécessaire (1 à 12), une idée principale par partie.
- "points" : 1 à 8 idées courtes, dans un ordre logique, chacune compréhensible seule. Explique le lien entre elles (« donc », « parce que »). Mots importants en <b>gras</b>.
- Tu es LIBRE de la forme : pour chaque partie, ajoute dans "blocs" (0 à 5) ce qui aide le mieux à comprendre. Choisis selon le contenu, pas pour décorer :
  {"type":"schema","titre":"...","photo":1,"box":[ymin,xmin,ymax,xmax],"legendes":[{"n":"nom exact de la légende","role":"à quoi ça sert ou ce que c'est","box":[ymin,xmin,ymax,xmax]}],"explication":"comment lire ce schéma, étape par étape"} = un schéma ou un dessin PRÉSENT sur une photo. OBLIGATOIRE pour chaque schéma à connaître. "photo" = numéro de la photo jointe (à partir de 1). "box" = cadre du schéma entier avec ses légendes, et pour chaque légende le cadre de son TEXTE, en coordonnées de 0 à 1000 par rapport à la photo entière telle qu'elle est jointe. Sans photo jointe, n'utilise pas ce type : décris avec "chaine", "carte" ou "tableau" ;
  {"type":"tableau","titre":"...","colonnes":["...","..."],"lignes":[["...","..."]]} = comparaison, classement ;
  {"type":"frise","titre":"...","etapes":[{"t":"événement","d":"date"}]} = chronologie ;
  {"type":"chaine","titre":"...","etapes":[{"t":"étape","d":"précision"}],"boucle":false} = mécanisme, cause → conséquence, cycle ("boucle": true) ;
  {"type":"carte","centre":"notion","branches":[{"t":"idée","l":["détail","..."]}]} = idées reliées à une notion ;
  {"type":"methode","titre":"...","etapes":["..."]} = savoir-faire, étape par étape ;
  {"type":"texte","titre":"...","t":"..."} = explication plus longue quand une idée est difficile ;
  {"type":"attention","t":"confusion ou erreur fréquente"} ; {"type":"analogie","t":"comparaison simple avec la vie courante"} ; {"type":"astuce","t":"moyen de mémoriser : phrase, sigle, image mentale"}.
- Les FAITS viennent des notes. Tu peux en revanche ajouter de toi-même des explications, analogies et astuces pour faire comprendre, tant qu'elles sont justes et n'ajoutent pas de notion à apprendre.
- "apprendre" : dis à l'élève comment s'y prendre pour CETTE partie. "type" : "coeur" (à savoir par cœur), "comprendre" (à savoir expliquer) ou "refaire" (à savoir refaire : schéma, calcul, méthode). "comment" : 1 ou 2 phrases précises sur ce contenu (par exemple, pour un schéma : le redessiner de mémoire en commençant par telle structure, puis placer les légendes dans tel ordre). Jamais un conseil vague comme « relis bien ».`;
export const RULES = `Règles :
- Réponds UNIQUEMENT avec un objet JSON valide, sans texte autour, au format ci-dessous.
- Français correct, clair et neutre (pas de familiarités, pas d'émojis dans le contenu), au niveau de l'élève.

1. SOURCE UNIQUE : les notes de l'élève.
- N'invente rien : chaque élément vient d'une information ÉCRITE dans les notes. Pas de culture générale, pas de notion en plus.
- "src" : recopie le court passage des notes (15 mots maximum) d'où vient l'élément. Pas de passage = pas d'élément.
- Ignore le texte barré, les zones noircies ou masquées et tout ce qui n'appartient pas à ce chapitre. Les photos peuvent être tournées : lis-les quand même.
- Si une info des notes te semble fausse, garde la version des notes et signale-la dans "alertes".

2. CHAQUE QUESTION DOIT ÊTRE UTILE ET SE COMPRENDRE SEULE.
- L'élève répondra dans plusieurs semaines, sans ses photos ni ses documents. Une question ne doit JAMAIS dépendre d'un document, d'un graphique, d'un tableau, d'une figure, d'un texte étudié ou d'un exercice précis (« le document 2 », « la courbe », « l'expérience ci-dessus », « la droite », « d'après le texte »…).
- Ne demande jamais une valeur lue sur un graphique, une pente, une donnée chiffrée d'un document ou d'un exercice particulier, ni un détail anecdotique. Pour une expérience ou un document : demande ce qu'il MONTRE (conclusion générale, principe, démarche).
- Seuls les chiffres À CONNAÎTRE sont permis : dates repères, constantes, formules, ordres de grandeur du cours.
- Si une idée de question ne respecte pas ces règles, ne la mets pas dans "qcm", "vf" ou "defs" : mets-la dans "ecartes" avec sa "raison" (l'élève pourra la récupérer).

3. CE QUI MÉRITE D'ÊTRE APPRIS, par ordre d'importance : définitions et notions ; mécanismes, causes et conséquences ; relations entre notions ; repères (dates, acteurs, lieux, formules, unités) ; méthodes. Pas de mise en page, pas de numéro d'exercice, pas de détail sans intérêt.

4. DIFFICULTÉ VARIÉE ("niv") : 1 = restituer (définition, date), 2 = comprendre (expliquer, relier, « pourquoi »), 3 = appliquer (cas nouveau, piège, raisonnement en plusieurs étapes).

${RESUME_RULE}

6. "defs" : une question par définition ou notion importante (« Qu'est-ce que… ? », « Définis… », « Explique… »). "mots" = 2 à 6 groupes de mots-clés qu'une bonne réponse DOIT contenir ; chaque groupe = liste d'équivalents acceptés (synonymes, abréviations, formules : ["CO2","dioxyde de carbone"], ["eau","H2O"]). Mots-clés courts (1 à 3 mots), sans balises. "min" = nombre de groupes exigés (en général tous, ou tous sauf un s'il y en a 4 ou plus).

7. "qcm" : une question claire et autonome. Les mauvaises réponses sont des erreurs PLAUSIBLES (confusions typiques d'élèves, notions voisines du chapitre). Tous les choix ont la même forme et à peu près la même longueur ; la bonne réponse ne doit pas se deviner (ni la plus longue, ni la plus nuancée). Jamais « toutes les réponses » ni « aucune ». "bonnes" = liste des index (à partir de 0) des bonnes réponses : une seule le plus souvent, parfois 2 ou 3 (ne le dis pas dans la question). Varie leur position. "variantes" : 1 ou 2 autres formulations qui ont EXACTEMENT les mêmes bonnes réponses (ou [] si ce n'est pas possible).

8. "vf" : environ la moitié FAUSSES. Une affirmation fausse contient une erreur réaliste (confusion de notions, cause et conséquence inversées, mauvais acteur ou mauvaise date), jamais absurde. "corr" est OBLIGATOIRE quand "vrai" est false : la phrase corrigée. Pas de double négation, pas d'indice du type « toujours » / « jamais » qui trahit la réponse.

9. "ordres" : étapes dans le BON ordre (l'appli les mélange) ; pour les chronologies, mécanismes et protocoles ; [] sinon.
10. "exercices" : seulement si la matière comporte des calculs ou des méthodes à réponse précise ; sinon []. Du plus facile ("niveau" 1) au plus difficile (3), avec "methode" (2 à 4 indices progressifs, SANS la réponse), "reponse" (chaîne ; nombre seul si "numerique" vaut true, unité dans "unite") et "correction" complète.
11. Les quantités sont des MAXIMUMS : notes courtes = moins d'éléments. Ne remplis jamais, ne pose jamais deux fois la même question.
12. Seules balises permises dans les textes : <sub>, <sup>, <b>.`;

// garde les petites infos en plus d'un élément : source dans les notes, lot d'ajout, question du jour, modifié à la main
function keep(x, o) {
  if (x.src) o.src = String(x.src).slice(0, 200);
  if (x.b) o.b = String(x.b);
  if (x.nv) o.nv = String(x.nv);
  if (x.me) o.me = true;
  if ([1, 2, 3].includes(Number(x.niv))) o.niv = Number(x.niv);
  return o;
}
// Bonnes réponses d'un QCM (une ou plusieurs)
export const goods = (x) => (Array.isArray(x.bonnes) && x.bonnes.length ? x.bonnes : [x.bonne]);
const nkw = (w) => String(w ?? '').replace(/<[^>]+>/g, '').trim();
function normQcm(x, s) {
  const n = x.choix.length;
  let g = (Array.isArray(x.bonnes) ? x.bonnes : [x.bonne]).map(Number).filter((i) => Number.isInteger(i) && i >= 0 && i < n);
  g = [...new Set(g)].sort((a, b) => a - b);
  if (!g.length) g = [0];
  const o = { q: s(x.q), variantes: (Array.isArray(x.variantes) ? x.variantes : []).map(s).filter(Boolean).slice(0, 4), choix: x.choix.map(s), bonne: g[0], expl: s(x.expl) };
  if (g.length > 1) o.bonnes = g;
  return keep(x, o);
}
function normDef(x, s) {
  const mots = (Array.isArray(x.mots) ? x.mots : []).map((g) => (Array.isArray(g) ? g : String(g || '').split('/')).map(nkw).filter(Boolean).slice(0, 6)).filter((g) => g.length).slice(0, 8);
  const def = mots.length >= 4 ? mots.length - 1 : mots.length;
  const min = Number.isInteger(+x.min) && +x.min >= 1 ? Math.min(+x.min, mots.length) : def;
  return keep(x, { q: s(x.q), rep: s(x.rep), mots, min: Math.max(1, min) });
}
export function normPack(p) {
  p = p && typeof p === 'object' ? p : {};
  const A = (k) => (Array.isArray(p[k]) ? p[k] : []);
  const s = (v) => (typeof v === 'string' ? v : String(v ?? ''));
  return {
    titre: s(p.titre),
    alertes: A('alertes').map(s).filter(Boolean),
    resume: A('resume').filter((x) => x && (x.texte || (Array.isArray(x.points) && x.points.length) || normBlocs(x.blocs).length)).map((x) => {
      const o = { titre: s(x.titre), texte: s(x.texte) };
      if (Array.isArray(x.points)) o.points = x.points.map(s).filter(Boolean).slice(0, 14);
      const bl = normBlocs(x.blocs), how = normHow(x.apprendre);
      if (bl.length) o.blocs = bl;
      if (how) o.apprendre = how;
      ['intro', 'retenir', 'exemple'].forEach((k) => { if (x[k]) o[k] = s(x[k]); });
      if (!o.texte) o.texte = [o.intro, ...(o.points || []), o.retenir, ...(o.blocs || []).map(blocText)].filter(Boolean).join('\n'); // pour la recherche et les textes à trous
      return o;
    }),
    formules: A('formules').filter((x) => x && x.formule).map((x) => ({ nom: s(x.nom), formule: s(x.formule), note: s(x.note) })),
    vocab: A('vocab').filter((x) => x && x.terme && x.def).map((x) => keep(x, { terme: s(x.terme).trim(), def: s(x.def).trim() })),
    defs: A('defs').filter((x) => x && x.q && (x.rep || x.mots)).map((x) => normDef(x, s)).filter((x) => x.mots.length),
    qcm: A('qcm').filter((x) => x && x.q && Array.isArray(x.choix) && x.choix.length >= 2).map((x) => normQcm(x, s)),
    vf: A('vf').filter((x) => x && x.a).map((x) => {
      const o = { a: s(x.a), variantes: [], vrai: x.vrai === true || x.vrai === 'true', expl: s(x.expl) };
      if (!o.vrai && x.corr) o.corr = s(x.corr);
      return keep(x, o);
    }),
    ordres: A('ordres').filter((x) => x && Array.isArray(x.etapes) && x.etapes.length >= 3).map((x) => ({
      titre: s(x.titre),
      etapes: x.etapes.map((e) => (typeof e === 'string' ? { t: e, d: '' } : { t: s(e.t), d: s(e.d) })),
    })),
    exercices: A('exercices').filter((x) => x && x.enonce).map((x) => keep(x, {
      enonce: s(x.enonce), reponse: s(x.reponse), unite: s(x.unite),
      numerique: x.numerique === true && !isNaN(num(x.reponse)), correction: s(x.correction),
      niveau: [1, 2, 3].includes(Number(x.niveau)) ? Number(x.niveau) : 2,
      methode: Array.isArray(x.methode) ? x.methode.map(s).filter(Boolean).slice(0, 5) : [],
    })),
    ouvertes: A('ouvertes').filter((x) => x && x.q).map((x) => ({ q: s(x.q), attendus: s(x.attendus) })),
    competences: A('competences').map(s).filter(Boolean),
    ...(Array.isArray(p.ecartes) && p.ecartes.length ? { ecartes: p.ecartes.map((e) => {
      const it = e && e.item; const k = e && String(e.type || '').trim();
      if (!it) return null;
      const item = k === 'qcm' && it.q && Array.isArray(it.choix) && it.choix.length >= 2 ? normQcm(it, s)
        : k === 'vf' && it.a ? keep(it, { a: s(it.a), variantes: [], vrai: it.vrai === true || it.vrai === 'true', expl: s(it.expl), ...(it.corr ? { corr: s(it.corr) } : {}) })
        : k === 'defs' && it.q ? normDef(it, s) : null;
      return item ? { kind: k, item, why: s(e.raison) } : null;
    }).filter(Boolean).slice(0, 30) } : {}),
  };
}
const KEYS = ['alertes', 'resume', 'formules', 'vocab', 'defs', 'qcm', 'vf', 'ordres', 'exercices', 'ouvertes', 'competences'];
export function mergePack(a, b) { const o = clone(a); KEYS.forEach((k) => { o[k] = (o[k] || []).concat(b[k] || []); }); return o; }
function packSummary(p) {
  return JSON.stringify({
    resume: p.resume.map((r) => r.titre), vocab: p.vocab.map((v) => v.terme), defs: (p.defs || []).map((d) => d.q), qcm: p.qcm.map((q) => q.q),
    vf: p.vf.map((v) => v.a), exercices: p.exercices.map((e) => e.enonce.slice(0, 80)), ouvertes: p.ouvertes.map((o) => o.q),
  });
}

/* ---------- prompts ---------- */
// Ce que l'IA doit savoir sur l'élève et le chapitre (classe, « à apprendre seulement », liste de vocabulaire…)
export const LANGS = { '': 'Aucune (définitions)', en: '🇬🇧 Anglais', es: '🇪🇸 Espagnol', de: '🇩🇪 Allemand', it: '🇮🇹 Italien', la: '🏛️ Latin', pt: '🇵🇹 Portugais', zh: '🇨🇳 Chinois', ar: 'Arabe', autre: '🌍 Autre langue' };
export function guessLang(matiere) {
  const m = norm(matiere);
  return /anglais|english|\blv ?1\b|\bang\b/.test(m) ? 'en' : /espagnol|spanish/.test(m) ? 'es' : /allemand|german/.test(m) ? 'de' : /italien/.test(m) ? 'it' : /latin/.test(m) ? 'la' : /portugais/.test(m) ? 'pt' : /chinois/.test(m) ? 'zh' : /arabe/.test(m) ? 'ar' : '';
}
export function ctxRules(ch) {
  const out = [];
  const cl = S_.profil && S_.profil.classe;
  if (cl) out.push(`- L'élève est en ${cl}. Reste exactement à ce niveau (vocabulaire, difficulté, programme).`);
  if (ch && ch.focus) out.push(`- IMPORTANT : l'élève doit apprendre SEULEMENT ceci, ne crée RIEN sur le reste : ${ch.focus}`);
  if (ch && ch.consigne) out.push(`- IMPORTANT : HORS PROGRAMME pour l'élève (ne crée AUCUN contenu dessus) : ${ch.consigne}`);
  const v = (ch && ch.voc) || {};
  if (v.lang) out.push(`- Cours de langue (${(LANGS[v.lang] || v.lang).replace(/^\S+ /, '')}) : dans "vocab", "terme" = le mot ou l'expression dans la langue, EXACTEMENT comme écrit dans les notes ; "def" = sa traduction en français telle que dans les notes. Garde l'orthographe des notes (accents, articles, « to » des verbes anglais…).`);
  if (v.locked) out.push(`- L'élève a déjà SA liste de vocabulaire : "vocab" doit être [] (n'ajoute AUCUN mot). Les questions peuvent porter sur les mots de sa liste.`);
  if (ch && ch.pack && (ch.why || ch.skip)) {
    const bad = items(ch, true).filter((it) => ['faux', 'ia'].includes((ch.why || {})[it.id])).slice(0, 15).map((it) => labelOf(it));
    if (bad.length) out.push(`- L'élève a signalé ces éléments comme FAUX ou hors de son cours, ne refais rien de semblable : ${JSON.stringify(bad).slice(0, 2000)}`);
  }
  out.push('- ' + (DIFF[S_.settings.diff] || DIFF.normal));
  return 'Consignes pour cet élève :\n' + out.join('\n') + '\n';
}
export const labelOf = (it) => stripTags(it.t === 'v' ? it.x.terme : it.t === 'q' || it.t === 'd' ? it.x.q : it.x.a);
let S_ = { profil: {}, settings: {} }; // branché par store.js (évite un import circulaire)
export const bindStore = (S) => { S_ = S; };
const QTY = {
  min: 'resume 2-8 parties, vocab 0-15, defs 3-10, qcm 6-12, vf 4-8, ordres 0-2, exercices 0-8, ouvertes 1-3, competences 3-6',
  normal: 'resume 2-12 parties, vocab 0-25, defs 4-15, qcm 8-20, vf 6-12, ordres 0-4, exercices 0-15 (8 à 15 dès que le cours a des calculs ou des méthodes), ouvertes 2-5, competences 3-8',
  max: 'resume 3-14 parties, vocab 0-40, defs 6-25, qcm 12-30, vf 8-20, ordres 0-5, exercices 0-20 (10 à 20 dès que le cours a des calculs ou des méthodes), ouvertes 2-6, competences 3-10',
};
const classe = () => (S_.profil && S_.profil.classe ? `en ${S_.profil.classe}` : 'au collège ou au lycée');
export function promptNotes({ matiere, titre, text, nImages, existing, ch }) {
  const intro = existing
    ? `Tu es un excellent professeur de ${matiere} qui prépare des fiches et des questions de révision pour un élève ${classe()}. L'élève ajoute de nouvelles notes à son chapitre « ${titre} ». Voici ce que son pack contient déjà : ${packSummary(existing)}
Génère UNIQUEMENT de NOUVEAUX éléments tirés des nouvelles notes, sans doublons avec l'existant ("resume" : seulement les nouvelles parties).`
    : `Tu es un excellent professeur de ${matiere} qui prépare des fiches et des questions de révision pour un élève ${classe()}, chapitre « ${titre} ». Objectif : qu'il maîtrise vraiment son cours pour le contrôle, pas qu'il réponde à des questions faciles.
Quantités MAXIMUM (fais moins si les notes sont courtes) : ${QTY[S_.settings.qty] || QTY.normal}.`;
  return `${intro}
Conseils pour cette matière : ${guideFor(matiere)}
${ch ? ctxRules(ch) : ''}${text ? 'Notes tapées par l\'élève :\n"""' + text.slice(0, 20000) + '"""\n' : ''}${nImages ? nImages + ' photo(s) de ses notes sont jointes (les zones noircies sont masquées par l\'élève : ignore-les ; ses annotations sont à prendre en compte).\n' : ''}
${RULES}
Format :
${SCHEMA}`;
}
// ⚡ Chapitre express : pas de notes, l'IA s'appuie sur le programme officiel
export function promptProgramme({ matiere, titre, text, ch }) {
  return `Tu es un excellent professeur de ${matiere} qui prépare des fiches et des questions de révision pour un élève ${classe()} en France. L'élève n'a PAS fourni ses notes : construis le chapitre « ${titre} » à partir du programme officiel de l'Éducation nationale pour sa classe.
- Reste strictement au niveau et dans le programme de sa classe : notions, définitions, dates, formules et méthodes classiques que tout manuel de ce niveau contient. Rien de hors programme, rien d'incertain.
- Le cours de son professeur peut différer : préfère les connaissances essentielles et incontournables du chapitre.
- "resume" doit être un vrai cours clair et structuré, comme une fiche de manuel.
Quantités MAXIMUM : ${QTY[S_.settings.qty] || QTY.normal}.
Conseils pour cette matière : ${guideFor(matiere)}
${ch ? ctxRules(ch) : ''}${text ? 'Précisions de l\'élève sur ce que contient le chapitre :\n"""' + text.slice(0, 4000) + '"""\n' : ''}
${progRules()}
Format :
${SCHEMA}`;
}
const progRules = () => RULES
  .replace("1. SOURCE UNIQUE : les notes de l'élève.", "1. SOURCE : le programme officiel de la classe (l'élève n'a pas donné de notes ; dans ces règles, « les notes » désignent ce programme).")
  .replace("- N'invente rien : chaque élément vient d'une information ÉCRITE dans les notes. Pas de culture générale, pas de notion en plus.", "- N'invente rien : uniquement des connaissances sûres, classiques et au programme de ce chapitre. Pas de détail anecdotique.")
  .replace("- \"src\" : recopie le court passage des notes (15 mots maximum) d'où vient l'élément. Pas de passage = pas d'élément.", "- \"src\" : la notion du programme d'où vient l'élément (15 mots maximum).");
const courseJSON = (p) => JSON.stringify({ resume: p.resume, formules: p.formules, vocab: p.vocab.map((v) => ({ terme: v.terme, def: v.def })) }).slice(0, 24000);
export function promptMore(ch, matiere, kind) {
  const p = ch.pack;
  const want = kind === 'ex'
    ? 'jusqu\'à 10 nouveaux "exercices" variés (autres valeurs, autres situations, tous les types d\'exercices du cours), du niveau 1 au niveau 3, avec "methode" et "correction" détaillées, et des tableaux vides pour le reste'
    : kind === 'daily'
    ? 'jusqu\'à 5 nouveaux "qcm", 3 nouveaux "vf" et 2 nouvelles "defs" sur des points du cours encore peu ou pas interrogés (angles différents, pièges classiques, applications), et des tableaux vides pour le reste'
    : kind === 'defs'
    ? 'une question "defs" pour CHAQUE définition, notion ou mécanisme important du cours qui n\'en a pas encore (jusqu\'à 20), avec des mots-clés précis et leurs équivalents, et des tableaux vides pour le reste'
    : `jusqu'à 10 nouveaux "qcm", 6 nouveaux "vf", 5 nouvelles "defs"${p.exercices.length ? ', 6 nouveaux "exercices"' : ''}, et des tableaux vides pour le reste`;
  return `Tu es un excellent professeur de ${matiere} qui prépare des questions de révision pour un élève ${classe()}, chapitre « ${ch.titre} ».
Cours de l'élève (c'est ta SEULE source) : ${courseJSON(p)}
Questions qu'il a déjà (ne les répète pas, ne les reformule pas) : ${JSON.stringify({ defs: (p.defs || []).map((d) => d.q), qcm: p.qcm.map((q) => q.q), vf: p.vf.map((v) => v.a), exercices: p.exercices.map((e) => e.enonce.slice(0, 80)) }).slice(0, 12000)}
Crée ${want}. Reste STRICTEMENT dans ce cours : si tu ne trouves plus de question nouvelle, utile et vraie, renvoie-en moins. "src" = le passage du cours ci-dessus qui prouve la réponse.
Conseils pour cette matière : ${guideFor(matiere)}
${ctxRules(ch)}${RULES}
Format :
${SCHEMA}`;
}
// Réécrit seulement le cours (pas les questions) : plus complet, avec les schémas des photos et la façon d'apprendre
export function promptCours({ ch, matiere, nImages = 0, part = 0, parts = 1, titres = [] }) {
  return `Tu es un excellent professeur de ${matiere}. Tu réécris le COURS d'un élève ${classe()} (chapitre « ${ch.titre} ») pour qu'il puisse l'apprendre vraiment, y compris les schémas.
Cours actuel de l'élève : ${JSON.stringify({ resume: ch.pack.resume.map(({ titre, intro, points, retenir, exemple, texte }) => (points ? { titre, intro, points, retenir, exemple } : { titre, texte })), formules: ch.pack.formules }).slice(0, 24000)}
${nImages ? `${nImages} photo(s) de ses notes sont jointes : repars d'elles, et récupère TOUT ce qui manque dans le cours actuel, en premier les schémas, tableaux et encadrés. Ignore les zones noircies ou barrées.` : "Aucune photo n'est jointe : ne crée pas de bloc \"schema\" et reste dans ce que dit le cours actuel."}
${parts > 1 ? `Le travail est fait en ${parts} fois, ceci est la partie ${part + 1}. N'écris que ce qui correspond aux photos jointes${part === parts - 1 ? ', plus les parties du cours actuel qui ne sont pas encore couvertes' : ''}. Déjà écrit, à ne pas répéter : ${JSON.stringify(titres)}.` : 'Garde toutes les informations du cours actuel.'}
Conseils pour cette matière : ${guideFor(matiere)}
${ctxRules(ch)}Français correct, clair et neutre, sans émojis. Seules balises permises : <sub>, <sup>, <b>.
${RESUME_RULE.replace(/^5\. /, '')}
Réponds UNIQUEMENT avec un objet JSON valide : {"resume":[{"titre":"titre de la partie (suivre le plan du cours)","intro":"une phrase qui situe la partie","points":["idée clé courte avec les <b>mots importants</b> en gras","..."],"retenir":"LA phrase à savoir par cœur pour cette partie","exemple":"exemple ou cas concret donné dans le cours (facultatif)","apprendre":{"type":"coeur | comprendre | refaire","comment":"comment apprendre CETTE partie, concrètement"},"blocs":[ ...blocs au choix, voir plus haut... ]}]}`;
}
// Expliquer autrement un point resté flou
export function promptAutrement(ch, matiere, titre, t) {
  return `Un élève ${classe()} lit son cours de ${matiere} (chapitre « ${ch.titre} », partie « ${stripTags(titre)} »). Il n'a pas compris : « ${stripTags(t)} ».
Contexte du cours : ${JSON.stringify(ch.pack.resume.map((r) => [r.titre, r.texte])).slice(0, 9000)}
Explique-lui autrement, en 2 à 4 phrases simples : commence par l'idée de base, puis une comparaison avec la vie courante. Tutoie-le, ton chaleureux et neutre, sans familiarité ni émoji. Rien de faux, aucune notion nouvelle.
Réponds UNIQUEMENT en JSON : {"explication":"..."}`;
}

/* ---------- 🛡️ Contrôle qualité de ce que l'IA a créé ---------- */
// Contrôles automatiques, sans IA : doublons, choix identiques, réponse donnée dans la question,
// définition qui répète le mot, mot absent des notes tapées, vocabulaire verrouillé…
// Mots qui renvoient à un document ou une figure absents : la question ne se comprend pas seule
const NO_CTX = new RegExp('\\b(?:(?:le|la|du|de la|ce|cette|au) (?:document|doc|graphique|graphe|courbe|droite|figure)(?: \\d+)?|(?:le|la|du|de la|ce|cette|au) (?:schema|tableau|texte|image|photo|carte|exercice|experience)(?: \\d+| ci dessus| ci contre| ci dessous| precedent| precedente| etudie| etudiee| suivant| suivante)|d apres (?:le|la|ce|cette) (?:doc|document|graphique|texte|courbe|tableau|figure)|doc \\d+|document \\d+|ci dessus|ci contre|ci dessous|la pente)\\b');
export const noContext = (t) => NO_CTX.test(norm(t));
const KINDS = ['vocab', 'defs', 'qcm', 'vf', 'exercices'];
export function sanitize(add, { existing, text, ch } = {}) {
  const dropped = [];
  const drop = (kind, label, why, item) => { dropped.push({ kind, label: stripTags(label).slice(0, 140), why, ...(item && kind !== 'vocab' && kind !== 'exercices' ? { item } : {}) }); return false; };
  const seen = new Set();
  const ex = existing || {};
  (ex.vocab || []).forEach((v) => seen.add('v' + norm(v.terme)));
  (ex.defs || []).forEach((d) => seen.add('d' + norm(d.q)));
  (ex.qcm || []).forEach((q) => seen.add('q' + norm(q.q)));
  (ex.vf || []).forEach((f) => seen.add('f' + norm(f.a)));
  (ex.exercices || []).forEach((e) => seen.add('e' + norm(e.enonce)));
  const once = (k) => { if (seen.has(k)) return false; seen.add(k); return true; };
  const nText = text ? ' ' + norm(text) + ' ' : '';
  const locked = ch && ch.voc && ch.voc.locked;
  const out = { ...add };
  out.vocab = (add.vocab || []).filter((v) => {
    if (locked) return drop('vocab', v.terme, 'liste de vocabulaire verrouillée');
    const t = norm(v.terme), d = norm(v.def);
    if (!t || !d || t === d) return drop('vocab', v.terme, 'définition vide');
    if (d.length < 3) return drop('vocab', v.terme, 'définition trop courte');
    if (!(ch && ch.voc && ch.voc.lang) && t.length > 3 && (' ' + d + ' ').includes(' ' + t + ' ') && d.split(' ').length < t.split(' ').length + 4) return drop('vocab', v.terme, 'la définition répète le mot');
    if (nText && t.length > 2 && !nText.includes(' ' + t.split(' ')[0])) return drop('vocab', v.terme, 'mot absent des notes');
    if (!once('v' + t)) return drop('vocab', v.terme, 'déjà dans les fiches');
    return true;
  });
  out.defs = (add.defs || []).filter((d) => {
    if (!d.mots.length) return drop('defs', d.q, 'pas de mots-clés', d);
    if (noContext(d.q)) return drop('defs', d.q, 'dépend d\'un document absent', d);
    if (!once('d' + norm(d.q))) return drop('defs', d.q, 'question en double', d);
    return true;
  });
  out.qcm = (add.qcm || []).filter((q) => {
    const c2 = q.choix.map((c) => stripTags(c).toLowerCase().replace(/\s+/g, ' ').trim()); // garde + − × pour les formules
    const g = goods(q);
    if (new Set(c2).size < c2.length) {
      // choix en double : on enlève les doubles (si une bonne réponse est aussi une mauvaise, la question ne veut rien dire)
      if (g.some((i) => c2.filter((c, j) => c === c2[i] && !g.includes(j)).length)) return drop('qcm', q.q, 'une bonne réponse est aussi une mauvaise réponse', q);
      const idx = []; c2.forEach((c, i) => { if (!idx.some((j) => c2[j] === c)) idx.push(i); });
      if (idx.length < 3) return drop('qcm', q.q, 'réponses en double', q);
      const ng = idx.map((i, k) => (g.includes(i) ? k : -1)).filter((k) => k >= 0);
      q.choix = idx.map((i) => q.choix[i]); q.bonne = ng[0]; if (ng.length > 1) q.bonnes = ng; else delete q.bonnes;
    }
    if (q.choix.some((c) => !norm(c))) return drop('qcm', q.q, 'réponse vide', q);
    if (goods(q).length >= q.choix.length) return drop('qcm', q.q, 'toutes les réponses sont bonnes', q);
    if (q.choix.some((c) => /^(toutes|aucune) (les|des) (reponses|propositions)/.test(norm(c)))) return drop('qcm', q.q, '« toutes / aucune des réponses »', q);
    const good = norm(q.choix[q.bonne]);
    if (good.length > 4 && norm(q.q).includes(good)) return drop('qcm', q.q, 'la réponse est écrite dans la question', q);
    if (noContext(q.q)) return drop('qcm', q.q, 'dépend d\'un document absent', q);
    if (!once('q' + norm(q.q))) return drop('qcm', q.q, 'question en double', q);
    return true;
  });
  out.vf = (add.vf || []).filter((f) => {
    if (norm(f.a).length < 8) return drop('vf', f.a, 'affirmation incomplète', f);
    if (noContext(f.a)) return drop('vf', f.a, 'dépend d\'un document absent', f);
    if (!once('f' + norm(f.a))) return drop('vf', f.a, 'affirmation en double', f);
    return true;
  });
  out.exercices = (add.exercices || []).filter((e) => {
    if (!e.reponse && !e.correction) return drop('exercices', e.enonce, 'pas de réponse ni de correction');
    if (!once('e' + norm(e.enonce))) return drop('exercices', e.enonce, 'exercice en double');
    return true;
  });
  return { pack: out, dropped };
}

// Relecture : la liste des éléments à vérifier (avec leur identifiant)
export function checkList(add, withEx = true) {
  const l = [];
  add.vocab.forEach((v, i) => l.push({ id: 'v' + i, mot: stripTags(v.terme), def: stripTags(v.def) }));
  (add.defs || []).forEach((d, i) => l.push({ id: 'd' + i, question: stripTags(d.q), reponse: stripTags(d.rep), motsCles: d.mots.map((g) => g.join(' / ')) }));
  add.qcm.forEach((q, i) => {
    const g = goods(q);
    l.push({ id: 'q' + i, q: stripTags(q.q), ...(q.variantes && q.variantes.length ? { autresFormulations: q.variantes.map(stripTags) } : {}), bonnes: g.map((k) => stripTags(q.choix[k])), mauvaises: q.choix.filter((_, j) => !g.includes(j)).map(stripTags) });
  });
  add.vf.forEach((f, i) => l.push({ id: 'f' + i, affirmation: stripTags(f.a), valeur: f.vrai ? 'VRAIE' : 'FAUSSE', ...(f.corr ? { correction: stripTags(f.corr) } : {}) }));
  if (withEx) add.exercices.forEach((e, i) => l.push({ id: 'e' + i, enonce: stripTags(e.enonce).slice(0, 400), reponse: e.reponse + (e.unite ? ' ' + e.unite : '') }));
  return l;
}
export function promptCheck({ ch, matiere, text, nImages, course, list, audit }) {
  return `Tu es un professeur de ${matiere} très rigoureux. ${audit ? 'Voici les questions de révision d\'un élève' : 'Un autre assistant a créé des fiches et des questions de révision pour un élève'} ${classe()} (chapitre « ${ch.titre} »).
${nImages ? `Les ${nImages} photo(s) jointes sont les notes de l'élève : c'est la SEULE référence.\n` : ''}${text ? 'Notes tapées par l\'élève (référence) :\n"""' + text.slice(0, 15000) + '"""\n' : ''}${course ? 'Cours de l\'élève (référence) : ' + course.slice(0, 20000) + '\n' : ''}${ch.focus ? `À apprendre seulement : ${ch.focus}\n` : ''}${ch.consigne ? `Hors programme : ${ch.consigne}\n` : ''}
Éléments : ${JSON.stringify(list).slice(0, 30000)}
Vérifie CHAQUE élément avec la référence. Signale-le s'il est :
- "faux" : une réponse indiquée comme bonne est fausse, une réponse indiquée comme mauvaise est juste, une affirmation n'a pas la valeur indiquée, une autre formulation change la réponse, ou une définition / traduction est inexacte ;
- "hors-cours" : il porte sur ce qui n'est pas dans la référence (culture générale, détail inventé) ou hors programme ;
- "sans-contexte" : il ne se comprend pas sans un document, un graphique, une figure ou un exercice précis (valeur lue sur un graphique, pente d'une droite, « le document », « l'expérience »…), ou il demande un chiffre qui n'est pas à connaître ;
- "ambigu" : mal posé, on ne sait pas ce qui est attendu ;
- "inutile" : sans intérêt pour un contrôle (détail anecdotique, mot banal) ;
- "trop-facile" : la réponse se devine sans connaître le cours (bonne réponse évidente par sa forme, mauvaises réponses absurdes).
Ne signale PAS un élément juste et utile. Sois exigeant mais honnête.
Réponds UNIQUEMENT en JSON : {"bad":[{"id":"q3","pb":"sans-contexte","why":"explication en 10 mots"}]}`;
}
const LETTER = { vocab: 'v', defs: 'd', qcm: 'q', vf: 'f', exercices: 'e' };
const LAB = { vocab: (x) => x.terme, defs: (x) => x.q, qcm: (x) => x.q, vf: (x) => x.a, exercices: (x) => x.enonce };
// Retire du lot les éléments signalés par la relecture
export function applyCheck(add, r) {
  const bad = {}; const dropped = [];
  ((r && r.bad) || []).forEach((b) => { if (b && b.id) bad[String(b.id)] = b; });
  const out = { ...add };
  KINDS.forEach((kind) => {
    out[kind] = (add[kind] || []).filter((x, i) => {
      const b = bad[LETTER[kind] + i];
      if (!b) return true;
      dropped.push({ kind, label: stripTags(LAB[kind](x)).slice(0, 140), why: `${b.pb || 'douteux'}${b.why ? ' : ' + b.why : ''}`, item: x });
      return false;
    });
  });
  return { pack: out, dropped };
}
// 🧹 Nettoyage d'un chapitre existant : les éléments signalés sont écartés (on peut les remettre)
export function applyAudit(ch, r) {
  let n = 0;
  ch.skip = ch.skip || {}; ch.why = ch.why || {}; ch.whyTxt = ch.whyTxt || {};
  ((r && r.bad) || []).forEach((b) => {
    const id = b && String(b.id || '');
    if (!/^[vdqf]\d+$/.test(id) || ch.skip[id]) return;
    const kind = { v: 'vocab', d: 'defs', q: 'qcm', f: 'vf' }[id[0]];
    if (!(ch.pack[kind] || [])[+id.slice(1)]) return;
    ch.skip[id] = true; ch.why[id] = 'ia'; ch.whyTxt[id] = `${b.pb || 'douteux'}${b.why ? ' : ' + b.why : ''}`; n++;
  });
  return n;
}
// Garde la trace de ce qui a été retiré (on peut le remettre depuis le Bilan)
export function noteRejected(ch, dropped) {
  if (!dropped.length) return;
  ch.rejected = [...dropped.map((d) => ({ ...d, at: Date.now() })), ...(ch.rejected || [])].slice(0, 80);
}
export function restoreRejected(ch, k) {
  const d = (ch.rejected || [])[k];
  if (!d || !d.item) return false;
  ch.pack[d.kind] = [...(ch.pack[d.kind] || []), { ...d.item, me: true }];
  ch.rejected.splice(k, 1);
  return true;
}

/* ---------- Retirer un élément sans décaler la progression des autres ---------- */
const LET = { vocab: 'v', defs: 'd', qcm: 'q', vf: 'f' };
export function removeAt(ch, kind, idx) {
  const arr = ch.pack[kind]; if (!arr || idx < 0 || idx >= arr.length) return;
  arr.splice(idx, 1);
  const L = LET[kind];
  const shift = (obj) => {
    if (!obj) return obj;
    const o = {};
    Object.keys(obj).forEach((k) => {
      if (L && k[0] === L && /^\d+$/.test(k.slice(1))) { const n = +k.slice(1); if (n === idx) return; o[L + (n > idx ? n - 1 : n)] = obj[k]; }
      else if (!L && kind === 'exercices' && /^\d+$/.test(k)) { const n = +k; if (n === idx) return; o[n > idx ? n - 1 : n] = obj[k]; }
      else o[k] = obj[k];
    });
    return o;
  };
  if (L) { ch.srs = shift(ch.srs); ch.skip = shift(ch.skip); ch.why = shift(ch.why); ch.whyTxt = shift(ch.whyTxt); }
  else if (kind === 'exercices') ch.exoOk = shift(ch.exoOk);
}
// ↩️ Annule le dernier ajout de l'IA (tous les éléments du même lot)
export function lastBatch(ch) {
  const all = KINDS.flatMap((k) => (ch.pack[k] || []).map((x) => x.b).filter(Boolean));
  if (!all.length) return null;
  const b = (ch.batches || []).slice(-1)[0];
  const id = b && all.includes(b.id) ? b.id : null;
  if (!id) return null;
  return { id, n: all.filter((x) => x === id).length, label: b.label, at: b.at };
}
export function undoBatch(ch, id) {
  let n = 0;
  KINDS.forEach((k) => {
    for (let i = (ch.pack[k] || []).length - 1; i >= 0; i--) if (ch.pack[k][i].b === id) { removeAt(ch, k, i); n++; }
  });
  ch.batches = (ch.batches || []).filter((b) => b.id !== id);
  if (ch.review === id) delete ch.review;
  return n;
}
// Marque les éléments d'un lot (pour le tri rapide et l'annulation)
export function tagBatch(add, id) { KINDS.forEach((k) => (add[k] || []).forEach((x) => { x.b = id; })); return add; }
export function startBatch(ch, id, label) {
  ch.batches = [...(ch.batches || []).filter((b) => b.id !== id), { id, label, at: Date.now() }].slice(-10);
}
// Éléments d'un lot encore à trier
export function batchItems(ch, id) {
  return items(ch, true).filter((it) => it.x.b === id);
}

/* ---------- ✍️ Réponses écrites : mots-clés ---------- */
const SUBS = { '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9', '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁺': '+', '⁻': '-' };
const nk = (t) => norm(String(t || '').replace(/[₀-₉⁰¹²³⁺⁻]/g, (c) => SUBS[c] || c));
// Équivalents acceptés partout (formules, sigles, synonymes courants du programme)
const EQUIV = [
  ['co2', 'dioxyde de carbone', 'gaz carbonique', 'dioxide de carbone', 'anhydride carbonique'],
  ['o2', 'dioxygene', 'oxygene'],
  ['h2o', 'eau'],
  ['n2', 'diazote', 'azote'],
  ['h2', 'dihydrogene', 'hydrogene'],
  ['co', 'monoxyde de carbone'],
  ['ch4', 'methane'],
  ['nacl', 'chlorure de sodium', 'sel'],
  ['c6h12o6', 'glucose'],
  ['adn', 'acide desoxyribonucleique'],
  ['arn', 'acide ribonucleique'],
  ['atp', 'adenosine triphosphate'],
  ['uv', 'ultraviolet', 'ultraviolets', 'ultra violet'],
  ['pib', 'produit interieur brut'],
  ['ue', 'union europeenne'],
  ['onu', 'organisation des nations unies', 'nations unies'],
  ['urss', 'union sovietique'],
  ['usa', 'etats unis', 'etats unis d amerique'],
  ['premiere guerre mondiale', '1ere guerre mondiale', 'grande guerre', '1re guerre mondiale', 'pgm', '14 18'],
  ['seconde guerre mondiale', 'deuxieme guerre mondiale', '2nde guerre mondiale', '2e guerre mondiale', 'sgm', '39 45'],
  ['matiere organique', 'molecule organique', 'molecules organiques'],
  ['sels mineraux', 'mineraux', 'ions mineraux'],
  ['energie lumineuse', 'lumiere'],
  ['km h', 'kilometre par heure', 'kilometres par heure'],
  ['m s', 'metre par seconde', 'metres par seconde'],
];
const EQ = new Map();
EQUIV.forEach((g) => g.forEach((w) => EQ.set(w, g)));
// écriture « souple » : y→i, ph→f, lettres doublées, h muet… (dyoxyde = dioxyde, fotosynthèse = photosynthèse)
const loose = (t) => t.replace(/ph/g, 'f').replace(/y/g, 'i').replace(/qu/g, 'k').replace(/h(?=[aeiou])/g, '').replace(/([a-z])\1+/g, '$1').replace(/(?:es|s|x|e)\b/g, '');
const tol = (n) => (n >= 12 ? 3 : n >= 8 ? 2 : n >= 5 ? 1 : 0);
function wordOk(w, a) {
  if (w === a) return true;
  const lw = loose(w), la = loose(a);
  if (lw === la && la.length >= 2) return true;
  if (a.length >= 7 && w.length >= 7 && lw.slice(0, la.length - 2) === la.slice(0, la.length - 2)) return true; // même racine
  if (la.length >= 4 && Math.abs(lw.length - la.length) <= 2) return lev(lw, la) <= tol(la.length);
  return false;
}
// Un mot-clé est trouvé si un de ses équivalents est dans la réponse (pluriels, fautes d'orthographe et accents tolérés)
function hasKw1(ansWords, ansStr, a) {
  if (!a) return false;
  if ((' ' + ansStr + ' ').includes(' ' + a + ' ')) return true;
  const aw = a.split(' ');
  if (aw.length === 1) return ansWords.some((w) => wordOk(w, a));
  // expression de plusieurs mots : tous les mots importants présents (tolérants)
  const big = aw.filter((p) => p.length > 2);
  return big.length > 0 && big.every((p) => ansWords.some((w) => wordOk(w, p)));
}
function hasKw(ansWords, ansStr, alt) {
  const a = nk(alt);
  const alts = new Set([a, ...(EQ.get(a) || [])]);
  return [...alts].some((x) => hasKw1(ansWords, ansStr, x));
}
export function checkKeywords(answer, mots, min) {
  const s = nk(answer); const w = s.split(' ').filter(Boolean);
  const found = [], missing = [];
  (mots || []).forEach((g, i) => (g.some((alt) => hasKw(w, s, alt)) ? found : missing).push(i));
  const need = Math.min(min || mots.length, mots.length);
  return { found, missing, need, ok: found.length >= need, part: found.length > 0 && found.length < need };
}
// Mots-clés tirés d'une définition (quand le cours n'a pas de question « defs »)
const STOP = new Set('alors aussi autre autres avant avec avoir bien cela celle celles celui ceux chaque comme comment dans depuis donc elle elles encore entre etre fait faire leur leurs lors lorsque mais meme moins notre nous pendant peut plus pour pourquoi quand quel quelle quelles quels sans selon sont sous tous tout toute toutes tres utilise utilisee permet permettant ensemble constitue constituee constitues compose composee composes seul seule seules seuls grand grande petit petite plusieurs chose choses partie certain certains certaines dont etant ainsi forme formes cette entre une un des les ses son sur par qui que quoi est ont'.split(' '));
export function vocabDef(v) {
  const words = nk(v.def).split(' ').filter((w) => w.length >= 5 && !STOP.has(w) && !/^\d+$/.test(w));
  const uniq = [...new Set(words)].filter((w) => !nk(v.terme).split(' ').includes(w)).slice(0, 5);
  const mots = uniq.map((w) => [w]);
  return { q: `Qu'est-ce que « ${stripTags(v.terme)} » ?`, rep: v.def, mots, min: Math.max(1, Math.ceil(mots.length * 0.6)) };
}

/* ---------- 📒 Listes de vocabulaire ---------- */
// « mot = traduction », « mot : définition », « mot - sens », « mot<TAB>sens », une ligne par mot
export function parseVocabText(t) {
  const out = [];
  String(t || '').split(/\r?\n/).forEach((line) => {
    const l = line.replace(/^\s*(?:[-•*·]|\d+[.)])\s+/, '').trim();
    if (!l) return;
    const m = l.match(/^(.+?)\s*(?:\t|=|:|→|->|—|–|\s-\s|;)\s*(.+)$/);
    if (m && m[1].trim() && m[2].trim()) out.push({ terme: m[1].trim(), def: m[2].trim() });
    else out.push({ terme: l, def: '', bad: true });
  });
  return out;
}
export function promptVocabPhoto(lang, nImages) {
  const L = lang && LANGS[lang] ? LANGS[lang].replace(/^\S+ /, '') : '';
  return `Les ${nImages} photo(s) jointes montrent une LISTE DE VOCABULAIRE d'un élève français${L ? ` (${L} → français)` : ''}.
Ta seule mission : RECOPIER cette liste, EXACTEMENT, dans l'ordre.
- Ne rajoute AUCUN mot, n'enlève aucun mot de la liste, ne traduis rien toi-même, ne corrige pas le sens.
- "terme" = ${L ? `le mot ou l'expression en ${L}, avec son orthographe exacte (accents, articles, « to »…)` : 'le mot ou la notion'} ; "def" = ${L ? 'la traduction française écrite à côté' : 'la définition écrite à côté'}.
- Si un mot n'a pas de traduction / définition écrite, mets "def": "".
- Si tu n'arrives pas à lire un mot, mets-le quand même avec "doute": true.
- Ignore ce qui est barré et ce qui n'est pas dans la liste (titres, consignes, numéros de page).
Réponds UNIQUEMENT en JSON : {"mots":[{"terme":"...","def":"...","doute":false}]}`;
}
// Compare la réponse tapée à la bonne (tolère majuscules, accents, articles, petites fautes)
const ART = /^(?:to|the|a|an|el|la|los|las|un|una|der|die|das|ein|eine|il|lo|gli|le|les|l|une|des|du|de)\s+/;
const lev = (a, b) => {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
};
export function checkTyped(answer, expected, strictAccents) {
  const clean = (x) => stripTags(x).replace(/\([^)]*\)/g, ' ');
  const n = (x) => (strictAccents ? clean(x).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim() : norm(clean(x))).replace(ART, '');
  const a = n(answer);
  if (!a) return 'vide';
  const opts = clean(expected).split(/[\/,;]| ou /).map(n).filter(Boolean);
  if (!opts.length) return 'faux';
  if (opts.includes(a) || n(expected) === a) return 'ok';
  if (strictAccents && opts.some((o) => norm(o) === norm(a))) return 'accent';
  if (opts.some((o) => o.length >= 4 && lev(o, a) <= (o.length >= 8 ? 2 : 1))) return 'presque';
  return 'faux';
}

export function promptCorrect(matiere, titre, x, answer) {
  return `Tu es un professeur bienveillant qui corrige un élève français. Matière : ${matiere}. Chapitre : ${titre}.
Question : ${x.q}
Éléments attendus : ${x.attendus}
Réponse de l'élève : """${answer.slice(0, 6000)}"""
Corrige en français, en tutoyant l'élève, en texte simple sans markdown (pas d'astérisques ni de #), 120 mots maximum, avec exactement ces lignes :
Note : x/10
Ce qui est bien : ...
Ce qui manque : ...
Conseil : ...`;
}

/* ---------- révision espacée ---------- */
const IV = [0, 1, 2, 4, 8, 16];
export function items(ch, all) {
  const p = ch.pack || {}, a = [], skip = ch.skip || {};
  (p.vocab || []).forEach((x, i) => a.push({ id: 'v' + i, t: 'v', x }));
  (p.defs || []).forEach((x, i) => a.push({ id: 'd' + i, t: 'd', x }));
  (p.qcm || []).forEach((x, i) => a.push({ id: 'q' + i, t: 'q', x }));
  (p.vf || []).forEach((x, i) => a.push({ id: 'f' + i, t: 'f', x }));
  return all ? a : a.filter((i) => !skip[i.id]);
}
// Questions qu'on peut poser : seulement sur les parties du cours déjà apprises
export const askable = (ch) => { const a = items(ch); return learned(ch) ? a : a.filter((i) => ready(ch, i)); };
export function mastery(ch) {
  const it = items(ch); if (!it.length) return 0; const s = ch.srs || {};
  return Math.round((it.filter((i) => ((s[i.id] && s[i.id].b) || 0) >= 3).length / it.length) * 100);
}
// Met à jour la boîte (1 à 5) et la prochaine date de révision d'une question. Toujours avant le DS.
// half : réponse juste mais hésitante, ou avec un indice → la boîte n'avance pas, la question revient demain
export function grade(ch, id, ok, half) {
  ch.srs = ch.srs || {};
  const s = ch.srs[id] || { b: 0 };
  const b = !ok ? 1 : half ? Math.max(1, s.b || 0) : Math.min((s.b || 0) + 1, 5);
  let due = addDays(today(), !ok || half ? 1 : IV[b]);
  if (ch.ds) { const dd = diffDays(today(), ch.ds); if (dd > 1 && diffDays(due, ch.ds) < 1) due = addDays(ch.ds, -1); }
  const wasBad = s.l === 0 && s.m > 0;
  ch.srs[id] = { b, due, m: (s.m || 0) + (ok ? 0 : 1), l: ok ? 1 : 0 };
  if (hooks.onGrade) hooks.onGrade(ok, ch, id, half, wasBad);
}
// Branché par progress.js : XP et statistiques à chaque réponse
export const hooks = { onGrade: null };
export function weight(ch) {
  if (!ch.ds) return 1; const d = diffDays(today(), ch.ds);
  if (d < 0) return 0.3; if (d <= 1) return 6; if (d <= 3) return 4; if (d <= 7) return 2.5; if (d <= 14) return 1.5; return 1;
}
export const urgent = (chs) => chs.some((c) => c.ds && diffDays(today(), c.ds) >= 0 && diffDays(today(), c.ds) <= 3);
export function buildSession(chs, goal = 15) {
  const N = urgent(chs) ? goal + 5 : goal, t = today();
  const cand = chs.map((c) => {
    const s = c.srs || {}; const d = c.ds ? diffDays(t, c.ds) : 99;
    const its = askable(c).map((i) => {
      const st = s[i.id]; let pr;
      if (!st && i.x && i.x.nv === t) pr = 7 + Math.random(); // question du jour : toujours dans la session
      else if (!st) pr = 2 + Math.random();
      else if (st.due <= t) pr = 3 + (5 - st.b) + Math.random();
      else if (d >= 0 && d <= 3 && st.b < 4) pr = 1 + (5 - st.b) * 0.3 + Math.random();
      else pr = -1;
      return { ...i, ch: c, pr };
    }).filter((i) => i.pr > 0).sort((a, b) => b.pr - a.pr);
    return { c, w: weight(c), its };
  }).filter((x) => x.its.length);
  if (!cand.length) return [];
  const W = cand.reduce((a, x) => a + x.w, 0); const out = [];
  cand.sort((a, b) => b.w - a.w).forEach((x) => { const q = Math.max(1, Math.round((N * x.w) / W)); out.push(...x.its.splice(0, q)); });
  const rest = cand.flatMap((x) => x.its).sort((a, b) => b.pr * weight(b.ch) - a.pr * weight(a.ch));
  while (out.length < N && rest.length) out.push(rest.shift());
  return shuffle(out.slice(0, N));
}
// Étiquette "DS J-3" et niveau d'urgence
export function dsInfo(ds) {
  if (!ds) return null; const d = diffDays(today(), ds);
  if (d < 0) return { label: 'DS passé', lvl: 'past' };
  return { label: d === 0 ? "DS aujourd'hui" : d === 1 ? 'DS demain' : 'DS J-' + d, lvl: d <= 3 ? 'hot' : d <= 7 ? 'warm' : 'ok' };
}

/* ---------- modes d'entraînement ---------- */
// Questions au hasard (mode rapide, défi éclair)
export function randomItems(chs, n, types = ['v', 'd', 'q', 'f']) {
  return shuffle(chs.flatMap((c) => askable(c).filter((i) => types.includes(i.t)).map((i) => ({ ...i, ch: c })))).slice(0, n);
}
// Questions ratées récemment ou plusieurs fois
export function errorItems(chs) {
  return chs.flatMap((c) => {
    const s = c.srs || {};
    return items(c).filter((i) => s[i.id] && (s[i.id].l === 0 || (s[i.id].m || 0) >= 2)).map((i) => ({ ...i, ch: c, m: s[i.id].m || 0 }));
  }).sort((a, b) => b.m - a.m);
}
export const stripTags = (t) => String(t || '').replace(/<[^>]+>/g, '');
export const norm = (t) => stripTags(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

// Texte à trous : cache les mots de vocabulaire et les dates d'un texte
export function buildCloze(text, terms, max = 8) {
  const clean = stripTags(text);
  const words = terms.map(stripTags).filter((t) => t.length > 3).sort((a, b) => b.length - a.length)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const re = new RegExp('(' + [...words, '\\b\\d{3,4}\\b'].join('|') + ')', 'gi');
  const parts = clean.split(re);
  const out = []; let gaps = 0;
  parts.forEach((p, i) => {
    if (!p) return;
    if (i % 2 === 1 && gaps < max) { out.push({ gap: true, ans: p, id: gaps }); gaps++; } else out.push({ gap: false, t: p });
  });
  return { tokens: out, gaps };
}

export const mondayOf = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };

export function promptSkip(ch) {
  const p = ch.pack;
  const list = [
    ...p.resume.map((r, i) => ({ id: 'r' + i, texte: r.titre + ' : ' + (r.texte || (r.points || []).join(' ')).slice(0, 300) })),
    ...items(ch, true).map((it) => ({ id: it.id, texte: labelOf(it) })),
  ];
  return `Voici ce qui est HORS PROGRAMME pour le chapitre « ${ch.titre} » : « ${ch.consigne} ».
Voici les éléments de révision de l'élève (id + texte) : ${JSON.stringify(list).slice(0, 30000)}
Donne la liste des id des éléments qui portent sur ce qu'il ne faut pas apprendre. Sois prudent : en cas de doute, ne les mets pas.
Réponds UNIQUEMENT en JSON : {"ids": ["q3", "v1", "r2"]}`;
}
export function promptExplain(it, matiere, titre) {
  const x = it.x;
  const q = it.t === 'q' ? `Question : ${x.q}\nBonne(s) réponse(s) : ${goods(x).map((k) => x.choix[k]).join(' ; ')}` : it.t === 'f' ? `Affirmation : ${x.a}\nElle est ${x.vrai ? 'VRAIE' : 'FAUSSE'}${x.corr ? '. Correction : ' + x.corr : ''}` : it.t === 'd' ? `Question : ${x.q}\nRéponse attendue : ${x.rep}` : `Notion : ${x.terme} = ${x.def}`;
  return `Un élève français s'est trompé en révisant (${matiere}, chapitre « ${titre} »).
${q}
Explication déjà donnée : ${x.expl || '—'}
Explique-lui AUTREMENT, en tutoyant, en 80 mots maximum, très simplement, avec un exemple concret ou une astuce pour retenir (moyen mnémotechnique). Texte simple, sans markdown.`;
}

/* ---------- archivage après le DS ---------- */
// "8h", "8:30", "08h30" -> "08:30" (null si invalide)
export const parseTime = (s) => {
  const m = String(s || '').trim().match(/^(\d{1,2})(?:[:hH](\d{2})?)?$/);
  if (!m || +m[1] > 23 || +(m[2] || 0) > 59) return null;
  return pad(+m[1]) + ':' + (m[2] || '00');
};
// Le DS est-il passé ? (à l'heure indiquée, sinon à la fin de la journée)
export function dsPassed(ch, now = new Date()) {
  if (!ch.ds) return false;
  const [h, mi] = (ch.dsTime || '23:59').split(':').map(Number);
  const d = new Date(ch.ds + 'T00:00:00'); d.setHours(h, mi, 0, 0);
  return now >= d;
}
// Archivé à la main, ou automatiquement quand le DS est passé (sauf si on l'a désarchivé)
export function isArchived(ch) {
  if (ch.archived === true) return true;
  if (ch.archived === false) return false;
  return dsPassed(ch);
}

/* ---------- variantes des questions ---------- */
// Choisit au hasard une des formulations d'une question
export const pickPhrase = (main, variantes) => { const all = [main, ...(variantes || [])].filter(Boolean); return all[Math.floor(Math.random() * all.length)] || main; };

// Demande à l'IA des formulations différentes + des choix de même longueur, pour un lot de questions
export function promptVariants(ch, qIdx, fIdx) {
  const p = ch.pack;
  // seulement les QCM à une bonne réponse (les vrai/faux ne sont plus reformulés : une reformulation pouvait changer la réponse)
  const qcm = qIdx.filter((i) => p.qcm[i] && !p.qcm[i].bonnes).map((i) => ({ i, q: stripTags(p.qcm[i].q), choix: p.qcm[i].choix.map(stripTags), bonne: p.qcm[i].bonne }));
  const vf = [];
  return `Tu aides un élève français à réviser le chapitre « ${ch.titre} ». Voici ses questions :
QCM : ${JSON.stringify(qcm)}
Vrai/faux : ${JSON.stringify(vf)}
Pour chaque QCM :
- "variantes" : 3 autres façons de poser la même question (autres mots, autre angle, question inversée…), qui ont EXACTEMENT la même bonne réponse.
- "choix" : réécris les 4 choix pour qu'ils aient à peu près la MÊME LONGUEUR et le même style. La bonne réponse (même sens qu'avant) ne doit PAS être la plus longue ni la plus précise. Mélange l'ordre, et donne "bonne", l'index (à partir de 0) de la bonne réponse dans tes nouveaux choix.
Tout en français, au niveau de l'élève. Seules balises permises : <sub>, <sup>.
Réponds UNIQUEMENT en JSON : {"qcm":[{"i":0,"variantes":["..."],"choix":["...","...","...","..."],"bonne":2}],"vf":[{"i":0,"variantes":["..."]}]}`;
}
export function applyVariants(ch, r) {
  const p = ch.pack; let n = 0;
  const str = (a) => (Array.isArray(a) ? a.map((v) => String(v || '')).filter(Boolean).slice(0, 4) : []);
  ((r && r.qcm) || []).forEach((o) => {
    const q = p.qcm[o && o.i]; if (!q || q.bonnes) return;
    const v = str(o.variantes); if (v.length) { q.variantes = v; n++; }
    if (Array.isArray(o.choix) && o.choix.length === q.choix.length && Number.isInteger(+o.bonne) && +o.bonne >= 0 && +o.bonne < o.choix.length) {
      q.choix = o.choix.map(String); q.bonne = +o.bonne;
    }
  });

  return n;
}

/* ---------- plan de révision avant le DS ---------- */
// Une tâche par jour, de J-7 (au plus) jusqu'au jour du DS
export function planFor(ch, from = today()) {
  if (!ch.ds) return [];
  const n = diffDays(from, ch.ds);
  if (n < 0 || n > 21) return [];
  const p = ch.pack || {};
  const hasEx = (p.exercices || []).length > 0, hasRed = (p.ouvertes || []).length > 0;
  const task = (d) => {
    if (d === 0) return ['☀️', 'Le matin : 10 min de fiches, rien de nouveau. Tu es prêt !'];
    if (d === 1) return ['🌙', 'Relis le cours, fais le défi 60 s, puis couche-toi tôt 😴'];
    if (d === 2) return ['❌', 'Revois tes erreurs' + (hasRed ? ' et fais une rédaction' : '')];
    if (d === 3) return ['📝', 'Examen blanc : repère ce qui reste à revoir'];
    if (d === 4 && hasEx) return ['✏️', 'Exercices : refais-en au moins 5'];
    if (d % 2 === 0) return ['❓', 'Quiz + vrai/faux du chapitre'];
    return ['🃏', 'Fiches du chapitre (glisse-les toutes)'];
  };
  const out = [];
  const top = Math.min(n, 7), todo = partsOf(ch).length && !learned(ch);
  for (let d = top; d >= 0; d--) { const x = todo && d === top && d > 0 ? ['📖', 'Apprends le cours avec la lecture guidée'] : task(d); out.push({ date: addDays(ch.ds, -d), d, icon: x[0], text: x[1] }); }
  return out;
}
