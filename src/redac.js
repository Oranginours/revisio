// ✍️ Atelier de rédaction : dissertation, commentaire, essai, réponse argumentée, synthèse…
// L'élève choisit (ou reçoit) un sujet, travaille une partie ou la copie entière, puis l'IA corrige et conseille.
import { rad, T9 } from './look';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { useApp, Card, H2, Txt, Rich, Btn, Row, Input, Label, Err, Note, FadeIn, toast, ask } from './ui';
import { questEvent } from './streak';
import { S, commit, matOf } from './store';
import { gemini, prepareImage } from './ai';
import { uid, norm, stripTags } from './logic';
import { PhotoPicker } from './forms';

/* ---------- Types d'exercices par matière ---------- */
const CAT = [
  [/philo/, 'philo'], [/fran[cç]ais|litt/, 'francais'], [/hist|g[eé]o|hggsp/, 'hg'], [/\bses\b|[eé]co|social/, 'ses'],
  [/svt|\bvie\b|terre|biolog/, 'svt'], [/chimie|\bpc\b|sciences physiques/, 'pc'], [/anglais|espagnol|allemand|italien|latin|portugais|chinois|arabe|\blv\b|langue|llcer/, 'langue'],
];
export const catOf = (nom) => { const n = norm(nom || ''); const c = CAT.find(([re]) => re.test(n)); return c ? c[1] : 'autre'; };
const TYPES = {
  francais: [['commentaire', 'Commentaire de texte'], ['dissertation', 'Dissertation'], ['essai', 'Essai'], ['contraction', 'Contraction de texte'], ['analyse', "Question d'analyse d'un texte"], ['invention', "Écriture d'invention"]],
  philo: [['dissertation', 'Dissertation'], ['explication', 'Explication de texte']],
  hg: [['question', 'Réponse à une question problématisée'], ['developpement', 'Développement construit'], ['analyse', 'Analyse de document']],
  ses: [['dissertation', 'Dissertation'], ['ec3', 'EC3 : raisonnement argumenté'], ['ec2', 'EC2 : étude de document'], ['ec1', 'EC1 : mobilisation des connaissances']],
  svt: [['synthese', 'Synthèse argumentée (restitution)'], ['docs', 'Exploitation de documents']],
  pc: [['probleme', 'Résolution de problème'], ['justif', 'Justification rédigée']],
  langue: [['essay', 'Expression écrite'], ['comprehension', 'Compréhension écrite rédigée']],
  autre: [['argument', 'Réponse argumentée'], ['synthese', 'Synthèse de cours']],
};
const WITH_DOC = ['commentaire', 'contraction', 'analyse', 'explication', 'ec2', 'docs', 'comprehension'];
const PARTS = [['complet', 'Copie complète'], ['problematique', 'Problématique'], ['plan', 'Plan détaillé'], ['intro', 'Introduction'], ['para', 'Un paragraphe argumenté'], ['concl', 'Conclusion']];
const ONLY_FULL = ['contraction', 'ec1', 'ec2', 'justif', 'probleme', 'comprehension', 'analyse', 'invention'];
const partsFor = (type) => (ONLY_FULL.includes(type) ? PARTS.filter(([k]) => k === 'complet' || k === 'para') : PARTS);
const label = (list, k) => (list.find((x) => x[0] === k) || [k, k])[1];

