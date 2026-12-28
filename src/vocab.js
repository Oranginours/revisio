// 📒 Listes de vocabulaire : TA liste, recopiée exactement (tapée ou en photo), sans mots inventés par l'IA.
// Entraînement : flashcards dans les deux sens, écrire le mot (tolère les petites fautes), QCM fabriqué avec ta liste.
import { rad } from './look';
import React, { useMemo, useState } from 'react';
import { View, Text, Pressable, Switch } from 'react-native';
import { useApp, Card, H2, Txt, Rich, Btn, Row, Input, Label, Err, Opt, Fb, Progress, toast, ask } from './ui';
import { S, commit, matOf } from './store';
import { gemini, prepareImage } from './ai';
import { parseVocabText, promptVocabPhoto, checkTyped, LANGS, guessLang, norm, shuffle, grade, uid, removeAt, startBatch, stripTags } from './logic';
import { PhotoPicker } from './forms';
import { EditItem } from './quality';

export const voc = (ch) => (ch.voc = ch.voc || { lang: guessLang(matOf(ch).nom), locked: false, dir: 'mix' });
export const liveVocab = (ch) => ch.pack.vocab.map((_, i) => i).filter((i) => !(ch.skip || {})['v' + i]);
const plain = (t) => stripTags(t);
// Sens de la question : 'mot' (mot → sens), 'sens' (sens → mot), 'mix'
export const pickDir = (ch) => { const d = voc(ch).dir || 'mix'; return d === 'mix' ? (Math.random() < 0.5 ? 'mot' : 'sens') : d; };

