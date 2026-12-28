// ✨ Juice : dessins faits main (coffre, gemme, flamme, glaçon, pièce x2, étoile, médaille)
// et animations (rayons, confettis, compteurs, secousses). Uniquement des View + Animated :
// aucun module natif, ça marche partout (téléphone et navigateur).
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Animated, Easing, Pressable, Modal, Platform, Dimensions } from 'react-native';

const ND = Platform.OS !== 'web';
const { width: SW, height: SH } = Dimensions.get('window');
const loop = (anim) => Animated.loop(anim);

/* =================== dessins =================== */

// 💎 Gemme taillée : losange, facettes claires/sombres, reflet
export function Gem({ size = 48, color = '#22D3EE', dark = '#0E7490', light = '#A5F3FC', shine = true }) {
  const s = size * 0.70;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: s, height: s, transform: [{ rotate: '45deg' }], backgroundColor: color, borderRadius: s * 0.12, overflow: 'hidden', borderWidth: Math.max(1.5, size * 0.035), borderColor: dark }}>
        <View style={{ position: 'absolute', left: 0, top: 0, width: s * 0.55, height: s * 0.55, backgroundColor: light, opacity: 0.85 }} />
        <View style={{ position: 'absolute', right: 0, bottom: 0, width: s * 0.5, height: s * 0.5, backgroundColor: dark, opacity: 0.45 }} />
        <View style={{ position: 'absolute', left: s * 0.25, top: s * 0.25, width: s * 0.42, height: s * 0.42, backgroundColor: color, borderRadius: s * 0.05 }} />
      </View>
      {shine && <View style={{ position: 'absolute', left: size * 0.36, top: size * 0.26, width: size * 0.11, height: size * 0.11, borderRadius: size, backgroundColor: '#fff', opacity: 0.95 }} />}
    </View>
  );
}

// 🔥 Flamme : trois gouttes superposées qui ondulent
export function FlameArt({ size = 60, lit = true, flicker = true }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!flicker || !lit) return;
    const a = loop(Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: 420, easing: Easing.inOut(Easing.sin), useNativeDriver: ND }),
      Animated.timing(v, { toValue: 0, duration: 380, easing: Easing.inOut(Easing.sin), useNativeDriver: ND }),
    ]));
    a.start(); return () => a.stop();
  }, [flicker, lit]);
  const drop = (k, col) => {
    const s = size * k;
    return <View style={{ position: 'absolute', bottom: size * 0.08, width: s, height: s, backgroundColor: col, borderRadius: s / 2, borderTopRightRadius: s * 0.08, transform: [{ rotate: '-45deg' }] }} />;
  };
  const cols = lit ? ['#FF5A1F', '#FF9F1C', '#FFE27A'] : ['#9CA3AF', '#C4C8CE', '#E5E7EB'];
  return (
    <Animated.View style={{ width: size, height: size * 1.1, alignItems: 'center', justifyContent: 'flex-end', transform: [{ scaleY: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.07] }) }, { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['-2deg', '2deg'] }) }] }}>
      {drop(0.72, cols[0])}
      <View style={{ position: 'absolute', bottom: size * 0.02, alignItems: 'center', width: size }}>{drop(0.5, cols[1])}</View>
      <View style={{ position: 'absolute', bottom: -size * 0.03, alignItems: 'center', width: size }}>{drop(0.28, cols[2])}</View>
    </Animated.View>
  );
}

// 🧊 Glaçon : cube bleuté avec reflets
export function IceArt({ size = 60 }) {
  const s = size * 0.78;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: s, height: s, borderRadius: s * 0.22, backgroundColor: '#7DD3FC', borderWidth: size * 0.04, borderColor: '#38BDF8', transform: [{ rotate: '-8deg' }], overflow: 'hidden' }}>
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, height: s * 0.38, backgroundColor: '#E0F2FE', opacity: 0.9 }} />
        <View style={{ position: 'absolute', top: s * 0.14, left: s * 0.14, width: s * 0.18, height: s * 0.42, borderRadius: s, backgroundColor: '#fff', opacity: 0.9 }} />
        <View style={{ position: 'absolute', bottom: s * 0.12, right: s * 0.12, width: s * 0.14, height: s * 0.14, borderRadius: s, backgroundColor: '#fff', opacity: 0.7 }} />
      </View>
    </View>
  );
}

