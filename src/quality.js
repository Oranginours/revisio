// 🛡️ Pour que l'IA ne fasse pas n'importe quoi : corriger, signaler, trier, annuler, restaurer.
import { rad } from './look';
import React, { useState } from 'react';
import { View, Text, Pressable, Switch } from 'react-native';
import { useApp, Card, H2, Txt, Rich, Btn, Row, Input, Label, Err, ask, toast } from './ui';
import { S, commit } from './store';
import { removeAt, lastBatch, undoBatch, batchItems, restoreRejected, stripTags, items, goods, labelOf, checkList, promptCheck, applyAudit } from './logic';
import { gemini } from './ai';
import { flag } from './progress';

const KIND = { v: 'vocab', d: 'defs', q: 'qcm', f: 'vf' };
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

/* ---------- ✏️ Modifier soi-même ---------- */
export function EditItem({ ch, id, onDone }) {
  const { C, setModal } = useApp();
  const kind = KIND[id[0]], idx = +id.slice(1);
  const x = ch.pack[kind][idx];
  const [a, setA] = useState(kind === 'vocab' ? x.terme : kind === 'qcm' || kind === 'defs' ? x.q : x.a);
  const [b, setB] = useState(kind === 'vocab' ? x.def : kind === 'defs' ? x.rep : x.expl || '');
  const [choix, setChoix] = useState(kind === 'qcm' ? x.choix.slice() : []);
  const [bonnes, setBonnes] = useState(kind === 'qcm' ? goods(x).slice() : []);
  const [vrai, setVrai] = useState(kind === 'vf' ? x.vrai : true);
  const [corr, setCorr] = useState(kind === 'vf' ? x.corr || '' : '');
  const [mots, setMots] = useState(kind === 'defs' ? x.mots.map((g) => g.join(' / ')).join('\n') : '');
  const [min, setMin] = useState(kind === 'defs' ? String(x.min) : '');
  const [err, setErr] = useState('');
  const close = () => { setModal(null); if (onDone) onDone(); };
  const save = () => {
    if (!a.trim()) return setErr('Ce champ ne peut pas être vide.');
    if (kind === 'vocab') {
      if (!b.trim()) return setErr('Écris la définition ou la traduction.');
      x.terme = a.trim(); x.def = b.trim();
    } else if (kind === 'defs') {
      const g = mots.split('\n').map((l) => l.split('/').map((w) => w.trim()).filter(Boolean)).filter((l) => l.length);
      if (!g.length) return setErr('Écris au moins un mot-clé (un par ligne).');
      if (!b.trim()) return setErr('Écris la réponse attendue.');
      x.q = a.trim(); x.rep = b.trim(); x.mots = g; x.min = Math.max(1, Math.min(g.length, parseInt(min, 10) || g.length));
    } else if (kind === 'qcm') {
      const c = choix.map((t) => t.trim());
      const keepI = c.map((t, i) => (t ? i : -1)).filter((i) => i >= 0);
      const g = bonnes.filter((i) => c[i]);
      if (keepI.length < 2 || !g.length) return setErr('Il faut au moins 2 réponses, dont au moins une bonne.');
      if (g.length >= keepI.length) return setErr('Il faut au moins une mauvaise réponse.');
      const ng = g.map((i) => keepI.indexOf(i)).sort((m, n) => m - n);
      x.q = a.trim(); x.choix = keepI.map((i) => c[i]); x.bonne = ng[0]; if (ng.length > 1) x.bonnes = ng; else delete x.bonnes; x.expl = b.trim();
      x.variantes = []; // les anciennes formulations ne correspondent plus
    } else {
      if (!vrai && !corr.trim()) return setErr("Écris la correction (la phrase vraie).");
      x.variantes = []; x.a = a.trim(); x.vrai = vrai; x.expl = b.trim();
      if (!vrai) x.corr = corr.trim(); else delete x.corr;
    }
    x.me = true; delete x.src;
    if (ch.why && ch.why[id]) { delete ch.why[id]; if (ch.skip) delete ch.skip[id]; if (ch.whyTxt) delete ch.whyTxt[id]; } // corrigée : de nouveau à réviser
    if (ch.srs) delete ch.srs[id];
    commit(); close(); toast('✏️ Modifié');
  };
  const del = () => ask('Supprimer définitivement ?', plain(a).slice(0, 80), [
    { text: 'Annuler', style: 'cancel' },
    { text: 'Supprimer', style: 'destructive', onPress: () => { removeAt(ch, kind, idx); commit(); close(); toast('🗑️ Supprimé'); } },
  ]);
  const L = { vocab: ch.voc && ch.voc.lang ? 'Mot (dans la langue)' : 'Mot ou notion', defs: 'Question', qcm: 'Question', vf: 'Affirmation' }[kind];
  return (
    <View>
      <H2>✏️ Modifier</H2>
      <Label>{L}</Label>
      <Input multiline={kind !== 'vocab'} style={kind !== 'vocab' ? { minHeight: 70 } : null} value={a} onChangeText={(t) => { setA(t); setErr(''); }} />
      {kind === 'qcm' && <>
        <Label>Réponses (coche la ou les bonnes)</Label>
        {choix.map((c, i) => (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 }}>
            <Pressable hitSlop={8} onPress={() => setBonnes(bonnes.includes(i) ? bonnes.filter((j) => j !== i) : [...bonnes, i])}><Text style={{ fontSize: 22, color: bonnes.includes(i) ? C.ok : C.muted }}>{bonnes.includes(i) ? '✅' : '⬜'}</Text></Pressable>
            <Input style={{ flex: 1 }} value={c} onChangeText={(t) => { const n = choix.slice(); n[i] = t; setChoix(n); setErr(''); }} placeholder={`Réponse ${i + 1}`} />
          </View>
        ))}
        {choix.length < 6 && <Btn small kind="ghost" label="＋ Une réponse" style={{ alignSelf: 'flex-start' }} onPress={() => setChoix([...choix, ''])} />}
      </>}
      {kind === 'vf' && <>
        <Row style={{ marginTop: 10 }}>
          <Btn small kind={vrai ? 'pri' : 'sec'} label="Elle est vraie" onPress={() => setVrai(true)} />
          <Btn small kind={!vrai ? 'pri' : 'sec'} label="Elle est fausse" onPress={() => setVrai(false)} />
        </Row>
        {!vrai && <><Label>Correction (la phrase vraie)</Label><Input multiline style={{ minHeight: 60 }} value={corr} onChangeText={(t) => { setCorr(t); setErr(''); }} /></>}
      </>}
      {kind === 'defs' && <>
        <Label>Mots-clés attendus (un par ligne, équivalents séparés par « / »)</Label>
        <Input multiline style={{ minHeight: 100 }} value={mots} onChangeText={(t) => { setMots(t); setErr(''); }} placeholder={'CO2 / dioxyde de carbone\nlumière\neau / H2O'} autoCapitalize="none" />
        <Label>Nombre de mots-clés exigés</Label>
        <Input value={min} onChangeText={setMin} keyboardType="number-pad" style={{ width: 80 }} />
      </>}
      <Label>{kind === 'vocab' ? (ch.voc && ch.voc.lang ? 'Traduction' : 'Définition') : kind === 'defs' ? 'Réponse attendue' : 'Explication (facultatif)'}</Label>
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
    <Pressable onPress={() => setModal(<ReviewBatch ch={ch} id={ch.review} />)} style={{ backgroundColor: C.priSoft, borderRadius: rad(16), padding: 12, marginBottom: 12, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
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
  if (it.t === 'd') return `${x.q}\n➜ ${x.rep}\n<b>Mots-clés :</b> ${x.mots.map((g) => g[0]).join(', ')}`;
  if (it.t === 'q') return `${x.q}\n➜ <b>${goods(x).map((k) => x.choix[k]).join(' + ')}</b>`;
  return `${x.a}\n➜ <b>${x.vrai ? 'VRAI' : 'FAUX'}</b>${!x.vrai && x.corr ? ' · ' + x.corr : ''}`;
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
  const TY = { v: '📖', d: '✍️', q: '❓', f: '⚖️' };
  return (
    <View>
      <H2>🧐 Tri rapide</H2>
      <Txt muted>Touche ce qui est faux, inutile, sans contexte ou absent de ton cours : ce sera retiré, et l'IA en tiendra compte. Le reste est gardé.</Txt>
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
  const { C, setModal, runAI } = useApp();
  const [, setT] = useState(0);
  const [open, setOpen] = useState(false);
  const rej = ch.rejected || [];
  const why = ch.why || {}, wt = ch.whyTxt || {};
  const sk = ch.skip || {};
  const flagged = items(ch, true).filter((it) => ['faux', 'ia'].includes(why[it.id]) && sk[it.id]);
  const lb = lastBatch(ch);
  const refresh = () => setT((x) => x + 1);
  const audit = async () => {
    if (!S.settings.apiKey) return toast("Ajoute d'abord une clé IA dans ⚙️ Réglages.", 'bad');
    const all = { vocab: ch.pack.vocab, defs: ch.pack.defs || [], qcm: ch.pack.qcm, vf: ch.pack.vf, exercices: [] };
    const list = checkList(all, false).filter((o) => !sk[o.id]);
    if (!list.length) return toast('Aucune question à vérifier.', 'info');
    try {
      const course = JSON.stringify({ resume: ch.pack.resume, formules: ch.pack.formules });
      let n = 0;
      for (let i = 0; i < list.length; i += 60) {
        const r = await runAI(`Vérification du chapitre (${Math.min(list.length, i + 60)}/${list.length})`, () => gemini({ apiKey: S.settings.apiKey, model: S.settings.model, prompt: promptCheck({ ch, matiere: (S.profil.matieres.find((m) => m.id === ch.matiereId) || {}).nom || '', course, list: list.slice(i, i + 60), audit: true }) }), "Recherche des questions fausses, inutiles ou sans contexte");
        n += applyAudit(ch, r);
      }
      flag('audit'); commit(); refresh();
      toast(n ? `🧹 ${n} question${n > 1 ? 's' : ''} écartée${n > 1 ? 's' : ''} (récupérables ci-dessous)` : '👍 Aucune question à écarter');
    } catch (e) { toast(e.message, 'bad'); }
  };
  const restore = (id) => { delete ch.skip[id]; delete ch.why[id]; if (ch.whyTxt) delete ch.whyTxt[id]; commit(); refresh(); };
  const Row2 = ({ title, sub, actions }) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 7, borderTopWidth: 1, borderColor: C.line }}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: C.ink, fontSize: 13 }} numberOfLines={2}>{title}</Text>
        {sub ? <Text style={{ color: C.muted, fontSize: 11 }} numberOfLines={2}>{sub}</Text> : null}
      </View>
      {actions}
    </View>
  );
  const Act = ({ label, onPress }) => <Pressable hitSlop={8} onPress={onPress}><Text style={{ color: C.pri, fontWeight: '700', fontSize: 12 }}>{label}</Text></Pressable>;
  return (
    <Card>
      <H2>🛡️ Qualité des questions</H2>
      <Txt muted style={{ fontSize: 13 }}>L'IA relit les questions de ce chapitre et écarte celles qui sont fausses, inutiles, trop faciles ou qui dépendent d'un document absent.</Txt>
      <Btn small kind="sec" label="🧹 Vérifier ce chapitre" style={{ marginTop: 8, marginBottom: 10, alignSelf: 'flex-start' }} onPress={audit} />
      {lb && (
        <View style={{ marginBottom: 10 }}>
          <Txt>Dernier ajout : <Txt bold>{lb.label || "ajout de l'IA"}</Txt> ({lb.n} élément{lb.n > 1 ? 's' : ''})</Txt>
          <Row style={{ marginTop: 6 }}>
            <Btn small kind="sec" label="🧐 Trier" onPress={() => setModal(<ReviewBatch ch={ch} id={lb.id} />)} />
            <Btn small kind="ghost" label="↩️ Tout annuler" onPress={() => ask("Annuler le dernier ajout de l'IA ?", `${lb.n} fiches et questions seront supprimées.`, [
              { text: 'Non', style: 'cancel' },
              { text: "Annuler l'ajout", style: 'destructive', onPress: () => { const n = undoBatch(ch, lb.id); commit(); refresh(); toast(`↩️ ${n} élément${n > 1 ? 's' : ''} supprimé${n > 1 ? 's' : ''}`); } },
            ])} />
          </Row>
        </View>
      )}
      {flagged.length > 0 && (
        <View style={{ marginBottom: 10 }}>
          <Txt bold>🙈 Écartées ({flagged.length})</Txt>
          <Txt muted style={{ fontSize: 12 }}>Signalées par toi ou par la vérification. Elles ne sont plus posées.</Txt>
          {flagged.slice(0, open ? 200 : 4).map((it) => (
            <Row2 key={it.id} title={labelOf(it)} sub={why[it.id] === 'faux' ? 'signalée par toi' : wt[it.id] || "écartée par l'IA"}
              actions={<><Act label="✏️" onPress={() => setModal(<EditItem ch={ch} id={it.id} />)} /><Act label="Remettre" onPress={() => restore(it.id)} /></>} />
          ))}
        </View>
      )}
      {rej.length > 0 && (
        <View>
          <Txt bold>🗂️ Jamais ajoutées ({rej.length})</Txt>
          <Txt muted style={{ fontSize: 12 }}>Idées de questions que l'IA ou les contrôles automatiques ont jugées inutiles, fausses ou sans contexte. Remets celles qui te semblent utiles.</Txt>
          {rej.slice(0, open ? 80 : 4).map((d, k) => (
            <Row2 key={k} title={d.label} sub={d.why} actions={d.item ? <Act label="Remettre" onPress={() => { if (restoreRejected(ch, k)) { commit(); refresh(); toast('Remise ✅'); } }} /> : null} />
          ))}
        </View>
      )}
      {(rej.length > 4 || flagged.length > 4) && <Btn small kind="ghost" label={open ? 'Voir moins' : 'Tout voir'} style={{ alignSelf: 'flex-start', marginTop: 6 }} onPress={() => setOpen(!open)} />}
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
        <Pressable key={v} onPress={() => onPick(v)} style={{ paddingHorizontal: 11, paddingVertical: 6, borderRadius: rad(999), borderWidth: 1.5, borderColor: value === v ? C.pri : C.line, backgroundColor: value === v ? C.priSoft : 'transparent' }}>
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
      <Txt muted style={{ fontSize: 12 }}>🔒 L'IA ne peut utiliser que tes notes, et indique le passage d'où vient chaque question (📄).</Txt>
      <Label>Ta classe (l'IA reste à ton niveau)</Label>
      <Chips list={CLASSES.map((c) => [c, c])} value={pr.classe} onPick={(v) => set(pr, 'classe', pr.classe === v ? '' : v)} />
      <Label>Quantité de questions</Label>
      <Chips list={[['min', "🎯 L'essentiel"], ['normal', '⚖️ Normal'], ['max', '📚 Beaucoup']]} value={st.qty || 'normal'} onPick={(v) => set(st, 'qty', v)} />
      <Txt muted style={{ fontSize: 12, marginTop: 4 }}>Moins de questions = moins de remplissage.</Txt>
      <Sw k="verify" title="🛡️ Double vérification" sub="Après chaque génération, l'IA relit tout avec tes notes et écarte ce qui est faux, inutile, trop facile ou sans contexte. (1 appel IA de plus.)" />
      <Sw k="review" title="🧐 Tri rapide après chaque ajout" sub="Propose de vérifier en 1 minute ce que l'IA vient d'ajouter." />
    </View>
  );
}

