// ⏳ Générations en arrière-plan : création de chapitre, ajout de notes, nouvelles questions, reformulations.
// - Le travail est découpé en morceaux (2 photos à la fois) et chaque morceau terminé est enregistré :
//   si la connexion coupe ou si l'appli se ferme, on reprend là où on s'était arrêté.
// - On peut faire autre chose pendant ce temps ; une notification prévient quand c'est prêt.
import { Platform, AppState } from 'react-native';
import { S, commit } from './store';
import { gemini, prepareImage } from './ai';
import { addPhotoB64, photosForAI, deleteChapterPhotos, cutSchemas, schemaImgs, dropSchemas } from './photos';
import { stripTags, normPack, mergePack, promptNotes, promptProgramme, promptMore, promptVariants, applyVariants, promptCours, items, uid, sanitize, checkList, promptCheck, applyCheck, noteRejected, tagBatch, startBatch } from './logic';
import { learned, setKnown } from './apprendre';
import { toast } from './ui';
import { scheduleTimer } from './notifs';
import { syncClass } from './classe';

const isWeb = Platform.OS === 'web';
const PER_CALL = 2; // photos par appel à l'IA
const PER_COURS = 6; // réécriture du cours seul : réponse plus courte, on peut en envoyer plus
const mem = {}; // version web : photos gardées en mémoire

export const jobs = () => (S.jobs = S.jobs || []);
export const activeJobs = () => jobs().filter((j) => j.status !== 'done');
export const jobFor = (chId) => activeJobs().find((j) => j.chId === chId);

/* ---------- Photos mises de côté (pour pouvoir reprendre) ---------- */
function dir() {
  const { Directory, Paths } = require('expo-file-system');
  const d = new Directory(Paths.document, 'jobs');
  if (!d.exists) d.create();
  return d;
}
function saveImg(jobId, i, b64) {
  const key = `${jobId}_${i}`;
  if (isWeb) { mem[key] = b64; return 'mem:' + key; }
  try {
    const { File } = require('expo-file-system');
    const f = new File(dir(), key + '.b64');
    if (f.exists) f.delete();
    f.create(); f.write(b64);
    return f.uri;
  } catch (e) { mem[key] = b64; return 'mem:' + key; }
}
async function loadImg(ref) {
  if (ref.startsWith('mem:')) {
    const v = mem[ref.slice(4)];
    if (!v) { const e = new Error('Les photos ont été perdues (appli fermée pendant la préparation). Recommence avec tes photos.'); e.fatal = true; throw e; }
    return v;
  }
  const { File } = require('expo-file-system');
  return await new File(ref).text();
}
function dropImgs(job) {
  (job.imgs || []).forEach((ref) => {
    if (ref.startsWith('mem:')) { delete mem[ref.slice(4)]; return; }
    try { const { File } = require('expo-file-system'); const f = new File(ref); if (f.exists) f.delete(); } catch (e) { /* déjà parti */ }
  });
  job.imgs = [];
}

/* ---------- Ajouter un travail ---------- */
// kind : 'cours' (réécrit le cours seul, sans toucher aux questions) | 'chapter' (nouveau chapitre) | 'notes' (ajout de notes) | 'more' (nouvelles questions) | 'vary' (reformulations)
export async function addJob({ kind, chId, uris = [], text = '', moreKind, label, fromPhotos, prog }) {
  const id = 'j' + uid();
  const job = { id, kind, chId, text, moreKind, label, prog: !!prog, imgs: [], chunks: [], done: 0, status: 'prep', tries: 0, created: Date.now(), added: 0 };
  jobs().push(job);
  commit();
  try {
    const ch0 = S.chs[chId]; job.pids = [];
    if (fromPhotos && ch0) {
      // photos déjà gardées avec le chapitre (avec les zones masquées et les annotations)
      job.stage = 'Préparation des photos…'; commit();
      const { images, notes, ids } = await photosForAI(ch0); job.pids = ids;
      images.forEach((b, i) => job.imgs.push(saveImg(id, i, b)));
      if (notes) job.text = [job.text, notes].filter(Boolean).join('\n');
    } else {
      // 1) on prépare les photos tout de suite (sur le téléphone, sans internet) et on les met de côté
      for (let i = 0; i < uris.length; i++) {
        job.stage = `Préparation des photos (${i + 1}/${uris.length})…`; commit();
        const b = await prepareImage(uris[i]);
        job.imgs.push(saveImg(id, i, b));
        if (ch0 && (kind === 'chapter' || kind === 'notes')) { try { job.pids[i] = await addPhotoB64(ch0, b, id); } catch (e) { /* la photo n'est pas gardée, mais le travail continue */ } }
      }
    }
    job.stage = '';
    // 2) on découpe en morceaux
    if (kind === 'chapter' || kind === 'notes' || kind === 'redo') {
      for (let i = 0; i < Math.max(1, job.imgs.length); i += PER_CALL) job.chunks.push(job.imgs.length ? [i, Math.min(job.imgs.length, i + PER_CALL)] : [0, 0]);
    } else if (kind === 'cours') {
      for (let i = 0; i < Math.max(1, job.imgs.length); i += PER_COURS) job.chunks.push(job.imgs.length ? [i, Math.min(job.imgs.length, i + PER_COURS)] : [0, 0]);
    } else if (kind === 'vary') {
      const ch = S.chs[chId];
      const n = Math.max(ch.pack.qcm.length, ch.pack.vf.length);
      for (let k = 0; k < n; k += 20) job.chunks.push([k, k + 20]);
    } else job.chunks.push([0, 0]);
    job.status = 'queued';
  } catch (e) { job.status = 'error'; job.err = 'Impossible de lire les photos : ' + e.message; }
  commit();
  kick();
  return job;
}

