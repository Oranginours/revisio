// 📖 Lecture guidée : on apprend le cours avant d'être interrogé. Le personnage traverse un décor par partie,
// une seule chose à l'écran à la fois : deviner, lire, placer, imaginer, raconter, puis retenir.
import { rad, T9 } from './look';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, Pressable, Animated, Easing, Platform } from 'react-native';
import { useApp, Card, Txt, Rich, Btn, Row, FadeIn, Input, toast } from './ui';
import { S, commit, persistSoon, matOf } from './store';
import { stripTags, norm, shuffle, today, buildCloze, askable, promptAutrement } from './logic';
import { partsOf, partDone, partOf, setKnown, learned } from './apprendre';
import { pointsOf } from './cours';
import { Bloc, How, Schema } from './blocs';
import { Avatar, AvatarPic, Decor, Px } from './avatar';
import { PixBurst, SpringIn, Confetti, CountUp, buzz } from './juice';
import { gemini, hasAI } from './ai';
import { addXp } from './progress';
import { questEvent } from './streak';
import { setInSession, takeRewards, reward } from './rewards';
import { playing, toggleMusic, canPlay, zone } from './musique';

const ND = Platform.OS !== 'web';
const SCENES = ['foret', 'plage', 'neige', 'biblio', 'espace', 'arcade', 'chambre'];
const PART_XP = 25;
const pl = (n, w) => `${n} ${w}${n > 1 ? 's' : ''}`;
const pick = (a, n) => a[Math.abs(n) % a.length];
const g = (ch) => { const x = (ch.guide = ch.guide || {}); ['done', 'flous', 'astuces', 'expl', 'xp'].forEach((k) => { x[k] = x[k] || {}; }); return x; };

/* ---------- Ce que dit le personnage ---------- */
const SAY = {
  devine: ['Avant de lire, essaie de deviner. Se tromper ici aide à retenir la suite.', 'Aucune pression : on cherche, puis on vérifie en lisant.', 'Ton cerveau retient mieux une réponse qu\'il a d\'abord cherchée.'],
  point: ['Lis-le, puis redis-le dans ta tête sans regarder.', 'Demande-toi : pourquoi est-ce vrai ?', 'Redis-le avec tes propres mots.', 'Quel lien avec ce que tu viens de lire ?', 'Trouve un exemple que tu connais.', 'Imagine que tu dois l\'expliquer à quelqu\'un.', 'Fais-en une image dans ta tête, même bizarre.', 'Prends ton temps. Mieux vaut comprendre que finir vite.'],
  clair: ['Très bien, on continue.', 'Parfait.', 'Voilà, une idée de plus.', 'Bien. La suite.'],
  flou: ['Aucun problème : savoir ce qui est flou, c\'est déjà avancer. On y reviendra.'],
  schema: ['Regarde d\'abord l\'ensemble, puis touche chaque légende.', 'Suis le schéma du doigt, dans un ordre logique.'],
  place: ['À toi de placer les légendes. Ensuite, redessine-le sur une feuille.'],
  tableau: ['Cherche ce qui change d\'une ligne à l\'autre, puis cache-le et retrouve-le.'],
  carte: ['Pars du centre, puis retrouve chaque branche de mémoire.'],
  chaine: ['Suis les étapes en disant « donc » entre chacune.'],
  frise: ['Raconte-toi l\'histoire, d\'une date à la suivante.'],
  methode: ['Repère la première étape : c\'est elle qui lance tout.'],
  attention: ['L\'erreur classique. La connaître, c\'est déjà l\'éviter.'],
  astuce: ['Un moyen simple de t\'en souvenir. Invente le tien s\'il te parle plus.'],
  analogie: ['Comparer avec ce que tu connais aide à comprendre.'],
  texte: ['Lis calmement, puis résume en une phrase.'],
  ordre: ['Remets les étapes dans l\'ordre, de tête.'],
  retenir: ['Voici la phrase à garder. Complète-la.', 'L\'essentiel de la partie tient dans cette phrase.'],
  image: ['Ferme les yeux. Plus l\'image est précise, mieux elle reste.'],
  raconter: ['Parle à voix haute : si tu sais l\'expliquer, tu sais.'],
  relier: ['Associe chaque mot à son sens.'],
  exemple: ['Un exemple concret vaut de longues explications.'],
  fin: ['Partie terminée. Tu peux être fier de toi.', 'Une partie de plus. Ça avance vraiment.', 'Beau travail. Respire, puis on voit la suite.'],
};
const TOMORROW = [
  'Demain, redis les phrases à retenir de mémoire avant de rouvrir le cours : c\'est le meilleur moment pour les fixer.',
  'Ce soir, repasse le cours dans ta tête pendant deux minutes avant de dormir. Le sommeil aide à le ranger.',
  'Reviens dans deux ou trois jours : revoir juste avant d\'oublier est plus efficace que tout relire d\'un coup.',
  'Prends une feuille blanche et écris tout ce dont tu te souviens. Ce qui manque te dira quoi revoir.',
];