// 🪙 Pièce dorée (x2, niveaux…)
export function Coin({ size = 60, label = 'x2', color = '#FBBF24', rim = '#D97706' }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: rim, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: size * 0.84, height: size * 0.84, borderRadius: size, backgroundColor: color, alignItems: 'center', justifyContent: 'center', borderWidth: size * 0.04, borderColor: '#FDE68A', overflow: 'hidden' }}>
        <View style={{ position: 'absolute', top: -size * 0.2, left: -size * 0.1, width: size * 0.5, height: size * 1.2, backgroundColor: '#fff', opacity: 0.25, transform: [{ rotate: '25deg' }] }} />
        <Text style={{ color: '#92400E', fontWeight: '900', fontSize: size * 0.34, letterSpacing: -1 }}>{label}</Text>
      </View>
    </View>
  );
}

// ⭐ Étoile à 8 branches (niveau)
export function StarBurst({ size = 60, label, color = '#A78BFA', dark = '#6D28D9' }) {
  const s = size * 0.72;
  const sq = (r) => <View style={{ position: 'absolute', width: s, height: s, borderRadius: s * 0.06, backgroundColor: color, borderWidth: size * 0.035, borderColor: dark, transform: [{ rotate: r }] }} />;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {sq('0deg')}{sq('45deg')}
      <View style={{ width: s * 0.74, height: s * 0.74, borderRadius: s, backgroundColor: color, borderWidth: size * 0.025, borderColor: '#ffffff55', alignItems: 'center', justifyContent: 'center' }}>
        {label != null && <Text style={{ color: '#fff', fontWeight: '900', fontSize: size * 0.32 }}>{label}</Text>}
      </View>
    </View>
  );
}

// 🏅 Médaille avec rubans
export function Medal({ size = 56, color = '#F59E0B', ring = '#FCD34D', children }) {
  return (
    <View style={{ width: size, height: size * 1.15, alignItems: 'center' }}>
      <View style={{ position: 'absolute', top: size * 0.62, left: size * 0.22, width: size * 0.2, height: size * 0.5, backgroundColor: '#EF4444', transform: [{ rotate: '18deg' }], borderBottomLeftRadius: 3 }} />
      <View style={{ position: 'absolute', top: size * 0.62, right: size * 0.22, width: size * 0.2, height: size * 0.5, backgroundColor: '#3B82F6', transform: [{ rotate: '-18deg' }], borderBottomRightRadius: 3 }} />
      <View style={{ width: size * 0.86, height: size * 0.86, borderRadius: size, backgroundColor: ring, alignItems: 'center', justifyContent: 'center', borderWidth: size * 0.05, borderColor: color }}>
        <View style={{ width: size * 0.62, height: size * 0.62, borderRadius: size, backgroundColor: '#FFFBEB', alignItems: 'center', justifyContent: 'center' }}>{children}</View>
      </View>
    </View>
  );
}

// ✔ Médaille de quête
export const QuestMedal = ({ size = 48 }) => (
  <Medal size={size} color="#10B981" ring="#6EE7B7"><Text style={{ color: '#059669', fontWeight: '900', fontSize: size * 0.36 }}>✓</Text></Medal>
);

