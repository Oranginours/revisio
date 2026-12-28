// Vignette d'un objet à débloquer (tenue, compagnon, thème, ambiance, encre).
import React, { useState } from 'react';
import { View, Image, Text } from 'react-native';
import { AvatarPic, myAvatar } from './avatar';
import { INK } from './themes';

export const VILLE = { bleue: require('../assets/themes/ville-bleue.jpg'), couchant: require('../assets/themes/ville-couchant.jpg'), neige: require('../assets/themes/ville-neige.jpg'), pluie: require('../assets/themes/ville-pluie.jpg'), nuit: require('../assets/themes/ville-nuit.jpg'), aube: require('../assets/themes/ville-aube.jpg') };
export const TRAME = require('../assets/themes/trame.png');
export const CARTES = { svt: require('../assets/themes/carte-svt.jpg'), hist: require('../assets/themes/carte-hist.jpg'), ses: require('../assets/themes/carte-ses.jpg'), fr: require('../assets/themes/carte-fr.jpg'), maths: require('../assets/themes/carte-maths.jpg'), pc: require('../assets/themes/carte-pc.jpg'), autre: require('../assets/themes/carte-autre.jpg') };

export function Print({ ink, style, children, top }) {
  const i = INK[ink] || INK.rouge;
  const [w, setW] = useState(0); // top : image calée en haut, à ses vraies proportions
  const pos = top ? { top: 0, width: w, height: w / 0.7 } : { top: 0, width: '100%', height: '100%' };
  return <View onLayout={top ? (e) => setW(e.nativeEvent.layout.width) : undefined} style={[{ backgroundColor: i[1], overflow: 'hidden' }, style]}>{!top || w ? <Image source={TRAME} resizeMode="cover" style={[{ position: 'absolute', left: 0, tintColor: i[2] }, pos]} /> : null}{children}</View>;
}
const CUT = { base: 'tete', hair: 'tete', peau: 'tete', tete: 'tete', yeux: 'tete', haut: 'corps', teinte: 'corps', cou: 'corps', bas: 'jambes', pet: 'pet' };
export function ItemArt({ g, k, size = 90, cfg }) {
  const box = { width: size * 0.8, height: size, borderRadius: size * 0.12, overflow: 'hidden' };
  if (g === 'amb' || (g === 'skin' && k === 'ville')) return <Image source={VILLE[g === 'amb' ? k : 'bleue']} style={box} resizeMode="cover" />;
  if (g === 'ink' || (g === 'skin' && k === 'affiche')) return <Print ink={g === 'ink' ? k : 'rouge'} style={box} />;
  if (g === 'skin' && k === 'cartes') return <View style={[box, { backgroundColor: '#F3F1F4', alignItems: 'center', justifyContent: 'center' }]}><Image source={CARTES.svt} style={{ width: size * 0.42, height: size * 0.59, borderRadius: 6, position: 'absolute', left: size * 0.07, transform: [{ rotate: '-7deg' }] }} /><Image source={CARTES.ses} style={{ width: size * 0.42, height: size * 0.59, borderRadius: 6, position: 'absolute', right: size * 0.07, transform: [{ rotate: '7deg' }] }} /></View>;
  if (g === 'skin') return <View style={[box, { backgroundColor: '#F4F4F8' }]}><View style={{ backgroundColor: '#4F46E5', height: size * 0.58, alignItems: 'center', justifyContent: 'flex-end' }}><AvatarPic height={size * 0.46} /></View><View style={{ margin: size * 0.06, height: size * 0.1, borderRadius: 4, backgroundColor: '#fff' }} /><View style={{ marginHorizontal: size * 0.06, height: size * 0.1, borderRadius: 4, backgroundColor: '#fff' }} /></View>;
  if (!k) return <Text style={{ color: '#8A86A8', fontSize: size * 0.3, fontWeight: '700' }}>✕</Text>;
  return <AvatarPic cfg={{ ...(cfg || myAvatar()), pet: '', [g]: k }} cut={CUT[g]} height={size} />;
}
