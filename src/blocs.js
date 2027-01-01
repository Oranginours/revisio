// 🧱 Les blocs du cours : schéma légendé, tableau, frise, enchaînement, carte d'idées, méthode, encadrés.
// quiz : les réponses sont cachées, on cherche avant de toucher pour les découvrir.
import { rad, T9 } from './look';
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Image, Pressable, Modal, ScrollView, useWindowDimensions, Platform, StatusBar } from 'react-native';
import { useApp, Txt, Rich, Btn, FadeIn } from './ui';
import { photoUri } from './photos';
import { stripTags } from './logic';
import { buzz, PixBurst, SpringIn } from './juice';
import { Px } from './avatar';

const HEAD = { attention: ['Attention', 'bad'], astuce: ['Pour le retenir', 'pri'], analogie: ['Une comparaison', 'ok'] };
export const HOW = { coeur: 'À savoir par cœur', comprendre: 'À savoir expliquer', refaire: 'À savoir refaire' };

// Comment apprendre cette partie
export function How({ a, style }) {
  const { C } = useApp();
  if (!a) return null;
  return (
    <View style={[{ flexDirection: 'row', gap: 10, backgroundColor: C.okSoft, borderRadius: rad(14), padding: 12 }, style]}>
      <Px name="flag" size={24} tint={C.ok} />
      <View style={{ flex: 1 }}><Text style={{ color: C.ok, ...T9(), fontSize: 15 }}>{HOW[a.type]}</Text><Rich style={{ fontSize: 15, lineHeight: 22, marginTop: 2 }}>{a.comment}</Rich></View>
    </View>
  );
}

// Case cachée : on cherche, puis on touche
function Hide({ on, children, style, onOpen }) {
  const { C } = useApp();
  const [open, setOpen] = useState(!on);
  if (open) return on ? <SpringIn from={0.8} style={style}>{children}</SpringIn> : <View style={style}>{children}</View>;
  return <Pressable accessibilityLabel="Découvrir" onPress={() => { buzz(8); setOpen(true); if (onOpen) onOpen(); }} style={[style, { minHeight: 34, borderRadius: rad(10), backgroundColor: C.priSoft, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.pri, alignItems: 'center', justifyContent: 'center' }]}><Text style={{ color: C.priInk, ...T9(), fontSize: 15 }}>?</Text></Pressable>;
}

function Tableau({ b, quiz }) {
  const { C } = useApp();
  const n = b.colonnes.length, wide = n > 3;
  const cell = { flex: wide ? undefined : 1, width: wide ? 132 : undefined, padding: 8, justifyContent: 'center' };
  const T = (
    <View style={{ borderRadius: rad(14), overflow: 'hidden', borderWidth: 1, borderColor: C.line }}>
      <View style={{ flexDirection: 'row', backgroundColor: C.pri }}>{b.colonnes.map((c, k) => <View key={k} style={cell}><Rich style={{ color: '#fff', fontWeight: '800', fontSize: 14, lineHeight: 19 }}>{c}</Rich></View>)}</View>
      {b.lignes.map((l, i) => (
        <View key={i} style={{ flexDirection: 'row', backgroundColor: i % 2 ? C.bg : C.card }}>
          {l.map((c, k) => <View key={k} style={cell}><Hide on={quiz && k > 0 && !!c}><Rich style={{ fontSize: 14, lineHeight: 19, fontWeight: k ? '400' : '700' }}>{c}</Rich></Hide></View>)}
        </View>
      ))}
    </View>
  );
  return wide ? <ScrollView horizontal showsHorizontalScrollIndicator={false}>{T}</ScrollView> : T;
}

function Etapes({ b, quiz }) {
  const { C } = useApp();
  const frise = b.type === 'frise';
  return (
    <View>
      {b.etapes.map((e, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ alignItems: 'center', width: frise ? 74 : 30 }}>
            <View style={{ minWidth: 30, minHeight: 30, paddingHorizontal: frise ? 6 : 0, paddingVertical: 4, borderRadius: rad(10), backgroundColor: C.pri, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: '#fff', ...T9(), fontSize: frise ? 13 : 15, textAlign: 'center' }}>{frise ? stripTags(e.d) || '•' : i + 1}</Text></View>
            {(i < b.etapes.length - 1 || b.boucle) && <><View style={{ flex: 1, width: 3, minHeight: 12, backgroundColor: C.pri, opacity: 0.5 }} /><View style={{ width: 0, height: 0, borderLeftWidth: 6, borderRightWidth: 6, borderTopWidth: 8, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: C.pri }} /></>}
          </View>
          <Hide on={quiz && i > 0} style={{ flex: 1, paddingBottom: 12, paddingTop: 3, marginBottom: 4 }}>
            <Rich style={{ fontSize: 16, lineHeight: 22, fontWeight: '700' }}>{e.t}</Rich>
            {!frise && !!e.d && <Rich style={{ fontSize: 14, lineHeight: 20, color: C.muted }}>{e.d}</Rich>}
          </Hide>
        </View>
      ))}
      {b.boucle && <Text style={{ color: C.priInk, fontWeight: '700', fontSize: 14 }}>Puis le cycle recommence à l'étape 1.</Text>}
    </View>
  );
}