// 🎁 Coffre : corps en bois, bandes dorées, serrure ; couvercle animable
export function ChestArt({ size = 160, lid, glow }) {
  const w = size, h = size * 0.56, lh = size * 0.34;
  const band = '#F5B83D', bandDark = '#B7791F';
  const lidStyle = lid ? {
    transform: [
      { translateY: lid.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.3] }) },
      { translateX: lid.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.62] }) },
      { rotate: lid.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-62deg'] }) },
    ],
  } : null;
  return (
    <View style={{ width: w, height: h + lh, alignItems: 'center', justifyContent: 'flex-end' }}>
      {glow}
      {/* corps */}
      <View style={{ width: w, height: h, backgroundColor: '#8B4A22', borderRadius: size * 0.06, borderBottomLeftRadius: size * 0.1, borderBottomRightRadius: size * 0.1, borderWidth: size * 0.025, borderColor: '#5B2E12', overflow: 'hidden' }}>
        {[0.25, 0.5, 0.75].map((y) => <View key={y} style={{ position: 'absolute', left: 0, right: 0, top: h * y, height: 2, backgroundColor: '#6E3818', opacity: 0.6 }} />)}
        <View style={{ position: 'absolute', left: w * 0.1, top: 0, bottom: 0, width: w * 0.1, backgroundColor: band, borderLeftWidth: 2, borderRightWidth: 2, borderColor: bandDark }} />
        <View style={{ position: 'absolute', right: w * 0.1, top: 0, bottom: 0, width: w * 0.1, backgroundColor: band, borderLeftWidth: 2, borderRightWidth: 2, borderColor: bandDark }} />
        <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: h * 0.14, backgroundColor: band, borderBottomWidth: 2, borderColor: bandDark }} />
      </View>
      {lid && <Animated.View pointerEvents="none" style={{ position: 'absolute', bottom: h - size * 0.1, width: w * 0.86, height: size * 0.2, borderRadius: size, backgroundColor: '#FFF3B0', opacity: lid.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 0.9] }), transform: [{ scaleY: lid.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] }) }] }} />}
      {/* serrure */}
      <View style={{ position: 'absolute', bottom: h - size * 0.13, width: size * 0.2, height: size * 0.22, backgroundColor: '#FCD34D', borderRadius: size * 0.04, borderWidth: 2, borderColor: bandDark, alignItems: 'center', paddingTop: size * 0.045 }}>
        <View style={{ width: size * 0.06, height: size * 0.06, borderRadius: size, backgroundColor: '#3F2207' }} />
        <View style={{ width: size * 0.028, height: size * 0.06, backgroundColor: '#3F2207', marginTop: -2 }} />
      </View>
      {/* couvercle */}
      <Animated.View style={[{ position: 'absolute', bottom: h - 2, width: w, height: lh, backgroundColor: '#A55A2A', borderTopLeftRadius: size * 0.3, borderTopRightRadius: size * 0.3, borderWidth: size * 0.025, borderColor: '#5B2E12', overflow: 'hidden' }, lidStyle]}>
        <View style={{ position: 'absolute', left: w * 0.1, top: 0, bottom: 0, width: w * 0.1, backgroundColor: band, borderLeftWidth: 2, borderRightWidth: 2, borderColor: bandDark }} />
        <View style={{ position: 'absolute', right: w * 0.1, top: 0, bottom: 0, width: w * 0.1, backgroundColor: band, borderLeftWidth: 2, borderRightWidth: 2, borderColor: bandDark }} />
        <View style={{ position: 'absolute', left: w * 0.2, top: lh * 0.18, width: w * 0.35, height: lh * 0.16, borderRadius: 99, backgroundColor: '#fff', opacity: 0.18 }} />
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: lh * 0.2, backgroundColor: band, borderTopWidth: 2, borderColor: bandDark }} />
      </Animated.View>
    </View>
  );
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
  gems: (s) => <Gem size={s} />,
  jackpot: (s) => (
    <View style={{ width: s * 1.5, height: s, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ position: 'absolute', left: 0, top: s * 0.25 }}><Gem size={s * 0.62} color="#A78BFA" dark="#6D28D9" light="#DDD6FE" /></View>
      <View style={{ position: 'absolute', right: 0, top: s * 0.25 }}><Gem size={s * 0.62} color="#F472B6" dark="#BE185D" light="#FBCFE8" /></View>
      <Gem size={s} />
    </View>
  ),
  gel: (s) => <IceArt size={s} />,
  boost: (s) => <Coin size={s} label="x2" />,
};
const RAY = { gems: '#A5F3FC', jackpot: '#FDE047', gel: '#BAE6FD', boost: '#FDE68A' };