/* ---------- Étapes d'une partie ---------- */
export function keysOfPart(r) {
  const all = [...pointsOf(r), r.retenir || '', ...(r.blocs || []).filter((b) => b.type === 'schema').flatMap((b) => b.legendes.map((l) => `<b>${l.n}</b>`))].join(' ');
  const out = [];
  [...all.matchAll(/<b>(.*?)<\/b>/g)].forEach((m) => { const w = stripTags(m[1]).trim().replace(/[.,;:]$/, ''); if (w.length > 2 && w.length < 34 && !out.some((x) => norm(x) === norm(w))) out.push(w); });
  return out;
}
export function makeSteps(ch, o, light, n) {
  const r = o.r, keys = keysOfPart(r), txt = norm([r.titre, r.texte, ...pointsOf(r)].join(' ')), st = [{ t: 'titre' }];
  const foreign = shuffle([...partsOf(ch).filter((x) => x.i !== o.i).flatMap((x) => keysOfPart(x.r)), ...ch.pack.vocab.map((v) => stripTags(v.terme))].filter((w) => w.length < 30 && !txt.includes(norm(w))));
  const other = foreign.filter((w, i) => foreign.findIndex((x) => norm(x) === norm(w)) === i).slice(0, 3);
  if (!light && keys.length >= 3 && other.length >= 2) st.push({ t: 'devine', mine: shuffle(keys).slice(0, 3), other });
  const blocs = (r.blocs || []), schemas = blocs.filter((b) => b.type === 'schema'), rest = blocs.filter((b) => b.type !== 'schema');
  pointsOf(r).forEach((p, j) => st.push({ t: 'point', p, j }));
  schemas.forEach((b) => { st.push({ t: 'schema', b }); if (b.img && b.legendes.filter((l) => l.rel).length > 1) st.push({ t: 'place', b }); });
  rest.forEach((b) => { st.push({ t: 'bloc', b }); if (['chaine', 'frise', 'methode'].includes(b.type) && !b.boucle && b.etapes.length >= 3 && b.etapes.length <= 7) st.push({ t: 'ordre', b }); });
  if (r.exemple) st.push({ t: 'exemple' });
  if (!light) {
    const voc = ch.pack.vocab.filter((x, i) => !(ch.skip || {})['v' + i] && partOf(ch, { t: 'v', x }) === o.i).slice(0, 4);
    const acts = [...(voc.length >= 3 ? [{ t: 'relier', voc }] : []), ...(keys.length >= 2 ? [{ t: 'raconter', keys: keys.slice(0, 6) }, { t: 'image', keys: shuffle(keys).slice(0, 2) }] : [])];
    if (acts.length) st.push(acts[n % acts.length]);
  }
  if (r.retenir) {
    const words = keys.length ? keys : [];
    let c = buildCloze(r.retenir, words, 3);
    if (!c.gaps) c = buildCloze(r.retenir, stripTags(r.retenir).split(/[^A-Za-zÀ-ÿ]+/).filter((w) => w.length > 6).sort((a, b) => b.length - a.length).slice(0, 2), 2);
    st.push({ t: 'retenir', c });
  }
  st.push({ t: 'fin' });
  return st;
}

/* ---------- Le décor : le personnage avance à chaque étape ---------- */
function Trail({ scene, pos, say, joy, sad }) {
  const { C } = useApp();
  const [w, setW] = useState(0);
  const x = useRef(new Animated.Value(pos)).current, walk = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(x, { toValue: pos, duration: 650, easing: Easing.inOut(Easing.quad), useNativeDriver: ND }).start();
    const s = (v) => Animated.timing(walk, { toValue: v, duration: 105, useNativeDriver: ND });
    Animated.sequence([s(1), s(0), s(1), s(0), s(1), s(0)]).start();
  }, [pos]);
  const H = 84, aw = H * 0.86, run = Math.max(0, w - aw - 34);
  const tx = x.interpolate({ inputRange: [0, 1], outputRange: [0, run], extrapolate: 'clamp' });
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: 196, borderRadius: rad(22), overflow: 'hidden', marginBottom: 12, backgroundColor: '#1A1630', borderWidth: C.px ? 2 : 0, borderBottomWidth: C.px ? 5 : 0, borderColor: C.edge }}>
      <Decor k={scene} />
      <View style={{ position: 'absolute', right: 10, bottom: 12 }}><Px name="flag" size={34} tint="#FFFFFF" /></View>
      {w > 0 && <Animated.View style={{ position: 'absolute', left: 8, bottom: 6, transform: [{ translateX: tx }, { translateY: walk.interpolate({ inputRange: [0, 1], outputRange: [0, -6] }) }] }}><PixBurst trigger={joy} n={16} r={70} size={7} /><Avatar height={H} joy={joy} sad={sad} /></Animated.View>}
      {!!say && w > 0 && (
        <SpringIn key={say} from={0.75} style={{ position: 'absolute', left: 10, right: 10, top: 10 }}>
          <View style={{ backgroundColor: '#FFFFFF', borderWidth: 3, borderColor: '#1A1630', borderRadius: rad(C.px ? 3 : 12), paddingVertical: 8, paddingHorizontal: 12 }}><Text style={{ color: '#1A1630', fontWeight: '700', fontSize: 14.5, lineHeight: 20 }}>{say}</Text></View>
          <Animated.View style={{ width: 10, height: 10, marginLeft: aw / 2 - 8, backgroundColor: '#1A1630', transform: [{ translateX: tx }] }} />
        </SpringIn>
      )}
    </View>
  );
}