function Carte({ b, quiz }) {
  const { C } = useApp();
  return (
    <View>
      <View style={{ alignSelf: 'center', backgroundColor: C.pri, borderRadius: rad(16), paddingVertical: 10, paddingHorizontal: 18 }}><Rich style={{ color: '#fff', fontWeight: '800', fontSize: 17, textAlign: 'center' }}>{b.centre}</Rich></View>
      <View style={{ alignSelf: 'center', width: 3, height: 12, backgroundColor: C.pri, opacity: 0.5 }} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {b.branches.map((x, i) => (
          <View key={i} style={{ flexGrow: 1, flexBasis: 140, borderTopWidth: 4, borderTopColor: C.pri, backgroundColor: C.priSoft, borderRadius: rad(12), padding: 10 }}>
            <Rich style={{ fontWeight: '800', fontSize: 15, color: C.priInk }}>{x.t}</Rich>
            {x.l.length > 0 && <Hide on={quiz} style={{ marginTop: 4 }}>{x.l.map((t, k) => <Rich key={k} style={{ fontSize: 14, lineHeight: 20 }}>{'• ' + t}</Rich>)}</Hide>}
          </View>
        ))}
      </View>
    </View>
  );
}

// Photo en grand
function Zoom({ uri, onClose }) {
  const { width, height } = useWindowDimensions();
  const [z, setZ] = useState(1);
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', paddingTop: (StatusBar.currentHeight || 20) + 8 }}>
        <ScrollView contentContainerStyle={{ minHeight: height - 110, justifyContent: 'center' }}><ScrollView horizontal contentContainerStyle={{ alignItems: 'center' }}><Pressable onPress={() => setZ(z === 1 ? 2.2 : 1)}><Image source={{ uri }} resizeMode="contain" style={{ width: width * z, height: (height - 120) * z }} /></Pressable></ScrollView></ScrollView>
        <Text style={{ color: '#fff', textAlign: 'center', fontSize: 13 }}>Touche l'image pour zoomer.</Text>
        <Btn kind="white" small label="Fermer" style={{ alignSelf: 'center', margin: 12 }} onPress={onClose} />
      </View>
    </Modal>
  );
}

/* ---------- Schéma légendé ----------
   quiz = false : légendes visibles. quiz = 'touche' : légendes cachées à découvrir.
   quiz = 'place' : on demande où se trouve chaque légende, on touche la bonne étiquette. */