export function ChestOpening({ visible, onOpen, onClose }) {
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
    setStage('shake');
    const wig = (a, d) => Animated.timing(shake, { toValue: a, duration: d, useNativeDriver: ND });
    Animated.parallel([
      Animated.sequence([wig(1, 60), wig(-1, 60), wig(1, 60), wig(0, 60), Animated.delay(120), wig(1.6, 50), wig(-1.6, 50), wig(1.6, 50), wig(-1.6, 50), wig(0, 50), Animated.delay(90), wig(2.4, 40), wig(-2.4, 40), wig(2.4, 40), wig(-2.4, 40), wig(2.4, 40), wig(0, 40)]),
      Animated.timing(grow, { toValue: 1, duration: 1100, easing: Easing.in(Easing.quad), useNativeDriver: ND }),
    ]).start(() => {
      const r = onOpen();
      setRes(r || { kind: 'gems', n: 0, txt: 'Déjà ouvert', sub: '' });
      setStage('open');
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
        <Text style={{ position: 'absolute', top: SH * 0.1, color: '#C4B5FD', fontWeight: '900', fontSize: 14, letterSpacing: 3 }}>COFFRE DU JOUR</Text>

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
              {REWARD_ART[kind](size * 0.62)}
            </Animated.View>
          )}
        </View>

        {stage === 'open' && res ? (
          <Animated.View style={{ alignItems: 'center', opacity: item, paddingHorizontal: 30 }}>
            {res.kind === 'gems' || res.kind === 'jackpot'
              ? <CountUp to={res.n} duration={900} delay={250} prefix="+" style={{ color: '#fff', fontSize: 46, fontWeight: '900', letterSpacing: -1 }} />
              : null}
            <Text style={{ color: res.kind === 'jackpot' ? '#FDE047' : '#fff', fontSize: res.kind === 'gems' ? 20 : 32, fontWeight: '900', textAlign: 'center' }}>{res.txt}</Text>
            <Text style={{ color: '#C4B5FD', fontSize: 15, marginTop: 6, textAlign: 'center' }}>{res.sub}</Text>
          </Animated.View>
        ) : (
          <Text style={{ color: '#E9D5FF', fontSize: 17, fontWeight: '800' }}>{stage === 'idle' ? 'Touche le coffre pour l\'ouvrir' : '…'}</Text>
        )}

        {stage === 'open' && <Confetti run={1} count={60} />}
        <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: '#fff', opacity: flash }} />

        <Animated.View style={{ position: 'absolute', bottom: SH * 0.08, left: 24, right: 24, opacity: btn, transform: [{ translateY: btn.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }) }] }}>
          <Pressable onPress={close} style={({ pressed }) => ({ backgroundColor: '#FBBF24', borderRadius: 18, paddingVertical: 16, alignItems: 'center', borderBottomWidth: 5, borderColor: '#B45309', transform: [{ translateY: pressed ? 3 : 0 }] })}>
            <Text style={{ color: '#451A03', fontWeight: '900', fontSize: 18 }}>Récupérer</Text>
          </Pressable>
        </Animated.View>
        {stage === 'idle' && <Pressable onPress={close} style={{ position: 'absolute', top: SH * 0.06, right: 20, padding: 10 }}><Text style={{ color: '#A78BFA', fontSize: 22, fontWeight: '900' }}>✕</Text></Pressable>}
      </Animated.View>
    </Modal>
  );
}