/* ---------- Texte qui apparaît mot à mot, mots-clés à découvrir ---------- */
function splitWords(html) {
  const out = []; let st = { b: 0, i: 0, sub: 0, sup: 0 }, cur = [], grp = -1;
  const end = () => { if (cur.length) { const k = cur.find((r) => r.b); out.push({ runs: cur, g: k ? k.g : -1 }); cur = []; } };
  String(html || '').split(/(<\/?(?:sub|sup|b|i)>)/).forEach((p) => {
    const m = p.match(/^<(\/?)(sub|sup|b|i)>$/);
    if (m) { if (m[2] === 'b' && !m[1]) grp++; st = { ...st, [m[2]]: Math.max(0, st[m[2]] + (m[1] ? -1 : 1)) }; return; }
    p.split(/(\s+)/).forEach((w) => { if (!w) return; if (/^\s+$/.test(w)) end(); else cur.push({ w, b: st.b > 0, i: st.i > 0, s: st.sub > 0 || st.sup > 0, g: st.b > 0 ? grp : -1 }); });
  });
  end(); return out;
}
function Words({ html, size = 21, hide = 0 }) {
  const { C } = useApp();
  const ws = useMemo(() => splitWords(html), [html]);
  const gs = useMemo(() => shuffle([...new Set(ws.filter((w) => w.g >= 0).map((w) => w.g))]).slice(0, hide), [html]);
  const vs = useRef(ws.map(() => new Animated.Value(0))).current;
  const [open, setOpen] = useState({});
  const anim = useRef(null);
  useEffect(() => { anim.current = Animated.stagger(Math.min(55, 1600 / ws.length), vs.map((v) => Animated.spring(v, { toValue: 1, friction: 7, tension: 120, useNativeDriver: ND }))); anim.current.start(); return () => anim.current.stop(); }, []);
  const all = () => { if (anim.current) anim.current.stop(); vs.forEach((v) => v.setValue(1)); };
  return (
    <Pressable onPress={all} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' }}>
      {ws.map((w, k) => {
        const hid = gs.includes(w.g) && !open[w.g];
        const txt = <Text style={{ fontSize: size, lineHeight: size * 1.5, color: w.g >= 0 ? C.priInk : C.ink, fontWeight: w.g >= 0 ? '800' : '500', opacity: hid ? 0 : 1 }}>{w.runs.map((r, j) => <Text key={j} style={r.s ? { fontSize: size * 0.68 } : r.i ? { fontStyle: 'italic' } : null}>{r.w}</Text>)}</Text>;
        return (
          <Animated.View key={k} style={{ marginRight: size * 0.28, opacity: vs[k], transform: [{ translateY: vs[k].interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }}>
            {hid ? <Pressable accessibilityLabel="Mot caché" onPress={() => { buzz(10); setOpen({ ...open, [w.g]: 1 }); }} style={{ backgroundColor: C.pri, borderRadius: rad(8), paddingHorizontal: 5, marginVertical: 1 }}>{txt}</Pressable>
              : open[w.g] ? <SpringIn from={0.6}><View style={{ backgroundColor: C.priSoft, borderRadius: rad(8), paddingHorizontal: 5, marginVertical: 1 }}>{txt}</View></SpringIn> : txt}
          </Animated.View>
        );
      })}
    </Pressable>
  );
}

const Tile = ({ label, onPress, state, big }) => {
  const { C } = useApp();
  const bg = state === 'ok' ? C.okSoft : state === 'bad' ? C.badSoft : state === 'sel' ? C.priSoft : C.card, bc = state === 'ok' ? C.ok : state === 'bad' ? C.bad : state === 'sel' ? C.pri : C.px ? C.edge : C.line;
  return <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => ({ backgroundColor: bg, borderWidth: 2, borderBottomWidth: 4, borderColor: bc, borderRadius: rad(14), paddingVertical: big ? 13 : 10, paddingHorizontal: 14, opacity: state === 'off' ? 0.35 : 1, transform: [{ translateY: pressed ? 2 : 0 }] })}><Text style={{ color: state === 'ok' ? C.ok : state === 'bad' ? C.bad : C.ink, fontWeight: '700', fontSize: 15.5 }}>{label}</Text></Pressable>;
};

/* ---------- Activités ---------- */
function Devine({ s, next, cheer }) {
  const [sel, setSel] = useState([]);
  const [ok, setOk] = useState(false);
  const all = useMemo(() => shuffle([...s.mine, ...s.other]), []);
  const n = s.mine.filter((w) => sel.includes(w)).length;
  return (
    <View>
      <Txt bold style={{ fontSize: 18, marginBottom: 4 }}>Quels mots vas-tu rencontrer dans cette partie ?</Txt>
      <Txt muted style={{ marginBottom: 12 }}>Il y en a 3. Suis ton intuition.</Txt>
      <Row>{all.map((w) => <Tile key={w} label={w} state={ok ? (s.mine.includes(w) ? 'ok' : sel.includes(w) ? 'bad' : 'off') : sel.includes(w) ? 'sel' : ''} onPress={ok ? undefined : () => { buzz(6); setSel(sel.includes(w) ? sel.filter((x) => x !== w) : sel.length < 3 ? [...sel, w] : sel); }} />)}</Row>
      {ok && <FadeIn><Txt style={{ marginTop: 12 }}>{n === 3 ? 'Tout trouvé. Tu as déjà de bonnes bases.' : n ? `${pl(n, 'mot')} sur 3. Repère les autres pendant ta lecture.` : 'C\'est tout nouveau, et c\'est normal. Repère les mots en vert en lisant.'}</Txt></FadeIn>}
      <Btn label={ok ? 'Lire la partie' : 'Vérifier'} disabled={!ok && sel.length < 3} style={{ marginTop: 16 }} onPress={() => { if (ok) next(); else { setOk(true); if (n) cheer(); } }} />
    </View>
  );
}

function Point({ ch, o, s, total, next, react }) {
  const { C } = useApp();
  const G = g(ch), key = `${o.i}:${s.j}`;
  const [flou, setFlou] = useState(false);
  const [ex, setEx] = useState(G.expl[key] || '');
  const [load, setLoad] = useState(false);
  const ask = async () => {
    setLoad(true);
    try { const r = await gemini({ apiKey: S.settings.apiKey, model: S.settings.model, prompt: promptAutrement(ch, matOf(ch).nom, o.r.titre, s.p) }); const t = String((r && r.explication) || ''); if (!t) throw new Error("L'IA n'a pas répondu. Réessaie."); G.expl[key] = t; setEx(t); persistSoon(); } catch (e) { toast(e.message, 'bad'); }
    setLoad(false);
  };
  return (
    <View>
      <Text style={{ color: C.muted, fontWeight: '700', fontSize: 13, marginBottom: 8 }}>Idée {s.j + 1} sur {total}</Text>
      <Words html={s.p} hide={s.j % 2 === 1 ? 1 : 0} />
      {/<b>/.test(s.p) && s.j === 1 && <Txt muted style={{ fontSize: 13, marginTop: 8 }}>Cherche le mot caché, puis touche-le.</Txt>}
      {!flou ? (
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 20 }}>
          <Btn flex kind="sec" label="C'est flou" onPress={() => { G.flous[key] = 1; setFlou(true); react('flou'); persistSoon(); }} />
          <Btn flex label="C'est clair" onPress={() => { delete G.flous[key]; react('clair'); next(); }} />
        </View>
      ) : (
        <FadeIn>
          <View style={{ backgroundColor: C.priSoft, borderRadius: rad(14), padding: 13, marginTop: 16 }}>
            {ex ? <><Txt bold style={{ color: C.priInk }}>Dit autrement</Txt><Txt style={{ marginTop: 3 }}>{ex}</Txt></> : <Txt>Relis lentement, mot par mot. Puis demande-toi ce que chaque mot important veut dire.</Txt>}
            {!ex && hasAI() && <Btn small kind="sec" label={load ? 'Un instant…' : 'Expliquer autrement'} disabled={load} style={{ marginTop: 10, alignSelf: 'flex-start' }} onPress={ask} />}
          </View>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
            <Btn flex kind="sec" label="Revoir à la fin" onPress={next} />
            <Btn flex label="C'est plus clair" onPress={() => { delete G.flous[key]; react('clair'); next(); }} />
          </View>
        </FadeIn>
      )}
    </View>
  );
}

