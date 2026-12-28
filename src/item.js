// Une question : fiche, définition à écrire, QCM (une ou plusieurs réponses), vrai/faux.
// Selon les réglages : avec les choix, « réponse dans la tête » (sans choix) ou réponse écrite (mots-clés).
import { rad, T9 } from './look';
import React, { useMemo, useState, useRef } from 'react';
import { View, Text, Pressable, Animated, PanResponder } from 'react-native';
import { useApp, Txt, Rich, Btn, Row, Opt, Fb, Input, FadeIn, toast } from './ui';
import { shuffle, goods, pickPhrase, today, checkKeywords, vocabDef, stripTags, promptExplain } from './logic';
import { S, matOf } from './store';
import { gemini } from './ai';
import { idOf, report, EditItem } from './quality';
import { pickDir } from './vocab';

const TYPE = { v: '🃏 Fiche', d: '✍️ Définition', q: '❓ QCM', f: '⚖️ Vrai ou faux' };
const plain = (t) => stripTags(t);
const boxOf = (it) => { const s = it.ch && it.ch.srs && it.ch.srs[it.id || idOf(it)]; return (s && s.b) || 0; };
const isLang = (it) => !!(it.ch && it.ch.voc && it.ch.voc.lang);

// Façon de répondre à une question, selon le réglage « Façon de répondre » et la difficulté
export function answerMode(it) {
  const set = S.settings.answer || 'auto';
  const diff = S.settings.diff || 'normal';
  const lim = diff === 'exigeant' ? 1 : diff === 'facile' ? 3 : 2; // nombre de bonnes réponses avant de passer à plus dur
  if (it.t === 'd') return 'ecrit';
  if (it.t === 'v') {
    if (isLang(it) || S.settings.writeVocab === false) return 'carte';
    if (set === 'tete' || set === 'qcm') return 'carte';
    return boxOf(it) >= lim && vocabDef(it.x).mots.length >= 2 ? 'ecrit' : 'carte';
  }
  if (set === 'qcm') return 'choix';
  if (set === 'tete') return 'tete';
  return boxOf(it) >= lim ? 'tete' : 'choix';
}

