// ✨ Juice : objets en pixels (voir pixel.js)
// et animations (rayons, confettis, compteurs, secousses). Uniquement des View + Animated :
// aucun module natif, ça marche partout (téléphone et navigateur).
import { T9 } from './look';
import React, { useEffect, useRef, useState } from 'react';
import { Px } from './avatar';
import { ItemArt } from './item-art';
import { View, Text, Animated, Easing, Pressable, Modal, Platform, Dimensions, Vibration } from 'react-native';
import { S } from './store';

const ND = Platform.OS !== 'web';
const { width: SW, height: SH } = Dimensions.get('window');
const loop = (anim) => Animated.loop(anim);

/* =================== dessins =================== */

export const Gem = ({ size = 48 }) => <Px name="gem" size={size} />;
export const IceArt = ({ size = 60 }) => <Px name="ice" size={size} />;
export const Coin = ({ size = 60 }) => <Px name="coin" size={size} />;
export const QuestMedal = ({ size = 48 }) => <Px name="check" size={size} />;
export const StarBurst = ({ size = 60, label }) => (
  <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
    <Px name="star" size={size} style={{ position: 'absolute' }} />
    {label != null && <Text style={{ color: '#5E3218', ...T9(), fontSize: size * 0.27, marginTop: size * 0.06 }}>{label}</Text>}
  </View>
);
export const Medal = ({ size = 56 }) => <Px name="medal" size={size} />;
// 🔥 Flamme : deux images par battement, comme dans un jeu
export function FlameArt({ size = 60, lit = true, flicker = true }) {
  const [f, setF] = useState(false);
  useEffect(() => { if (!flicker || !lit) return undefined; const t = setInterval(() => setF((x) => !x), 260); return () => clearInterval(t); }, [flicker, lit]);
  return <View style={{ width: size, height: size * 1.05, alignItems: 'center', justifyContent: 'flex-end' }}><Px name="flame" size={size} style={{ opacity: lit ? 1 : 0.4, transform: [{ scaleX: f ? -1 : 1 }, { scaleY: f ? 1.04 : 1 }] }} /></View>;
}
// 🎁 Coffre : corps et couvercle séparés, le couvercle s'ouvre
export function ChestArt({ size = 160, lid }) {
  const u = size / 24, st = lid ? { transform: [
    { translateY: lid.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.34] }) },
    { translateX: lid.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.6] }) },
    { rotate: lid.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-62deg'] }) }] } : null;
  return (
    <View style={{ width: size, height: u * 21 }}>
      {lid && <Animated.View style={{ position: 'absolute', left: u * 3, right: u * 3, top: u * 7, height: u * 4, backgroundColor: '#FFF3B8', opacity: lid }} />}
      <Px name="chest" size={size} style={{ position: 'absolute', left: 0, top: u * 9 }} />
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0 }, st]}><Px name="lid" size={size} /></Animated.View>
    </View>
  );
}

// 📳 Petite vibration (réglable dans Réglages > Révision)
export function buzz(p = 12) { if (Platform.OS === 'android' && S.settings.vib !== false) { try { Vibration.vibrate(p); } catch (e) {} } }

// 💥 Éclats de pixels qui jaillissent puis retombent, à chaque changement de « trigger »
const BURST = ['#FFD25A', '#F78FAB', '#6FE3F2', '#7BE08A', '#FFFFFF', '#A970F0'];
export function PixBurst({ trigger, n = 18, r = 90, size = 8, colors = BURST }) {
  const v = useRef(new Animated.Value(1)).current;
  const [bits, setBits] = useState([]);
  useEffect(() => {
    if (!trigger) return;
    setBits([...Array(n)].map((_, i) => { const a = (i / n) * Math.PI * 2 + Math.random() * 0.5, d = r * (0.5 + Math.random() * 0.6); return { x: Math.cos(a) * d, y: Math.sin(a) * d - r * 0.35, s: size * (0.6 + Math.random() * 0.8), c: colors[i % colors.length] }; }));
    v.setValue(0); Animated.timing(v, { toValue: 1, duration: 850, easing: Easing.out(Easing.quad), useNativeDriver: ND }).start();
  }, [trigger]);
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: '50%', top: '50%', width: 0, height: 0 }}>
      {bits.map((b, i) => <Animated.View key={i} style={{ position: 'absolute', width: b.s, height: b.s, marginLeft: -b.s / 2, backgroundColor: b.c, opacity: v.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, 1, 0] }), transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, b.x] }) }, { translateY: v.interpolate({ inputRange: [0, 0.55, 1], outputRange: [0, b.y, b.y + r * 0.55] }) }] }} />)}
    </View>
  );
}

