// 🃏 Thème « Les cartes » : chaque chapitre est une carte gravée, dont la finition suit la maîtrise.
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Image, Pressable, Animated, Easing } from 'react-native';
import { useApp } from './ui';
import { mastery, norm } from './logic';
import { matOf } from './store';
import { CARTES } from './item-art';
import { catOf } from './redac';

const F = { 1: require('../assets/themes/reflet-argent.png'), 2: require('../assets/themes/reflet-or.png'), 3: require('../assets/themes/reflet-holo.png') };
const NAMES = ['Mate', 'Argent', 'Or', 'Holo'], EDGE = ['rgba(255,255,255,0.14)', '#C9D3DF', '#E2B24B', '#C9A7FF'];
const artOf = (nom) => { if (/math/.test(norm(nom || ''))) return CARTES.maths; return CARTES[{ svt: 'svt', hg: 'hist', ses: 'ses', francais: 'fr', philo: 'fr', langue: 'fr', pc: 'pc' }[catOf(nom)] || 'autre']; };
export const finish = (m) => (m >= 100 ? 3 : m >= 80 ? 2 : m >= 60 ? 1 : 0);

export function ChapCard({ ch, width = 150, onPress }) {
  const { go } = useApp();
  const m = mastery(ch), f = finish(m), mat = matOf(ch), h = width * 1.4, s = width / 150;
  const v = useRef(new Animated.Value(0)).current, [on] = useState(f > 0);
  useEffect(() => { if (!on) return undefined; const a = Animated.loop(Animated.sequence([Animated.timing(v, { toValue: 1, duration: 2600, easing: Easing.inOut(Easing.sin), useNativeDriver: false }), Animated.timing(v, { toValue: 0, duration: 2600, easing: Easing.inOut(Easing.sin), useNativeDriver: false })])); a.start(); return () => a.stop(); }, [on]);
  return (
    <Pressable onPress={onPress || (() => go({ name: 'ch', id: ch.id, tab: 'cours' }))} accessibilityLabel={`${ch.titre}, maîtrisé à ${m} %`} style={({ pressed }) => ({ width, height: h, borderRadius: 14 * s, overflow: 'hidden', backgroundColor: '#15101F', borderWidth: 2, borderColor: EDGE[f], transform: [{ scale: pressed ? 0.97 : 1 }] })}>
      <Image source={artOf(mat.nom)} style={{ position: 'absolute', width: '100%', height: '100%' }} resizeMode="cover" />
      {f > 0 && <Animated.Image source={F[f]} resizeMode="stretch" style={{ position: 'absolute', left: -width * 0.5, top: -h * 0.25, width: width * 2, height: h * 1.5, opacity: 0.55, transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [-width * 0.45, width * 0.45] }) }] }} />}
      <View style={{ position: 'absolute', left: 9 * s, right: 9 * s, top: 8 * s, flexDirection: 'row', justifyContent: 'space-between', gap: 6 }}>
        <Text numberOfLines={1} style={{ color: '#fff', fontSize: 11.5 * s, fontWeight: '700', flex: 1 }}>{mat.nom}</Text>
        <Text style={{ color: '#fff', fontSize: 11.5 * s, fontWeight: '700' }}>{NAMES[f]}</Text>
      </View>
      <View style={{ position: 'absolute', left: 10 * s, right: 10 * s, bottom: 10 * s }}>
        <Text numberOfLines={3} style={{ color: '#fff', fontFamily: 'serif', fontSize: 16 * s, lineHeight: 19 * s }}>{ch.titre}</Text>
        <Text style={{ color: '#fff', opacity: 0.85, fontSize: 11.5 * s, marginTop: 3 }}>Maîtrisé à {m} %</Text>
      </View>
    </Pressable>
  );
}