/* ---------- 🛡️ Contrôle qualité ---------- */
export const courseText = (ch) => JSON.stringify({ resume: ch.pack.resume, formules: ch.pack.formules, vocab: ch.pack.vocab.map((v) => ({ terme: v.terme, def: v.def })) });
// 1) contrôles automatiques  2) relecture par l'IA (si activée)  3) on marque le lot pour le tri rapide / l'annulation
export async function quality(job, ch, pack, { existing, text, onlyText, images = [], matiere, course }) {
  // ce que l'IA a elle-même jugé inutile ou sans contexte : gardé de côté, restaurable
  const ecartes = (pack.ecartes || []).map((e) => ({ kind: e.kind, label: stripTags(e.item.q || e.item.a || '').slice(0, 140), why: 'écarté par l\'IA' + (e.why ? ' : ' + e.why : ''), item: e.item }));
  delete pack.ecartes;
  const san = sanitize(pack, { existing, text: onlyText ? text : '', ch });
  let out = san.pack, dropped = ecartes.concat(san.dropped);
  const list = checkList(out);
  if (S.settings.verify !== false && list.length) {
    if (job) { job.stage = '🛡️ Vérification des questions…'; commit(); }
    try {
      const r = await gemini({ apiKey: S.settings.apiKey, model: S.settings.model, prompt: promptCheck({ ch, matiere, text, nImages: images.length, course, list }), images });
      const c = applyCheck(out, r); out = c.pack; dropped = dropped.concat(c.dropped);
    } catch (e) { if (job) job.unchecked = (job.unchecked || 0) + 1; } // relecture impossible : on garde, sans bloquer
    if (job) job.stage = '';
  }
  noteRejected(ch, dropped);
  if (job) job.removed = (job.removed || 0) + dropped.length - ecartes.length;
  return job ? tagBatch(out, job.id) : out;
}