const MODE_LABEL = { tete: '  ·  🧠 sans choix', ecrit: '' };
export function Item({ it, onGrade, onNext, onSkip }) {
  const { C, setModal } = useApp();
  const [menu, setMenu] = useState(false);
  const mode = useMemo(() => answerMode(it), [it]);
  const x = it.x;
  const id = it.id || idOf(it);
  const head = (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
        <Text style={{ flex: 1, color: C.muted, fontWeight: '700', fontSize: 13 }}>
          {mode === 'ecrit' && it.t === 'v' ? TYPE.d : TYPE[it.t]}{MODE_LABEL[mode] || ''}{x.niv === 3 ? '  ·  🔺 difficile' : ''}{x.nv === today() ? '  ·  ✨ nouvelle' : ''}
        </Text>
        {onSkip || it.ch ? <Pressable onPress={() => setMenu(!menu)} hitSlop={12} style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: rad(14), backgroundColor: menu ? C.priSoft : 'transparent' }}>
          <Text style={{ color: C.muted, fontSize: 20, fontWeight: '800', lineHeight: 22 }}>⋯</Text>
        </Pressable> : null}
      </View>
      {menu && (
        <FadeIn from={-6}>
          {it.ch && id ? <MenuBtn tone="bad" title="🚩 Erreur ou hors de mon cours" sub="Retirée des révisions. Tu peux la modifier ou la remettre dans Bilan." onPress={() => { setMenu(false); report(it.ch, id); if (onSkip) onSkip(); else onNext(); toast('🚩 Question signalée et retirée'); }} /> : null}
          {it.ch && id ? <MenuBtn title="✏️ Modifier la question" sub="Changer l'énoncé, la réponse ou l'explication." onPress={() => { setMenu(false); setModal(<EditItem ch={it.ch} id={id} />); }} /> : null}
          {onSkip ? <MenuBtn title="🚫 Hors programme" sub="Elle ne sera plus posée (réversible dans Bilan)." onPress={() => { setMenu(false); onSkip(); }} /> : null}
        </FadeIn>
      )}
    </View>
  );
  if (mode === 'carte') return <View>{head}<Card3D it={it} onGrade={onGrade} onNext={onNext} /></View>;
  if (mode === 'ecrit') return <View>{head}<Write it={it} onGrade={onGrade} onNext={onNext} /></View>;
  if (mode === 'tete') return <View>{head}<Head it={it} onGrade={onGrade} onNext={onNext} /></View>;
  return <View>{head}<Choice it={it} onGrade={onGrade} onNext={onNext} /></View>;
}
function MenuBtn({ title, sub, onPress, tone }) {
  const { C } = useApp();
  return (
    <Pressable onPress={onPress} style={{ backgroundColor: tone === 'bad' ? C.badSoft : C.priSoft, borderRadius: rad(14), padding: 12, marginBottom: 8 }}>
      <Text style={{ color: tone === 'bad' ? C.bad : C.priInk, fontWeight: '700' }}>{title}</Text>
      <Text style={{ color: C.muted, fontSize: 12, marginTop: 2 }}>{sub}</Text>
    </Pressable>
  );
}
const Src = ({ x }) => {
  const { C } = useApp();
  return x.src ? <Text style={{ color: C.muted, fontSize: 12, marginTop: 6, fontStyle: 'italic' }}>📄 Dans tes notes : « {plain(x.src)} »</Text> : null;
};
// Les trois boutons d'auto-évaluation
function SelfGrade({ onGrade, onNext, hinted }) {
  const g = (ok, half) => { onGrade(ok, half); onNext(); };
  return (
    <View style={{ marginTop: 12 }}>
      <Txt muted style={{ fontSize: 12, marginBottom: 6 }}>Sois honnête : ta réponse était…</Txt>
      <Row style={{ flexWrap: 'nowrap' }}>
        <Btn flex small kind="sec" label="❌ Fausse" onPress={() => g(false)} />
        <Btn flex small kind="sec" label="🤔 Moyen" onPress={() => g(true, true)} />
        <Btn flex small label={hinted ? '✅ Juste (indice)' : '✅ Juste'} onPress={() => g(true, hinted)} />
      </Row>
    </View>
  );
}
function Explain({ it }) {
  const { C } = useApp();
  const [e, setE] = useState(null);
  const go = async () => {
    const ch = it.ch;
    setE({ loading: true });
    try {
      const t = await gemini({ apiKey: S.settings.apiKey, model: S.settings.model, json: false, prompt: promptExplain(it, ch ? matOf(ch).nom : '', ch ? ch.titre : '') });
      setE({ text: t.replace(/[*#]/g, '') });
    } catch (er) { setE({ err: er.message }); }
  };
  if (!S.settings.apiKey) return null;
  if (!e) return <Btn kind="sec" small label="🤖 Explique autrement" style={{ marginTop: 10, alignSelf: 'flex-start' }} onPress={go} />;
  return <FadeIn><View style={{ backgroundColor: C.priSoft, borderRadius: rad(16), padding: 14, marginTop: 10 }}><Txt>{e.loading ? "🤖 L'IA réfléchit…" : e.err || e.text}</Txt></View></FadeIn>;
}
// La bonne réponse, quelle que soit la question
function Answer({ it }) {
  const { C } = useApp();
  const x = it.x;
  if (it.t === 'q') return <View>{goods(x).map((k) => <Rich key={k} style={{ fontSize: 16, fontWeight: '700', color: C.ok, marginBottom: 2 }}>{'✔ ' + x.choix[k]}</Rich>)}</View>;
  if (it.t === 'f') return (
    <View>
      <Text style={{ fontSize: 16, fontWeight: '800', color: x.vrai ? C.ok : C.bad }}>{x.vrai ? '✔ VRAI' : '✘ FAUX'}</Text>
      {!x.vrai && x.corr ? <Rich style={{ fontSize: 15, marginTop: 4 }}>{'<b>Correction :</b> ' + x.corr}</Rich> : null}
    </View>
  );
  if (it.t === 'd') return <Rich style={{ fontSize: 15 }}>{x.rep}</Rich>;
  return <Rich style={{ fontSize: 15 }}>{x.def}</Rich>;
}

/* ---------- Avec les choix ---------- */
function Choice({ it, onGrade, onNext }) {
  const { C } = useApp();
  const x = it.x;
  const multi = it.t === 'q' && (goods(x).length > 1 || S.settings.diff === 'exigeant');
  const order = useMemo(() => (it.t === 'q' ? shuffle(x.choix.map((_, i) => i)) : []), [it]);
  const phrase = useMemo(() => (it.t === 'q' ? pickPhrase(x.q, x.variantes) : x.a), [it]);
  const [sel, setSel] = useState([]);
  const [ans, setAns] = useState(null); // réponse donnée
  const [half, setHalf] = useState(false);
  const G = it.t === 'q' ? goods(x) : [];
  const answered = ans !== null;
  const ok = !answered ? false : it.t === 'q' ? ans.length === G.length && ans.every((k) => G.includes(k)) : ans === x.vrai;
  const next = () => { onGrade(ok, ok && half); onNext(); };
  const stateOf = (i) => (!answered ? (sel.includes(i) ? 'sel' : null) : G.includes(i) ? 'good' : ans.includes(i) ? 'wrong' : null);
  return (
    <View>
      <Rich style={{ fontWeight: '800', fontSize: 19, lineHeight: 26, marginBottom: 6 }}>{phrase}</Rich>
      {it.t === 'q' && multi && <Txt muted style={{ fontSize: 12, marginBottom: 4 }}>{G.length > 1 && S.settings.diff !== 'exigeant' ? '☑️ Plusieurs réponses possibles' : '☑️ Une ou plusieurs réponses'}</Txt>}
      {it.t === 'q'
        ? order.map((i, k) => <Opt key={i} letter={'ABCDEF'[k] || '•'} label={x.choix[i] + (answered && multi && G.includes(i) && !ans.includes(i) ? '  <b>(oubliée)</b>' : '')} state={stateOf(i)}
          onPress={() => { if (answered) return; if (multi) setSel(sel.includes(i) ? sel.filter((j) => j !== i) : [...sel, i]); else setAns([i]); }} />)
        : <Row style={{ flexWrap: 'nowrap' }}>{[true, false].map((v) => <Opt key={String(v)} center label={v ? 'Vrai' : 'Faux'} onPress={() => { if (!answered) setAns(v); }} state={!answered ? null : v === x.vrai ? 'good' : v === ans ? 'wrong' : null} />)}</Row>}
      {multi && !answered && <Btn label="Valider" disabled={!sel.length} style={{ marginTop: 8 }} onPress={() => setAns(sel)} />}
      {answered && (
        <View>
          <Fb ok={ok}>
            <Text style={{ fontSize: 16, fontWeight: '800', color: ok ? C.ok : C.bad, marginBottom: 6 }}>{ok ? '✅ Bonne réponse' : '❌ Réponse incorrecte'}</Text>
            {it.t === 'f' || !ok || G.length > 1 ? <View style={{ marginBottom: 6 }}><Answer it={it} /></View> : null}
            {x.expl ? <Rich style={{ fontSize: 15 }}>{x.expl}</Rich> : null}
            <Src x={x} />
          </Fb>
          {ok && <Pressable onPress={() => setHalf(!half)} hitSlop={6} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 }}>
            <View style={{ width: 20, height: 20, borderRadius: rad(6), borderWidth: 2, borderColor: half ? C.pri : C.line, backgroundColor: half ? C.pri : 'transparent', alignItems: 'center', justifyContent: 'center' }}>{half ? <Text style={{ color: '#fff', fontSize: 12, ...T9() }}>✓</Text> : null}</View>
            <Text style={{ color: C.muted, fontSize: 13 }}>J'ai hésité ou deviné (elle reviendra plus tôt)</Text>
          </Pressable>}
          {!ok && <Explain it={it} />}
          <Btn label="Suivant ➜" onPress={next} style={{ marginTop: 12 }} />
        </View>
      )}
    </View>
  );
}

/* ---------- 🧠 Réponse dans la tête ---------- */
function Head({ it, onGrade, onNext }) {
  const { C } = useApp();
  const x = it.x;
  const [show, setShow] = useState(false);
  const phrase = useMemo(() => (it.t === 'q' ? pickPhrase(x.q, x.variantes) : x.a), [it]);
  return (
    <View>
      <Rich style={{ fontWeight: '800', fontSize: 19, lineHeight: 26, marginBottom: 6 }}>{phrase}</Rich>
      <Txt muted style={{ fontSize: 13 }}>{it.t === 'f' ? 'Vrai ou faux ? Si c\'est faux, corrige la phrase dans ta tête.' : goods(x).length > 1 ? 'Plusieurs éléments de réponse : trouve-les tous dans ta tête.' : 'Réponds dans ta tête (ou à voix haute), puis vérifie.'}</Txt>
      {!show ? <Btn label="👁️ Voir la réponse" style={{ marginTop: 14 }} onPress={() => setShow(true)} /> : (
        <FadeIn>
          <View style={{ backgroundColor: C.priSoft, borderRadius: rad(16), padding: 14, marginTop: 12 }}>
            <Answer it={it} />
            {x.expl ? <Rich style={{ fontSize: 15, marginTop: 6 }}>{x.expl}</Rich> : null}
            <Src x={x} />
          </View>
          <SelfGrade onGrade={onGrade} onNext={onNext} />
        </FadeIn>
      )}
    </View>
  );
}

/* ---------- ✍️ Réponse écrite, vérifiée par mots-clés ---------- */
function Write({ it, onGrade, onNext }) {
  const { C } = useApp();
  const d = useMemo(() => (it.t === 'd' ? it.x : vocabDef(it.x)), [it]);
  const [txt, setTxt] = useState('');
  const [res, setRes] = useState(null);
  const [hint, setHint] = useState(false);
  const [head, setHead] = useState(false);
  const check = () => setRes(checkKeywords(txt, d.mots, d.min));
  const g = (ok, half) => { onGrade(ok, half); onNext(); };
  const W = (i) => d.mots[i][0];
  return (
    <View>
      <Rich style={{ fontWeight: '800', fontSize: 19, lineHeight: 26, marginBottom: 6 }}>{d.q}</Rich>
      {!res && !head && <>
        <Input multiline style={{ minHeight: 90 }} value={txt} onChangeText={setTxt} placeholder="Écris ta réponse avec les mots précis du cours" autoCorrect={false} />
        {hint && <Txt muted style={{ fontSize: 13, marginTop: 6 }}>💡 {d.mots.length} mots-clés attendus, qui commencent par : {d.mots.map((m) => plain(m[0]).slice(0, 2) + '…').join(', ')}</Txt>}
        <Row style={{ marginTop: 10 }}>
          <Btn label="Vérifier" disabled={txt.trim().length < 2} onPress={check} />
          {!hint && <Btn kind="ghost" small label="💡 Indice" onPress={() => setHint(true)} />}
          <Btn kind="ghost" small label="🧠 Juste dans ma tête" onPress={() => setHead(true)} />
        </Row>
      </>}
      {head && !res && <FadeIn>
        <View style={{ backgroundColor: C.priSoft, borderRadius: rad(16), padding: 14, marginTop: 8 }}>
          <Rich style={{ fontSize: 15 }}>{d.rep}</Rich>
          <Txt muted style={{ fontSize: 13, marginTop: 6 }}>Mots-clés : {d.mots.map((m) => m.join(' / ')).join(' · ')}</Txt>
          <Src x={it.x} />
        </View>
        <SelfGrade onGrade={onGrade} onNext={onNext} hinted={hint} />
      </FadeIn>}
      {res && (
        <FadeIn>
          <View style={{ backgroundColor: C.bg, borderRadius: rad(14), padding: 12, marginBottom: 6 }}><Txt muted style={{ fontSize: 13 }}>Ta réponse : {txt}</Txt></View>
          <Fb ok={res.ok}>
            <Text style={{ fontSize: 16, fontWeight: '800', color: res.ok ? C.ok : res.part ? C.warn : C.bad, marginBottom: 6 }}>
              {res.ok ? `✅ Tous les mots-clés essentiels (${res.found.length}/${d.mots.length})` : res.part ? `🟠 Incomplet : ${res.found.length}/${res.need} mots-clés` : '❌ Les mots-clés attendus manquent'}
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
              {d.mots.map((m, i) => {
                const f = res.found.includes(i);
                return <View key={i} style={{ paddingHorizontal: 9, paddingVertical: 4, borderRadius: rad(999), backgroundColor: f ? C.okSoft : C.card, borderWidth: 1, borderColor: f ? C.ok : C.bad }}>
                  <Text style={{ color: f ? C.ok : C.bad, fontWeight: '700', fontSize: 13 }}>{f ? '✓ ' : '✗ '}{plain(W(i))}</Text>
                </View>;
              })}
            </View>
            <Rich style={{ fontSize: 15 }}>{'<b>Réponse attendue :</b> ' + d.rep}</Rich>
            <Src x={it.x} />
          </Fb>
          <Row style={{ marginTop: 10 }}>
            {res.ok
              ? <Btn label="Suivant ➜" onPress={() => g(true, hint)} />
              : <>
                <Btn label="Suivant ➜" onPress={() => g(res.part, true)} />
                <Btn kind="ghost" small label="🙋 J'avais bon (autres mots)" onPress={() => g(true, true)} />
              </>}
          </Row>
        </FadeIn>
      )}
    </View>
  );
}

/* ---------- 🃏 Fiche à retourner ---------- */
function Card3D({ it, onGrade, onNext }) {
  const { C } = useApp();
  const x = it.x;
  const [flip, setFlip] = useState(false);
  const rot = useRef(new Animated.Value(0)).current;
  const dragX = useRef(new Animated.Value(0)).current;
  const gradeRef = useRef(null);
  gradeRef.current = (ok) => { onGrade(ok); onNext(); };
  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
    onPanResponderMove: (_, g) => dragX.setValue(g.dx),
    onPanResponderRelease: (_, g) => {
      if (Math.abs(g.dx) > 110 || Math.abs(g.vx) > 0.8) {
        const ok = g.dx > 0;
        Animated.timing(dragX, { toValue: ok ? 500 : -500, duration: 180, useNativeDriver: false }).start(() => gradeRef.current(ok));
      } else Animated.spring(dragX, { toValue: 0, useNativeDriver: false, speed: 18, bounciness: 8 }).start();
    },
    onPanResponderTerminate: () => Animated.spring(dragX, { toValue: 0, useNativeDriver: false }).start(),
  })).current;
  const rev = useMemo(() => (it.rev !== undefined ? it.rev : it.ch && it.ch.voc && it.ch.voc.dir && it.ch.voc.dir !== 'mot' ? pickDir(it.ch) === 'sens' : false), [it]);
  const turn = () => { Animated.spring(rot, { toValue: flip ? 0 : 1, useNativeDriver: true, speed: 12, bounciness: 6 }).start(); setFlip(!flip); };
  const answer = (ok) => { onGrade(ok); onNext(); };
  const face = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: rad(20), alignItems: 'center', justifyContent: 'center', padding: 20, backfaceVisibility: 'hidden' };
  const front = rot.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] });
  const back = rot.interpolate({ inputRange: [0, 1], outputRange: ['180deg', '360deg'] });
  return (
    <View>
      <Animated.View {...pan.panHandlers} style={{ transform: [{ translateX: dragX }, { rotate: dragX.interpolate({ inputRange: [-300, 0, 300], outputRange: ['-12deg', '0deg', '12deg'] }) }] }}>
        <Pressable onPress={turn} style={{ height: 230, marginVertical: 8 }}>
          <Animated.View style={[face, { backgroundColor: C.pri, transform: [{ perspective: 1000 }, { rotateY: front }] }]}>
            <Rich style={{ color: '#fff', fontSize: rev ? 18 : 23, fontWeight: '800', textAlign: 'center', lineHeight: rev ? 25 : 30 }}>{rev ? x.def : x.terme}</Rich>
            <Text style={{ color: '#fff', opacity: 0.75, marginTop: 14, fontSize: 13, fontWeight: '600' }}>Touche pour retourner ↻</Text>
          </Animated.View>
          <Animated.View style={[face, { backgroundColor: C.priSoft, transform: [{ perspective: 1000 }, { rotateY: back }] }]}>
            <Rich style={{ fontSize: rev ? 23 : 17, fontWeight: rev ? '800' : '400', textAlign: 'center', lineHeight: rev ? 30 : 25 }}>{rev ? x.terme : x.def}</Rich>
            {x.src ? <Text style={{ color: C.muted, fontSize: 11, marginTop: 10, textAlign: 'center' }} numberOfLines={2}>📄 « {plain(x.src)} »</Text> : null}
          </Animated.View>
          <Animated.View pointerEvents="none" style={{ position: 'absolute', top: 14, left: 14, backgroundColor: C.ok, borderRadius: rad(12), paddingVertical: 6, paddingHorizontal: 12, opacity: dragX.interpolate({ inputRange: [0, 90], outputRange: [0, 1], extrapolate: 'clamp' }) }}>
            <Text style={{ color: '#fff', ...T9() }}>✓ Je savais</Text>
          </Animated.View>
          <Animated.View pointerEvents="none" style={{ position: 'absolute', top: 14, right: 14, backgroundColor: C.bad, borderRadius: rad(12), paddingVertical: 6, paddingHorizontal: 12, opacity: dragX.interpolate({ inputRange: [-90, 0], outputRange: [1, 0], extrapolate: 'clamp' }) }}>
            <Text style={{ color: '#fff', ...T9() }}>↺ À revoir</Text>
          </Animated.View>
        </Pressable>
      </Animated.View>
      <Text style={{ color: C.muted, fontSize: 12, textAlign: 'center' }}>Glisse à droite si tu savais, à gauche pour revoir</Text>
      <Row style={{ flexWrap: 'nowrap', marginTop: 6 }}>
        <Btn flex kind="sec" label="🔁 À revoir" onPress={() => answer(false)} />
        <Btn flex label="✅ Je savais" onPress={() => answer(true)} />
      </Row>
    </View>
  );
}
