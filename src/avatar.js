// 🧍 Affichage du personnage et des objets en pixels.
import React, { useEffect, useRef, useState } from 'react';
import { View, Image, Animated } from 'react-native';
import { avatar, head, body, legs, petOnly, sprite, toPng } from './pixel';
import { S } from './store';

export const DEF = { base: 'court', hair: 'brun', peau: 'c', haut: 'hoodie', teinte: 'ambre', bas: 'jean', tete: '', yeux: '', cou: '', pet: '' };
export const myAvatar = () => ({ ...DEF, ...(S.profil.av || {}) });

const mem = {};
const img = (key, f) => { if (!mem[key]) { const g = f(); mem[key] = { uri: toPng(g, 8), r: g.w / g.h }; } return mem[key]; };
const of = (cfg, mood, cut) => img(JSON.stringify([cfg, mood, cut]), () => { const g = avatar(cfg, mood); return cut === 'tete' ? head(g) : cut === 'corps' ? body(g) : cut === 'jambes' ? legs(g) : cut === 'pet' ? petOnly(g) : g; });

// Objet en pixels (flamme, gemme…). tint : couleur unique, pour les icônes.
export function Px({ name, size = 24, tint, style }) {
  const g = img('sp-' + name, () => sprite(name));
  const w = g.r >= 1 ? size : size * g.r;
  return <Image source={{ uri: g.uri }} fadeDuration={0} resizeMode="contain" style={[{ width: w, height: w / g.r }, tint && { tintColor: tint }, style]} />;
}

// Personnage immobile. cut : 'tete', 'corps', 'jambes' ou 'pet' pour les vignettes
export function AvatarPic({ cfg, height = 100, mood = '', cut = '', style }) {
  const g = of(cfg || myAvatar(), mood, cut);
  return <Image source={{ uri: g.uri }} fadeDuration={0} resizeMode="contain" style={[{ height, width: height * g.r }, style]} />;
}

// Personnage vivant : respire, cligne des yeux, saute de joie quand « joy » change
export function Avatar({ cfg, height = 220, joy = 0, style }) {
  const c = cfg || myAvatar(), px = height / 51;
  const [m, setM] = useState('');
  const [up, setUp] = useState(false);
  const hop = useRef(new Animated.Value(0)).current;
  useEffect(() => { const t = setInterval(() => setUp((x) => !x), 750); return () => clearInterval(t); }, []);
  useEffect(() => { let a, b; const go = () => { a = setTimeout(() => { setM((x) => (x === 'joie' ? x : 'clin')); b = setTimeout(() => { setM((x) => (x === 'clin' ? '' : x)); go(); }, 140); }, 2600 + Math.random() * 2600); }; go(); return () => { clearTimeout(a); clearTimeout(b); }; }, []);
  useEffect(() => {
    if (!joy) return undefined;
    setM('joie'); hop.setValue(0);
    const one = [Animated.timing(hop, { toValue: 1, duration: 170, useNativeDriver: false }), Animated.timing(hop, { toValue: 0, duration: 190, useNativeDriver: false })];
    Animated.sequence([...one, ...one, ...one]).start();
    const t = setTimeout(() => setM(''), 1900); return () => clearTimeout(t);
  }, [joy]);
  const g = of(c, '', '');
  return (
    <Animated.View style={[{ height, width: height * g.r, transform: [{ translateY: hop.interpolate({ inputRange: [0, 1], outputRange: [0, -height * 0.13] }) }] }, style]}>
      {['', 'clin', 'joie'].map((k) => <Image key={k} source={{ uri: of(c, k, '').uri }} fadeDuration={0} resizeMode="contain" style={{ position: 'absolute', left: 0, top: up && m !== 'joie' ? px : 0, width: height * g.r, height: up && m !== 'joie' ? height - px : height, opacity: m === k ? 1 : 0 }} />)}
    </Animated.View>
  );
}
