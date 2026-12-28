// Vignette d'un objet à débloquer (tenue, compagnon, thème, ambiance, encre).
import { rad } from './look';
import React, { useState } from 'react';
import { View, Image, Text } from 'react-native';
import { AvatarPic, myAvatar, Px, Decor } from './avatar';
import { INK, WORLDS } from './themes';
import { makeTheme } from './ui';
import { S } from './store';

export const VILLE = { bleue: require('../assets/themes/ville-bleue.jpg'), couchant: require('../assets/themes/ville-couchant.jpg'), neige: require('../assets/themes/ville-neige.jpg'), pluie: require('../assets/themes/ville-pluie.jpg'), nuit: require('../assets/themes/ville-nuit.jpg'), aube: require('../assets/themes/ville-aube.jpg') };
export const TRAME = require('../assets/themes/trame.png');
export const CARTES = { svt: require('../assets/themes/carte-svt.jpg'), hist: require('../assets/themes/carte-hist.jpg'), ses: require('../assets/themes/carte-ses.jpg'), fr: require('../assets/themes/carte-fr.jpg'), maths: require('../assets/themes/carte-maths.jpg'), pc: require('../assets/themes/carte-pc.jpg'), autre: require('../assets/themes/carte-autre.jpg') };

export function Print({ ink, style, children, top }) {
  const i = INK[ink] || INK.rouge;
  const [w, setW] = useState(0); // top : image calée en haut, à ses vraies proportions
  const pos = top ? { top: 0, width: w, height: w / 0.7 } : { top: 0, width: '100%', height: '100%' };
  return <View onLayout={top ? (e) => setW(e.nativeEvent.layout.width) : undefined} style={[{ backgroundColor: i[1], overflow: 'hidden' }, style]}>{!top || w ? <Image source={TRAME} resizeMode="cover" style={[{ position: 'absolute', left: 0, tintColor: i[2] }, pos]} /> : null}{children}</View>;
}
const CUT = { base: 'tete', hair: 'tete', peau: 'tete', tete: 'tete', yeux: 'tete', haut: 'corps', teinte: 'corps', cou: 'corps', couc: 'corps', main: 'main', tetec: 'tete', bas: 'jambes', basc: 'jambes', pied: 'jambes', pet: 'pet' };
export function ItemArt({ g, k, size = 90, cfg }) {
  const box = { width: size * 0.8, height: size, borderRadius: size * 0.12, overflow: 'hidden' };
  if (g === 'amb' || (g === 'skin' && k === 'ville')) return <Image source={VILLE[g === 'amb' ? k : 'bleue']} style={box} resizeMode="cover" />;
  if (g === 'ink' || (g === 'skin' && k === 'affiche')) return <Print ink={g === 'ink' ? k : 'rouge'} style={box} />;
  if (g === 'skin' && k === 'cartes') return <View style={[box, { backgroundColor: '#F3F1F4', alignItems: 'center', justifyContent: 'center' }]}><Image source={CARTES.svt} style={{ width: size * 0.42, height: size * 0.59, borderRadius: rad(6), position: 'absolute', left: size * 0.07, transform: [{ rotate: '-7deg' }] }} /><Image source={CARTES.ses} style={{ width: size * 0.42, height: size * 0.59, borderRadius: rad(6), position: 'absolute', right: size * 0.07, transform: [{ rotate: '7deg' }] }} /></View>;
  if (g === 'skin' && WORLDS[k]) {
    const w = WORLDS[k], ed = w[5] ? w[3] : w[2], bar = (bg, h) => <View style={{ height: size * h, marginHorizontal: size * 0.05, marginTop: size * 0.045, backgroundColor: bg, borderWidth: 1.5, borderBottomWidth: 3, borderColor: ed }} />;
    return <View style={[box, { borderRadius: 2, backgroundColor: w[1], borderWidth: 2, borderColor: ed }]}><View style={{ height: size * 0.46, backgroundColor: w[4], alignItems: 'center', justifyContent: 'flex-end' }}><Decor k={w[7]} /><AvatarPic height={size * 0.38} /></View>{bar(w[4], 0.13)}{bar(w[6], 0.13)}{bar(w[6], 0.13)}</View>;
  }
  if (g === 'ui') return <View style={{ width: size * 0.72, gap: size * 0.07 }}><View style={k ? { height: size * 0.26, backgroundColor: '#4F46E5', borderWidth: 2, borderBottomWidth: 5, borderColor: '#1A1630' } : { height: size * 0.26, backgroundColor: '#4F46E5', borderRadius: 12 }} /><View style={k ? { height: size * 0.36, backgroundColor: '#fff', borderWidth: 2, borderBottomWidth: 5, borderColor: '#1A1630' } : { height: size * 0.36, backgroundColor: '#fff', borderRadius: 14 }} /></View>;
  if (g === 'accent') return <View style={{ width: size * 0.9, height: size * 0.62, borderRadius: 10, backgroundColor: makeTheme(false, k, null, S.profil.av).pri, alignItems: 'center', justifyContent: 'center' }}>{k === 'perso' ? <AvatarPic cut="corps" height={size * 0.5} /> : null}</View>;
  if (g === 'skin') return <View style={[box, { backgroundColor: '#F4F4F8' }]}><View style={{ backgroundColor: '#4F46E5', height: size * 0.58, alignItems: 'center', justifyContent: 'flex-end' }}><AvatarPic height={size * 0.46} /></View><View style={{ margin: size * 0.06, height: size * 0.1, borderRadius: rad(4), backgroundColor: '#fff' }} /><View style={{ marginHorizontal: size * 0.06, height: size * 0.1, borderRadius: rad(4), backgroundColor: '#fff' }} /></View>;
  if (g === 'flamme') return <Px name="flame" v={k} size={size * 0.72} />;
  if (g === 'gemme') return <Px name="gem" v={k} size={size * 0.72} />;
  if (g === 'coffre') return <View style={{ alignItems: 'center' }}><Px name="lid" v={k} size={size * 0.85} /><Px name="chest" v={k} size={size * 0.85} style={{ marginTop: -size * 0.03 }} /></View>;
  if (g === 'decor') return k ? <View style={{ width: size * 1.6, height: size * 1.15 }}><Decor k={k} /></View> : <View style={{ width: size * 0.5, height: size * 0.5, borderRadius: rad(8), backgroundColor: '#4F46E5' }} />;
  if (!k) return <Text style={{ color: '#8A86A8', fontSize: size * 0.3, fontWeight: '700' }}>✕</Text>;
  return <AvatarPic cfg={{ ...(cfg || myAvatar()), pet: '', ...(g === 'main' || CUT[g] === 'tete' || g === 'haut' || g === 'teinte' ? { cou: '' } : {}), ...(g !== 'main' ? { main: '' } : {}), [g]: k }} cut={CUT[g]} height={size} />;
}