/* ---------- Faire un morceau ---------- */
async function runChunk(job, k) {
  const ch = S.chs[job.chId];
  if (!ch) { const e = new Error('Le chapitre a été supprimé.'); e.fatal = true; throw e; }
  const m = (S.profil.matieres.find((x) => x.id === ch.matiereId) || {}).nom || '';
  const key = S.settings.apiKey, model = S.settings.model;
  if (job.kind === 'chapter' || job.kind === 'notes' || job.kind === 'redo') {
    const [a, b] = job.chunks[k];
    const images = [];
    for (let i = a; i < b; i++) images.push(await loadImg(job.imgs[i]));
    const first = (job.kind === 'chapter' || job.kind === 'redo') && k === 0;
    const hasContent = ch.pack && (items({ pack: ch.pack }).length || ch.pack.resume.length);
    const replace = first || !hasContent;
    const text = k === 0 ? job.text : '';
    const prompt = job.prog ? promptProgramme({ matiere: m, titre: ch.titre, text, ch }) : promptNotes({ matiere: m, titre: ch.titre, text, nImages: images.length, existing: replace ? undefined : ch.pack, ch });
    let pack = normPack(await gemini({ apiKey: key, model, prompt, images }));
    await cutSchemas(pack.resume, (job.pids || []).slice(a, b));
    pack = await quality(job, ch, pack, { existing: replace ? null : ch.pack, text: job.prog ? '' : text, onlyText: !job.prog && !job.imgs.length, images, matiere: m, course: job.prog ? "Aucune note fournie : la référence est le programme officiel français de la classe pour ce chapitre (« hors-cours » = hors programme)." : undefined });
    job.added += pack.vocab.length + pack.defs.length + pack.qcm.length + pack.vf.length + pack.exercices.length;
    if (job.kind === 'redo' && k === 0) {
      // on repart de zéro : l'ancienne progression ne correspond plus aux nouvelles questions.
      // Les mots de vocabulaire ajoutés par l'élève lui-même sont gardés.
      const mine = (ch.pack.vocab || []).filter((v) => v.me);
      pack.vocab = [...mine, ...pack.vocab.filter((v) => !mine.some((m) => m.terme === v.terme))];
      ['srs', 'skip', 'why', 'whyTxt', 'auto', 'exoOk'].forEach((f) => { ch[f] = {}; });
      ch.batches = []; delete ch.review; ch.rejected = []; ch.known = 0; delete ch.guide;
      dropSchemas(schemaImgs(ch.pack.resume)).catch(() => {});
    }
    if (k === 0) startBatch(ch, job.id, KIND_LABEL[job.kind]);
    ch.pack = replace ? pack : mergePack(ch.pack, pack);
  } else if (job.kind === 'cours') {
    const [a, b] = job.chunks[k], images = [];
    for (let i = a; i < b; i++) images.push(await loadImg(job.imgs[i]));
    job.acc = job.acc || [];
    const r = await gemini({ apiKey: key, model, images, prompt: promptCours({ ch, matiere: m, nImages: images.length, part: k, parts: job.chunks.length, titres: job.acc.map((x) => stripTags(x.titre)) }) });
    const res = normPack({ resume: r && r.resume }).resume;
    if (!res.length) { const e = new Error("L'IA n'a pas renvoyé de cours."); e.retry = true; throw e; }
    await cutSchemas(res, (job.pids || []).slice(a, b));
    job.acc = job.acc.concat(res);
    if (k === job.chunks.length - 1) {
      // tout est prêt : on remplace le cours d'un coup, en gardant l'ancien pour pouvoir revenir en arrière
      const was = learned(ch);
      if (ch.oldCours) dropSchemas(schemaImgs(ch.oldCours)).catch(() => {});
      ch.oldCours = ch.pack.resume; ch.pack.resume = job.acc; job.added = job.acc.length; delete job.acc;
      ch.skip = Object.fromEntries(Object.entries(ch.skip || {}).filter(([id]) => id[0] !== 'r'));
      delete ch.guide; ch.known = 0; if (was) setKnown(ch);
    }
  } else if (job.kind === 'more') {
    let add = normPack(await gemini({ apiKey: key, model, prompt: promptMore(ch, m, job.moreKind) }));
    add = { ...add, vocab: [], resume: [], formules: [], ordres: [], ouvertes: [], competences: [], alertes: [] };
    const raw = add.qcm.length + add.vf.length + add.exercices.length + add.defs.length + (add.ecartes || []).length;
    if (!raw) { const e = new Error("L'IA n'a pas renvoyé de questions."); e.retry = true; throw e; }
    add = await quality(job, ch, add, { existing: ch.pack, matiere: m, course: courseText(ch) });
    const n = add.qcm.length + add.vf.length + add.exercices.length + add.defs.length;
    startBatch(ch, job.id, KIND_LABEL[job.kind]);
    ch.pack = mergePack(ch.pack, { defs: add.defs, qcm: add.qcm, vf: add.vf, exercices: add.exercices });
    job.added += n;
  } else if (job.kind === 'vary') {
    const [a, b] = job.chunks[k];
    const qIdx = ch.pack.qcm.map((_, i) => i).slice(a, b), fIdx = ch.pack.vf.map((_, i) => i).slice(a, b);
    const r = await gemini({ apiKey: key, model, prompt: promptVariants(ch, qIdx, fIdx) });
    job.added += applyVariants(ch, r);
  }
}

function notify(title, body) {
  if (isWeb || AppState.currentState === 'active') toast(title + (body ? ' · ' + body : ''));
  if (!isWeb) scheduleTimer(1, title, body).catch(() => {});
}