function Retenir({ r, c, next, cheer, miss }) {
  const { C } = useApp();
  const gaps = c.tokens.filter((t) => t.gap), [n, setN] = useState(0), [bad, setBad] = useState('');
  const [bank, setBank] = useState(() => shuffle(gaps.map((t) => t.ans)));
  const done = n >= gaps.length;
  const tap = (w, k) => { if (norm(w) === norm(gaps[n].ans)) { setN(n + 1); setBad(''); setBank(bank.filter((_, i) => i !== k)); cheer(n + 1 >= gaps.length); } else { setBad(w + k); miss(); } };
  return (
    <View>
      <Text style={{ color: C.priInk, ...T9(), fontSize: 18, marginBottom: 10 }}>À retenir</Text>
      {gaps.length && !done ? (
        <Text style={{ fontSize: 20, lineHeight: 34, color: C.ink, fontWeight: '600' }}>{c.tokens.map((t, k) => (!t.gap ? t.t : t.id < n ? <Text key={k} style={{ color: C.ok, fontWeight: '800' }}>{t.ans}</Text> : <Text key={k} style={{ color: t.id === n ? C.pri : C.muted, fontWeight: '800' }}>{t.id === n ? '______' : '……'}</Text>))}</Text>
      ) : <Rich style={{ fontSize: 20, lineHeight: 31, fontWeight: '600' }}>{r.retenir}</Rich>}
      {!done && <Row style={{ marginTop: 16 }}>{bank.map((w, k) => <Tile key={w + k} label={w} state={bad === w + k ? 'bad' : ''} onPress={() => tap(w, k)} />)}</Row>}
      {done && <FadeIn><Txt muted style={{ marginTop: 12 }}>Ferme les yeux et redis-la en entier. Recommence jusqu'à ne plus hésiter.</Txt><Btn label="Je l'ai redite" style={{ marginTop: 14 }} onPress={next} /></FadeIn>}
    </View>
  );
}

function Ordre({ b, next, cheer, miss }) {
  const { C } = useApp();
  const [bank, setBank] = useState(() => { const a = b.etapes.map((e, i) => i); let x = shuffle(a); if (x.every((v, i) => v === i)) x = x.reverse(); return x; });
  const [n, setN] = useState(0), [bad, setBad] = useState(-1);
  const ok = (i) => norm(b.etapes[i].t) === norm(b.etapes[n].t);
  return (
    <View>
      <Txt bold style={{ fontSize: 18, marginBottom: 10 }}>{b.titre ? stripTags(b.titre) + ' : dans quel ordre ?' : 'Dans quel ordre ?'}</Txt>
      {b.etapes.slice(0, n).map((e, i) => <SpringIn key={i} from={0.85}><View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', marginBottom: 7 }}><View style={{ width: 28, height: 28, borderRadius: rad(9), backgroundColor: C.ok, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: '#fff', ...T9() }}>{i + 1}</Text></View><Rich style={{ flex: 1, fontWeight: '700' }}>{e.t + (b.type === 'frise' && e.d ? ` (${e.d})` : '')}</Rich></View></SpringIn>)}
      <View style={{ gap: 8, marginTop: 8 }}>{bank.map((i) => <Tile key={i} big label={stripTags(b.etapes[i].t)} state={bad === i ? 'bad' : ''} onPress={() => { if (ok(i)) { setBank(bank.filter((x) => x !== i)); setBad(-1); setN(n + 1); cheer(bank.length === 1); } else { setBad(i); miss(); } }} />)}</View>
      {!bank.length && <Btn label="Continuer" style={{ marginTop: 14 }} onPress={next} />}
    </View>
  );
}

function Relier({ voc, next, cheer, miss }) {
  const [a, setA] = useState(-1), [ok, setOk] = useState([]), [bad, setBad] = useState(-1);
  const defs = useMemo(() => shuffle(voc.map((_, i) => i)), []);
  const end = ok.length === voc.length;
  return (
    <View>
      <Txt bold style={{ fontSize: 18, marginBottom: 10 }}>{a < 0 || end ? 'Touche un mot, puis son sens.' : `Que veut dire « ${stripTags(voc[a].terme)} » ?`}</Txt>
      <Row>{voc.map((v, i) => <Tile key={i} label={stripTags(v.terme)} state={ok.includes(i) ? 'ok' : a === i ? 'sel' : ''} onPress={ok.includes(i) ? undefined : () => { buzz(6); setA(i); setBad(-1); }} />)}</Row>
      <View style={{ gap: 8, marginTop: 16 }}>{defs.map((i) => <Tile key={i} big label={stripTags(voc[i].def)} state={ok.includes(i) ? 'ok' : bad === i ? 'bad' : ''} onPress={ok.includes(i) || a < 0 ? undefined : () => { if (i === a) { const o = [...ok, i]; setOk(o); setA(-1); setBad(-1); cheer(o.length === voc.length); } else { setBad(i); miss(); } }} />)}</View>
      {end && <Btn label="Continuer" style={{ marginTop: 14 }} onPress={next} />}
    </View>
  );
}

// Image mentale : 12 secondes les yeux fermés, le téléphone vibre à la fin
function Mentale({ r, keys, next }) {
  const { C } = useApp();
  const [on, setOn] = useState(0);
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { if (on !== 1) return undefined; const a = Animated.timing(v, { toValue: 1, duration: 12000, easing: Easing.linear, useNativeDriver: ND }); a.start(({ finished }) => { if (finished) { buzz([0, 60, 90, 60]); setOn(2); } }); return () => a.stop(); }, [on]);
  return (
    <View style={{ alignItems: 'center' }}>
      <Txt bold center style={{ fontSize: 19 }}>Fabrique une image dans ta tête</Txt>
      <Txt center style={{ marginTop: 8 }}>Imagine une scène où l'on voit <Text style={{ fontWeight: '800', color: C.priInk }}>{keys[0]}</Text> et <Text style={{ fontWeight: '800', color: C.priInk }}>{keys[1]}</Text>. Ajoute une couleur, un bruit, un mouvement.</Txt>
      <View style={{ width: 120, height: 120, marginVertical: 20, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View style={{ position: 'absolute', width: 120, height: 120, borderRadius: rad(60), backgroundColor: C.pri, opacity: 0.22, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 0.35] }) }] }} />
        <AvatarPic cut="tete" height={62} mood={on === 1 ? 'clin' : on === 2 ? 'joie' : ''} />
      </View>
      <Btn label={on === 0 ? 'Fermer les yeux, 12 secondes' : on === 1 ? 'Imagine…' : 'J\'ai mon image'} disabled={on === 1} onPress={() => (on === 0 ? setOn(1) : next())} style={{ alignSelf: 'stretch' }} />
      {on < 2 && <Btn kind="ghost" small label="Passer" style={{ marginTop: 10 }} onPress={next} />}
    </View>
  );
}