export function Schema({ b, quiz, onDone }) {
  const { C } = useApp();
  const [uri, setUri] = useState(null);
  const [zoom, setZoom] = useState(null);
  const [w, setW] = useState(0);
  const [hide, setHide] = useState(!!quiz);
  const [seen, setSeen] = useState({});
  const [info, setInfo] = useState(null);
  const placed = b.legendes.map((l, i) => ({ ...l, i })).filter((l) => l.rel);
  const [order] = useState(() => placed.map((l) => l.i).sort(() => Math.random() - 0.5));
  const [k, setK] = useState(0);
  const [bad, setBad] = useState(null);
  const [hit, setHit] = useState(0);
  const errs = useRef(0);
  useEffect(() => { let on = true; const id = b.img || b.pid; if (id) photoUri(id).then((u) => { if (on) setUri(u); }).catch(() => {}); return () => { on = false; }; }, [b.img, b.pid]);
  const place = quiz === 'place' && uri && placed.length > 1, ask = place && k < order.length ? b.legendes[order[k]] : null;
  const ratio = b.img ? (b.h || 1) / (b.w || 1) : 1.3;
  const touch = (l) => {
    if (ask) {
      if (seen[l.i]) return;
      if (l.i === order[k]) { buzz(14); setHit((x) => x + 1); setBad(null); setSeen({ ...seen, [l.i]: 1 }); setK(k + 1); if (k + 1 >= order.length && onDone) onDone(errs.current); } else { buzz([0, 30, 50, 30]); errs.current++; setBad(l.i); }
      return;
    }
    buzz(8); setSeen({ ...seen, [l.i]: 1 }); setInfo(l.i);
    if (onDone && placed.every((x) => x.i === l.i || seen[x.i])) onDone(0);
  };
  const full = () => photoUri(b.pid || b.img).then((u) => u && setZoom(u)).catch(() => {});
  return (
    <View>
      {ask && <FadeIn key={k}><Text style={{ color: C.ink, ...T9(), fontSize: 18, marginBottom: 8 }}>Où se trouve : {stripTags(ask.n)} ?</Text></FadeIn>}
      {uri && b.img ? (
        <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ width: '100%', borderRadius: rad(14), overflow: 'hidden', borderWidth: C.px ? 2 : 1, borderColor: C.px ? C.edge : C.line, backgroundColor: '#fff' }}>
          {w > 0 && <Image source={{ uri }} style={{ width: w, height: w * ratio }} />}
          {w > 0 && placed.map((l) => {
            const H = w * ratio, cov = hide && !seen[l.i], ww = Math.max(30, l.rel[2] * w + 8), hh = Math.max(24, l.rel[3] * H + 6);
            const pos = { position: 'absolute', left: Math.max(0, Math.min(w - ww, l.rel[0] * w - 4)), top: Math.max(0, Math.min(H - hh, l.rel[1] * H - 3)), width: ww, height: hh };
            return cov ? <Pressable key={l.i} accessibilityLabel="Légende cachée" onPress={() => touch(l)} hitSlop={4} style={[pos, { backgroundColor: bad === l.i ? C.bad : C.pri, borderRadius: rad(7), alignItems: 'center', justifyContent: 'center' }]}><Text style={{ color: '#fff', ...T9(), fontSize: 13 }}>?</Text></Pressable>
              : <Pressable key={l.i} accessibilityLabel={stripTags(l.n)} onPress={() => { buzz(6); setInfo(l.i); }} hitSlop={4} style={[pos, { borderWidth: 2, borderColor: seen[l.i] ? C.ok : info === l.i ? C.pri : 'transparent', borderRadius: rad(7) }]} />;
          })}
          <PixBurst trigger={hit} n={16} r={90} />
        </View>
      ) : b.img || b.pid ? <Txt muted>La photo de ce schéma n'est pas sur cet appareil.</Txt> : null}
      {place && !ask && <SpringIn><Text style={{ color: C.ok, ...T9(), fontSize: 17, marginTop: 8 }}>{errs.current ? 'Toutes les légendes sont placées.' : 'Toutes placées du premier coup !'}</Text></SpringIn>}
      {info != null && !ask && b.legendes[info] && <FadeIn key={'i' + info}><View style={{ backgroundColor: C.priSoft, borderRadius: rad(12), padding: 11, marginTop: 8 }}><Rich style={{ fontWeight: '800', color: C.priInk }}>{b.legendes[info].n}</Rich>{!!b.legendes[info].role && <Rich style={{ fontSize: 15, lineHeight: 21 }}>{b.legendes[info].role}</Rich>}</View></FadeIn>}
      {!quiz && !(uri && b.img) && b.legendes.map((l, i) => <Rich key={i} style={{ fontSize: 15, lineHeight: 22, marginTop: 4 }}>{`<b>${l.n}</b>${l.role ? ' : ' + l.role : ''}`}</Rich>)}
      {(!quiz || (place && !ask)) && !!b.explication && <Rich style={{ fontSize: 15, lineHeight: 22, marginTop: 8 }}>{b.explication}</Rich>}
      {uri && !ask && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
          {!quiz && placed.length > 0 && <Btn small kind="sec" label={hide ? 'Montrer les légendes' : 'Cacher les légendes'} onPress={() => { setHide(!hide); setSeen({}); setInfo(null); }} />}
          <Btn small kind="ghost" label="Voir la photo" onPress={full} />
        </View>
      )}
      {zoom && <Zoom uri={zoom} onClose={() => setZoom(null)} />}
    </View>
  );
}

export function Bloc({ b, quiz, onDone, style }) {
  const { C } = useApp();
  const h = HEAD[b.type];
  if (h) {
    const col = C[h[1]];
    return <View style={[{ borderLeftWidth: 4, borderLeftColor: col, backgroundColor: h[1] === 'bad' ? C.badSoft : h[1] === 'ok' ? C.okSoft : C.priSoft, borderRadius: rad(12), padding: 12 }, style]}><Text style={{ color: h[1] === 'pri' ? C.priInk : col, ...T9(), fontSize: 15, marginBottom: 3 }}>{h[0]}</Text><Rich style={{ fontSize: 15.5, lineHeight: 23 }}>{b.t}</Rich></View>;
  }
  return (
    <View style={style}>
      {!!b.titre && <Rich style={{ fontWeight: '800', fontSize: 16, marginBottom: 8 }}>{b.titre}</Rich>}
      {b.type === 'texte' && <Rich style={{ fontSize: 16, lineHeight: 24 }}>{b.t}</Rich>}
      {b.type === 'tableau' && <Tableau b={b} quiz={quiz} />}
      {['frise', 'chaine', 'methode'].includes(b.type) && <Etapes b={b} quiz={quiz} />}
      {b.type === 'carte' && <Carte b={b} quiz={quiz} />}
      {b.type === 'schema' && <Schema b={b} quiz={quiz} onDone={onDone} />}
    </View>
  );
}
