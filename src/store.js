// Toutes les données de l'appli, enregistrées sur le téléphone (marche hors ligne).
import { migrateKnown } from './apprendre';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_MODEL } from './ai';
import { isArchived, bindStore } from './logic';

const KEY = 'revisions_v1';

export const S = {
  profil: { matieres: [], streak: 0, lastDay: '', hist: {}, links: {}, best: {} },
  chs: {},
  settings: { apiKey: '', model: DEFAULT_MODEL, notifOn: true, notifTime: '18:00' },
  pronote: null, // { refresh: {url, token, username, kind, navigatorIdentifier}, deviceUUID, name, className }
  cache: { edt: {}, grades: {}, gradesPeriods: [], gradesAt: '', dsSeen: {} },
  imported: {},
  devoirs: { manual: [], doneP: {} },
  jobs: [], // générations en arrière-plan (voir jobs.js)
  cls: { id: '', name: '', code: '', auto: true }, // ma classe (voir classe.js)
};

bindStore(S);

// Une seule lecture : la vérification en arrière-plan et l'appli partagent les mêmes données.
let loading = null;
export const disk = { ok: false }; // vrai seulement si la lecture s'est bien passée
export const load = () => loading || (loading = readAll());
async function readAll() {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) { disk.ok = true; return; }
    const o = JSON.parse(raw);
    Object.assign(S.profil, o.profil || {});
    S.chs = o.chs || {};
    Object.assign(S.settings, o.settings || {});
    S.pronote = o.pronote || null;
    Object.assign(S.cache, o.cache || {});
    S.imported = o.imported || {};
    if (o.devoirs) S.devoirs = o.devoirs;
    S.jobs = Array.isArray(o.jobs) ? o.jobs : [];
    if (o.cls) S.cls = o.cls;
    if (o.sko) S.sko = o.sko; // connexion à l'ENT Skolengo
    // Chapitres déjà travaillés avant la lecture guidée : leur cours compte comme appris
    if (!S.settings.gate) { S.settings.gate = 1; migrateKnown(S.chs); }
    disk.ok = true;
  } catch (e) {}
}

let timer = null;
export function persistNow() { return AsyncStorage.setItem(KEY, JSON.stringify(S)).catch(() => {}); }
export function persistSoon() { clearTimeout(timer); timer = setTimeout(persistNow, 300); }

let refresher = () => {};
export const setRefresher = (f) => { refresher = f; };
// À appeler après chaque modification : rafraîchit l'écran et sauvegarde.
let afterCommit = null;
export const setAfterCommit = (f) => { afterCommit = f; };
export function commit() { if (afterCommit) afterCommit(); refresher(); persistSoon(); }

export const matOf = (ch) => S.profil.matieres.find((m) => m.id === ch.matiereId) || { id: '', nom: '?', couleur: '#888' };
export const chaptersOf = (mid) => Object.values(S.chs).filter((c) => c.matiereId === mid);
// Chapitres non archivés : les seuls utilisés dans les sessions et les entraînements
export const activeChs = () => Object.values(S.chs).filter((c) => !isArchived(c));
