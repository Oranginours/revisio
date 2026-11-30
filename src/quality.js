// 🛡️ Pour que l'IA ne fasse pas n'importe quoi : corriger, signaler, trier, annuler, restaurer.
import React, { useState } from 'react';
import { View, Text, Pressable, Switch } from 'react-native';
import { useApp, Card, H2, Txt, Rich, Btn, Row, Input, Label, Err, ask, toast } from './ui';
import { S, commit } from './store';
import { removeAt, lastBatch, undoBatch, batchItems, restoreRejected, stripTags, items } from './logic';

const KIND = { v: 'vocab', q: 'qcm', f: 'vf' };
const plain = (t) => stripTags(t);

// Retrouve l'identifiant (v3, q12…) d'un élément affiché
export function idOf(it) {
  if (it.id) return it.id;
  const ch = it.ch; if (!ch) return '';
  const i = (ch.pack[KIND[it.t]] || []).indexOf(it.x);
  return i >= 0 ? it.t + i : '';
}
// 🚩 Signaler : l'élément est retiré des révisions, et l'IA évitera ce genre d'erreur ensuite
export function report(ch, id) {
  ch.skip = ch.skip || {}; ch.why = ch.why || {};
  ch.skip[id] = true; ch.why[id] = 'faux';
  commit();
}

/* ---------- ✏️ Corriger soi-même ---------- */
export function EditItem({ ch, id, onDone }) {
  const { C, setModal } = useApp();
  const kind = KIND[id[0]], idx = +id.slice(1);
  const x = ch.pack[kind][idx];
  const [a, setA] = useState(kind === 'vocab' ? x.terme : kind === 'qcm' ? x.q : x.a);
  const [b, setB] = useState(kind === 'vocab' ? x.def : x.expl || '');
  const [choix, setChoix] = useState(kind === 'qcm' ? x.choix.slice() : []);
  const [bonne, setBonne] = useState(kind === 'qcm' ? x.bonne : 0);
  const [vrai, setVrai] = useState(kind === 'vf' ? x.vrai : true);
  const [err, setErr] = useState('');
  const close = () => { setModal(null); if (onDone) onDone(); };
  const save = () => {
    if (!a.trim()) return setErr('Ce champ ne peut pas être vide.');
    if (kind === 'vocab') {
      if (!b.trim()) return setErr('Écris la définition ou la traduction.');
      x.terme = a.trim(); x.def = b.trim();
    } else if (kind === 'qcm') {
      const c = choix.map((t) => t.trim());
      if (c.filter(Boolean).length < 2 || !c[bonne]) return setErr('Il faut au moins 2 réponses, dont la bonne.');
      const keepI = c.map((t, i) => (t ? i : -1)).filter((i) => i >= 0);
      x.q = a.trim(); x.choix = keepI.map((i) => c[i]); x.bonne = keepI.indexOf(bonne); x.expl = b.trim();
      x.variantes = []; // les anciennes formulations ne correspondent plus
    } else {
      if (x.a !== a.trim() || x.vrai !== vrai) x.variantes = [];
      x.a = a.trim(); x.vrai = vrai; x.expl = b.trim();
    }
    x.me = true; delete x.src;
    if (ch.why && ch.why[id]) { delete ch.why[id]; if (ch.skip) delete ch.skip[id]; } // corrigé : on peut la réviser à nouveau
    if (ch.srs) delete ch.srs[id]; // on repart de zéro sur cette question
    commit(); close(); toast('✏️ Corrigé');
  };
  const del = () => ask('Supprimer définitivement ?', plain(a).slice(0, 80), [
    { text: 'Annuler', style: 'cancel' },
    { text: 'Supprimer', style: 'destructive', onPress: () => { removeAt(ch, kind, idx); commit(); close(); toast('🗑️ Supprimé'); } },
  ]);
  return (
    <View>
      <H2>✏️ Corriger {kind === 'vocab' ? 'ce mot' : kind === 'qcm' ? 'cette question' : 'cette affirmation'}</H2>
      <Label>{kind === 'vocab' ? (ch.voc && ch.voc.lang ? 'Mot (dans la langue)' : 'Mot / notion') : kind === 'qcm' ? 'Question' : 'Affirmation'}</Label>
      <Input multiline={kind !== 'vocab'} style={kind !== 'vocab' ? { minHeight: 70 } : null} value={a} onChangeText={(t) => { setA(t); setErr(''); }} />
      {kind === 'qcm' && <>
        <Label>Réponses (touche ◯ pour choisir la bonne)</Label>
        {choix.map((c, i) => (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 }}>
            <Pressable hitSlop={8} onPress={() => setBonne(i)}><Text style={{ fontSize: 22, color: i === bonne ? C.ok : C.muted }}>{i === bonne ? '✅' : '◯'}</Text></Pressable>
            <Input style={{ flex: 1 }} value={c} onChangeText={(t) => { const n = choix.slice(); n[i] = t; setChoix(n); setErr(''); }} placeholder={`Réponse ${i + 1}`} />
          </View>
        ))}
        {choix.length < 5 && <Btn small kind="ghost" label="＋ Une réponse" style={{ alignSelf: 'flex-start' }} onPress={() => setChoix([...choix, ''])} />}
      </>}
      {kind === 'vf' && <Row style={{ marginTop: 10 }}>
        <Btn small kind={vrai ? 'pri' : 'sec'} label="👍 C'est vrai" onPress={() => setVrai(true)} />
        <Btn small kind={!vrai ? 'pri' : 'sec'} label="👎 C'est faux" onPress={() => setVrai(false)} />
      </Row>}
      <Label>{kind === 'vocab' ? (ch.voc && ch.voc.lang ? 'Traduction' : 'Définition') : 'Explication (facultatif)'}</Label>
      <Input multiline style={{ minHeight: 70 }} value={b} onChangeText={(t) => { setB(t); setErr(''); }} />
      <Err>{err}</Err>
      <Row style={{ marginTop: 14 }}><Btn label="Enregistrer" onPress={save} /><Btn kind="ghost" label="Annuler" onPress={close} /></Row>
      <Btn kind="danger" small label="🗑️ Supprimer" style={{ marginTop: 18, alignSelf: 'flex-start' }} onPress={del} />
    </View>
  );
}

