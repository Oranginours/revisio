// 🖼️ Photos des cours : gardées avec le chapitre, consultables, et modifiables avant de les renvoyer à l'IA
// (masquer des zones, surligner, ajouter un texte, rogner, pivoter, exclure une photo).
import { rad } from './look';
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Image, Pressable, PanResponder, Modal, ScrollView, Platform, NativeModules, TurboModuleRegistry, useWindowDimensions } from 'react-native';
import * as ImageManipulator from 'expo-image-manipulator';
import { useApp, Card, H2, Txt, Btn, Row, Input, ask, toast, useKeyboard } from './ui';
import { S, commit } from './store';
import { uid } from './logic';
import { prepareImage } from './ai';

const isWeb = Platform.OS === 'web';

/* ---------- Stockage ---------- */
// Téléphone : fichiers JPEG dans le dossier de l'appli. Navigateur : IndexedDB.
let dbP = null;
function idb() {
  if (dbP) return dbP;
  dbP = new Promise((res, rej) => {
    const r = indexedDB.open('revisio-photos', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('p');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbP;
}
const idbDo = async (mode, fn) => { const db = await idb(); return new Promise((res, rej) => { const t = db.transaction('p', mode); const st = t.objectStore('p'); const r = fn(st); t.oncomplete = () => res(r && r.result); t.onerror = () => rej(t.error); }); };
function dir() {
  const { Directory, Paths } = require('expo-file-system');
  const d = new Directory(Paths.document, 'photos');
  if (!d.exists) d.create();
  return d;
}
const key = (pid, v) => pid + (v ? '_' + v : '');
async function writeB64(pid, v, b64) {
  if (isWeb) return idbDo('readwrite', (st) => st.put('data:image/jpeg;base64,' + b64, key(pid, v)));
  const { File } = require('expo-file-system');
  const f = new File(dir(), key(pid, v) + '.jpg');
  if (f.exists) f.delete();
  f.create();
  f.write(b64, { encoding: 'base64' });
  return f.uri;
}
async function delFile(pid, v) {
  try {
    if (isWeb) return await idbDo('readwrite', (st) => st.delete(key(pid, v)));
    const { File } = require('expo-file-system');
    const f = new File(dir(), key(pid, v) + '.jpg');
    if (f.exists) f.delete();
  } catch (e) { /* déjà parti */ }
}
// Adresse affichable d'une photo (v : '' = actuelle, 'o' = originale, 'ai' = version envoyée à l'IA)
export async function photoUri(pid, v = '') {
  if (isWeb) return (await idbDo('readonly', (st) => st.get(key(pid, v)))) || null;
  const { File } = require('expo-file-system');
  const f = new File(dir(), key(pid, v) + '.jpg');
  return f.exists ? f.uri + '?t=' + (S._pv || 0) : null;
}
export async function photoB64(pid, v = '') {
  if (isWeb) { const u = await photoUri(pid, v); return u ? u.split(',')[1] : null; }
  const { File } = require('expo-file-system');
  const f = new File(dir(), key(pid, v) + '.jpg');
  return f.exists ? await f.base64() : null;
}
const bump = () => { S._pv = Date.now(); };

/* ---------- Ajouter / modifier ---------- */
export const photosOf = (ch) => (ch.photos = ch.photos || []);
export async function addPhotoB64(ch, b64, src) {
  const pid = 'p' + uid();
  await writeB64(pid, '', b64);
  await writeB64(pid, 'o', b64);
  photosOf(ch).push({ id: pid, at: Date.now(), marks: [], src: src || '' });
  commit();
  return pid;
}
/* ---------- Schémas découpés dans les photos ---------- */
const imgSize = (uri) => new Promise((res, rej) => Image.getSize(uri, (w, h) => res({ w, h }), rej));
// Pour chaque schéma trouvé par l'IA : découpe la photo (avec un peu de marge) et recalcule la place des légendes
export async function cutSchemas(parts, pids) {
  for (const r of parts) for (const b of r.blocs || []) {
    if (b.type !== 'schema' || b.img || !b.box) continue;
    const pid = pids[(b.photo || 1) - 1];
    if (!pid) { delete b.box; continue; }
    try {
      const uri = (await photoUri(pid, 'ai')) || (await photoUri(pid));
      const { w, h } = await imgSize(uri);
      const all = [b.box, ...b.legendes.map((l) => l.box).filter(Boolean)]; // le cadre doit contenir toutes les légendes
      const y0 = Math.max(0, Math.min(...all.map((x) => x[0])) - 15), x0 = Math.max(0, Math.min(...all.map((x) => x[1])) - 15), y1 = Math.min(1000, Math.max(...all.map((x) => x[2])) + 15), x1 = Math.min(1000, Math.max(...all.map((x) => x[3])) + 15);
      const crop = { originX: Math.round((x0 / 1000) * w), originY: Math.round((y0 / 1000) * h), width: Math.floor(((x1 - x0) / 1000) * w) - 1, height: Math.floor(((y1 - y0) / 1000) * h) - 1 };
      const o = await manipulate(uri, [{ crop }]);
      const id = 's' + uid();
      await writeB64(id, '', o.base64);
      b.img = id; b.pid = pid; b.w = crop.width; b.h = crop.height;
      b.legendes.forEach((l) => { if (l.box) { l.rel = [(l.box[1] - x0) / (x1 - x0), (l.box[0] - y0) / (y1 - y0), (l.box[3] - l.box[1]) / (x1 - x0), (l.box[2] - l.box[0]) / (y1 - y0)]; delete l.box; } });
      delete b.box;
    } catch (e) { b.pid = pid; delete b.box; } // découpe impossible : la photo entière reste consultable
  }
}
export const schemaImgs = (resume) => (resume || []).flatMap((r) => (r.blocs || []).filter((b) => b.img).map((b) => b.img));
export const dropSchemas = (ids) => Promise.all(ids.map((id) => delFile(id, '')));

export async function deletePhoto(ch, pid) {
  await Promise.all(['', 'o', 'ai'].map((v) => delFile(pid, v)));
  ch.photos = photosOf(ch).filter((p) => p.id !== pid);
  commit();
}
export async function deleteChapterPhotos(ch) { await dropSchemas(schemaImgs(ch.pack && ch.pack.resume).concat(schemaImgs(ch.oldCours))); for (const p of photosOf(ch)) await Promise.all(['', 'o', 'ai'].map((v) => delFile(p.id, v))); }
async function manipulate(uri, ops) {
  try {
    if (ImageManipulator.ImageManipulator && ImageManipulator.ImageManipulator.manipulate) {
      const ctx = ImageManipulator.ImageManipulator.manipulate(uri);
      ops.forEach((o) => { if (o.crop) ctx.crop(o.crop); if (o.rotate) ctx.rotate(o.rotate); if (o.resize) ctx.resize(o.resize); });
      const img = await ctx.renderAsync();
      const r = await img.saveAsync({ compress: 0.8, format: ImageManipulator.SaveFormat.JPEG, base64: true });
      if (r.base64) return r;
    }
  } catch (e) { /* ancienne version */ }
  return ImageManipulator.manipulateAsync(uri, ops, { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG, base64: true });
}
async function replaceBase(p, ops) {
  const uri = await photoUri(p.id);
  const r = await manipulate(uri, ops);
  await writeB64(p.id, '', r.base64);
  await delFile(p.id, 'ai');
  p.marks = []; p.ai = false; p.w = r.width; p.h = r.height;
  bump(); commit();
}

/* ---------- Version pour l'IA (zones masquées en noir, surlignages et textes dessinés) ---------- */
const viewShot = () => {
  try {
    const has = (TurboModuleRegistry && TurboModuleRegistry.get && TurboModuleRegistry.get('RNViewShot')) || NativeModules.RNViewShot;
    if (!has) return null;
    return require('react-native-view-shot');
  } catch (e) { return null; }
};
export const canBurn = () => isWeb || !!viewShot();
function burnWeb(src, marks) {
  return new Promise((res, rej) => {
    const img = new window.Image();
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      const g = c.getContext('2d'); g.drawImage(img, 0, 0);
      marks.forEach((m) => {
        const x = m.x * c.width, y = m.y * c.height, w = m.w * c.width, h = m.h * c.height;
        if (m.k === 'mask') { g.fillStyle = '#000'; g.fillRect(x, y, w, h); }
        else if (m.k === 'hl') { g.fillStyle = 'rgba(255,214,0,0.38)'; g.fillRect(x, y, w, h); g.strokeStyle = '#e0a800'; g.lineWidth = Math.max(2, c.width / 400); g.strokeRect(x, y, w, h); }
        else if (m.k === 'txt') {
          const fs = Math.round(c.width / 28); g.font = `bold ${fs}px sans-serif`;
          const tw = g.measureText(m.t).width;
          g.fillStyle = '#fff3a0'; g.fillRect(x, y, tw + fs, fs * 1.5);
          g.strokeStyle = '#c00'; g.lineWidth = 2; g.strokeRect(x, y, tw + fs, fs * 1.5);
          g.fillStyle = '#c00'; g.fillText(m.t, x + fs / 2, y + fs * 1.1);
        }
      });
      res(c.toDataURL('image/jpeg', 0.82).split(',')[1]);
    };
    img.onerror = rej;
    img.src = src;
  });
}
async function burn(p, viewRef, natW) {
  if (!p.marks.length) { await delFile(p.id, 'ai'); p.ai = false; return; }
  if (isWeb) { await writeB64(p.id, 'ai', await burnWeb(await photoUri(p.id), p.marks)); p.ai = true; return; }
  const vs = viewShot();
  if (!vs || !viewRef.current) { p.ai = false; return; }
  const b64 = await vs.captureRef(viewRef.current, { format: 'jpg', quality: 0.82, result: 'base64', width: Math.min(1600, natW || 1600) });
  await writeB64(p.id, 'ai', b64); p.ai = true;
}

// Photos d'un chapitre prêtes pour l'IA + consignes pour les zones (si elles n'ont pas pu être dessinées)
export async function photosForAI(ch) {
  const out = [], notes = [], ids = [];
  for (const p of photosOf(ch).filter((x) => !x.off)) {
    const b = (p.ai && (await photoB64(p.id, 'ai'))) || (await photoB64(p.id));
    if (!b) continue;
    out.push(b); ids.push(p.id);
    if (p.marks.length && !p.ai) {
      const z = p.marks.filter((m) => m.k === 'mask').map((m) => `de ${Math.round(m.x * 100)} à ${Math.round((m.x + m.w) * 100)} % de la largeur et de ${Math.round(m.y * 100)} à ${Math.round((m.y + m.h) * 100)} % de la hauteur`);
      const t = p.marks.filter((m) => m.k === 'txt').map((m) => `« ${m.t} »`);
      if (z.length) notes.push(`Photo ${out.length} : IGNORE complètement les zones ${z.join(' ; ')}.`);
      if (t.length) notes.push(`Photo ${out.length} : annotations de l'élève : ${t.join(', ')}.`);
    }
  }
  return { images: out, ids, notes: notes.join('\n') };
}

/* ---------- Écran : les photos d'un chapitre ---------- */
function Thumb({ p, size, onPress }) {
  const { C } = useApp();
  const [u, setU] = useState(null);
  useEffect(() => { let on = true; photoUri(p.id, p.ai ? 'ai' : '').then((x) => on && setU(x)); return () => { on = false; }; }, [p.id, p.ai, S._pv]);
  return (
    <Pressable onPress={onPress} style={{ width: size, height: size * 1.3, borderRadius: rad(12), overflow: 'hidden', backgroundColor: C.bg, borderWidth: 1, borderColor: C.line, opacity: p.off ? 0.4 : 1 }}>
      {u ? <Image source={{ uri: u }} style={{ width: '100%', height: '100%' }} resizeMode="cover" /> : null}
      <View style={{ position: 'absolute', left: 4, bottom: 4, flexDirection: 'row', gap: 4 }}>
        {p.off ? <Badge>🚫 exclue</Badge> : null}
        {p.marks.length ? <Badge>✏️ {p.marks.length}</Badge> : null}
      </View>
    </Pressable>
  );
}
const Badge = ({ children }) => <View style={{ backgroundColor: 'rgba(0,0,0,0.65)', borderRadius: rad(8), paddingHorizontal: 6, paddingVertical: 2 }}><Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>{children}</Text></View>;

export function PhotosScreen({ id }) {
  const { C, setModal } = useApp();
  const ch = S.chs[id];
  const { width } = useWindowDimensions();
  const [edit, setEdit] = useState(null);
  const [, setT] = useState(0);
  if (!ch) return null;
  const P = photosOf(ch);
  const size = Math.floor((Math.min(width, 640) - 28 - 32 - 16) / 3);
  const used = P.filter((p) => !p.off).length;
  const { addJob, jobFor } = require('./jobs');
  const { PhotoPicker } = require('./forms');
  const regen = (all) => {
    if (!S.settings.apiKey) return toast("Ajoute d'abord une clé IA dans ⚙️ Réglages.", 'bad');
    if (!used) return toast('Aucune photo à envoyer.', 'info');
    if (jobFor(ch.id)) return toast("L'IA travaille déjà sur ce chapitre.", 'info');
    const go = () => { addJob({ kind: all ? 'redo' : 'notes', chId: ch.id, fromPhotos: true }); toast(all ? '♻️ Le chapitre est refait en arrière-plan' : '➕ Nouvelles questions en préparation'); };
    if (all) ask('Tout refaire ?', "Le cours et toutes les questions seront recréés à partir de ces photos. Ta progression sur ce chapitre repartira de zéro.", [{ text: 'Annuler', style: 'cancel' }, { text: 'Tout refaire', style: 'destructive', onPress: go }]);
    else go();
  };
  return (
    <View>
      <Card>
        <H2>🖼️ Photos du cours ({P.length})</H2>
        <Txt muted style={{ fontSize: 13 }}>Touche une photo pour la voir en grand, masquer ce que l'IA doit ignorer, surligner l'essentiel, ajouter une remarque, la rogner ou la tourner.</Txt>
        {!canBurn() && P.length > 0 && <Txt muted style={{ fontSize: 12, marginTop: 6 }}>ℹ️ Installe la dernière version de l'appli (APK) pour que les zones masquées soient effacées des photos. En attendant, l'IA reçoit la consigne de les ignorer.</Txt>}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
          {P.map((p) => <Thumb key={p.id} p={p} size={size} onPress={() => setEdit(p.id)} />)}
        </View>
        {!P.length && <Txt muted style={{ marginTop: 8 }}>Aucune photo pour ce chapitre. Les photos sont désormais gardées avec chaque nouveau cours ; tu peux aussi en ajouter ici.</Txt>}
        <Btn kind="sec" small label="＋ Ajouter des photos" style={{ marginTop: 12, alignSelf: 'flex-start' }} onPress={() => setModal(<AddPhotos ch={ch} onDone={() => setT((x) => x + 1)} PhotoPicker={PhotoPicker} />)} />
      </Card>
      {P.length > 0 && (
        <Card>
          <H2>✨ Utiliser ces photos</H2>
          <Txt muted style={{ fontSize: 13 }}>{used} photo{used > 1 ? 's' : ''} envoyée{used > 1 ? 's' : ''} à l'IA, avec tes masques et tes annotations.</Txt>
          <Btn label="➕ Compléter le chapitre" style={{ marginTop: 10 }} onPress={() => regen(false)} />
          <Txt muted style={{ fontSize: 12, marginTop: 4 }}>Ajoute ce qui manque, sans toucher à ce que tu as déjà.</Txt>
          <Btn kind="sec" label="♻️ Tout refaire avec ces photos" style={{ marginTop: 10 }} onPress={() => regen(true)} />
          <Txt muted style={{ fontSize: 12, marginTop: 4 }}>Recrée le cours et toutes les questions (progression remise à zéro).</Txt>
        </Card>
      )}
      {edit && <PhotoEditor ch={ch} pid={edit} onClose={() => { setEdit(null); setT((x) => x + 1); }} />}
    </View>
  );
}
function AddPhotos({ ch, onDone, PhotoPicker }) {
  const { setModal, runAI } = useApp();
  const [uris, setUris] = useState([]);
  const save = async () => {
    await runAI('Préparation des photos', async () => { for (const u of uris) await addPhotoB64(ch, await prepareImage(u), 'manuel'); }, 'Sur ton téléphone, sans internet');
    setModal(null); onDone(); toast('🖼️ Photos ajoutées');
  };
  return (
    <View>
      <H2>＋ Ajouter des photos</H2>
      <PhotoPicker uris={uris} setUris={setUris} />
      <Row style={{ marginTop: 14 }}><Btn label="Ajouter" disabled={!uris.length} onPress={save} /><Btn kind="ghost" label="Annuler" onPress={() => setModal(null)} /></Row>
    </View>
  );
}

/* ---------- Éditeur ---------- */
const TOOLS = [['mask', '⬛ Masquer'], ['hl', '🟨 Surligner'], ['txt', '🔤 Texte'], ['crop', '✂️ Rogner']];
function PhotoEditor({ ch, pid, onClose }) {
  const { C } = useApp();
  const p = photosOf(ch).find((x) => x.id === pid);
  const { width, height } = useWindowDimensions();
  const [uri, setUri] = useState(null);
  const [nat, setNat] = useState(p && p.w ? { w: p.w, h: p.h } : null);
  const [tool, setTool] = useState(null);
  const [marks, setMarks] = useState(p ? p.marks.slice() : []);
  const [draft, setDraft] = useState(null); // rectangle en cours
  const [crop, setCrop] = useState(null);
  const [txtAt, setTxtAt] = useState(null);
  const [txt, setTxt] = useState('');
  const [busy, setBusy] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [, tick] = useState(0);
  const kb = useKeyboard();
  const shotRef = useRef(null);
  const st = useRef({});
  st.current.tool = tool; st.current.marks = marks;
  const load = async () => {
    const u = await photoUri(pid);
    setUri(u);
    if (u) Image.getSize(u, (w, h) => { setNat({ w, h }); if (p) { p.w = w; p.h = h; } }, () => {});
  };
  useEffect(() => { load(); }, [pid]);
  const W = Math.min(width, 640) * zoom - (zoom > 1 ? 0 : 24);
  const H = nat ? W * (nat.h / nat.w) : W * 1.3;
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => !!st.current.tool,
    onMoveShouldSetPanResponder: () => !!st.current.tool,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => { const { locationX: x, locationY: y } = e.nativeEvent; st.current.start = { x, y }; st.current.dims = { W: st.current.W, H: st.current.H }; setDraft({ x, y, w: 0, h: 0 }); },
    onPanResponderMove: (e, g) => { const s = st.current.start; if (!s) return; setDraft({ x: Math.min(s.x, s.x + g.dx), y: Math.min(s.y, s.y + g.dy), w: Math.abs(g.dx), h: Math.abs(g.dy) }); },
    onPanResponderRelease: (e, g) => {
      const s = st.current.start; const { W: w0, H: h0 } = st.current.dims || {};
      setDraft(null); st.current.start = null;
      if (!s || !w0) return;
      const r = { x: Math.max(0, Math.min(s.x, s.x + g.dx) / w0), y: Math.max(0, Math.min(s.y, s.y + g.dy) / h0), w: Math.abs(g.dx) / w0, h: Math.abs(g.dy) / h0 };
      r.w = Math.min(r.w, 1 - r.x); r.h = Math.min(r.h, 1 - r.y);
      const t = st.current.tool;
      if (t === 'txt') { setTxtAt({ x: r.x, y: r.y }); return; }
      if (r.w < 0.02 || r.h < 0.01) return;
      if (t === 'crop') setCrop(r);
      else setMarks((m) => [...m, { k: t, ...r }]);
    },
  })).current;
  st.current.W = W; st.current.H = H;
  if (!p) return null;
  const save = async () => {
    setBusy(true); setTool(null);
    try {
      p.marks = marks;
      await new Promise((r) => setTimeout(r, 80)); // laisse l'écran se redessiner sans les outils
      await burn(p, shotRef, nat && nat.w);
      bump(); commit(); toast(marks.length ? (p.ai ? '✅ Enregistré : l\'IA recevra la photo modifiée' : '✅ Enregistré') : '✅ Enregistré');
      onClose();
    } catch (e) { toast('Erreur : ' + e.message, 'bad'); } finally { setBusy(false); }
  };
  const doCrop = async () => {
    if (!crop || !nat) return;
    setBusy(true);
    try {
      await replaceBase(p, [{ crop: { originX: Math.round(crop.x * nat.w), originY: Math.round(crop.y * nat.h), width: Math.round(crop.w * nat.w), height: Math.round(crop.h * nat.h) } }]);
      setCrop(null); setMarks([]); setTool(null); setNat(null); await load(); toast('✂️ Rognée');
    } catch (e) { toast('Rognage impossible : ' + e.message, 'bad'); } finally { setBusy(false); }
  };
  const rotate = async () => {
    setBusy(true);
    try { await replaceBase(p, [{ rotate: 90 }]); setMarks([]); setNat(null); await load(); } catch (e) { toast('Rotation impossible : ' + e.message, 'bad'); } finally { setBusy(false); }
  };
  const reset = () => ask("Revenir à l'original ?", 'Rognage, rotation, masques et annotations seront effacés.', [{ text: 'Annuler', style: 'cancel' }, { text: 'Revenir', style: 'destructive', onPress: async () => {
    const b = await photoB64(pid, 'o'); if (!b) return;
    await writeB64(pid, '', b); await delFile(pid, 'ai'); p.marks = []; p.ai = false; setMarks([]); setNat(null); bump(); commit(); await load();
  } }]);
  const del = () => ask('Supprimer cette photo ?', 'Elle ne sera plus gardée avec le chapitre.', [{ text: 'Annuler', style: 'cancel' }, { text: 'Supprimer', style: 'destructive', onPress: async () => { await deletePhoto(ch, pid); onClose(); } }]);
  const MarkView = ({ m, i }) => {
    const s = { position: 'absolute', left: m.x * W, top: m.y * H };
    if (m.k === 'txt') return <View pointerEvents="none" style={[s, { backgroundColor: '#fff3a0', borderWidth: 1.5, borderColor: '#c00', borderRadius: rad(4), paddingHorizontal: 5, paddingVertical: 2, maxWidth: W - m.x * W }]}><Text style={{ color: '#c00', fontWeight: '800', fontSize: Math.max(11, W / 30) }}>{m.t}</Text></View>;
    return <View pointerEvents="none" style={[s, { width: m.w * W, height: m.h * H, backgroundColor: m.k === 'mask' ? '#000' : 'rgba(255,214,0,0.38)', borderWidth: m.k === 'hl' ? 1.5 : 0, borderColor: '#e0a800' }]} />;
  };
  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: '#111', paddingTop: Platform.OS === 'ios' ? 50 : 10, paddingBottom: kb }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingBottom: 8 }}>
          <Pressable onPress={onClose} hitSlop={10}><Text style={{ color: '#fff', fontSize: 16, fontWeight: '700' }}>✕ Fermer</Text></Pressable>
          <View style={{ flex: 1 }} />
          <Pressable onPress={() => setZoom(zoom === 1 ? 2 : 1)} hitSlop={8}><Text style={{ color: '#fff', fontSize: 15, fontWeight: '700' }}>{zoom === 1 ? '🔍 Zoom' : '🔍 Normal'}</Text></Pressable>
          <Pressable onPress={save} disabled={busy} hitSlop={8} style={{ backgroundColor: '#4f46e5', borderRadius: rad(10), paddingHorizontal: 12, paddingVertical: 7 }}><Text style={{ color: '#fff', fontWeight: '800' }}>{busy ? '…' : 'Enregistrer'}</Text></Pressable>
        </View>
        <ScrollView style={{ flex: 1 }} scrollEnabled={!tool} contentContainerStyle={{ alignItems: zoom > 1 ? 'flex-start' : 'center', padding: zoom > 1 ? 0 : 12 }}>
          <ScrollView horizontal scrollEnabled={!tool && zoom > 1} contentContainerStyle={{ width: W }}>
            <View {...pan.panHandlers} style={{ width: W, height: H }}>
              <View ref={shotRef} collapsable={false} style={{ width: W, height: H, backgroundColor: '#fff' }}>
                {uri ? <Image source={{ uri }} style={{ width: W, height: H }} resizeMode="contain" /> : null}
                {marks.map((m, i) => <MarkView key={i} m={m} i={i} />)}
              </View>
              {crop && <View pointerEvents="none" style={{ position: 'absolute', left: crop.x * W, top: crop.y * H, width: crop.w * W, height: crop.h * H, borderWidth: 2, borderColor: '#22d3ee', borderStyle: 'dashed' }} />}
              {draft && <View pointerEvents="none" style={{ position: 'absolute', left: draft.x, top: draft.y, width: draft.w, height: draft.h, borderWidth: 2, borderColor: tool === 'crop' ? '#22d3ee' : tool === 'mask' ? '#f43f5e' : '#facc15', backgroundColor: tool === 'mask' ? 'rgba(0,0,0,0.5)' : tool === 'hl' ? 'rgba(255,214,0,0.3)' : 'transparent' }} />}
            </View>
          </ScrollView>
        </ScrollView>
        {txtAt && (
          <View style={{ flexDirection: 'row', gap: 8, padding: 10, backgroundColor: '#222' }}>
            <Input autoFocus style={{ flex: 1, backgroundColor: '#fff' }} value={txt} onChangeText={setTxt} placeholder="Ex. : à savoir par cœur, hors programme…" />
            <Btn small label="Ajouter" onPress={() => { if (txt.trim()) setMarks([...marks, { k: 'txt', x: txtAt.x, y: txtAt.y, w: 0, h: 0, t: txt.trim().slice(0, 60) }]); setTxt(''); setTxtAt(null); }} />
          </View>
        )}
        <View style={{ backgroundColor: '#1b1b1f', paddingHorizontal: 10, paddingTop: 10, paddingBottom: Platform.OS === 'ios' ? 30 : 12 }}>
          <Text style={{ color: '#aaa', fontSize: 12, marginBottom: 8, textAlign: 'center' }}>
            {tool === 'mask' ? "Trace un rectangle sur ce que l'IA doit ignorer (exercices, documents, parties hors programme)." : tool === 'hl' ? "Trace un rectangle sur ce qui est important : l'IA insistera dessus." : tool === 'txt' ? "Touche l'endroit où écrire une remarque pour l'IA." : tool === 'crop' ? 'Trace la zone à garder, puis « Appliquer ».' : 'Choisis un outil. Glisse pour faire défiler.'}
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
            {TOOLS.map(([k, l]) => (
              <Pressable key={k} onPress={() => { setTool(tool === k ? null : k); setCrop(null); }} style={{ paddingHorizontal: 12, paddingVertical: 9, borderRadius: rad(12), backgroundColor: tool === k ? '#4f46e5' : '#2c2c33' }}>
                <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>{l}</Text>
              </Pressable>
            ))}
            {crop && <Pressable onPress={doCrop} style={{ paddingHorizontal: 12, paddingVertical: 9, borderRadius: rad(12), backgroundColor: '#0891b2' }}><Text style={{ color: '#fff', fontWeight: '800', fontSize: 13 }}>✔ Appliquer</Text></Pressable>}
            <Pressable onPress={rotate} style={{ paddingHorizontal: 12, paddingVertical: 9, borderRadius: rad(12), backgroundColor: '#2c2c33' }}><Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>↻ Pivoter</Text></Pressable>
            <Pressable onPress={() => setMarks(marks.slice(0, -1))} disabled={!marks.length} style={{ paddingHorizontal: 12, paddingVertical: 9, borderRadius: rad(12), backgroundColor: '#2c2c33', opacity: marks.length ? 1 : 0.4 }}><Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>↩️ Annuler</Text></Pressable>
            <Pressable onPress={() => { p.off = !p.off; commit(); toast(p.off ? "🚫 Cette photo ne sera plus envoyée à l'IA" : "✅ Cette photo sera envoyée à l'IA"); tick((x) => x + 1); }} style={{ paddingHorizontal: 12, paddingVertical: 9, borderRadius: rad(12), backgroundColor: p.off ? '#b45309' : '#2c2c33' }}><Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>{p.off ? '🚫 Exclue' : '🤖 Envoyée'}</Text></Pressable>
            <Pressable onPress={reset} style={{ paddingHorizontal: 12, paddingVertical: 9, borderRadius: rad(12), backgroundColor: '#2c2c33' }}><Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>⟲ Original</Text></Pressable>
            <Pressable onPress={del} style={{ paddingHorizontal: 12, paddingVertical: 9, borderRadius: rad(12), backgroundColor: '#7f1d1d' }}><Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>🗑️</Text></Pressable>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