function Raconter({ r, keys, next, cheer }) {
  const [st, setSt] = useState(0), [said, setSaid] = useState([]);
  const miss = keys.filter((k) => !said.includes(k));
  return (
    <View>
      <Txt bold style={{ fontSize: 19 }}>{st ? 'Qu\'as-tu dit ?' : 'Raconte-moi'}</Txt>
      {!st ? <>
        <Txt style={{ marginTop: 6 }}>Explique « {stripTags(r.titre)} » à voix haute, sans regarder, comme si je n'avais jamais suivi ce cours.</Txt>
        <Btn label="J'ai fini d'expliquer" style={{ marginTop: 18 }} onPress={() => setSt(1)} />
      </> : <>
        <Txt muted style={{ marginVertical: 8 }}>Touche les mots que tu as utilisés. Sois honnête, c'est pour toi.</Txt>
        <Row>{keys.map((k) => <Tile key={k} label={k} state={said.includes(k) ? 'ok' : st === 2 ? 'bad' : ''} onPress={st === 2 ? undefined : () => { buzz(8); setSaid(said.includes(k) ? said.filter((x) => x !== k) : [...said, k]); }} />)}</Row>
        {st === 2 && <FadeIn><Txt style={{ marginTop: 12 }}>{miss.length ? `Refais une phrase avec : ${miss.slice(0, 3).join(', ')}.` : 'Rien d\'oublié. Tu maîtrises cette partie.'}</Txt></FadeIn>}
        <Btn label={st === 2 ? 'Continuer' : 'Voir ce qui manque'} style={{ marginTop: 16 }} onPress={() => { if (st === 2) next(); else { setSt(2); if (said.length) cheer(!miss.length); } }} />
      </>}
    </View>
  );
}