function LangChips({ value, onPick }) {
  const { C } = useApp();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {Object.entries(LANGS).map(([k, l]) => (
        <Pressable key={k} onPress={() => onPick(k)} style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: rad(999), borderWidth: 1.5, borderColor: value === k ? C.pri : C.line, backgroundColor: value === k ? C.priSoft : 'transparent' }}>
          <Text style={{ color: C.ink, fontWeight: value === k ? '800' : '600', fontSize: 13 }}>{l}</Text>
        </Pressable>
      ))}
    </View>
  );
}
export function DirSeg({ ch, onChange }) {
  const { C } = useApp();
  const v = voc(ch);
  const L = v.lang ? (LANGS[v.lang] || '').replace(/^\S+ /, '') : '';
  const opts = [['mot', L ? `${L} → français` : 'Mot → définition'], ['sens', L ? `Français → ${L.toLowerCase()}` : 'Définition → mot'], ['mix', '🔀 Mélange']];
  return (
    <View style={{ flexDirection: 'row', backgroundColor: C.bg, borderRadius: rad(14), padding: 4, gap: 4, marginBottom: 10 }}>
      {opts.map(([k, l]) => (
        <Pressable key={k} onPress={() => { v.dir = k; commit(); if (onChange) onChange(k); }} style={{ flex: 1, paddingVertical: 8, borderRadius: rad(11), alignItems: 'center', backgroundColor: (v.dir || 'mix') === k ? C.card : 'transparent' }}>
          <Text style={{ color: (v.dir || 'mix') === k ? C.ink : C.muted, fontWeight: (v.dir || 'mix') === k ? '800' : '600', fontSize: 12, textAlign: 'center' }}>{l}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/* ---------- Ajouter ma liste ---------- */
export function VocabAdd({ ch }) {
  const { C, setModal, runAI } = useApp();
  const v = voc(ch);
  const [lang, setLang] = useState(v.lang || '');
  const [mode, setMode] = useState('texte');
  const [txt, setTxt] = useState('');
  const [uris, setUris] = useState([]);
  const [list, setList] = useState(null); // aperçu à vérifier avant d'ajouter
  const [locked, setLocked] = useState(v.locked !== false || !ch.pack.vocab.length);
  const [err, setErr] = useState('');
  const known = new Set(ch.pack.vocab.map((x) => norm(x.terme)));
  const readText = () => {
    const l = parseVocabText(txt);
    if (!l.length) return setErr('Écris au moins un mot.');
    setList(l); setErr('');
  };
  const readPhoto = async () => {
    if (!uris.length) return setErr('Ajoute une photo de ta liste.');
    if (!S.settings.apiKey) return setErr("Ajoute d'abord une clé IA dans ⚙️ Réglages (ou tape ta liste).");
    try {
      const r = await runAI('Lecture de ta liste', async () => {
        const images = [];
        for (const u of uris) images.push(await prepareImage(u));
        return gemini({ apiKey: S.settings.apiKey, model: S.settings.model, prompt: promptVocabPhoto(lang, images.length), images });
      }, "L'IA recopie ta liste, sans rien ajouter");
      const l = (Array.isArray(r && r.mots) ? r.mots : []).filter((m) => m && m.terme).map((m) => ({ terme: String(m.terme).trim(), def: String(m.def || '').trim(), bad: !m.def || m.doute === true }));
      if (!l.length) return setErr("L'IA n'a trouvé aucun mot. Essaie une photo plus nette, ou tape la liste.");
      setList(l); setErr('');
    } catch (e) { setErr(e.message); }
  };
  const upd = (i, k, val) => { const n = list.slice(); n[i] = { ...n[i], [k]: val, bad: false }; setList(n); };
  const ok = (list || []).filter((m) => m.terme.trim() && m.def.trim());
  const fresh = ok.filter((m) => !known.has(norm(m.terme)));
  const add = () => {
    if (!fresh.length) return setErr(ok.length ? 'Tous ces mots sont déjà dans tes fiches.' : 'Complète au moins un mot et sa traduction.');
    const b = 'm' + uid();
    startBatch(ch, b, 'Ma liste de vocabulaire');
    ch.pack.vocab = [...ch.pack.vocab, ...fresh.map((m) => ({ terme: m.terme.trim(), def: m.def.trim(), me: true, b }))];
    v.lang = lang; v.locked = locked;
    commit(); setModal(null);
    toast(`📒 ${fresh.length} mot${fresh.length > 1 ? 's' : ''} ajouté${fresh.length > 1 ? 's' : ''}`);
  };

  if (list) return (
    <View>
      <H2>📒 Vérifie ta liste</H2>
      <Txt muted>Corrige si besoin : c'est exactement ce que tu vas apprendre. Les lignes en orange sont à compléter ou à vérifier.</Txt>
      <View style={{ marginTop: 8 }}>
        {list.map((m, i) => {
          const dup = known.has(norm(m.terme));
          return (
            <View key={i} style={{ flexDirection: 'row', gap: 6, alignItems: 'center', paddingVertical: 4, opacity: dup ? 0.45 : 1 }}>
              <Input style={{ flex: 1, paddingVertical: 7, fontSize: 14, borderColor: m.bad || !m.terme.trim() ? C.warn : C.line }} value={m.terme} onChangeText={(t) => upd(i, 'terme', t)} placeholder="mot" autoCapitalize="none" />
              <Input style={{ flex: 1, paddingVertical: 7, fontSize: 14, borderColor: m.bad || !m.def.trim() ? C.warn : C.line }} value={m.def} onChangeText={(t) => upd(i, 'def', t)} placeholder={lang ? 'traduction' : 'définition'} />
              <Pressable hitSlop={8} onPress={() => setList(list.filter((_, j) => j !== i))}><Text style={{ color: C.muted, fontSize: 16 }}>✕</Text></Pressable>
            </View>
          );
        })}
      </View>
      <Btn small kind="ghost" label="＋ Une ligne" style={{ alignSelf: 'flex-start' }} onPress={() => setList([...list, { terme: '', def: '' }])} />
      <Txt muted style={{ fontSize: 12, marginTop: 6 }}>{fresh.length} mot{fresh.length > 1 ? 's' : ''} à ajouter{ok.length - fresh.length > 0 ? ` · ${ok.length - fresh.length} déjà dans tes fiches (grisés)` : ''}</Txt>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 }}>
        <View style={{ flex: 1 }}><Txt bold>🔒 Seulement ma liste</Txt><Txt muted style={{ fontSize: 12 }}>L'IA n'ajoutera plus jamais de mots de vocabulaire à ce chapitre.</Txt></View>
        <Switch value={locked} onValueChange={setLocked} />
      </View>
      <Err>{err}</Err>
      <Row style={{ marginTop: 14 }}><Btn label={`✅ Ajouter ${fresh.length} mot${fresh.length > 1 ? 's' : ''}`} onPress={add} /><Btn kind="ghost" label="← Retour" onPress={() => setList(null)} /></Row>
    </View>
  );
  return (
    <View>
      <H2>📒 Ma liste de vocabulaire</H2>
      <Txt muted>Tu apprends EXACTEMENT ta liste, rien d'autre. Aucun mot inventé.</Txt>
      <Label>Langue</Label>
      <LangChips value={lang} onPick={setLang} />
      <Label>Comment ?</Label>
      <Row>
        <Btn small kind={mode === 'texte' ? 'pri' : 'sec'} label="⌨️ Je la tape" onPress={() => setMode('texte')} />
        <Btn small kind={mode === 'photo' ? 'pri' : 'sec'} label="📷 En photo" onPress={() => setMode('photo')} />
      </Row>
      {mode === 'texte' ? <>
        <Label>Un mot par ligne</Label>
        <Input multiline style={{ minHeight: 170 }} value={txt} onChangeText={(t) => { setTxt(t); setErr(''); }} autoCapitalize="none" autoCorrect={false}
          placeholder={lang === 'en' ? 'to run = courir\nthe weather = la météo\nhowever : cependant' : lang === 'es' ? 'el perro = le chien\ncorrer = courir' : 'Démocratie = régime où le peuple…\nCitoyen : personne qui…'} />
        <Txt muted style={{ fontSize: 12, marginTop: 4 }}>Sépare le mot et sa traduction par « = », « : », « - » ou une tabulation. Tu peux aussi coller une liste copiée.</Txt>
        <Err>{err}</Err>
        <Btn label="Suivant ➜" style={{ marginTop: 12 }} onPress={readText} />
      </> : <>
        <PhotoPicker uris={uris} setUris={(u) => { setUris(u); setErr(''); }} />
        <Txt muted style={{ fontSize: 12, marginTop: 6 }}>L'IA recopie seulement ce qui est écrit, puis tu vérifies tout avant d'ajouter.</Txt>
        <Err>{err}</Err>
        <Btn label="📷 Lire ma liste" style={{ marginTop: 12 }} onPress={readPhoto} />
      </>}
    </View>
  );
}

/* ---------- Gérer ma liste ---------- */
export function VocabList({ ch }) {
  const { C, setModal } = useApp();
  const [, setT] = useState(0);
  const [q, setQ] = useState('');
  const v = voc(ch);
  const V = ch.pack.vocab;
  const sk = ch.skip || {};
  const shown = V.map((x, i) => ({ x, i })).filter((o) => !q.trim() || norm(o.x.terme + ' ' + o.x.def).includes(norm(q)));
  return (
    <View>
      <H2>📝 Mes mots ({V.length})</H2>
      <Row style={{ marginBottom: 8 }}>
        <Btn small label="＋ Ajouter des mots" onPress={() => setModal(<VocabAdd ch={ch} />)} />
      </Row>
      <Label>Langue</Label>
      <LangChips value={v.lang || ''} onPick={(k) => { v.lang = k; commit(); setT((x) => x + 1); }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 }}>
        <View style={{ flex: 1 }}><Txt bold>🔒 Seulement ma liste</Txt><Txt muted style={{ fontSize: 12 }}>L'IA n'ajoute pas de mots à ce chapitre.</Txt></View>
        <Switch value={!!v.locked} onValueChange={(b) => { v.locked = b; commit(); setT((x) => x + 1); }} />
      </View>
      {v.lang ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 }}>
        <View style={{ flex: 1 }}><Txt bold>✍️ Accents obligatoires</Txt><Txt muted style={{ fontSize: 12 }}>Quand tu écris un mot, un accent oublié compte comme une faute.</Txt></View>
        <Switch value={!!v.accents} onValueChange={(b) => { v.accents = b; commit(); setT((x) => x + 1); }} />
      </View> : null}
      {V.length > 8 && <Input style={{ marginTop: 12 }} value={q} onChangeText={setQ} placeholder="🔎 Chercher un mot" autoCapitalize="none" />}
      <View style={{ marginTop: 10 }}>
        {shown.map(({ x, i }) => (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, borderTopWidth: 1, borderColor: C.line, opacity: sk['v' + i] ? 0.4 : 1 }}>
            <Rich style={{ flex: 1, fontSize: 14, lineHeight: 20, textDecorationLine: sk['v' + i] ? 'line-through' : 'none' }}>{`<b>${x.terme}</b> : ${x.def}`}</Rich>
            {x.me ? null : <Text style={{ fontSize: 11, color: C.muted }}>🤖</Text>}
            <Pressable hitSlop={8} onPress={() => setModal(<EditItem ch={ch} id={'v' + i} onDone={() => setModal(<VocabList ch={ch} />)} />)}><Text style={{ fontSize: 15 }}>✏️</Text></Pressable>
            <Pressable hitSlop={8} onPress={() => ask('Supprimer ce mot ?', plain(x.terme), [{ text: 'Annuler', style: 'cancel' }, { text: 'Supprimer', style: 'destructive', onPress: () => { removeAt(ch, 'vocab', i); commit(); setT((k) => k + 1); } }])}><Text style={{ color: C.muted, fontSize: 16 }}>✕</Text></Pressable>
          </View>
        ))}
      </View>
      {V.some((x) => !x.me) && <Btn small kind="ghost" label="🤖 Supprimer tous les mots ajoutés par l'IA" style={{ marginTop: 10, alignSelf: 'flex-start' }}
        onPress={() => ask("Supprimer les mots de l'IA ?", 'Seuls les mots que tu as ajoutés ou corrigés toi-même sont gardés.', [{ text: 'Annuler', style: 'cancel' }, { text: 'Supprimer', style: 'destructive', onPress: () => {
          let n = 0; for (let i = ch.pack.vocab.length - 1; i >= 0; i--) if (!ch.pack.vocab[i].me) { removeAt(ch, 'vocab', i); n++; }
          v.locked = true; commit(); setT((k) => k + 1); toast(`🗑️ ${n} mot${n > 1 ? 's' : ''} supprimé${n > 1 ? 's' : ''}, liste verrouillée 🔒`);
        } }])} />}
      <Txt muted style={{ fontSize: 11, marginTop: 6 }}>🤖 = mot ajouté par l'IA (pas par toi).</Txt>
    </View>
  );
}