/* ---------- Méthode (rappels affichés pendant l'écriture) ---------- */
const M_PART = {
  problematique: ['Définis les mots-clés du sujet.', 'Repère la tension ou le paradoxe que pose le sujet.', 'Formule une vraie question, à laquelle on ne peut pas répondre par un simple oui ou non.', 'Elle doit pouvoir guider tout le devoir.'],
  plan: ['2 ou 3 parties qui répondent chacune à la problématique.', 'Chaque titre est une idée (une affirmation), pas un simple thème.', 'Une progression logique d\'une partie à l\'autre.', '2 ou 3 sous-parties, chacune avec un exemple précis.'],
  intro: ['Une accroche liée au sujet.', 'La présentation du sujet et la définition des termes importants.', 'La problématique.', "L'annonce du plan."],
  para: ['Une idée principale, annoncée dès la première phrase.', 'Une explication (pourquoi, comment).', 'Un exemple précis ou une citation analysée.', 'Une phrase de bilan qui relie au sujet.'],
  concl: ['Un bilan qui répond clairement à la problématique.', 'Le rappel rapide des étapes du raisonnement.', 'Une ouverture pertinente (facultative).'],
  complet: ['Introduction : accroche, présentation, problématique, annonce du plan.', 'Développement : des parties équilibrées, des paragraphes argumentés avec exemples.', 'Conclusion : réponse à la problématique, ouverture.', 'Des connecteurs logiques entre les idées.'],
};
const M_TYPE = {
  commentaire: ['Cite le texte, nomme le procédé, explique son effet : pas de paraphrase.', 'Des axes de lecture, pas un résumé ligne à ligne.'],
  dissertation: ["Appuie chaque argument sur des exemples précis (œuvres, faits, données, auteurs du cours).", 'Discute le sujet : nuance, limites, dépassement.'],
  essai: ['Défends une position claire, argumentée et nuancée.', 'Appuie-toi sur tes lectures et tes connaissances.'],
  contraction: ['Respecte le nombre de mots demandé (± 10 %).', "Garde l'ordre et l'énonciation du texte, reformule sans citer."],
  explication: ["Dégage la thèse de l'auteur et le problème posé.", "Suis les étapes de l'argumentation et explique chaque idée."],
  question: ['Réponds directement à la question posée.', 'Mobilise dates, acteurs, lieux et notions du cours.'],
  developpement: ['Organise ta réponse en 2 ou 3 parties.', 'Dates, acteurs, notions et exemples précis.'],
  analyse: ['Présente le document : nature, auteur, date, contexte.', 'Prélève les informations utiles et explique-les avec le cours ; donne la portée ou les limites.'],
  ec1: ['Réponse courte et structurée : définition, mécanisme, exemple.'],
  ec2: ['Présente le document, lis les données avec précision (unités), puis interprète-les.'],
  ec3: ['Une introduction courte, des paragraphes argumentés qui utilisent le dossier et le cours, une conclusion.'],
  synthese: ['Pose le problème en introduction.', 'Mobilise les notions et le vocabulaire précis du cours.', 'Conclus par une phrase bilan (un schéma bilan peut aider).'],
  docs: ['Raisonne : On observe… Or (connaissance)… Donc…', 'Mets les documents en relation pour répondre au problème.'],
  probleme: ["Identifie les données et ce qu'on cherche.", 'Explique ta démarche, écris les formules, puis calcule.', 'Résultat avec unité et regard critique.'],
  justif: ['Une phrase de réponse, puis la justification avec la notion du cours.'],
  essay: ['Respecte la longueur demandée.', 'Utilise des connecteurs logiques et un vocabulaire varié.'],
  comprehension: ['Réponds avec tes mots et justifie avec des citations courtes du texte.'],
  invention: ['Respecte la forme imposée (lettre, dialogue, article…) et la situation d\'énonciation.'],
  argument: ['Une idée par paragraphe : argument, explication, exemple.'],
};