async function runJob(job) {
  job.status = 'running'; job.err = ''; commit();
  for (let k = job.done; k < job.chunks.length; k++) {
    try {
      job.since = Date.now(); job.err = ''; commit();
      await runChunk(job, k);
      job.done = k + 1; job.tries = 0;
      commit(); // ✅ ce morceau est sauvegardé
    } catch (e) {
      const retry = !e.fatal && (e.retry || !e.status);
      job.tries = (job.tries || 0) + 1;
      job.err = e.message;
      if (retry && job.tries < 30) {
        job.status = 'wait';
        job.next = Date.now() + Math.min(5 * 60000, 10000 * 2 ** Math.min(job.tries - 1, 5));
      } else job.status = 'error';
      commit();
      return;
    }
  }
  // terminé !
  job.status = 'done'; job.end = Date.now();
  dropImgs(job);
  const ch = S.chs[job.chId];
  const what = job.kind === 'chapter' || job.kind === 'redo' ? `Ton chapitre « ${ch ? ch.titre : ''} » est prêt`
    : job.kind === 'notes' ? `Tes notes sont ajoutées à « ${ch ? ch.titre : ''} »`
    : job.kind === 'cours' ? `Le cours « ${ch ? ch.titre : ''} » est amélioré`
    : job.kind === 'vary' ? `${job.added} questions reformulées` : `${job.added} nouvelles questions dans « ${ch ? ch.titre : ''} »`;
  const shield = job.removed ? `🛡️ ${job.removed} élément${job.removed > 1 ? 's' : ''} douteux retiré${job.removed > 1 ? 's' : ''}.` : '';
  if (ch && job.added && job.kind !== 'vary' && job.kind !== 'cours' && S.settings.review !== false) ch.review = job.id; // tri rapide proposé
  const nS = ch && ['chapter', 'redo', 'cours'].includes(job.kind) ? schemaImgs(ch.pack.resume).length : 0;
  notify('✅ ' + what, [nS ? `${nS} schéma${nS > 1 ? 's' : ''} ajouté${nS > 1 ? 's' : ''}.` : '', job.kind === 'chapter' ? `${job.added} fiches et questions créées.` : '', shield].filter(Boolean).join(' '));
  // on ne garde pas les travaux finis
  S.jobs = jobs().filter((j) => j.status !== 'done' || Date.now() - j.end < 1000);
  commit();
  syncClass({ quiet: true }); // le nouveau cours part tout de suite à la classe
}

/* ---------- La file d'attente ---------- */
let running = false;
let timer = null;
export async function kick() {
  if (running) return;
  running = true;
  try {
    for (;;) {
      const now = Date.now();
      const job = jobs().find((j) => j.status === 'queued' || j.status === 'running' || (j.status === 'wait' && now >= (j.next || 0)));
      if (!job) break;
      await runJob(job);
    }
  } finally {
    running = false;
    clearTimeout(timer);
    const waiting = jobs().filter((j) => j.status === 'wait');
    if (waiting.length) {
      const next = Math.min(...waiting.map((j) => j.next || 0));
      timer = setTimeout(kick, Math.max(3000, next - Date.now()));
    }
  }
}
// Réessayer tout de suite (bouton, retour de l'appli au premier plan)
export function retryAll() {
  jobs().forEach((j) => { if (j.status === 'wait' || j.status === 'error') { j.status = 'queued'; j.next = 0; } });
  commit(); kick();
}
// L'appli revient au premier plan : on retente ce qui attendait la connexion
export function retryWaiting() { let n = 0; jobs().forEach((j) => { if (j.status === 'wait') { j.next = 0; n++; } }); if (n) kick(); }
export function retryJob(id) { const j = jobs().find((x) => x.id === id); if (j) { j.status = 'queued'; j.next = 0; j.tries = 0; commit(); kick(); } }
export function cancelJob(id) {
  const j = jobs().find((x) => x.id === id);
  if (!j) return;
  dropImgs(j);
  S.jobs = jobs().filter((x) => x.id !== id);
  const ch = S.chs[j.chId];
  // un chapitre en création encore vide est supprimé
  if (j.kind === 'chapter' && ch && !items({ pack: ch.pack }).length && !ch.pack.resume.length) { deleteChapterPhotos(ch); delete S.chs[j.chId]; }
  commit();
}
// Au démarrage : un travail resté « en cours » (appli fermée) reprend
export function resumeJobs() {
  jobs().forEach((j) => { if (j.status === 'running') j.status = 'queued'; if (j.status === 'prep') { j.status = 'error'; j.err = "L'appli a été fermée pendant la préparation des photos. Recommence."; } });
  commit(); kick();
}
export const KIND_LABEL = { chapter: 'Création du chapitre', notes: 'Ajout de notes', redo: 'Chapitre refait', more: 'Nouvelles questions', cours: 'Cours amélioré', vary: 'Reformulation' };