// Respiration : 3 cycles, 4 s pour inspirer, 6 s pour souffler
function Souffle({ onDone }) {
  const { C } = useApp();
  const v = useRef(new Animated.Value(0.45)).current, [inn, setIn] = useState(true), [n, setN] = useState(1);
  useEffect(() => {
    let on = true;
    const run = (k) => { if (!on) return; if (k > 3) { onDone(); return; } setN(k); setIn(true); Animated.timing(v, { toValue: 1, duration: 4000, easing: Easing.inOut(Easing.quad), useNativeDriver: ND }).start(({ finished }) => { if (!finished || !on) return; setIn(false); Animated.timing(v, { toValue: 0.45, duration: 6000, easing: Easing.inOut(Easing.quad), useNativeDriver: ND }).start((e) => { if (e.finished) run(k + 1); }); }); };
    run(1); return () => { on = false; v.stopAnimation(); };
  }, []);
  return (
    <Card style={{ alignItems: 'center', paddingVertical: 30 }}>
      <View style={{ width: 210, height: 210, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View style={{ position: 'absolute', width: 210, height: 210, borderRadius: rad(105), backgroundColor: C.pri, opacity: 0.25, transform: [{ scale: v }] }} />
        <Text style={{ color: C.priInk, ...T9(), fontSize: 25 }}>{inn ? 'Inspire' : 'Souffle'}</Text>
      </View>
      <Txt muted>{n} sur 3. Relâche les épaules.</Txt>
      <Btn kind="ghost" small label="Passer" style={{ marginTop: 14 }} onPress={onDone} />
    </Card>
  );
}

/* ---------- Fin d'une partie ---------- */
function FinPartie({ ch, o, gain, more, goal, onNext, onStop }) {
  const { C } = useApp();
  const G = g(ch), [ed, setEd] = useState(false), [t, setT] = useState(G.astuces[o.i] || '');
  const ia = (o.r.blocs || []).find((b) => b.type === 'astuce');
  return (
    <View style={{ alignItems: 'center' }}>
      <SpringIn><Px name="star" size={72} /></SpringIn>
      <Text style={{ color: C.ink, ...T9(), fontSize: 23, marginTop: 8, textAlign: 'center' }}>Partie apprise</Text>
      {gain > 0 && <CountUp to={gain} delay={300} prefix="+" suffix=" XP" style={{ color: '#E58A00', ...T9(), fontSize: 20, marginTop: 2 }} />}
      {ed ? (
        <View style={{ alignSelf: 'stretch', marginTop: 14 }}>
          <Txt muted>Une phrase, un sigle, une image : ce qui t'aidera à t'en souvenir.</Txt>
          <Input multiline value={t} onChangeText={setT} placeholder={ia ? stripTags(ia.t) : 'Mon astuce…'} style={{ marginTop: 8, minHeight: 70 }} />
          <Btn small label="Enregistrer" style={{ marginTop: 8, alignSelf: 'flex-start' }} onPress={() => { if (t.trim()) G.astuces[o.i] = t.trim(); else delete G.astuces[o.i]; commit(); setEd(false); }} />
        </View>
      ) : <Btn kind="ghost" small label={G.astuces[o.i] ? 'Modifier mon astuce' : 'Écrire mon astuce pour m\'en souvenir'} style={{ marginTop: 14 }} onPress={() => setEd(true)} />}
      <View style={{ alignSelf: 'stretch', gap: 10, marginTop: 18 }}>
        {more && goal && <Btn label="Partie suivante" onPress={onNext} />}
        <Btn kind={more && goal ? 'sec' : 'pri'} label={more && goal ? 'M\'arrêter ici' : 'Voir mon bilan'} onPress={onStop} />
        {more && !goal && <Btn kind="sec" label="Encore une partie" onPress={onNext} />}
      </View>
    </View>
  );
}

/* ---------- Points flous, puis bilan ---------- */
function Flous({ ch, list, onDone }) {
  const [k, setK] = useState(0);
  const f = list[k], nx = () => { if (k + 1 < list.length) setK(k + 1); else onDone(); };
  return (
    <Card>
      <Txt muted style={{ marginBottom: 6 }}>Point flou {k + 1} sur {list.length}, {stripTags(f.o.r.titre)}</Txt>
      <Words key={f.key} html={f.p} />
      {!!g(ch).expl[f.key] && <Txt muted style={{ marginTop: 10 }}>{g(ch).expl[f.key]}</Txt>}
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
        <Btn flex kind="sec" label="Encore flou" onPress={nx} />
        <Btn flex label="C'est clair" onPress={() => { delete g(ch).flous[f.key]; buzz(14); persistSoon(); nx(); }} />
      </View>
    </Card>
  );
}
function Flip({ o }) {
  const { C } = useApp();
  const v = useRef(new Animated.Value(1)).current, [b, setB] = useState(false);
  const turn = () => { buzz(8); Animated.timing(v, { toValue: 0.02, duration: 120, useNativeDriver: ND }).start(() => { setB((x) => !x); Animated.spring(v, { toValue: 1, friction: 6, useNativeDriver: ND }).start(); }); };
  return (
    <Animated.View style={{ transform: [{ scaleX: v }], marginBottom: 10 }}>
      <Pressable onPress={turn} style={{ backgroundColor: b ? C.card : C.pri, borderRadius: rad(18), padding: 16, minHeight: 76, justifyContent: 'center', borderWidth: 2, borderBottomWidth: C.px ? 5 : 2, borderColor: C.px ? C.edge : C.pri }}>
        {b ? <Rich style={{ fontSize: 16, lineHeight: 24, fontWeight: '600' }}>{o.r.retenir || pointsOf(o.r)[0] || ''}</Rich> : <><Rich style={{ color: '#fff', fontWeight: '800', fontSize: 17 }}>{o.r.titre}</Rich><Text style={{ color: '#fff', opacity: 0.9, fontSize: 13.5, marginTop: 3 }}>Redis la phrase à retenir, puis touche.</Text></>}
      </Pressable>
    </Animated.View>
  );
}
function Bilan({ ch, done, xp, mins }) {
  const { C, go } = useApp();
  const n = askable(ch).length, left = partsOf(ch).filter((o) => !partDone(ch, o.i)).length;
  return (
    <View>
      <Card style={{ alignItems: 'center', overflow: 'hidden' }}>
        <Avatar height={120} joy={1} />
        <Text style={{ color: C.ink, ...T9(), fontSize: 24, marginTop: 8, textAlign: 'center' }}>{left ? `${pl(done.length, 'partie')} apprise${done.length > 1 ? 's' : ''}` : 'Tout le cours est lu'}</Text>
        <Txt muted center>{[xp ? `+${xp} XP` : '', `${Math.max(1, mins)} min`, left ? `encore ${pl(left, 'partie')}` : ''].filter(Boolean).join(', ')}</Txt>
      </Card>
      <Txt bold style={{ marginBottom: 8 }}>Dernier tour, de mémoire</Txt>
      {done.map((o) => <Flip key={o.i} o={o} />)}
      <Card style={{ backgroundColor: C.priSoft }}><Txt bold style={{ color: C.priInk }}>Pour la suite</Txt><Txt style={{ marginTop: 3 }}>{pick(TOMORROW, Math.floor(Date.now() / 864e5))}</Txt></Card>
      {n > 0 && <Btn label="Me tester sur ce que j'ai appris" onPress={() => go({ name: 'session', mode: 'chapitre', chId: ch.id, back: { name: 'ch', id: ch.id, tab: 'cours' } })} />}
      <Btn kind="sec" label="Terminer" style={{ marginTop: 10 }} onPress={() => go({ name: 'home' })} />
    </View>
  );
}

/* ---------- L'écran ---------- */
export function Guide({ id }) {
  const { C, go } = useApp();
  const ch = S.chs[id], G = g(ch), parts = partsOf(ch);
  const [st, setSt] = useState({ ph: 'depart' });
  const [say, setSay] = useState('');
  const [joy, setJoy] = useState(0), [sad, setSad] = useState(0), [boom, setBoom] = useState(0);
  const run = useRef({ done: [], xp: 0, t0: Date.now(), goal: 9, light: false }).current;
  useEffect(() => { setInSession(true); return () => { const q = takeRewards(); setInSession(false); q.forEach(reward); zone(''); commit(); }; }, []);
  const o = st.o, steps = st.steps, s = steps && steps[st.k];

  const open = (o2, k = 0) => {
    const n = parts.findIndex((x) => x.i === o2.i);
    const steps2 = makeSteps(ch, o2, run.light, n + (ch.created || 0));
    const k2 = Math.min(k, steps2.length - 2);
    setSt({ ph: 'pas', o: o2, n, steps: steps2, k: k2 }); speak(steps2[k2], n); zone('lecture');
  };
  const speak = (x, n) => { const a = SAY[x.t === 'bloc' ? x.b.type : x.t]; setSay(x.t === 'titre' ? (o || n ? `Étape ${n + 1} du voyage. On y va.` : 'On découvre la première partie ensemble.') : a ? pick(a, (x.j || 0) + n * 3) : ''); };
  const cheer = (big) => { setJoy((x) => x + 1); buzz(big ? [0, 20, 50, 35] : 14); };
  const miss = () => { setSad((x) => x + 1); buzz([0, 30, 50, 30]); };
  const react = (k) => { if (k === 'clair') buzz(12); setSay(pick(SAY[k], Math.floor(Math.random() * 9))); };
  const next = () => {
    const k = st.k + 1, x = steps[k];
    if (!x) return;
    if (x.t === 'fin') {
      // XP une seule fois par partie et par jour
      const first = G.xp[o.i] !== today();
      G.done[o.i] = today(); G.xp[o.i] = today(); delete G.pos; ch.seenAt = Date.now();
      if (!run.done.some((y) => y.i === o.i)) run.done.push(o);
      st.gain = first ? PART_XP : 0; run.xp += st.gain;
      if (first) { addXp(PART_XP); questEvent('guide'); }
      setJoy((y) => y + 1); setBoom((y) => y + 1); buzz([0, 25, 60, 25, 60, 50]); zone('passage'); commit();
    } else { G.pos = { i: o.i, k }; persistSoon(); }
    speak(x, st.n); setSt({ ...st, k });
  };
  const todo = () => parts.find((x) => !run.done.some((y) => y.i === x.i) && !partDone(ch, x.i));
  const following = () => todo() || parts.find((x) => x.i > (o ? o.i : -1) && !run.done.some((y) => y.i === x.i));
  const stop = () => {
    const f = Object.keys(G.flous).map((key) => { const [i, j] = key.split(':').map(Number), q = parts.find((x) => x.i === i), p = q && pointsOf(q.r)[j]; return p ? { key, o: q, p } : null; }).filter((x) => x && partDone(ch, x.o.i));
    const q = takeRewards(); setInSession(false); q.forEach(reward); // les récompenses s'affichent sur le bilan, pas dans la session qui suit
    zone('fin'); setSay(''); setSt(f.length ? { ph: 'flous', f } : { ph: 'bilan' });
  };

  if (!parts.length) return <Card><Txt>Ce chapitre n'a pas encore de cours. Ajoute tes notes ou tes photos, puis reviens.</Txt><Btn label="Retour" style={{ marginTop: 12 }} onPress={() => go({ name: 'ch', id, tab: 'cours' })} /></Card>;

  if (st.ph === 'souffle') return <Souffle onDone={() => open(st.to, st.at)} />;
  if (st.ph === 'flous') return <View><Txt bold style={{ fontSize: 19, marginBottom: 10 }}>On revient sur ce qui était flou</Txt><Flous ch={ch} list={st.f} onDone={() => setSt({ ph: 'bilan' })} /></View>;
  if (st.ph === 'bilan') return <Bilan ch={ch} done={run.done} xp={run.xp} mins={Math.round((Date.now() - run.t0) / 60000)} />;

  if (st.ph === 'depart') {
    const pos = G.pos && parts.find((x) => x.i === G.pos.i), first = pos || todo() || parts[0], nd = parts.filter((x) => partDone(ch, x.i)).length;
    const start = (light, goal, breathe) => { run.light = light; run.goal = goal; run.t0 = Date.now(); const at = pos ? G.pos.k : 0; if (breathe) setSt({ ph: 'souffle', to: first, at }); else open(first, at); };
    const Mood = ({ l, d, onPress }) => <Pressable onPress={onPress} style={({ pressed }) => ({ backgroundColor: C.card, borderWidth: 2, borderBottomWidth: 5, borderColor: C.px ? C.edge : C.line, borderRadius: rad(18), padding: 14, marginBottom: 10, transform: [{ translateY: pressed ? 2 : 0 }] })}><Text style={{ color: C.ink, ...T9(), fontSize: 18 }}>{l}</Text><Txt muted>{d}</Txt></Pressable>;
    return (
      <View>
        <Trail scene={pick(SCENES, parts.indexOf(first))} pos={0.02} say={pos ? 'On reprend là où tu t\'étais arrêté ?' : nd >= parts.length ? 'Tu connais déjà ce cours. Une relecture le rendra plus solide.' : 'D\'abord on comprend, ensuite on se teste. Comment te sens-tu ?'} joy={joy} sad={0} />
        <Mood l="Fatigué" d="Une seule partie, en douceur. On commence par respirer." onPress={() => start(true, 1, true)} />
        <Mood l="Ça va" d={`${Math.min(2, parts.length)} partie${parts.length > 1 ? 's' : ''}, avec toutes les activités.`} onPress={() => start(false, 2)} />
        {parts.length > 2 && <Mood l="En forme" d="On enchaîne jusqu'au bout, avec la possibilité de s'arrêter." onPress={() => start(false, 99)} />}
        {canPlay && <Btn small kind="ghost" label={playing() ? 'Couper la musique' : 'Ajouter une musique calme'} style={{ alignSelf: 'center', marginBottom: 12 }} onPress={() => { toggleMusic(); zone('lecture'); commit(); }} />}
        <Card>
          <Txt bold style={{ marginBottom: 6 }}>Le parcours</Txt>
          {parts.map((x, n) => { const ok = partDone(ch, x.i); return (
            <Pressable key={x.i} onPress={() => { run.goal = 1; run.light = false; run.t0 = Date.now(); open(x); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 }}>
              <View style={{ width: 28, height: 28, borderRadius: rad(9), backgroundColor: ok ? C.ok : C.priSoft, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: ok ? '#fff' : C.priInk, ...T9(), fontSize: 14 }}>{ok ? '✓' : n + 1}</Text></View>
              <Rich style={{ flex: 1, fontSize: 15, fontWeight: '600' }}>{x.r.titre}</Rich>
            </Pressable>
          ); })}
        </Card>
        {!learned(ch) && <Btn kind="ghost" small label="Je connais déjà ce cours" style={{ alignSelf: 'center' }} onPress={() => { setKnown(ch); commit(); toast('Tu peux maintenant être interrogé sur tout le chapitre.'); go({ name: 'ch', id, tab: 'cours' }); }} />}
      </View>
    );
  }

  const r = o.r, pts = pointsOf(r).length, P = { next, cheer, miss, react };
  return (
    <View>
      <View style={{ flexDirection: 'row', gap: 4, marginBottom: 10, alignItems: 'center' }}>
        {parts.map((x, n) => <View key={x.i} style={{ flex: 1, height: 8, borderRadius: rad(4), backgroundColor: partDone(ch, x.i) || run.done.some((d) => d.i === x.i) ? C.ok : n === st.n ? C.pri : C.line }} />)}
        {playing() && <Pressable hitSlop={10} accessibilityLabel="Couper la musique" onPress={() => { toggleMusic(); commit(); }} style={{ marginLeft: 6 }}><Text style={{ color: C.muted, fontSize: 18 }}>♪</Text></Pressable>}
      </View>
      <Trail scene={pick(SCENES, st.n)} pos={st.k / Math.max(1, steps.length - 1)} say={say} joy={joy} sad={sad} />
      <FadeIn key={o.i + '-' + st.k} from={24}>
        <Card>
          {s.t === 'titre' && <View>
            <Text style={{ color: C.muted, fontWeight: '700', fontSize: 13 }}>Partie {st.n + 1} sur {parts.length}</Text>
            <Text style={{ color: C.ink, ...T9(), fontSize: 26, lineHeight: 33, marginVertical: 6 }}>{stripTags(r.titre)}</Text>
            {!!r.intro && <Rich style={{ fontSize: 16.5, lineHeight: 25, color: C.muted }}>{r.intro}</Rich>}
            <How a={r.apprendre} style={{ marginTop: 14 }} />
            <Btn label="C'est parti" style={{ marginTop: 18 }} onPress={next} />
          </View>}
          {s.t === 'devine' && <Devine s={s} {...P} />}
          {s.t === 'point' && <Point ch={ch} o={o} s={s} total={pts} {...P} />}
          {s.t === 'schema' && <View>{!!s.b.titre && <Txt bold style={{ fontSize: 18, marginBottom: 8 }}>{stripTags(s.b.titre)}</Txt>}<Schema b={s.b} /><Btn label={s.b.img && s.b.legendes.filter((l) => l.rel).length > 1 ? 'Placer les légendes' : 'Continuer'} style={{ marginTop: 16 }} onPress={next} /></View>}
          {s.t === 'place' && <Place b={s.b} {...P} />}
          {s.t === 'bloc' && <BlocStep b={s.b} next={next} />}
          {s.t === 'ordre' && <Ordre b={s.b} {...P} />}
          {s.t === 'exemple' && <View><Text style={{ color: C.priInk, ...T9(), fontSize: 18, marginBottom: 8 }}>Par exemple</Text><Words html={r.exemple} size={18} /><Btn label="Continuer" style={{ marginTop: 18 }} onPress={next} /></View>}
          {s.t === 'relier' && <Relier voc={s.voc} {...P} />}
          {s.t === 'raconter' && <Raconter r={r} keys={s.keys} {...P} />}
          {s.t === 'image' && <Mentale r={r} keys={s.keys} next={next} />}
          {s.t === 'retenir' && <Retenir r={r} c={s.c} {...P} />}
          {s.t === 'fin' && <FinPartie ch={ch} o={o} gain={st.gain || 0} more={!!following()} goal={run.done.length < run.goal} onNext={() => open(following())} onStop={stop} />}
        </Card>
      </FadeIn>
      {boom > 0 && s.t === 'fin' && <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 420 }}><Confetti run={boom} count={36} /></View>}
    </View>
  );
}
function Place({ b, next, cheer }) {
  const [ok, setOk] = useState(false);
  return <View><Schema b={b} quiz="place" onDone={(e) => { setOk(true); cheer(!e); }} /><Btn label={ok ? 'Continuer' : 'Passer'} kind={ok ? 'pri' : 'ghost'} small={!ok} style={{ marginTop: 14 }} onPress={next} /></View>;
}
function BlocStep({ b, next }) {
  const [q, setQ] = useState(0);
  const can = ['tableau', 'carte'].includes(b.type) || b.boucle;
  return <View><Bloc key={q} b={b} quiz={q % 2 === 1} />{can && <Btn small kind="sec" label={q % 2 ? 'Tout montrer' : 'Cacher et retrouver'} style={{ marginTop: 12, alignSelf: 'flex-start' }} onPress={() => setQ(q + 1)} />}<Btn label="Continuer" style={{ marginTop: 16 }} onPress={next} /></View>;
}