/* ---------- Réglages : façon de répondre et difficulté ---------- */
export function AnswerSettings() {
  const { C } = useApp();
  const [, setT] = useState(0);
  const st = S.settings;
  const set = (k, v) => { st[k] = v; commit(); setT((x) => x + 1); };
  const Opt2 = ({ k, v, title, sub }) => {
    const on = (st[k] || (k === 'answer' ? 'auto' : 'normal')) === v;
    return (
      <Pressable onPress={() => set(k, v)} style={{ flexDirection: 'row', gap: 10, alignItems: 'center', padding: 11, borderRadius: rad(14), borderWidth: 1.5, borderColor: on ? C.pri : C.line, backgroundColor: on ? C.priSoft : 'transparent', marginTop: 6 }}>
        <View style={{ width: 18, height: 18, borderRadius: rad(9), borderWidth: 2, borderColor: on ? C.pri : C.muted, alignItems: 'center', justifyContent: 'center' }}>{on ? <View style={{ width: 8, height: 8, borderRadius: rad(4), backgroundColor: C.pri }} /> : null}</View>
        <View style={{ flex: 1 }}><Txt bold style={{ fontSize: 15 }}>{title}</Txt><Txt muted style={{ fontSize: 12 }}>{sub}</Txt></View>
      </Pressable>
    );
  };
  return (
    <View>
      <Label>Façon de répondre</Label>
      <Opt2 k="answer" v="auto" title="📈 Progressive (conseillé)" sub="QCM au début, puis sans les choix dès que tu connais la réponse. Les fiches deviennent des définitions à écrire." />
      <Opt2 k="answer" v="tete" title="🧠 Sans QCM : réponse dans la tête" sub="Juste la question, tu réponds dans ta tête, puis tu vois la correction et tu t'évalues." />
      <Opt2 k="answer" v="qcm" title="☑️ Toujours avec les choix" sub="QCM et vrai/faux classiques." />
      <Label>Difficulté</Label>
      <Opt2 k="diff" v="facile" title="🙂 Accessible" sub="Plus de questions de cours simples, passage aux questions sans choix plus tardif." />
      <Opt2 k="diff" v="normal" title="⚖️ Normal" sub="Un mélange de restitution, de compréhension et d'application." />
      <Opt2 k="diff" v="exigeant" title="🔥 Exigeant" sub="Plus de questions « pourquoi » et d'applications, 5 choix très proches, nombre de bonnes réponses jamais indiqué, questions sans choix plus tôt." />
      <Txt muted style={{ fontSize: 12, marginTop: 6 }}>La difficulté choisie s'applique aux prochaines questions créées par l'IA ; la façon de répondre s'applique tout de suite.</Txt>
    </View>
  );
}