// Bulle de dialogue au-dessus du personnage
export function Bubble({ text, style }) {
  if (!text) return null;
  return (
    <SpringIn key={text} from={0.5} style={[{ position: 'absolute', zIndex: 5, maxWidth: 190 }, style]}>
      <View style={{ backgroundColor: '#FFFFFF', borderWidth: 3, borderColor: '#1A1630', paddingVertical: 7, paddingHorizontal: 11 }}><Text style={{ color: '#1A1630', fontWeight: '800', fontSize: 13.5, lineHeight: 18 }}>{text}</Text></View>
      <View style={{ width: 9, height: 9, backgroundColor: '#1A1630', marginLeft: 16 }} /><View style={{ width: 5, height: 5, backgroundColor: '#1A1630', marginLeft: 13 }} />
    </SpringIn>
  );
}

// Compteur qui sursaute quand sa valeur change
export function Bump({ value, children }) {
  const v = useRef(new Animated.Value(1)).current, first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } v.setValue(1.35); Animated.spring(v, { toValue: 1, friction: 4, tension: 120, useNativeDriver: ND }).start(); }, [value]);
  return <Animated.View style={{ transform: [{ scale: v }] }}>{children}</Animated.View>;
}

// Se balance de temps en temps (cloche, coffre prêt)
export function Wiggle({ on = true, children, style, deg = 14 }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!on) { v.setValue(0); return undefined; }
    const t = (x, d = 75) => Animated.timing(v, { toValue: x, duration: d, useNativeDriver: ND });
    const a = loop(Animated.sequence([Animated.delay(900), t(1), t(-1), t(0.7), t(-0.7), t(0.3), t(0), Animated.delay(1500)])); a.start(); return () => a.stop();
  }, [on]);
  return <Animated.View style={[style, { transform: [{ rotate: v.interpolate({ inputRange: [-1, 1], outputRange: [`-${deg}deg`, `${deg}deg`] }) }] }]}>{children}</Animated.View>;
}
// Saute quand « on » devient vrai (icône d'onglet)
export function Hop({ on, children }) {
  const v = useRef(new Animated.Value(0)).current, first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } if (!on) return; v.setValue(0); Animated.sequence([Animated.timing(v, { toValue: 1, duration: 110, easing: Easing.out(Easing.quad), useNativeDriver: ND }), Animated.spring(v, { toValue: 0, friction: 3, tension: 160, useNativeDriver: ND })]).start(); }, [on]);
  return <Animated.View style={{ transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -9] }) }, { scaleY: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.14] }) }] }}>{children}</Animated.View>;
}

/* =================== effets =================== */

