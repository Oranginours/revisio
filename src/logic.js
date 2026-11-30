// Logique partagée : dates, révision espacée, format des chapitres, prompts pour l'IA.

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
 "alertes": ["point des notes qui semble faux, incomplet ou douteux, à vérifier avec le prof"],
 "resume": [{"titre":"partie du cours","texte":"résumé clair, phrases courtes, retours à la ligne avec \\n"}],
 "formules": [{"nom":"...","formule":"...","note":"unités, conditions"}],
 "vocab": [{"terme":"...","def":"définition","src":"court extrait des notes d'où vient ce mot"}],
 "qcm": [{"q":"question","variantes":["la même question posée autrement","..."],"choix":["...","...","...","..."],"bonne":0,"expl":"explication courte","src":"court extrait des notes qui prouve la réponse"}],
 "vf": [{"a":"affirmation","variantes":["la même affirmation dite autrement (même valeur vrai/faux)","..."],"vrai":true,"expl":"explication courte","src":"court extrait des notes qui prouve la réponse"}],
 "ordres": [{"titre":"Remets dans l'ordre : ...","etapes":[{"t":"étape ou événement SANS sa date","d":"date ou précision montrée après correction (peut être vide)"}]}],
 "exercices": [{"enonce":"...","niveau":1,"methode":["indice 1 : quelle formule ou quelle étape utiliser","indice 2 : ...","indice 3 : ..."],"reponse":"20","unite":"g/L","numerique":true,"correction":"correction détaillée, étape par étape"}],
 "ouvertes": [{"q":"question de rédaction type contrôle","attendus":"éléments attendus dans une bonne réponse"}],
 "competences": ["Je sais ..."]
}`;
export const RULES = `Règles :
- Réponds UNIQUEMENT avec un objet JSON valide, sans texte autour, au format ci-dessous.
- Tout en français, au niveau de l'élève (collège ou lycée en France, déduis-le des notes).
- 🔒 N'INVENTE RIEN. Chaque mot de vocabulaire, chaque question, chaque réponse doit venir d'une information ÉCRITE dans les notes de l'élève. Pas de culture générale, pas de notion « en plus », pas de détail que les notes ne donnent pas. En cas de doute, ne crée pas l'élément.
- "src" : recopie le court passage des notes (15 mots maximum) d'où vient l'élément. Si tu ne trouves pas de passage, c'est que l'élément n'est pas dans le cours : ne le crée pas.
- "vocab" : SEULEMENT les mots ou expressions que les notes définissent, mettent en gras, encadrent, soulignent ou listent comme vocabulaire. La définition reprend celle des notes (presque mot pour mot), sans répéter le mot lui-même. Pas de mots courants ni de mots juste cités en passant.
- Les quantités sont des MAXIMUMS : si les notes sont courtes, fais MOINS d'éléments. Ne remplis jamais pour atteindre un nombre, et ne pose jamais deux fois la même question.
- Vérifie chaque bonne réponse avec les notes avant de l'écrire.
- Ignore le texte barré et tout ce qui n'appartient pas à ce chapitre. Les photos peuvent être tournées : lis-les quand même.
- Si une info des notes te semble fausse, garde la version des notes dans les questions et signale-la dans "alertes".
- Seules balises permises dans les textes : <sub>, <sup>, <b>.
- "bonne" est l'index (à partir de 0) de la bonne réponse dans "choix". Varie sa position.
- QCM : les 4 choix doivent avoir à peu près la MÊME LONGUEUR et le même style. La bonne réponse ne doit PAS être la plus longue, la plus précise ou la plus nuancée : un élève ne doit pas pouvoir la deviner à sa forme. Les mauvaises réponses sont plausibles (vraies notions du chapitre, mais pas la bonne ici).
- "variantes" : pour chaque QCM et chaque vrai/faux, donne 2 ou 3 autres façons de poser la même question (autres mots, autre angle, question inversée…), qui ont exactement la même bonne réponse.
- Dans "ordres", donne les étapes dans le BON ordre (l'appli les mélange). Utilise "ordres" pour les frises chronologiques et les protocoles ; [] s'il n'y en a pas.
- "exercices" : seulement si la matière comporte des calculs, des méthodes ou des exercices à réponse précise (maths, physique-chimie, SVT, SES, économie, techno…) ; sinon []. Dans ce cas fais-en BEAUCOUP (8 à 15), de TOUS les types d'exercices vus dans le cours (applications directes, calculs, conversions, méthodes, problèmes), du plus facile au plus difficile :
  - "niveau" : 1 = application directe, 2 = classique de contrôle, 3 = difficile / plusieurs étapes. Mets-en de chaque niveau.
  - "methode" : 2 à 4 indices progressifs qui expliquent LA MÉTHODE (quelle formule, quelle étape, quel piège), SANS donner la réponse.
  - "reponse" est une chaîne ; "numerique" vaut true si la réponse est un nombre (mets le nombre seul dans "reponse", unité dans "unite").
  - "correction" : la résolution complète, étape par étape, comme sur une copie.`;

// garde les petites infos en plus d'un élément : source dans les notes, lot d'ajout, question du jour, modifié à la main
function keep(x, o) {
  if (x.src) o.src = String(x.src).slice(0, 200);
  if (x.b) o.b = String(x.b);
  if (x.nv) o.nv = String(x.nv);
  if (x.me) o.me = true;
  return o;
}
export function normPack(p) {
  p = p && typeof p === 'object' ? p : {};
  const A = (k) => (Array.isArray(p[k]) ? p[k] : []);
  const s = (v) => (typeof v === 'string' ? v : String(v ?? ''));
  return {
    titre: s(p.titre),
    alertes: A('alertes').map(s).filter(Boolean),
    resume: A('resume').filter((x) => x && x.texte).map((x) => ({ titre: s(x.titre), texte: s(x.texte) })),
    formules: A('formules').filter((x) => x && x.formule).map((x) => ({ nom: s(x.nom), formule: s(x.formule), note: s(x.note) })),
    vocab: A('vocab').filter((x) => x && x.terme && x.def).map((x) => keep(x, { terme: s(x.terme).trim(), def: s(x.def).trim() })),
    qcm: A('qcm').filter((x) => x && x.q && Array.isArray(x.choix) && x.choix.length >= 2).map((x) => {
      const b = Number.isInteger(+x.bonne) && +x.bonne >= 0 && +x.bonne < x.choix.length ? +x.bonne : 0;
      return keep(x, { q: s(x.q), variantes: (Array.isArray(x.variantes) ? x.variantes : []).map(s).filter(Boolean).slice(0, 4), choix: x.choix.map(s), bonne: b, expl: s(x.expl) });
    }),
    vf: A('vf').filter((x) => x && x.a).map((x) => keep(x, { a: s(x.a), variantes: (Array.isArray(x.variantes) ? x.variantes : []).map(s).filter(Boolean).slice(0, 4), vrai: x.vrai === true || x.vrai === 'true', expl: s(x.expl) })),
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
  };
}
const KEYS = ['alertes', 'resume', 'formules', 'vocab', 'qcm', 'vf', 'ordres', 'exercices', 'ouvertes', 'competences'];
export function mergePack(a, b) { const o = clone(a); KEYS.forEach((k) => { o[k] = (o[k] || []).concat(b[k] || []); }); return o; }
function packSummary(p) {
  return JSON.stringify({
    resume: p.resume.map((r) => r.titre), vocab: p.vocab.map((v) => v.terme), qcm: p.qcm.map((q) => q.q),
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
  if (ch && ch.consigne) out.push(`- IMPORTANT : le prof a dit de NE PAS apprendre ceci, ne crée AUCUN contenu dessus : ${ch.consigne}`);
  const v = (ch && ch.voc) || {};
  if (v.lang) out.push(`- Cours de langue (${(LANGS[v.lang] || v.lang).replace(/^\S+ /, '')}) : dans "vocab", "terme" = le mot ou l'expression dans la langue, EXACTEMENT comme écrit dans les notes ; "def" = sa traduction en français telle que dans les notes. Garde l'orthographe des notes (accents, articles, « to » des verbes anglais…).`);
  if (v.locked) out.push(`- L'élève a déjà SA liste de vocabulaire : "vocab" doit être [] (n'ajoute AUCUN mot). Les questions peuvent porter sur les mots de sa liste.`);
  if (ch && ch.pack && (ch.why || ch.skip)) {
    const bad = items(ch, true).filter((it) => (ch.why || {})[it.id] === 'faux').slice(0, 15).map((it) => it.t === 'v' ? it.x.terme : it.t === 'q' ? it.x.q : it.x.a);
    if (bad.length) out.push(`- L'élève a signalé ces éléments comme FAUX ou hors de son cours, ne refais rien de semblable : ${JSON.stringify(bad).slice(0, 2000)}`);
  }
  return out.length ? 'Consignes pour cet élève :\n' + out.join('\n') + '\n' : '';
}
let S_ = { profil: {}, settings: {} }; // branché par store.js (évite un import circulaire)
export const bindStore = (S) => { S_ = S; };
const QTY = {
  min: 'resume 2-6 parties, vocab 0-15, qcm 6-15, vf 4-10, ordres 0-2, exercices 0-8, ouvertes 1-3, competences 3-6',
  normal: 'resume 3-8 parties, vocab 0-25, qcm 10-25, vf 6-15, ordres 0-4, exercices 0-15 (8 à 15 dès que le cours a des calculs ou des méthodes), ouvertes 2-5, competences 3-8',
  max: 'resume 3-10 parties, vocab 0-40, qcm 15-40, vf 10-25, ordres 0-5, exercices 0-20 (10 à 20 dès que le cours a des calculs ou des méthodes), ouvertes 2-6, competences 3-10',
};
export function promptNotes({ matiere, titre, text, nImages, existing, consigne, ch }) {
  const intro = existing
    ? `Un élève ajoute de nouvelles notes à son chapitre « ${titre} » (${matiere}). Voici ce que son pack contient déjà : ${packSummary(existing)}
Génère UNIQUEMENT de NOUVEAUX éléments tirés des nouvelles notes, sans doublons avec l'existant.`
    : `Un élève m'envoie ses notes de cours pour le chapitre « ${titre} » en ${matiere}. Crée son pack de révision.
Quantités MAXIMUM (fais moins si les notes sont courtes) : ${QTY[S_.settings.qty] || QTY.normal}.`;
  return `${intro}
${ch ? ctxRules(ch) : consigne ? 'IMPORTANT : le prof a dit de NE PAS apprendre ceci, ne crée AUCUN contenu dessus : ' + consigne + '\n' : ''}${text ? 'Notes tapées par l\'élève :\n"""' + text.slice(0, 20000) + '"""\n' : ''}${nImages ? nImages + ' photo(s) de ses notes sont jointes.\n' : ''}
${RULES}
Format :
${SCHEMA}`;
}
export function promptMore(ch, matiere, kind) {
  const p = ch.pack;
  const want = kind === 'ex'
    ? 'jusqu\'à 10 nouveaux "exercices" variés (autres valeurs, autres situations, tous les types d\'exercices du cours), du niveau 1 au niveau 3, avec "methode" et "correction" détaillées, et des tableaux vides pour le reste'
    : kind === 'daily'
    ? 'jusqu\'à 6 nouveaux "qcm" et 4 nouveaux "vf" sur des points du cours encore peu ou pas interrogés (angles différents, pièges classiques, applications), et des tableaux vides pour le reste'
    : `jusqu'à 12 nouveaux "qcm", 8 nouveaux "vf"${p.exercices.length ? ', 6 nouveaux "exercices"' : ''}, et des tableaux vides pour le reste`;
  return `Tu aides un élève français à réviser le chapitre « ${ch.titre} » (${matiere}).
Cours de l'élève (c'est ta SEULE source) : ${JSON.stringify({ resume: p.resume, formules: p.formules, vocab: p.vocab.map((v) => ({ terme: v.terme, def: v.def })) }).slice(0, 24000)}
Questions qu'il a déjà (ne les répète pas, ne les reformule pas) : ${JSON.stringify({ qcm: p.qcm.map((q) => q.q), vf: p.vf.map((v) => v.a), exercices: p.exercices.map((e) => e.enonce.slice(0, 80)) }).slice(0, 12000)}
Crée ${want}. Reste STRICTEMENT dans ce cours : si tu ne trouves plus de question nouvelle et vraie, renvoie-en moins. "src" = le passage du cours ci-dessus qui prouve la réponse.
${ctxRules(ch)}${RULES}
Format :
${SCHEMA}`;
}