/* ---------- 🧐 Tri rapide des nouveautés ---------- */
export function ReviewBanner({ ch }) {
  const { C, setModal } = useApp();
  if (!ch.review) return null;
  const its = batchItems(ch, ch.review).filter((it) => !(ch.skip || {})[it.id]);
  if (!its.length) return null;
  return (
    <Pressable onPress={() => setModal(<ReviewBatch ch={ch} id={ch.review} />)} style={{ backgroundColor: C.priSoft, borderRadius: 16, padding: 12, marginBottom: 12, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Text style={{ fontSize: 22 }}>🧐</Text>
      <View style={{ flex: 1 }}>
        <Text style={{ color: C.priInk, fontWeight: '800' }}>Vérifie ce que l'IA a ajouté ({its.length})</Text>
        <Text style={{ color: C.muted, fontSize: 12 }}>1 minute pour jeter ce qui n'est pas dans ton cours.</Text>
      </View>
      <Pressable hitSlop={10} onPress={() => { delete ch.review; commit(); }}><Text style={{ color: C.muted, fontSize: 16 }}>✕</Text></Pressable>
    </Pressable>
  );
}
function line(it) {
  const x = it.x;
  if (it.t === 'v') return `<b>${x.terme}</b> : ${x.def}`;
  if (it.t === 'q') return `${x.q}\n➜ <b>${x.choix[x.bonne]}</b>`;
  return `${x.a}\n➜ <b>${x.vrai ? 'VRAI' : 'FAUX'}</b>`;
}
export function ReviewBatch({ ch, id }) {
  const { C, setModal } = useApp();
  const [, setT] = useState(0);
  const all = batchItems(ch, id);
  const sk = ch.skip || {};
  const bad = all.filter((it) => sk[it.id]).length;
  const toggle = (it) => {
    ch.skip = ch.skip || {}; ch.why = ch.why || {};
    if (ch.skip[it.id]) { delete ch.skip[it.id]; delete ch.why[it.id]; } else { ch.skip[it.id] = true; ch.why[it.id] = 'faux'; }
    commit(); setT((x) => x + 1);
  };
  const done = () => { delete ch.review; commit(); setModal(null); toast(bad ? `🗑️ ${bad} élément${bad > 1 ? 's' : ''} jeté${bad > 1 ? 's' : ''}. L'IA s'en souviendra.` : '👍 Tout est gardé'); };
  const TY = { v: '📖', q: '❓', f: '⚖️' };
  return (
    <View>
      <H2>🧐 Tri rapide</H2>
      <Txt muted>Touche ce qui est faux, inventé ou pas dans ton cours : ce sera jeté (et l'IA évitera de recommencer). Le reste est gardé.</Txt>
      <View style={{ marginTop: 10 }}>
        {all.map((it) => {
          const off = !!sk[it.id];
          return (
            <Pressable key={it.id} onPress={() => toggle(it)} style={{ flexDirection: 'row', gap: 10, paddingVertical: 9, borderTopWidth: 1, borderColor: C.line, opacity: off ? 0.45 : 1 }}>
              <Text style={{ fontSize: 16 }}>{off ? '🗑️' : TY[it.t]}</Text>
              <View style={{ flex: 1 }}>
                <Rich style={{ fontSize: 14, lineHeight: 20, textDecorationLine: off ? 'line-through' : 'none' }}>{line(it)}</Rich>
                {it.x.src && !off ? <Text style={{ color: C.muted, fontSize: 11, marginTop: 2 }} numberOfLines={2}>📄 « {plain(it.x.src)} »</Text> : null}
              </View>
              <Text style={{ color: off ? C.pri : C.bad, fontWeight: '700', fontSize: 12 }}>{off ? 'Garder' : 'Jeter'}</Text>
            </Pressable>
          );
        })}
      </View>
      <Btn label={bad ? `✅ Terminer (${bad} jeté${bad > 1 ? 's' : ''})` : '✅ Tout est bon'} style={{ marginTop: 14 }} onPress={done} />
    </View>
  );
}

/* ---------- Bilan : ce qui a été retiré, signalé, et l'annulation ---------- */
export function QualityCard({ ch }) {
  const { C, setModal } = useApp();
  const [, setT] = useState(0);
  const [open, setOpen] = useState(false);
  const rej = ch.rejected || [];
  const why = ch.why || {};
  const flagged = items(ch, true).filter((it) => why[it.id] === 'faux' && (ch.skip || {})[it.id]);
  const lb = lastBatch(ch);
  if (!rej.length && !flagged.length && !lb) return null;
  const refresh = () => setT((x) => x + 1);
  return (
    <Card>
      <H2>🛡️ Qualité de l'IA</H2>
      {lb && (
        <View style={{ marginBottom: 10 }}>
          <Txt>Dernier ajout : <Txt bold>{lb.label || "ajout de l'IA"}</Txt> ({lb.n} élément{lb.n > 1 ? 's' : ''})</Txt>
          <Row style={{ marginTop: 6 }}>
            <Btn small kind="sec" label="🧐 Le trier" onPress={() => setModal(<ReviewBatch ch={ch} id={lb.id} />)} />
            <Btn small kind="ghost" label="↩️ Tout annuler" onPress={() => ask("Annuler le dernier ajout de l'IA ?", `${lb.n} fiches et questions seront supprimées.`, [
              { text: 'Non', style: 'cancel' },
              { text: 'Annuler l\'ajout', style: 'destructive', onPress: () => { const n = undoBatch(ch, lb.id); commit(); refresh(); toast(`↩️ ${n} élément${n > 1 ? 's' : ''} supprimé${n > 1 ? 's' : ''}`); } },
            ])} />
          </Row>
        </View>
      )}
      {flagged.length > 0 && (
        <View style={{ marginBottom: 10 }}>
          <Txt bold>🚩 Signalés comme faux ({flagged.length})</Txt>
          {flagged.slice(0, open ? 99 : 3).map((it) => (
            <View key={it.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6, borderTopWidth: 1, borderColor: C.line }}>
              <Text style={{ flex: 1, color: C.muted, fontSize: 13 }} numberOfLines={2}>{plain(it.t === 'v' ? it.x.terme + ' : ' + it.x.def : it.t === 'q' ? it.x.q : it.x.a)}</Text>
              <Pressable hitSlop={8} onPress={() => setModal(<EditItem ch={ch} id={it.id} />)}><Text style={{ color: C.pri, fontWeight: '700', fontSize: 12 }}>✏️ Corriger</Text></Pressable>
              <Pressable hitSlop={8} onPress={() => { delete ch.skip[it.id]; delete ch.why[it.id]; commit(); refresh(); }}><Text style={{ color: C.pri, fontWeight: '700', fontSize: 12 }}>Remettre</Text></Pressable>
            </View>
          ))}
        </View>
      )}
      {rej.length > 0 && (
        <View>
          <Txt bold>🛡️ Retirés automatiquement ({rej.length})</Txt>
          <Txt muted style={{ fontSize: 12 }}>Questions douteuses que la vérification a jetées. Si l'une était juste, remets-la.</Txt>
          {rej.slice(0, open ? 60 : 3).map((d, k) => (
            <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6, borderTopWidth: 1, borderColor: C.line }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: C.ink, fontSize: 13 }} numberOfLines={2}>{d.label}</Text>
                <Text style={{ color: C.muted, fontSize: 11 }}>{d.why}</Text>
              </View>
              {d.item ? <Pressable hitSlop={8} onPress={() => { if (restoreRejected(ch, k)) { commit(); refresh(); toast('Remis ✅'); } }}><Text style={{ color: C.pri, fontWeight: '700', fontSize: 12 }}>Remettre</Text></Pressable> : null}
            </View>
          ))}
        </View>
      )}
      {(rej.length > 3 || flagged.length > 3) && <Btn small kind="ghost" label={open ? 'Voir moins' : 'Tout voir'} style={{ alignSelf: 'flex-start', marginTop: 6 }} onPress={() => setOpen(!open)} />}
    </Card>
  );
}

