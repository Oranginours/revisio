// 🧍 Affichage du personnage et des objets en pixels.
import React, { useEffect, useRef, useState } from 'react';
import { View, Image, Animated } from 'react-native';
import { avatar, head, body, legs, hand, petOnly, sprite, scene, pattern, toPng, varOf } from './pixel';
import { S } from './store';

export const DEF = { base: 'court', hair: 'brun', peau: 'c', haut: 'hoodie', teinte: 'ambre', bas: 'jean', basc: '', pied: 'baskets', tete: '', tetec: '', yeux: '', cou: '', couc: '', main: '', pet: '' };
const KEYS = Object.keys(DEF);
export const myAvatar = () => ({ ...DEF, ...(S.profil.av || {}) });

const mem = {};
const img = (key, f, k = 8) => { if (!mem[key]) { const g = f(); mem[key] = { uri: toPng(g, k), r: g.w / g.h }; } return mem[key]; };
const of = (cfg, mood, cut) => img([...KEYS.map((k) => cfg[k] || ''), mood, cut].join('|'), () => { const g = avatar(cfg, mood); return cut === 'tete' ? head(g) : cut === 'corps' ? body(g) : cut === 'jambes' ? legs(g) : cut === 'main' ? hand(g) : cut === 'pet' ? petOnly(g) : g; });

// Objet en pixels (flamme, gemme…). tint : couleur unique, pour les icônes.
// v : couleur imposée ; sinon celle choisie dans Perso (flamme, gemmes, coffre)
export function Px({ name, size = 24, tint, style, v }) {
  const vk = varOf(name), va = v !== undefined ? v : vk ? (S.profil.av || {})[vk] || '' : '';
  const g = img('sp-' + name + va, () => sprite(name, va));
  const w = g.r >= 1 ? size : size * g.r;
  return <Image source={{ uri: g.uri }} fadeDuration={0} resizeMode="contain" style={[{ width: w, height: w / g.r }, tint && { tintColor: tint }, style]} />;
}

// Personnage immobile. cut : 'tete', 'corps', 'jambes' ou 'pet' pour les vignettes
export function AvatarPic({ cfg, height = 100, mood = '', cut = '', style }) {
  const g = of(cfg || myAvatar(), mood, cut);
  return <Image source={{ uri: g.uri }} fadeDuration={0} resizeMode="contain" style={[{ height, width: height * g.r }, style]} />;
}

// Décor en pixels derrière le personnage (remplit son parent, calé en bas)
export function Decor({ k, style }) {
  const [box, setBox] = useState(null);
  if (!k) return null;
  const g = img('dc-' + k, () => scene(k), 5), w = box ? Math.max(box.width, box.height * 1.5) : 0;
  return <View pointerEvents="none" onLayout={(e) => setBox(e.nativeEvent.layout)} style={[{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, overflow: 'hidden' }, style]}>{box && <Image source={{ uri: g.uri }} fadeDuration={0} style={{ position: 'absolute', bottom: 0, left: (box.width - w) / 2, width: w, height: w / 1.5 }} />}</View>;
}

// Motif de fond du thème, derrière tous les écrans
export function Motif({ k, col }) {
  if (!k) return null;
  const g = img('mo-' + k + col, () => pattern(k, col), 4);
  return <Image pointerEvents="none" source={{ uri: g.uri }} fadeDuration={0} resizeMode="cover" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, width: '100%', height: '100%' }} />;
}

// Personnage vivant : respire, cligne des yeux, saute de joie quand « joy » change
export function Avatar({ cfg, height = 220, joy = 0, sad = 0, style }) {
  const c = cfg || myAvatar(), px = height / 51;
  const [m, setM] = useState('');
  const [up, setUp] = useState(false);
  const hop = useRef(new Animated.Value(0)).current;
  useEffect(() => { const t = setInterval(() => setUp((x) => !x), 750); return () => clearInterval(t); }, []);
  useEffect(() => { let a, b; const go = () => { a = setTimeout(() => { setM((x) => (x ? x : 'clin')); b = setTimeout(() => { setM((x) => (x === 'clin' ? '' : x)); go(); }, 140); }, 2600 + Math.random() * 2600); }; go(); return () => { clearTimeout(a); clearTimeout(b); }; }, []);
  useEffect(() => {
    if (!joy) return undefined;
    setM('joie'); hop.setValue(0);
    const one = [Animated.timing(hop, { toValue: 1, duration: 170, useNativeDriver: false }), Animated.timing(hop, { toValue: 0, duration: 190, useNativeDriver: false })];
    Animated.sequence([...one, ...one, ...one]).start();
    const t = setTimeout(() => setM(''), 1900); return () => clearTimeout(t);
  }, [joy]);
  // raté : tête triste et petite secousse
  const sh = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!sad) return undefined;
    setM('triste'); sh.setValue(0);
    Animated.sequence([1, -1, 1, 0].map((v) => Animated.timing(sh, { toValue: v, duration: 65, useNativeDriver: false }))).start();
    const t = setTimeout(() => setM(''), 1500); return () => clearTimeout(t);
  }, [sad]);
  const g = of(c, '', '');
  return (
    <Animated.View style={[{ height, width: height * g.r, transform: [{ translateY: hop.interpolate({ inputRange: [0, 1], outputRange: [0, -height * 0.13] }) }, { translateX: sh.interpolate({ inputRange: [-1, 1], outputRange: [-height * 0.03, height * 0.03] }) }] }, style]}>
      {['', 'clin', 'joie', ...(sad ? ['triste'] : [])].map((k) => <Image key={k} source={{ uri: of(c, k, '').uri }} fadeDuration={0} resizeMode="contain" style={{ position: 'absolute', left: 0, top: up && m !== 'joie' ? px : 0, width: height * g.r, height: up && m !== 'joie' ? height - px : height, opacity: m === k ? 1 : 0 }} />)}
    </Animated.View>
  );
}