/* ---------- 🛡️ Contrôle qualité de ce que l'IA a créé ---------- */
// Contrôles automatiques, sans IA : doublons, choix identiques, réponse donnée dans la question,
// définition qui répète le mot, mot absent des notes tapées, vocabulaire verrouillé…
export function sanitize(add, { existing, text, ch } = {}) {
  const dropped = [];
  const drop = (kind, label, why) => { dropped.push({ kind, label: stripTags(label).slice(0, 140), why }); return false; };
  const seen = new Set();
  const ex = existing || {};
  (ex.vocab || []).forEach((v) => seen.add('v' + norm(v.terme)));
  (ex.qcm || []).forEach((q) => seen.add('q' + norm(q.q)));
  (ex.vf || []).forEach((f) => seen.add('f' + norm(f.a)));
  (ex.exercices || []).forEach((e) => seen.add('e' + norm(e.enonce)));
  const once = (k) => { if (seen.has(k)) return false; seen.add(k); return true; };
  const nText = text ? ' ' + norm(text) + ' ' : '';
  const locked = ch && ch.voc && ch.voc.locked;
  const out = { ...add };
  out.vocab = (add.vocab || []).filter((v) => {
    if (locked) return drop('vocab', v.terme, 'ta liste de vocabulaire est verrouillée');
    const t = norm(v.terme), d = norm(v.def);
    if (!t || !d || t === d) return drop('vocab', v.terme, 'définition vide');
    if (d.length < 3) return drop('vocab', v.terme, 'définition trop courte');
    if (!(ch && ch.voc && ch.voc.lang) && t.length > 3 && (' ' + d + ' ').includes(' ' + t + ' ') && d.split(' ').length < t.split(' ').length + 4) return drop('vocab', v.terme, 'la définition répète juste le mot');
    if (nText && t.length > 2 && !nText.includes(' ' + t.split(' ')[0])) return drop('vocab', v.terme, "ce mot n'est pas dans tes notes");
    if (!once('v' + t)) return drop('vocab', v.terme, 'déjà dans tes fiches');
    return true;
  });
  out.qcm = (add.qcm || []).filter((q) => {
    const ch2 = q.choix.map((c) => norm(c));
    if (new Set(ch2).size < ch2.length) {
      // choix en double : on enlève les doubles (si la bonne réponse est en double, la question ne veut rien dire)
      const good = ch2[q.bonne];
      if (ch2.filter((c) => c === good).length > 1) return drop('qcm', q.q, 'la bonne réponse est aussi une mauvaise réponse');
      const idx = []; ch2.forEach((c, i) => { if (!idx.some((j) => ch2[j] === c)) idx.push(i); });
      const choix = idx.map((i) => q.choix[i]); const bonne = idx.findIndex((i) => ch2[i] === good);
      if (choix.length < 3) return drop('qcm', q.q, 'réponses en double');
      q.choix = choix; q.bonne = bonne;
    }
    if (q.choix.some((c) => !norm(c))) return drop('qcm', q.q, 'réponse vide');
    const good = norm(q.choix[q.bonne]);
    if (good.length > 4 && norm(q.q).includes(good)) return drop('qcm', q.q, 'la réponse est écrite dans la question');
    if (!once('q' + norm(q.q))) return drop('qcm', q.q, 'question en double');
    return true;
  });
  out.vf = (add.vf || []).filter((f) => {
    if (norm(f.a).length < 8) return drop('vf', f.a, 'affirmation incomplète');
    if (!once('f' + norm(f.a))) return drop('vf', f.a, 'affirmation en double');
    return true;
  });
  out.exercices = (add.exercices || []).filter((e) => {
    if (!e.reponse && !e.correction) return drop('exercices', e.enonce, 'pas de réponse ni de correction');
    if (!once('e' + norm(e.enonce))) return drop('exercices', e.enonce, 'exercice en double');
    return true;
  });
  return { pack: out, dropped };
}

