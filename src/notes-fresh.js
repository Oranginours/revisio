// ⭐ Notes jamais vues : une carte à retourner, avec la note qui monte et des éclats si elle est bonne.
import { rad, T9 } from './look';
import React, { useRef, useState } from 'react';
import { View, Text, Pressable, Animated, Platform } from 'react-native';
import { useApp, Txt } from './ui';
import { S, commit } from './store';
import { freshGrades, reveal, fpGrade } from './nouveautes';
import { pretty } from './plan-notifs';
import { KIND_LABEL } from './moyenne';
import { PixBurst, Breathe, SpringIn, buzz } from './juice';
import { Px, AvatarPic } from './avatar';

const ND = Platform.OS !== 'web';
const nb = (v) => String(Math.round(v * 100) / 100).replace('.', ',');

function Card1({ g, onOpen }) {
  const { C } = useApp();
  const hide = S.settings.hideNote !== false;
  const [open, setOpen] = useState(!hide);
  const [n, setN] = useState(hide ? 0 : g.value);
  const [boom, setBoom] = useState(0);
  const flip = useRef(new Animated.Value(0)).current;
  const has = g.kind === 0 && g.value != null, r = has ? g.value / g.outOf : 0, up = has && g.avg != null ? g.value - g.avg : null;
  const col = !has ? C.muted : r >= 0.7 ? C.ok : r >= 0.5 ? C.warn : C.bad;
  const show = () => {
    if (open) { onOpen(g); return; }
    buzz([0, 15, 40, 15]);
    Animated.timing(flip, { toValue: 1, duration: 150, useNativeDriver: ND }).start(() => {
      setOpen(true); reveal(g); commit();
      Animated.spring(flip, { toValue: 0, friction: 6, tension: 80, useNativeDriver: ND }).start();
      if (!has) return;
      const t0 = Date.now(), T = 1000;
      const step = () => { const k = Math.min(1, (Date.now() - t0) / T), e = 1 - Math.pow(1 - k, 3); setN(k < 1 ? Math.round(g.value * e * 2) / 2 : g.value); if (k < 1) requestAnimationFrame(step); else { buzz(r >= 0.7 ? 60 : 20); if (r >= 0.6 || (up != null && up > 0)) setBoom(1); } };
      requestAnimationFrame(step);
    });
  };
  // Un mot juste, sans exagérer
  const say = !has ? KIND_LABEL[g.kind] || '' : r >= 0.8 ? 'Excellent travail !' : up != null && up >= 2 ? 'Bien au-dessus de la classe.' : r >= 0.6 ? 'Bon résultat.' : up != null && up > 0 ? 'Au-dessus de la classe.' : 'Reprends ce chapitre, la prochaine sera meilleure.';
  return (
    <Breathe on={!open} style={{ marginBottom: 12 }}>
      <Animated.View style={{ transform: [{ scaleX: flip.interpolate({ inputRange: [0, 1], outputRange: [1, 0.02] }) }] }}>
        <Pressable onPress={show} accessibilityLabel={open ? 'Ranger la note dans un chapitre' : 'Découvrir la note'} style={{ backgroundColor: open ? C.card : C.pri, borderRadius: rad(22), padding: 18, minHeight: 112, flexDirection: 'row', alignItems: 'center', gap: 14, borderWidth: C.px ? 2 : open ? 1.5 : 0, borderBottomWidth: C.px ? 6 : open ? 1.5 : 0, borderColor: C.px ? C.edge : col }}>
          {!open ? <>
            <Px name="star" size={54} />
            <View style={{ flex: 1 }}><Text style={{ color: '#fff', fontSize: 20, ...T9() }}>{pretty(g.subject)}</Text><Text style={{ color: '#fff', opacity: 0.9, fontWeight: '600', marginTop: 3 }}>Nouvelle note. Touche pour la découvrir.</Text></View>
          </> : <>
            <View style={{ flex: 1 }}>
              <Text style={{ color: C.muted, fontWeight: '800', fontSize: 13 }}>{pretty(g.subject)}{g.comment ? ' · ' + g.comment : ''}</Text>
              <Text style={{ color: col, fontSize: 40, ...T9(), lineHeight: 48 }}>{has ? nb(n) : '—'}<Text style={{ fontSize: 20, color: C.muted }}>{has ? '/' + nb(g.outOf) : ''}</Text></Text>
              <Txt muted>{say}{g.avg != null ? ` Classe : ${nb(g.avg)}.` : ''}</Txt>
            </View>
            {(boom > 0 || !hide) && has && r >= 0.6 && <SpringIn><AvatarPic cut="tete" height={74} mood="joie" /></SpringIn>}
          </>}
          <PixBurst trigger={boom} n={r >= 0.7 ? 34 : 18} r={150} size={10} />
        </Pressable>
      </Animated.View>
    </Breathe>
  );
}

export function FreshGrades({ onOpen }) {
  // figé à l'ouverture : la carte reste en place après avoir été retournée
  const keep = useRef([]);
  freshGrades().forEach((g) => { if (!keep.current.some((x) => fpGrade(x) === fpGrade(g))) keep.current.push(g); });
  const hide = S.settings.hideNote !== false;
  React.useEffect(() => () => { if (!hide) { keep.current.forEach(reveal); } commit(); }, []);
  if (!keep.current.length) return null;
  return <View style={{ marginBottom: 4 }}>{keep.current.slice(0, 6).map((g) => <Card1 key={fpGrade(g)} g={g} onOpen={onOpen} />)}</View>;
}