/* ---------- Consignes pour l'IA ---------- */
const classe = () => (S.profil.classe ? `en ${S.profil.classe}` : 'au lycée');
function promptSujet({ mat, type, part, course, theme }) {
  const doc = WITH_DOC.includes(type);
  return `Tu es professeur de ${mat}. Propose un sujet d'entraînement pour un élève ${classe()} : exercice « ${label(TYPES[catOf(mat)] || TYPES.autre, type)} »${part !== 'complet' ? ` (il travaillera seulement : ${label(PARTS, part)})` : ''}.
${course ? `Le sujet doit porter sur son cours : ${course.slice(0, 15000)}\n` : ''}${theme ? `Thème demandé : ${theme}\n` : ''}- Un sujet réaliste, du niveau d'un vrai contrôle, ni trop vague ni trop facile.
- "consigne" : la consigne exacte, comme dans un vrai devoir (longueur attendue, documents à utiliser…).
${doc ? `- "document" : OBLIGATOIRE. Soit un texte ORIGINAL que tu écris pour l'exercice (indique « Texte original rédigé pour l'exercice » dans "source"), soit un court extrait d'une œuvre du domaine public (auteur mort avant 1950) que tu connais mot pour mot. Jamais d'extrait d'une œuvre protégée. Pour des données chiffrées, invente-les et indique « Données fictives pour l'exercice ». 120 à 350 mots, ou un petit tableau écrit en texte.` : '- "document" : null.'}
- "pistes" : 3 pistes de réflexion courtes, SANS donner la réponse.
Français correct et neutre${catOf(mat) === 'langue' ? ' ; le sujet et le document sont dans la langue étudiée, la consigne en français' : ''}.
Réponds UNIQUEMENT en JSON : {"sujet":"...","consigne":"...","document":{"titre":"...","texte":"...","source":"..."},"pistes":["...","...","..."]}`;
}
function promptPhoto(n) {
  return `Les ${n} photo(s) jointes montrent un sujet de devoir (et éventuellement un document : texte, tableau, données). Recopie-les fidèlement, sans rien inventer ni corriger.
Réponds UNIQUEMENT en JSON : {"sujet":"le sujet ou la question","consigne":"la consigne s'il y en a une","document":{"titre":"","texte":"le texte du document recopié, ou la description fidèle d'un tableau ou d'un graphique","source":""}}
Si aucun document : "document": null.`;
}
function promptCorrect(w, text) {
  const t = label(TYPES[catOf(w.mat)] || TYPES.autre, w.type);
  const part = label(PARTS, w.part);
  const prev = (w.tries || []).slice(-1)[0];
  return `Tu es un professeur de ${w.mat} exigeant mais bienveillant. Tu corriges l'entraînement d'un élève ${classe()}.
Exercice : ${t}. Partie travaillée : ${part}.
Sujet : ${w.sujet}
${w.consigne ? 'Consigne : ' + w.consigne + '\n' : ''}${w.doc && w.doc.texte ? `Document (${w.doc.titre || ''} ${w.doc.source || ''}) : """${w.doc.texte.slice(0, 6000)}"""\n` : ''}${prev && prev.corr ? `Ceci est une nouvelle version : sa version précédente avait reçu ces remarques : ${JSON.stringify((prev.corr.ameliorer || []).slice(0, 5))}. Dis s'il a progressé sur ces points.\n` : ''}
Texte de l'élève : """${text.slice(0, 12000)}"""

Corrige selon la méthode officielle de cet exercice en France et selon les attentes pour cette partie seulement. Sois précis et honnête : ne surnote pas, mais encourage. Tutoie l'élève, français correct et neutre, sans markdown.
- "note" : une note sur 20 seulement si c'est une copie complète, sinon null.
- "niveau" : "insuffisant", "fragile", "satisfaisant" ou "très bien".
- "criteres" : 4 à 7 critères de la méthode (ex. problématique, plan, arguments, exemples, analyse des procédés, connaissances du cours, expression), chacun "ok", "partiel" ou "non", avec un commentaire court.
- "passages" : 2 à 5 passages EXACTS de l'élève (citation courte) avec le problème et une proposition d'amélioration.
- "langue" : les fautes d'orthographe ou de grammaire importantes (extrait exact, correction, règle courte) ; [] s'il n'y en a pas.
- "exemple" : réécris UN passage de l'élève de façon améliorée (120 mots maximum), en gardant ses idées, pour montrer la méthode. Ne rédige pas tout le devoir à sa place.
- "prochaine" : UN objectif concret pour sa prochaine version.
Réponds UNIQUEMENT en JSON : {"note":12,"niveau":"satisfaisant","appreciation":"2 ou 3 phrases","criteres":[{"nom":"...","etat":"ok","com":"..."}],"forts":["..."],"ameliorer":["..."],"passages":[{"extrait":"...","probleme":"...","proposition":"..."}],"langue":[{"extrait":"...","correction":"...","regle":"..."}],"exemple":"...","prochaine":"..."}`;
}
function promptHint(w, text) {
  return `Tu es professeur de ${w.mat}. Un élève ${classe()} travaille : ${label(TYPES[catOf(w.mat)] || TYPES.autre, w.type)}, partie « ${label(PARTS, w.part)} ».
Sujet : ${w.sujet}
${w.doc && w.doc.texte ? `Document : """${w.doc.texte.slice(0, 4000)}"""\n` : ''}Ce qu'il a écrit pour l'instant : """${(text || '(rien)').slice(0, 6000)}"""
Donne-lui 3 pistes courtes pour avancer (questions à se poser, notion à mobiliser, piste d'exemple), SANS écrire la réponse à sa place. Tutoie-le, français neutre, sans markdown.
Réponds UNIQUEMENT en JSON : {"pistes":["...","...","..."]}`;
}

/* ---------- Données ---------- */
export const works = () => (S.redac = S.redac || []);
const findW = (id) => works().find((w) => w.id === id);
let prefill = null;
// Ouvre l'atelier avec un sujet déjà rempli (ex. une question de rédaction d'un chapitre)
export function openRedac(go, p) { prefill = p; go({ name: 'tool', tool: 'redac', back: p && p.back ? p.back : 'train' }); }
const words = (t) => (String(t || '').trim().match(/\S+/g) || []).length;

/* ---------- Écran principal ---------- */
export function Redac() {
  const [cur, setCur] = useState(() => {
    if (prefill) {
      const p = prefill; prefill = null;
      const w = { id: 'w' + uid(), at: Date.now(), mat: p.mat, type: p.type || TYPES[catOf(p.mat)][0][0], part: 'complet', sujet: p.sujet, consigne: '', doc: null, pistes: [], attendus: p.attendus || '', text: '', tries: [] };
      works().unshift(w); commit();
      return w.id;
    }
    return null;
  });
  if (cur && findW(cur)) return <Writer id={cur} onBack={() => setCur(null)} />;
  return <Hub onOpen={setCur} />;
}

function Chips({ list, value, onPick }) {
  const { C } = useApp();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {list.map(([k, l]) => (
        <Pressable key={k} onPress={() => onPick(k)} style={{ paddingHorizontal: 11, paddingVertical: 7, borderRadius: rad(999), borderWidth: 1.5, borderColor: value === k ? C.pri : C.line, backgroundColor: value === k ? C.priSoft : 'transparent' }}>
          <Text style={{ color: C.ink, fontWeight: value === k ? '800' : '600', fontSize: 13 }}>{l}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function Hub({ onOpen }) {
  const { C, runAI } = useApp();
  const mats = S.profil.matieres;
  const [mat, setMat] = useState(mats[0] ? mats[0].nom : 'Français');
  const cat = catOf(mat);
  const [type, setType] = useState(TYPES[cat][0][0]);
  const [part, setPart] = useState('complet');
  const [src, setSrc] = useState('ia');
  const [chId, setChId] = useState('');
  const [theme, setTheme] = useState('');
  const [sujet, setSujet] = useState('');
  const [docTxt, setDocTxt] = useState('');
  const [uris, setUris] = useState([]);
  const [err, setErr] = useState('');
  useEffect(() => { setType(TYPES[catOf(mat)][0][0]); setChId(''); }, [mat]);
  useEffect(() => { if (!partsFor(type).some(([k]) => k === part)) setPart('complet'); }, [type]);
  const chs = Object.values(S.chs).filter((c) => matOf(c).nom === mat && c.pack && c.pack.resume.length);
  const needKey = () => { if (!S.settings.apiKey) { setErr("Ajoute d'abord une clé IA dans ⚙️ Réglages."); return true; } return false; };
  const create = (o) => {
    const w = { id: 'w' + uid(), at: Date.now(), mat, type, part, chId: chId || '', text: '', tries: [], pistes: [], doc: null, consigne: '', ...o };
    works().unshift(w); S.redac = works().slice(0, 60); commit(); onOpen(w.id);
  };
  const go = async () => {
    setErr('');
    if (src === 'ia') {
      if (needKey()) return;
      const ch = chId && S.chs[chId];
      const course = ch ? JSON.stringify({ titre: ch.titre, resume: ch.pack.resume.map((r) => ({ titre: r.titre, texte: r.texte })), vocab: ch.pack.vocab.slice(0, 40).map((v) => v.terme) }) : '';
      if (!course && !theme.trim()) return setErr('Choisis un chapitre ou écris un thème.');
      try {
        const r = await runAI('Préparation du sujet', () => gemini({ apiKey: S.settings.apiKey, model: S.settings.model, prompt: promptSujet({ mat, type, part, course, theme: theme.trim() }) }), "L'IA prépare un sujet de contrôle");
        if (!r || !r.sujet) throw new Error("L'IA n'a pas proposé de sujet. Réessaie.");
        create({ sujet: String(r.sujet), consigne: String(r.consigne || ''), doc: r.document && r.document.texte ? { titre: String(r.document.titre || ''), texte: String(r.document.texte), source: String(r.document.source || '') } : null, pistes: Array.isArray(r.pistes) ? r.pistes.map(String).slice(0, 4) : [] });
      } catch (e) { setErr(e.message); }
    } else if (src === 'photo') {
      if (!uris.length) return setErr('Ajoute une photo du sujet.');
      if (needKey()) return;
      try {
        const r = await runAI('Lecture du sujet', async () => {
          const images = []; for (const u of uris) images.push(await prepareImage(u));
          return gemini({ apiKey: S.settings.apiKey, model: S.settings.model, prompt: promptPhoto(images.length), images });
        }, "L'IA recopie le sujet");
        if (!r || !r.sujet) throw new Error("Le sujet n'a pas pu être lu. Essaie une photo plus nette.");
        create({ sujet: String(r.sujet), consigne: String(r.consigne || ''), doc: r.document && r.document.texte ? { titre: String(r.document.titre || ''), texte: String(r.document.texte), source: String(r.document.source || '') } : null });
      } catch (e) { setErr(e.message); }
    } else {
      if (sujet.trim().length < 8) return setErr('Écris le sujet.');
      create({ sujet: sujet.trim(), doc: docTxt.trim() ? { titre: 'Document', texte: docTxt.trim(), source: '' } : null });
    }
  };
  const list = works();
  return (
    <View>
      <Card>
        <H2>✍️ Nouvel entraînement</H2>
        <Txt muted style={{ fontSize: 13 }}>Entraîne-toi sur une partie (problématique, plan, introduction, paragraphe…) ou sur la copie entière, puis fais-la corriger par l'IA.</Txt>
        <Label>Matière</Label>
        <Chips list={[...new Set([...mats.map((m) => m.nom), 'Français', 'Philosophie'])].map((n) => [n, n])} value={mat} onPick={setMat} />
        <Label>Exercice</Label>
        <Chips list={TYPES[cat]} value={type} onPick={setType} />
        <Label>Ce que je travaille</Label>
        <Chips list={partsFor(type)} value={part} onPick={setPart} />
        <Label>Sujet</Label>
        <Chips list={[['ia', "✨ L'IA me propose un sujet"], ['moi', '⌨️ J\'ai mon sujet'], ['photo', '📷 Photo du sujet']]} value={src} onPick={(k) => { setSrc(k); setErr(''); }} />
        {src === 'ia' && <View style={{ marginTop: 8 }}>
          {chs.length > 0 && <><Txt muted style={{ fontSize: 13, marginBottom: 6 }}>Sur un de mes chapitres :</Txt><Chips list={chs.map((c) => [c.id, c.titre])} value={chId} onPick={(k) => setChId(chId === k ? '' : k)} /></>}
          <Input style={{ marginTop: 8 }} value={theme} onChangeText={setTheme} placeholder={chs.length ? 'Ou un thème (facultatif) : ex. le romantisme' : 'Thème : ex. la mondialisation, le bonheur…'} />
        </View>}
        {src === 'moi' && <View style={{ marginTop: 8 }}>
          <Input multiline style={{ minHeight: 80 }} value={sujet} onChangeText={setSujet} placeholder="Le sujet ou la question, tel que donné par le professeur" />
          <Input multiline style={{ minHeight: 80, marginTop: 8 }} value={docTxt} onChangeText={setDocTxt} placeholder="Texte ou document à étudier (facultatif)" />
        </View>}
        {src === 'photo' && <View style={{ marginTop: 8 }}><PhotoPicker uris={uris} setUris={setUris} /></View>}
        <Err>{err}</Err>
        <Btn label="Commencer" style={{ marginTop: 14 }} onPress={go} />
      </Card>
      {list.length > 0 && (
        <Card>
          <H2>📚 Mes entraînements</H2>
          {list.map((w) => {
            const last = (w.tries || []).slice(-1)[0];
            const n = last && last.corr ? (last.corr.note != null ? `${String(last.corr.note).replace('.', ',')}/20` : last.corr.niveau || '') : w.text ? 'brouillon' : 'à faire';
            return (
              <Pressable key={w.id} onPress={() => onOpen(w.id)} style={{ paddingVertical: 10, borderTopWidth: 1, borderColor: C.line, flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: C.ink, fontWeight: '700' }} numberOfLines={2}>{stripTags(w.sujet)}</Text>
                  <Text style={{ color: C.muted, fontSize: 12 }}>{w.mat} · {label(TYPES[catOf(w.mat)] || TYPES.autre, w.type)} · {label(PARTS, w.part)}{(w.tries || []).length > 1 ? ` · ${w.tries.length} versions` : ''}</Text>
                </View>
                <Text style={{ color: last && last.corr ? C.pri : C.muted, fontWeight: '800' }}>{n}</Text>
              </Pressable>
            );
          })}
        </Card>
      )}
    </View>
  );
}

/* ---------- Écrire ---------- */
function Writer({ id, onBack }) {
  const { C, runAI } = useApp();
  const w = findW(id);
  const [text, setText] = useState(w.text || '');
  const [showDoc, setShowDoc] = useState(true);
  const [showM, setShowM] = useState(false);
  const [hints, setHints] = useState(w.pistes || []);
  const [err, setErr] = useState('');
  const [view, setView] = useState((w.tries || []).length && !w.text ? 'corr' : 'write');
  const [t0] = useState(Date.now());
  const [, tick] = useState(0);
  useEffect(() => { const iv = setInterval(() => tick((x) => x + 1), 30000); return () => clearInterval(iv); }, []);
  const save = useRef(null);
  const latest = useRef(text);
  const onText = (t) => { setText(t); latest.current = t; setErr(''); clearTimeout(save.current); save.current = setTimeout(() => { w.text = t; commit(); }, 800); };
  useEffect(() => () => { clearTimeout(save.current); if (latest.current) { w.text = latest.current; commit(); } }, []);
  const tl = TYPES[catOf(w.mat)] || TYPES.autre;
  const method = [...(M_PART[w.part] || []), ...(M_TYPE[w.type] || [])];
  const last = (w.tries || []).slice(-1)[0];
  const correct = async () => {
    if (words(text) < (w.part === 'problematique' ? 6 : 25)) return setErr('Écris d\'abord une vraie réponse avant de la faire corriger.');
    if (!S.settings.apiKey) return setErr("Ajoute d'abord une clé IA dans ⚙️ Réglages.");
    try {
      const r = await runAI('Correction', () => gemini({ apiKey: S.settings.apiKey, model: S.settings.model, prompt: promptCorrect(w, text) }), "L'IA lit ta copie et prépare des conseils");
      if (!r || (!r.appreciation && !r.criteres)) throw new Error("La correction n'a pas abouti. Réessaie.");
      w.tries = [...(w.tries || []), { at: Date.now(), text, corr: r, min: Math.round((Date.now() - t0) / 60000) }].slice(-8);
      questEvent('redaction');
      w.text = ''; latest.current = ''; commit(); setView('corr');
    } catch (e) { setErr(e.message); }
  };
  const hint = async () => {
    if (!S.settings.apiKey) return setErr("Ajoute d'abord une clé IA dans ⚙️ Réglages.");
    try {
      const r = await runAI('Coup de pouce', () => gemini({ apiKey: S.settings.apiKey, model: S.settings.model, prompt: promptHint(w, text) }), 'Des pistes, sans la réponse');
      const p = Array.isArray(r && r.pistes) ? r.pistes.map(String) : [];
      if (p.length) { setHints(p); w.pistes = p; commit(); }
    } catch (e) { setErr(e.message); }
  };
  const del = () => ask('Supprimer cet entraînement ?', '', [{ text: 'Annuler', style: 'cancel' }, { text: 'Supprimer', style: 'destructive', onPress: () => { S.redac = works().filter((x) => x.id !== id); commit(); onBack(); } }]);
  const Sujet = (
    <Card>
      <Text style={{ color: C.muted, fontWeight: '800', fontSize: 12, letterSpacing: 0.5 }}>{w.mat.toUpperCase()} · {label(tl, w.type).toUpperCase()} · {label(PARTS, w.part).toUpperCase()}</Text>
      <Rich style={{ fontSize: 18, fontWeight: '800', lineHeight: 25, marginTop: 6 }}>{w.sujet}</Rich>
      {w.consigne ? <Rich style={{ color: C.muted, marginTop: 6, fontSize: 14 }}>{w.consigne}</Rich> : null}
      {w.doc && w.doc.texte ? (
        <View style={{ marginTop: 10 }}>
          <Pressable onPress={() => setShowDoc(!showDoc)}><Text style={{ color: C.pri, fontWeight: '800' }}>📄 {w.doc.titre || 'Document'} {showDoc ? '▴' : '▾'}</Text></Pressable>
          {showDoc && <View style={{ backgroundColor: C.bg, borderRadius: rad(12), padding: 12, marginTop: 6 }}>
            <Rich style={{ fontSize: 15, lineHeight: 23 }}>{w.doc.texte}</Rich>
            {w.doc.source ? <Text style={{ color: C.muted, fontSize: 12, marginTop: 6, fontStyle: 'italic' }}>{w.doc.source}</Text> : null}
          </View>}
        </View>
      ) : null}
      {w.attendus && view === 'corr' ? <Txt muted style={{ fontSize: 12, marginTop: 6 }}>Attendus du chapitre : {w.attendus}</Txt> : null}
    </Card>
  );
  if (view === 'corr' && last) return (
    <View>
      {Sujet}
      <Correction w={w} t={last} />
      <Row style={{ marginBottom: 14 }}>
        <Btn label="✏️ Améliorer ma copie" onPress={() => { setText(last.text); w.text = last.text; commit(); setView('write'); }} />
        <Btn kind="sec" label="📚 Mes entraînements" onPress={onBack} />
      </Row>
    </View>
  );
  return (
    <View>
      {Sujet}
      <Card>
        <Row style={{ marginBottom: 8 }}>
          <Btn small kind={showM ? 'pri' : 'sec'} label="📋 Méthode" onPress={() => setShowM(!showM)} />
          <Btn small kind="sec" label="💡 Coup de pouce" onPress={hint} />
          {last && <Btn small kind="ghost" label="Dernière correction" onPress={() => setView('corr')} />}
        </Row>
        {showM && <FadeIn><View style={{ backgroundColor: C.priSoft, borderRadius: rad(14), padding: 12, marginBottom: 10 }}>
          {method.map((m, i) => <Txt key={i} style={{ fontSize: 14, marginBottom: 3 }}>☐ {m}</Txt>)}
        </View></FadeIn>}
        {hints.length > 0 && <View style={{ backgroundColor: C.bg, borderRadius: rad(14), padding: 12, marginBottom: 10 }}>
          <Txt bold style={{ fontSize: 13, marginBottom: 4 }}>💡 Pistes</Txt>
          {hints.map((h, i) => <Txt key={i} style={{ fontSize: 14, marginBottom: 3 }}>• {h}</Txt>)}
        </View>}
        <Input multiline style={{ minHeight: 260, fontSize: 16, lineHeight: 24 }} value={text} onChangeText={onText} placeholder={w.part === 'plan' ? 'I. …\n  A. …\n  B. …\nII. …' : 'Écris ici, comme sur ta copie.'} />
        <Txt muted style={{ fontSize: 12, marginTop: 4 }}>{words(text)} mots · {Math.round((Date.now() - t0) / 60000)} min · enregistré automatiquement</Txt>
        <Err>{err}</Err>
        <Btn label="✅ Envoyer à la correction" style={{ marginTop: 10 }} onPress={correct} />
      </Card>
      <Btn kind="ghost" small label="🗑️ Supprimer cet entraînement" style={{ alignSelf: 'flex-start', marginBottom: 14 }} onPress={del} />
    </View>
  );
}

/* ---------- Affichage de la correction ---------- */
function Correction({ w, t }) {
  const { C } = useApp();
  const r = t.corr || {};
  const prev = (w.tries || []).length > 1 ? w.tries[w.tries.length - 2].corr : null;
  const E = { ok: ['✅', C.ok], partiel: ['🟠', C.warn], non: ['❌', C.bad] };
  const L = (arr) => (Array.isArray(arr) ? arr : []);
  return (
    <View>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <H2 style={{ marginBottom: 2 }}>📝 Correction</H2>
            <Txt muted style={{ fontSize: 12 }}>Version {w.tries.length}{t.min ? ` · ${t.min} min` : ''} · {words(t.text)} mots</Txt>
          </View>
          {r.note != null ? <Text style={{ fontSize: 30, ...T9(), color: C.pri }}>{String(r.note).replace('.', ',')}<Text style={{ fontSize: 15, color: C.muted }}>/20</Text></Text>
            : r.niveau ? <Text style={{ ...T9(), color: C.pri, fontSize: 16 }}>{r.niveau}</Text> : null}
        </View>
        {prev && prev.note != null && r.note != null && <Txt style={{ marginTop: 6, color: r.note >= prev.note ? C.ok : C.bad, fontWeight: '700' }}>{r.note >= prev.note ? '↗' : '↘'} {String(prev.note).replace('.', ',')} → {String(r.note).replace('.', ',')} depuis la version précédente</Txt>}
        {r.appreciation ? <Txt style={{ marginTop: 8, fontSize: 15, lineHeight: 22 }}>{r.appreciation}</Txt> : null}
      </Card>
      {L(r.criteres).length > 0 && <Card>
        <H2>📋 Méthode</H2>
        {L(r.criteres).map((c, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 8, paddingVertical: 6, borderTopWidth: i ? 1 : 0, borderColor: C.line }}>
            <Text style={{ fontSize: 15 }}>{(E[c.etat] || E.partiel)[0]}</Text>
            <View style={{ flex: 1 }}><Txt bold style={{ fontSize: 14 }}>{c.nom}</Txt>{c.com ? <Txt muted style={{ fontSize: 13 }}>{c.com}</Txt> : null}</View>
          </View>
        ))}
      </Card>}
      {(L(r.forts).length > 0 || L(r.ameliorer).length > 0) && <Card>
        {L(r.forts).length > 0 && <><Txt bold style={{ color: C.ok }}>👍 Points forts</Txt>{L(r.forts).map((x, i) => <Txt key={i} style={{ fontSize: 14, marginTop: 3 }}>• {x}</Txt>)}</>}
        {L(r.ameliorer).length > 0 && <><Txt bold style={{ color: C.bad, marginTop: 10 }}>🎯 À améliorer</Txt>{L(r.ameliorer).map((x, i) => <Txt key={i} style={{ fontSize: 14, marginTop: 3 }}>• {x}</Txt>)}</>}
      </Card>}
      {L(r.passages).length > 0 && <Card>
        <H2>🔍 Dans ta copie</H2>
        {L(r.passages).map((p, i) => (
          <View key={i} style={{ paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderColor: C.line }}>
            <Text style={{ color: C.muted, fontStyle: 'italic', fontSize: 14 }}>« {p.extrait} »</Text>
            {p.probleme ? <Txt style={{ fontSize: 14, marginTop: 3 }}>⚠️ {p.probleme}</Txt> : null}
            {p.proposition ? <Txt style={{ fontSize: 14, marginTop: 3, color: C.ok }}>➜ {p.proposition}</Txt> : null}
          </View>
        ))}
      </Card>}
      {L(r.langue).length > 0 && <Card>
        <H2>✏️ Orthographe et grammaire</H2>
        {L(r.langue).map((p, i) => <Txt key={i} style={{ fontSize: 14, marginBottom: 6 }}><Text style={{ textDecorationLine: 'line-through', color: C.bad }}>{p.extrait}</Text> → <Text style={{ color: C.ok, fontWeight: '700' }}>{p.correction}</Text>{p.regle ? <Text style={{ color: C.muted }}> ({p.regle})</Text> : null}</Txt>)}
      </Card>}
      {r.exemple ? <Card><H2>💡 Exemple d'amélioration</H2><Txt style={{ fontSize: 15, lineHeight: 23 }}>{r.exemple}</Txt></Card> : null}
      {r.prochaine ? <Note><Txt bold>🎯 Pour ta prochaine version</Txt><Txt>{r.prochaine}</Txt></Note> : null}
      <Card style={{ backgroundColor: 'transparent', borderWidth: 1, borderColor: C.line, shadowOpacity: 0, elevation: 0 }}>
        <Txt muted bold style={{ fontSize: 13 }}>Ta copie</Txt>
        <Txt muted style={{ fontSize: 14, marginTop: 4 }}>{t.text}</Txt>
      </Card>
    </View>
  );
}