// Rayons de lumière qui tournent
export function Rays({ size = 320, color = '#FFE27A', n = 14, opacity = 0.5, speed = 9000 }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { const a = loop(Animated.timing(v, { toValue: 1, duration: speed, easing: Easing.linear, useNativeDriver: ND })); a.start(); return () => a.stop(); }, []);
  const rw = (Math.PI * size) / (n * 2.2);
  return (
    <Animated.View pointerEvents="none" style={{ position: 'absolute', width: size, height: size, opacity, transform: [{ rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }}>
      {[...Array(n)].map((_, i) => (
        <View key={i} style={{ position: 'absolute', left: size / 2 - rw / 2, top: 0, width: rw, height: size, alignItems: 'center', transform: [{ rotate: `${(360 / n) * i}deg` }] }}>
          <View style={{ width: 0, height: 0, borderLeftWidth: rw / 2, borderRightWidth: rw / 2, borderTopWidth: size / 2, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: color }} />
        </View>
      ))}
    </Animated.View>
  );
}

// Halo qui pulse
export function Glow({ size = 200, color = '#FFE27A' }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { const a = loop(Animated.sequence([Animated.timing(v, { toValue: 1, duration: 900, useNativeDriver: ND }), Animated.timing(v, { toValue: 0, duration: 900, useNativeDriver: ND })])); a.start(); return () => a.stop(); }, []);
  return <Animated.View pointerEvents="none" style={{ position: 'absolute', width: size, height: size, borderRadius: size, backgroundColor: color, opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.18, 0.4] }), transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.08] }) }] }} />;
}