/* ---------- ✍️ Écrire le mot ---------- */
export function VocWrite({ ch }) {
  const { C } = useApp();
  const V = ch.pack.vocab;
  const make = () => shuffle(liveVocab(ch)).slice(0, 10).map((i) => ({ i, dir: pickDir(ch) }));
  const [list, setList] = useState(make);
  const [k, setK] = useState(0);
  const [ans, setAns] = useState('');
  const [res, setRes] = useState(null);
  const [sc, setSc] = useState(0);
  if (!list.length) return null;
  const restart = () => { setList(make()); setK(0); setSc(0); setRes(null); setAns(''); };
  if (k >= list.length) return (
    <Card style={{ alignItems: 'center' }}>
      <H2>✍️ Écris le mot</H2>
      <Text style={{ fontSize: 28, fontWeight: '800', color: C.ink }}>{sc} / {list.length}</Text>
      <Btn label="Nouvelle série" style={{ marginTop: 10 }} onPress={restart} />
    </Card>
  );
  const { i, dir } = list[k];
  const x = V[i];
  if (!x) return null;
  const ask_ = dir === 'mot' ? x.terme : x.def;
  const exp = dir === 'mot' ? x.def : x.terme;
  const lang = voc(ch).lang;
  const check = () => {
    if (!ans.trim()) return;
    const r = checkTyped(ans, exp, dir === 'sens' && lang && voc(ch).accents);
    const good = r === 'ok' || r === 'accent' || (r === 'presque' && !(dir === 'sens' && lang));
    setRes({ r, good });
    grade(ch, 'v' + i, good); commit();
    if (good) setSc((s) => s + 1);
  };
  const next = () => { setK(k + 1); setAns(''); setRes(null); };
  const msg = !res ? '' : res.r === 'ok' ? '🎉 Exact !' : res.r === 'accent' ? '✅ Juste, mais attention aux accents' : res.r === 'presque' ? (res.good ? '✅ Presque parfait (petite faute)' : '🟠 Presque ! Attention à l\'orthographe') : '💡 Ce n\'était pas ça';
  return (
    <Card>
      <H2>✍️ Écris le mot</H2>
      <Progress value={(k / list.length) * 100} />
      <Txt muted>{k + 1} / {list.length} · score {sc}</Txt>
      <Txt muted style={{ marginTop: 10, fontSize: 13 }}>{dir === 'mot' ? (lang ? 'Traduis en français :' : 'Que veut dire :') : (lang ? `Écris en ${(LANGS[lang] || '').replace(/^\S+ /, '').toLowerCase() || 'langue'} :` : 'Quel est le mot ?')}</Txt>
      <Rich style={{ fontWeight: '800', fontSize: 20, lineHeight: 27, marginVertical: 8 }}>{ask_}</Rich>
      <Input value={ans} onChangeText={setAns} editable={!res} autoCapitalize="none" autoCorrect={false} placeholder="Ta réponse" onSubmitEditing={res ? next : check} />
      {!res ? <Btn label="Vérifier" style={{ marginTop: 10 }} disabled={!ans.trim()} onPress={check} /> : (
        <View>
          <Fb ok={res.good}>
            <Text style={{ fontSize: 16, fontWeight: '800', color: res.good ? C.ok : C.bad, marginBottom: 4 }}>{msg}</Text>
            <Rich>{`Réponse : <b>${exp}</b>`}</Rich>
          </Fb>
          <Row style={{ marginTop: 10 }}>
            {!res.good && <Btn kind="ghost" small label="🙋 J'avais bon (synonyme)" onPress={() => { grade(ch, 'v' + i, true); commit(); setSc((s) => s + 1); setRes({ ...res, good: true, r: 'ok' }); }} />}
            <Btn label="Suivant ➜" onPress={next} />
          </Row>
        </View>
      )}
    </Card>
  );
}