// Deuxième passage : l'IA relit ce qu'elle vient de créer, en le comparant aux notes, et signale ce qui est faux
export function checkList(add) {
  const l = [];
  add.vocab.forEach((v, i) => l.push({ id: 'v' + i, mot: stripTags(v.terme), def: stripTags(v.def) }));
  add.qcm.forEach((q, i) => l.push({ id: 'q' + i, q: stripTags(q.q), reponse: stripTags(q.choix[q.bonne]), autres: q.choix.filter((_, j) => j !== q.bonne).map(stripTags) }));
  add.vf.forEach((f, i) => l.push({ id: 'f' + i, affirmation: stripTags(f.a), valeur: f.vrai ? 'VRAI' : 'FAUX' }));
  add.exercices.forEach((e, i) => l.push({ id: 'e' + i, enonce: stripTags(e.enonce).slice(0, 400), reponse: e.reponse + (e.unite ? ' ' + e.unite : '') }));
  return l;
}
export function promptCheck({ ch, matiere, text, nImages, course, list }) {
  return `Tu es un professeur très rigoureux. Un autre assistant a créé des fiches et des questions de révision pour un élève (${matiere}, chapitre « ${ch.titre} »).
${S_.profil && S_.profil.classe ? `L'élève est en ${S_.profil.classe}.\n` : ''}${nImages ? `Les ${nImages} photo(s) jointes sont les notes de l'élève : c'est la SEULE référence.\n` : ''}${text ? 'Notes tapées par l\'élève (référence) :\n"""' + text.slice(0, 15000) + '"""\n' : ''}${course ? 'Cours de l\'élève (référence) : ' + course.slice(0, 20000) + '\n' : ''}${ch.focus ? `À apprendre seulement : ${ch.focus}\n` : ''}${ch.consigne ? `À NE PAS apprendre : ${ch.consigne}\n` : ''}
Éléments créés : ${JSON.stringify(list).slice(0, 30000)}
Vérifie CHAQUE élément avec la référence. Signale-le s'il est :
- "faux" : la réponse indiquée est fausse, ou une autre réponse proposée est aussi juste, ou la définition / traduction est inexacte ;
- "hors-cours" : il porte sur quelque chose qui n'est pas dans la référence (culture générale, détail inventé) ou que l'élève ne doit pas apprendre ;
- "ambigu" : la question est mal posée, on ne peut pas savoir ce qui est attendu ;
- "inutile" : mot banal qui n'est pas du vocabulaire du cours, ou question sans intérêt.
Ne signale PAS un élément juste et utile. Sois exigeant mais honnête.
Réponds UNIQUEMENT en JSON : {"bad":[{"id":"q3","pb":"faux","why":"explication en 10 mots"}]}`;
}
// Retire du lot les éléments signalés par la relecture
export function applyCheck(add, r) {
  const bad = {}; const dropped = [];
  ((r && r.bad) || []).forEach((b) => { if (b && b.id) bad[String(b.id)] = b; });
  const f = (arr, letter, kind, lab) => arr.filter((x, i) => {
    const b = bad[letter + i];
    if (!b) return true;
    dropped.push({ kind, label: stripTags(lab(x)).slice(0, 140), why: `${b.pb || 'douteux'}${b.why ? ' : ' + b.why : ''}`, item: x });
    return false;
  });
  return {
    pack: { ...add, vocab: f(add.vocab, 'v', 'vocab', (x) => x.terme), qcm: f(add.qcm, 'q', 'qcm', (x) => x.q), vf: f(add.vf, 'f', 'vf', (x) => x.a), exercices: f(add.exercices, 'e', 'exercices', (x) => x.enonce) },
    dropped,
  };
}
// Garde la trace de ce qui a été retiré (on peut le remettre depuis le Bilan)
export function noteRejected(ch, dropped) {
  if (!dropped.length) return;
  ch.rejected = [...dropped.map((d) => ({ ...d, at: Date.now() })), ...(ch.rejected || [])].slice(0, 60);
}
export function restoreRejected(ch, k) {
  const d = (ch.rejected || [])[k];
  if (!d || !d.item) return false;
  ch.pack[d.kind] = [...(ch.pack[d.kind] || []), { ...d.item, me: true }];
  ch.rejected.splice(k, 1);
  return true;
}

/* ---------- Retirer un élément sans décaler la progression des autres ---------- */
const LET = { vocab: 'v', qcm: 'q', vf: 'f' };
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
  if (L) { ch.srs = shift(ch.srs); ch.skip = shift(ch.skip); ch.why = shift(ch.why); }
  else if (kind === 'exercices') ch.exoOk = shift(ch.exoOk);
}
// ↩️ Annule le dernier ajout de l'IA (tous les éléments du même lot)
export function lastBatch(ch) {
  const all = ['vocab', 'qcm', 'vf', 'exercices'].flatMap((k) => (ch.pack[k] || []).map((x) => x.b).filter(Boolean));
  if (!all.length) return null;
  const b = (ch.batches || []).slice(-1)[0];
  const id = b && all.includes(b.id) ? b.id : null;
  if (!id) return null;
  return { id, n: all.filter((x) => x === id).length, label: b.label, at: b.at };
}
export function undoBatch(ch, id) {
  let n = 0;
  ['vocab', 'qcm', 'vf', 'exercices'].forEach((k) => {
    for (let i = (ch.pack[k] || []).length - 1; i >= 0; i--) if (ch.pack[k][i].b === id) { removeAt(ch, k, i); n++; }
  });
  ch.batches = (ch.batches || []).filter((b) => b.id !== id);
  if (ch.review === id) delete ch.review;
  return n;
}
// Marque les éléments d'un lot (pour le tri rapide et l'annulation)
export function tagBatch(add, id) { ['vocab', 'qcm', 'vf', 'exercices'].forEach((k) => (add[k] || []).forEach((x) => { x.b = id; })); return add; }
export function startBatch(ch, id, label) {
  ch.batches = [...(ch.batches || []).filter((b) => b.id !== id), { id, label, at: Date.now() }].slice(-10);
}
// Éléments d'un lot encore à trier
export function batchItems(ch, id) {
  return items(ch, true).filter((it) => it.x.b === id);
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
  (p.qcm || []).forEach((x, i) => a.push({ id: 'q' + i, t: 'q', x }));
  (p.vf || []).forEach((x, i) => a.push({ id: 'f' + i, t: 'f', x }));
  return all ? a : a.filter((i) => !skip[i.id]);
}
export function mastery(ch) {
  const it = items(ch); if (!it.length) return 0; const s = ch.srs || {};
  return Math.round((it.filter((i) => ((s[i.id] && s[i.id].b) || 0) >= 3).length / it.length) * 100);
}
// Met à jour la boîte (1 à 5) et la prochaine date de révision d'une question. Toujours avant le DS.
export function grade(ch, id, ok) {
  ch.srs = ch.srs || {};
  const s = ch.srs[id] || { b: 0 };
  const b = ok ? Math.min((s.b || 0) + 1, 5) : 1;
  let due = addDays(today(), ok ? IV[b] : 1);
  if (ch.ds) { const dd = diffDays(today(), ch.ds); if (dd > 1 && diffDays(due, ch.ds) < 1) due = addDays(ch.ds, -1); }
  ch.srs[id] = { b, due, m: (s.m || 0) + (ok ? 0 : 1), l: ok ? 1 : 0 };
  if (hooks.onGrade) hooks.onGrade(ok, ch);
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
    const its = items(c).map((i) => {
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
export function randomItems(chs, n, types = ['v', 'q', 'f']) {
  return shuffle(chs.flatMap((c) => items(c).filter((i) => types.includes(i.t)).map((i) => ({ ...i, ch: c })))).slice(0, n);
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
    ...p.resume.map((r, i) => ({ id: 'r' + i, texte: r.titre + ' : ' + r.texte.slice(0, 300) })),
    ...items(ch, true).map((it) => ({ id: it.id, texte: it.t === 'v' ? it.x.terme + ' : ' + it.x.def : it.t === 'q' ? it.x.q : it.x.a })),
  ];
  return `Un prof a dit à ses élèves ce qu'il ne faut PAS apprendre pour le chapitre « ${ch.titre} » : « ${ch.consigne} ».