// 🎊 Confettis qui explosent depuis le centre puis retombent
const CONF = ['#FF5A5F', '#FFB400', '#22C55E', '#3B82F6', '#A855F7', '#F472B6', '#22D3EE', '#FDE047'];
export function Confetti({ run = 1, count = 46, spread = SW * 0.9, up = SH * 0.35, fall = SH * 0.5, origin = 'center' }) {
  const [pieces] = useState(() => [...Array(count)].map((_, i) => ({
    v: new Animated.Value(0), c: CONF[i % CONF.length], x: (Math.random() - 0.5) * spread, u: up * (0.5 + Math.random() * 0.7),
    f: fall * (0.6 + Math.random() * 0.6), r: (Math.random() - 0.5) * 1440, w: 6 + Math.random() * 7, round: Math.random() < 0.3, d: Math.random() * 180, dur: 1500 + Math.random() * 1100,
  })));
  useEffect(() => {
    if (!run) return;
    pieces.forEach((p) => { p.v.setValue(0); Animated.timing(p.v, { toValue: 1, duration: p.dur, delay: p.d, easing: Easing.linear, useNativeDriver: ND }).start(); });
  }, [run]);
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: origin === 'center' ? 'center' : 'flex-start' }}>
      {pieces.map((p, i) => (
        <Animated.View key={i} style={{
          position: 'absolute', width: p.w, height: p.round ? p.w : p.w * 0.45, borderRadius: p.round ? p.w : 1.5, backgroundColor: p.c,
          opacity: p.v.interpolate({ inputRange: [0, 0.05, 0.8, 1], outputRange: [0, 1, 1, 0] }),
          transform: [
            { translateX: p.v.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0, p.x * 0.8, p.x] }) },
            { translateY: p.v.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, -p.u, p.f] }) },
            { rotate: p.v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.r}deg`] }) },
          ],
        }} />
      ))}
    </View>
  );
}

// Étincelles autour d'un objet
export function Sparkles({ size = 160, n = 8, color = '#fff' }) {
  const [sp] = useState(() => [...Array(n)].map((_, i) => ({ v: new Animated.Value(0), a: (i / n) * Math.PI * 2 + Math.random(), r: size * (0.38 + Math.random() * 0.2), d: Math.random() * 1200, s: 6 + Math.random() * 8 })));
  useEffect(() => {
    const as = sp.map((p) => loop(Animated.sequence([Animated.delay(p.d), Animated.timing(p.v, { toValue: 1, duration: 700, useNativeDriver: ND }), Animated.timing(p.v, { toValue: 0, duration: 700, useNativeDriver: ND }), Animated.delay(400)])));
    as.forEach((a) => a.start()); return () => as.forEach((a) => a.stop());
  }, []);
  return (
    <View pointerEvents="none" style={{ position: 'absolute', width: size, height: size }}>
      {sp.map((p, i) => (
        <Animated.View key={i} style={{ position: 'absolute', left: size / 2 + Math.cos(p.a) * p.r - p.s / 2, top: size / 2 + Math.sin(p.a) * p.r - p.s / 2, width: p.s, height: p.s, opacity: p.v, transform: [{ scale: p.v }, { rotate: '45deg' }] }}>
          <View style={{ position: 'absolute', left: p.s * 0.4, top: 0, width: p.s * 0.2, height: p.s, backgroundColor: color, borderRadius: 2 }} />
          <View style={{ position: 'absolute', top: p.s * 0.4, left: 0, height: p.s * 0.2, width: p.s, backgroundColor: color, borderRadius: 2 }} />
        </Animated.View>
      ))}
    </View>
  );
}

// Nombre qui défile jusqu'à sa valeur
export function CountUp({ to, from = 0, duration = 900, delay = 0, style, prefix = '', suffix = '' }) {
  const [n, setN] = useState(from);
  useEffect(() => {
    let raf, t0;
    const start = setTimeout(() => {
      const step = (t) => { if (!t0) t0 = t; const k = Math.min(1, (t - t0) / duration); const e = 1 - Math.pow(1 - k, 3); setN(Math.round(from + (to - from) * e)); if (k < 1) raf = requestAnimationFrame(step); };
      raf = requestAnimationFrame(step);
    }, delay);
    return () => { clearTimeout(start); cancelAnimationFrame(raf); };
  }, [to]);
  return <Text style={style}>{prefix}{n.toLocaleString('fr-FR')}{suffix}</Text>;
}

// Rebond à l'apparition (avec retard)
export function SpringIn({ delay = 0, children, style, from = 0.2 }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.sequence([Animated.delay(delay), Animated.spring(v, { toValue: 1, friction: 5, tension: 120, useNativeDriver: ND })]).start(); }, []);
  return <Animated.View style={[style, { opacity: v.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }), transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [from, 1] }) }] }]}>{children}</Animated.View>;
}

// Glisse depuis la droite (pour une liste de récompenses)
export function SlideIn({ delay = 0, children, style }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.sequence([Animated.delay(delay), Animated.spring(v, { toValue: 1, friction: 7, tension: 90, useNativeDriver: ND })]).start(); }, []);
  return <Animated.View style={[style, { opacity: v, transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [80, 0] }) }, { scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }] }]}>{children}</Animated.View>;
}

// Respiration douce (pour attirer l'œil sur un bouton)
export function Breathe({ children, style, on = true }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { if (!on) return; const a = loop(Animated.sequence([Animated.timing(v, { toValue: 1, duration: 650, easing: Easing.inOut(Easing.sin), useNativeDriver: ND }), Animated.timing(v, { toValue: 0, duration: 650, easing: Easing.inOut(Easing.sin), useNativeDriver: ND })])); a.start(); return () => a.stop(); }, [on]);
  return <Animated.View style={[style, { transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.05] }) }] }]}>{children}</Animated.View>;
}

// « +10 XP » qui s'envole
export function FloatUp({ trigger, children, style }) {
  const v = useRef(new Animated.Value(1)).current;
  useEffect(() => { if (!trigger) return; v.setValue(0); Animated.timing(v, { toValue: 1, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: ND }).start(); }, [trigger]);
  return <Animated.View pointerEvents="none" style={[style, { opacity: v.interpolate({ inputRange: [0, 0.15, 0.7, 1], outputRange: [0, 1, 1, 0] }), transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [6, -34] }) }, { scale: v.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0.6, 1.15, 1] }) }] }]}>{children}</Animated.View>;
}

/* =================== 🎁 ouverture du coffre =================== */
const REWARD_ART = {
  item: (s, r) => <ItemArt g={r.g} k={r.k} size={s * 1.3} />,
  gems: (s) => <Gem size={s} />,
  jackpot: (s) => (
    <View style={{ width: s * 1.6, height: s, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ position: 'absolute', left: 0, bottom: 0 }}><Gem size={s * 0.6} /></View>
      <View style={{ position: 'absolute', right: 0, bottom: 0 }}><Gem size={s * 0.6} /></View>
      <Gem size={s} />
    </View>
  ),
  gel: (s) => <IceArt size={s} />,
  boost: (s) => <Coin size={s} label="x2" />,
};
const RAY = { item: '#C4B5FD', gems: '#A5F3FC', jackpot: '#FDE047', gel: '#BAE6FD', boost: '#FDE68A' };

export function ChestOpening({ visible, onOpen, onClose, title = 'COFFRE DU JOUR' }) {
  const [stage, setStage] = useState('idle'); // idle → shake → open
  const [res, setRes] = useState(null);
  const bob = useRef(new Animated.Value(0)).current;
  const shake = useRef(new Animated.Value(0)).current;
  const grow = useRef(new Animated.Value(0)).current;
  const lid = useRef(new Animated.Value(0)).current;
  const flash = useRef(new Animated.Value(0)).current;
  const item = useRef(new Animated.Value(0)).current;
  const btn = useRef(new Animated.Value(0)).current;
  const bg = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!visible) return;
    setStage('idle'); setRes(null); [shake, grow, lid, flash, item, btn].forEach((v) => v.setValue(0));
    Animated.timing(bg, { toValue: 1, duration: 300, useNativeDriver: ND }).start();
    const a = loop(Animated.sequence([Animated.timing(bob, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.sin), useNativeDriver: ND }), Animated.timing(bob, { toValue: 0, duration: 700, easing: Easing.inOut(Easing.sin), useNativeDriver: ND })]));
    a.start(); return () => a.stop();
  }, [visible]);
  const tap = () => {
    if (stage !== 'idle') return;
    setStage('shake'); buzz([0, 25, 160, 30, 160, 40, 120, 60]);
    const wig = (a, d) => Animated.timing(shake, { toValue: a, duration: d, useNativeDriver: ND });
    Animated.parallel([
      Animated.sequence([wig(1, 60), wig(-1, 60), wig(1, 60), wig(0, 60), Animated.delay(120), wig(1.6, 50), wig(-1.6, 50), wig(1.6, 50), wig(-1.6, 50), wig(0, 50), Animated.delay(90), wig(2.4, 40), wig(-2.4, 40), wig(2.4, 40), wig(-2.4, 40), wig(2.4, 40), wig(0, 40)]),
      Animated.timing(grow, { toValue: 1, duration: 1100, easing: Easing.in(Easing.quad), useNativeDriver: ND }),
    ]).start(() => {
      const r = onOpen();
      setRes(r || { kind: 'gems', n: 0, txt: 'Déjà ouvert', sub: '' });
      setStage('open'); buzz(70);
      Animated.sequence([Animated.timing(flash, { toValue: 1, duration: 90, useNativeDriver: ND }), Animated.timing(flash, { toValue: 0, duration: 450, useNativeDriver: ND })]).start();
      Animated.spring(lid, { toValue: 1, friction: 4, tension: 60, useNativeDriver: ND }).start();
      Animated.sequence([Animated.delay(120), Animated.spring(item, { toValue: 1, friction: 4, tension: 50, useNativeDriver: ND })]).start();
      Animated.sequence([Animated.delay(1100), Animated.spring(btn, { toValue: 1, friction: 6, useNativeDriver: ND })]).start();
    });
  };
  const close = () => Animated.timing(bg, { toValue: 0, duration: 220, useNativeDriver: ND }).start(() => onClose());
  const size = Math.min(190, SW * 0.48);
  const kind = res ? res.kind : 'gems';
  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={close} statusBarTranslucent>
      <Animated.View style={{ flex: 1, backgroundColor: '#130B2E', opacity: bg, alignItems: 'center', justifyContent: 'center' }}>
        {/* fond étoilé */}
        {[...Array(26)].map((_, i) => <View key={i} style={{ position: 'absolute', left: ((i * 137) % 100) + '%', top: ((i * 71) % 100) + '%', width: 2 + (i % 3), height: 2 + (i % 3), borderRadius: 4, backgroundColor: '#fff', opacity: 0.15 + (i % 4) * 0.12 }} />)}
        <Text style={{ position: 'absolute', top: SH * 0.1, color: '#C4B5FD', ...T9(), fontSize: 14, letterSpacing: 3 }}>{title}</Text>

        <View style={{ alignItems: 'center', justifyContent: 'center', width: SW, height: size * 2.6 }}>
          {stage === 'open' && <Rays size={size * 3.2} color={RAY[kind]} opacity={0.35} />}
          {stage !== 'open' && <Glow size={size * 1.6} color="#FDE68A" />}
          {/* coffre */}
          <Pressable onPress={tap}>
            <Animated.View style={{ marginTop: size * 0.5, transform: [
              { translateY: bob.interpolate({ inputRange: [0, 1], outputRange: [0, stage === 'idle' ? -10 : 0] }) },
              { rotate: shake.interpolate({ inputRange: [-3, 3], outputRange: ['-12deg', '12deg'] }) },
              { scale: grow.interpolate({ inputRange: [0, 1], outputRange: [1, 1.18] }) },
            ] }}>
              <ChestArt size={size} lid={lid} />
            </Animated.View>
          </Pressable>
          {/* objet gagné */}
          {stage === 'open' && (
            <Animated.View style={{ position: 'absolute', alignItems: 'center', opacity: item, transform: [{ translateY: item.interpolate({ inputRange: [0, 1], outputRange: [size * 0.45, -size * 0.55] }) }, { scale: item.interpolate({ inputRange: [0, 1], outputRange: [0.1, 1] }) }] }}>
              <Sparkles size={size * 1.4} />
              {REWARD_ART[kind](size * 0.62, res)}
            </Animated.View>
          )}
        </View>

        {stage === 'open' && res ? (
          <Animated.View style={{ alignItems: 'center', opacity: item, paddingHorizontal: 30 }}>
            {res.kind === 'gems' || res.kind === 'jackpot'
              ? <CountUp to={res.n} duration={900} delay={250} prefix="+" style={{ color: '#fff', fontSize: 46, ...T9(), letterSpacing: -1 }} />
              : null}
            <Text style={{ color: res.kind === 'jackpot' ? '#FDE047' : '#fff', fontSize: res.kind === 'gems' ? 20 : 32, ...T9(), textAlign: 'center' }}>{res.txt}</Text>
            <Text style={{ color: '#C4B5FD', fontSize: 15, marginTop: 6, textAlign: 'center' }}>{res.sub}</Text>
          </Animated.View>
        ) : (
          <Text style={{ color: '#E9D5FF', fontSize: 17, fontWeight: '800' }}>{stage === 'idle' ? 'Touche le coffre pour l\'ouvrir' : '…'}</Text>
        )}

        {stage === 'open' && <Confetti run={1} count={60} />}
        <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: '#fff', opacity: flash }} />

        <Animated.View style={{ position: 'absolute', bottom: SH * 0.08, left: 24, right: 24, opacity: btn, transform: [{ translateY: btn.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }) }] }}>
          <Pressable onPress={close} style={({ pressed }) => ({ backgroundColor: '#FBBF24', borderRadius: 18, paddingVertical: 16, alignItems: 'center', borderBottomWidth: 5, borderColor: '#B45309', transform: [{ translateY: pressed ? 3 : 0 }] })}>
            <Text style={{ color: '#451A03', ...T9(), fontSize: 18 }}>Récupérer</Text>
          </Pressable>
        </Animated.View>
        {stage === 'idle' && <Pressable onPress={close} style={{ position: 'absolute', top: SH * 0.06, right: 20, padding: 10 }}><Text style={{ color: '#A78BFA', fontSize: 22, ...T9() }}>✕</Text></Pressable>}
      </Animated.View>
    </Modal>
  );
}