/* ---------- Réglages : qualité de l'IA ---------- */
const CLASSES = ['6e', '5e', '4e', '3e', '2de', '1re', 'Tle', 'Prépa / BTS / fac'];
export function QualitySettings() {
  const { C } = useApp();
  const [, setT] = useState(0);
  const st = S.settings, pr = S.profil;
  const set = (o, k, v) => { o[k] = v; commit(); setT((x) => x + 1); };
  const Chips = ({ list, value, onPick }) => (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {list.map(([v, l]) => (
        <Pressable key={v} onPress={() => onPick(v)} style={{ paddingHorizontal: 11, paddingVertical: 6, borderRadius: 999, borderWidth: 1.5, borderColor: value === v ? C.pri : C.line, backgroundColor: value === v ? C.priSoft : 'transparent' }}>
          <Text style={{ color: C.ink, fontWeight: value === v ? '800' : '600', fontSize: 13 }}>{l}</Text>
        </Pressable>
      ))}
    </View>
  );
  const Sw = ({ k, title, sub }) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 }}>
      <View style={{ flex: 1 }}><Txt bold>{title}</Txt><Txt muted style={{ fontSize: 12 }}>{sub}</Txt></View>
      <Switch value={st[k] !== false} onValueChange={(v) => set(st, k, v)} />
    </View>
  );
  return (
    <View>
      <Txt muted style={{ fontSize: 12 }}>🔒 L'IA a l'interdiction d'inventer : tout doit venir de tes notes, avec le passage d'où ça vient (📄).</Txt>
      <Label>Ta classe (l'IA reste à ton niveau)</Label>
      <Chips list={CLASSES.map((c) => [c, c])} value={pr.classe} onPick={(v) => set(pr, 'classe', pr.classe === v ? '' : v)} />
      <Label>Quantité de questions</Label>
      <Chips list={[['min', "🎯 L'essentiel"], ['normal', '⚖️ Normal'], ['max', '📚 Beaucoup']]} value={st.qty || 'normal'} onPick={(v) => set(st, 'qty', v)} />
      <Txt muted style={{ fontSize: 12, marginTop: 4 }}>Moins de questions = moins de remplissage et de questions bizarres.</Txt>
      <Sw k="verify" title="🛡️ Double vérification" sub="Après chaque génération, l'IA relit tout en comparant à tes notes et jette ce qui est faux, inventé, ambigu ou inutile. (1 appel IA de plus.)" />
      <Sw k="review" title="🧐 Tri rapide après chaque ajout" sub="Te propose de vérifier en 1 minute ce que l'IA vient d'ajouter." />
    </View>
  );
}