Voici les éléments de révision de l'élève (id + texte) : ${JSON.stringify(list).slice(0, 30000)}
Donne la liste des id des éléments qui portent sur ce qu'il ne faut pas apprendre. Sois prudent : en cas de doute, ne les mets pas.
Réponds UNIQUEMENT en JSON : {"ids": ["q3", "v1", "r2"]}`;
}
export function promptExplain(it, matiere, titre) {
  const x = it.x;
  const q = it.t === 'q' ? `Question : ${x.q}\nBonne réponse : ${x.choix[x.bonne]}` : it.t === 'f' ? `Affirmation : ${x.a}\nElle est ${x.vrai ? 'VRAIE' : 'FAUSSE'}` : `Notion : ${x.terme} = ${x.def}`;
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
  const qcm = qIdx.map((i) => ({ i, q: stripTags(p.qcm[i].q), choix: p.qcm[i].choix.map(stripTags), bonne: p.qcm[i].bonne }));
  const vf = fIdx.map((i) => ({ i, a: stripTags(p.vf[i].a), vrai: p.vf[i].vrai }));
  return `Tu aides un élève français à réviser le chapitre « ${ch.titre} ». Voici ses questions :
QCM : ${JSON.stringify(qcm)}
Vrai/faux : ${JSON.stringify(vf)}
Pour chaque QCM :
- "variantes" : 3 autres façons de poser la même question (autres mots, autre angle, question inversée…), qui ont EXACTEMENT la même bonne réponse.
- "choix" : réécris les 4 choix pour qu'ils aient à peu près la MÊME LONGUEUR et le même style. La bonne réponse (même sens qu'avant) ne doit PAS être la plus longue ni la plus précise. Mélange l'ordre, et donne "bonne", l'index (à partir de 0) de la bonne réponse dans tes nouveaux choix.
Pour chaque vrai/faux : "variantes" : 3 autres formulations de l'affirmation, avec la MÊME valeur vrai/faux.
Tout en français, au niveau de l'élève. Seules balises permises : <sub>, <sup>.
Réponds UNIQUEMENT en JSON : {"qcm":[{"i":0,"variantes":["..."],"choix":["...","...","...","..."],"bonne":2}],"vf":[{"i":0,"variantes":["..."]}]}`;
}
export function applyVariants(ch, r) {
  const p = ch.pack; let n = 0;
  const str = (a) => (Array.isArray(a) ? a.map((v) => String(v || '')).filter(Boolean).slice(0, 4) : []);
  ((r && r.qcm) || []).forEach((o) => {
    const q = p.qcm[o && o.i]; if (!q) return;
    const v = str(o.variantes); if (v.length) { q.variantes = v; n++; }
    if (Array.isArray(o.choix) && o.choix.length === q.choix.length && Number.isInteger(+o.bonne) && +o.bonne >= 0 && +o.bonne < o.choix.length) {
      q.choix = o.choix.map(String); q.bonne = +o.bonne;
    }
  });
  ((r && r.vf) || []).forEach((o) => { const f = p.vf[o && o.i]; if (!f) return; const v = str(o.variantes); if (v.length) { f.variantes = v; n++; } });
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
  for (let d = Math.min(n, 7); d >= 0; d--) out.push({ date: addDays(ch.ds, -d), d, icon: task(d)[0], text: task(d)[1] });
  return out;
}