/* ---------- 🎯 QCM fabriqué avec ta liste (aucune IA, donc rien d'inventé) ---------- */
export function VocQuiz({ ch }) {
  const { C } = useApp();
  const V = ch.pack.vocab;
  const ids = liveVocab(ch);
  const make = () => shuffle(ids).slice(0, 10).map((i) => {
    const dir = pickDir(ch);
    const val = (j) => (dir === 'mot' ? V[j].def : V[j].terme);
    const others = shuffle(ids.filter((j) => j !== i && norm(val(j)) !== norm(val(i)))).slice(0, 3);
    return { i, dir, opts: shuffle([i, ...others]) };
  });
  const [list, setList] = useState(make);
  const [k, setK] = useState(0);
  const [pick, setPick] = useState(null);
  const [sc, setSc] = useState(0);
  if (ids.length < 4) return null;
  if (k >= list.length) return (
    <Card style={{ alignItems: 'center' }}>
      <H2>🎯 QCM de ma liste</H2>
      <Text style={{ fontSize: 28, fontWeight: '800', color: C.ink }}>{sc} / {list.length}</Text>
      <Btn label="Nouvelle série" style={{ marginTop: 10 }} onPress={() => { setList(make()); setK(0); setSc(0); setPick(null); }} />
    </Card>
  );
  const q = list[k]; const x = V[q.i];
  if (!x) return null;
  const val = (j) => (q.dir === 'mot' ? V[j].def : V[j].terme);
  const choose = (j) => { if (pick !== null) return; setPick(j); const ok = j === q.i; grade(ch, 'v' + q.i, ok); commit(); if (ok) setSc((s) => s + 1); };
  return (
    <Card>
      <H2>🎯 QCM de ma liste</H2>
      <Progress value={(k / list.length) * 100} />
      <Txt muted>{k + 1} / {list.length} · score {sc}</Txt>
      <Rich style={{ fontWeight: '800', fontSize: 19, lineHeight: 26, marginVertical: 10 }}>{q.dir === 'mot' ? x.terme : x.def}</Rich>
      {q.opts.map((j, n) => <Opt key={j} letter={'ABCD'[n]} label={val(j)} onPress={() => choose(j)} state={pick === null ? null : j === q.i ? 'good' : j === pick ? 'wrong' : null} />)}
      {pick !== null && <Btn label="Suivant ➜" style={{ marginTop: 10 }} onPress={() => { setK(k + 1); setPick(null); }} />}
    </Card>
  );
}
