// 🎉 Fin de session : célébration de la série, bilan animé, récompenses une par une, coffre.
import React, { useRef, useState, useEffect } from 'react';
import { View, Text, Pressable, Animated, Easing, Platform } from 'react-native';
import { useApp, Btn } from './ui';
import { S } from './store';
import { today, addDays, dayLetter } from './logic';
import { xpGoal, xpToday, quests, chestReady, openChest } from './streak';
import { FlameArt, Rays, Confetti, CountUp, SpringIn, SlideIn, Breathe, Medal, QuestMedal, StarBurst, Gem, IceArt, ChestArt, ChestOpening, Glow } from './juice';

const ND = Platform.OS !== 'web';
const pl = (n, w) => `${n} ${w}${n > 1 ? 's' : ''}`;

/* ---------- 🔥 « Série prolongée » ---------- */
function StreakCelebration({ n, r, onNext }) {
  const { C } = useApp();
  const flip = useRef(new Animated.Value(0)).current;
  const dot = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.sequence([Animated.delay(650), Animated.spring(flip, { toValue: 1, friction: 6, tension: 70, useNativeDriver: ND })]).start();
    Animated.sequence([Animated.delay(1000), Animated.spring(dot, { toValue: 1, friction: 4, useNativeDriver: ND })]).start();
  }, []);
  const t = today(), sd = S.profil.sdays || {};
  const week = [...Array(7)].map((_, i) => addDays(t, i - 6));
  const H = 64;
  return (
    <View style={{ backgroundColor: '#FF8A00', borderRadius: 28, paddingVertical: 34, paddingHorizontal: 20, alignItems: 'center', overflow: 'hidden' }}>
      <View style={{ position: 'absolute', top: -60, alignItems: 'center', justifyContent: 'center', width: 420, height: 420 }}><Rays size={420} color="#FFD166" opacity={0.45} /></View>
      <SpringIn from={0}>
        <View style={{ alignItems: 'center', justifyContent: 'center', width: 170, height: 170 }}>
          <Glow size={170} color="#FFE27A" />
          <FlameArt size={130} />
        </View>
      </SpringIn>
      {/* compteur qui bascule de n-1 à n */}
      <View style={{ height: H, overflow: 'hidden', marginTop: 4 }}>
        <Animated.View style={{ transform: [{ translateY: flip.interpolate({ inputRange: [0, 1], outputRange: [0, -H] }) }] }}>
          <Text style={{ color: '#fff', fontSize: 58, height: H, fontWeight: '900', textAlign: 'center', lineHeight: H }}>{Math.max(0, n - 1)}</Text>
          <Text style={{ color: '#fff', fontSize: 58, height: H, fontWeight: '900', textAlign: 'center', lineHeight: H }}>{n}</Text>
        </Animated.View>
      </View>
      <Text style={{ color: '#fff', fontSize: 24, fontWeight: '900' }}>{n > 1 ? 'jours de suite !' : 'jour de série !'}</Text>
      {r && r.milestone && (
        <SpringIn delay={1600} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(0,0,0,0.15)', borderRadius: 99, paddingVertical: 6, paddingHorizontal: 14, marginTop: 10 }}>
          <Text style={{ color: '#fff', fontWeight: '900', fontSize: 15 }}>Palier atteint : +{r.gems}</Text><Gem size={22} shine={false} />{r.gel && <><Text style={{ color: '#fff', fontWeight: '900' }}>+1</Text><IceArt size={22} /></>}
        </SpringIn>
      )}
      <Text style={{ color: '#FFF4E0', fontSize: 15, fontWeight: '700', marginTop: 4, textAlign: 'center' }}>{n === 1 ? 'Une nouvelle série commence. Reviens demain !' : 'Objectif du jour atteint. À demain pour continuer !'}</Text>
      <View style={{ flexDirection: 'row', gap: 6, marginTop: 20, alignSelf: 'stretch' }}>
        {week.map((d) => {
          const on = sd[d] === 'ok' || d === t, gel = sd[d] === 'gel', isT = d === t;
          return (
            <View key={d} style={{ flex: 1, alignItems: 'center' }}>
              <Animated.View style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? '#fff' : gel ? '#BFE6FF' : 'rgba(255,255,255,0.25)', transform: isT ? [{ scale: dot.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }] : [] }}>
                {on ? <Text style={{ color: '#FF8A00', fontWeight: '900', fontSize: 16 }}>✓</Text> : gel ? <IceArt size={22} /> : null}
              </Animated.View>
              <Text style={{ color: '#fff', fontSize: 11, fontWeight: isT ? '900' : '600', marginTop: 4, opacity: isT ? 1 : 0.8 }}>{dayLetter(d)}</Text>
            </View>
          );
        })}
      </View>
      <Confetti run={1} count={50} />
      <SpringIn delay={1300} style={{ alignSelf: 'stretch', marginTop: 24 }}>
        <Pressable onPress={onNext} style={({ pressed }) => ({ backgroundColor: '#fff', borderRadius: 18, paddingVertical: 15, alignItems: 'center', borderBottomWidth: 5, borderColor: '#E8D3B8', transform: [{ translateY: pressed ? 3 : 0 }] })}>
          <Text style={{ color: '#E86A00', fontWeight: '900', fontSize: 17 }}>Continuer</Text>
        </Pressable>
      </SpringIn>
    </View>
  );
}

/* ---------- une récompense ---------- */
function RewardRow({ r, delay }) {
  const art = r.type === 'quest' ? <QuestMedal size={44} />
    : r.type === 'badge' ? <Medal size={44}><Text style={{ fontSize: 18 }}>{r.icon}</Text></Medal>
    : r.type === 'level' ? <StarBurst size={48} label={r.n} />
    : r.type === 'repair' ? <FlameArt size={40} />
    : <Gem size={40} />;
  const title = r.type === 'quest' ? 'Quête réussie' : r.type === 'badge' ? 'Succès débloqué' : r.type === 'level' ? `Niveau ${r.n} !` : r.type === 'repair' ? 'Série récupérée' : '';
  const sub = r.type === 'quest' ? r.label : r.type === 'badge' ? r.name : r.type === 'level' ? `Tu passes « ${r.title} »` : r.type === 'repair' ? pl(r.n, 'jour') : '';
  const gain = r.type === 'quest' ? `+${r.gems}` : r.type === 'badge' ? `+${r.xp} XP` : r.type === 'level' ? '+10' : '';
  return (
    <SlideIn delay={delay}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: 'rgba(255,255,255,0.13)', borderRadius: 18, padding: 10, marginTop: 8 }}>
        <View style={{ width: 52, alignItems: 'center' }}>{art}</View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: '#FDE68A', fontWeight: '900', fontSize: 12, letterSpacing: 1 }}>{title.toUpperCase()}</Text>
          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 15 }} numberOfLines={2}>{sub}</Text>
        </View>
        {!!gain && (
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={{ color: '#fff', fontWeight: '900', fontSize: 15 }}>{gain}</Text>
            {r.type !== 'badge' && <Gem size={22} shine={false} />}
          </View>
        )}
      </View>
    </SlideIn>
  );
}

/* ---------- bilan ---------- */
function Summary({ st, xpGain, rewards, onHome }) {
  const [chest, setChest] = useState(false);
  const [opened, setOpened] = useState(false);
  const p = Math.round((st.ok / st.list.length) * 100);
  const msg = p >= 90 ? 'Excellent !' : p >= 70 ? 'Très bien !' : p >= 50 ? 'Pas mal !' : 'Ça viendra !';
  const g = xpGoal(), x = xpToday();
  const bar = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.sequence([Animated.delay(500), Animated.timing(bar, { toValue: Math.min(1, x / g), duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: false })]).start(); }, []);
  const q = quests(), nq = q.filter((y) => y.ok).length;
  const list = rewards.filter((r) => r.type !== 'streak');
  const ready = chestReady() && !opened;
  const base = 700;
  return (
    <View style={{ backgroundColor: '#4F46E5', borderRadius: 28, padding: 22, overflow: 'hidden' }}>
      <View style={{ position: 'absolute', top: -120, left: -60, width: 300, height: 300, borderRadius: 300, backgroundColor: '#6366F1', opacity: 0.6 }} />
      <View style={{ position: 'absolute', bottom: -100, right: -80, width: 260, height: 260, borderRadius: 260, backgroundColor: '#7C3AED', opacity: 0.5 }} />
      <View style={{ alignItems: 'center' }}>
        <SpringIn from={0}>
          <StarBurst size={86} label={p >= 90 ? '★' : '✓'} color={p >= 70 ? '#FBBF24' : '#A78BFA'} dark={p >= 70 ? '#B45309' : '#6D28D9'} />
        </SpringIn>
        <SpringIn delay={150}><Text style={{ color: '#fff', fontSize: 30, fontWeight: '900', marginTop: 8 }}>{msg}</Text></SpringIn>
      </View>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 18 }}>
        {[[p, ' %', 'réussite', '#34D399'], [xpGain, '', 'XP gagnées', '#FBBF24'], [st.best, '', 'meilleur combo', '#F472B6']].map(([v, suf, l, col], i) => (
          <SpringIn key={l} delay={250 + i * 120} style={{ flex: 1 }}>
            <View style={{ backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: 18, paddingVertical: 12, alignItems: 'center', borderBottomWidth: 4, borderColor: col }}>
              <CountUp to={v} delay={300 + i * 120} suffix={suf} style={{ color: '#fff', fontSize: 24, fontWeight: '900' }} />
              <Text style={{ color: '#E0E7FF', fontSize: 11, fontWeight: '700', marginTop: 2 }}>{l}</Text>
            </View>
          </SpringIn>
        ))}
      </View>

      <View style={{ marginTop: 18 }}>
        <View style={{ flexDirection: 'row', marginBottom: 6 }}>
          <Text style={{ flex: 1, color: '#fff', fontWeight: '800', fontSize: 13 }}>{x >= g ? 'Objectif du jour atteint' : 'Objectif du jour'}</Text>
          <Text style={{ color: '#E0E7FF', fontWeight: '800', fontSize: 13 }}>{Math.min(x, g)}/{g} XP</Text>
        </View>
        <View style={{ height: 14, borderRadius: 99, backgroundColor: 'rgba(255,255,255,0.2)', overflow: 'hidden' }}>
          <Animated.View style={{ height: 14, borderRadius: 99, backgroundColor: x >= g ? '#FBBF24' : '#fff', width: bar.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }}>
            <View style={{ position: 'absolute', top: 3, left: 8, right: 8, height: 3, borderRadius: 3, backgroundColor: '#fff', opacity: 0.5 }} />
          </Animated.View>
        </View>
      </View>

      {list.map((r, i) => <RewardRow key={i} r={r} delay={base + 500 + i * 380} />)}

      {ready ? (
        <SpringIn delay={base + 700 + list.length * 380}>
          <Breathe style={{ marginTop: 16 }}>
            <Pressable onPress={() => setChest(true)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: '#FBBF24', borderRadius: 18, paddingVertical: 12, borderBottomWidth: 5, borderColor: '#B45309', transform: [{ translateY: pressed ? 3 : 0 }] })}>
              <ChestArt size={44} />
              <Text style={{ color: '#451A03', fontWeight: '900', fontSize: 17 }}>Ouvrir le coffre du jour</Text>
            </Pressable>
          </Breathe>
        </SpringIn>
      ) : (
        <SlideIn delay={base + 500 + list.length * 380}>
          <Text style={{ color: '#E0E7FF', textAlign: 'center', marginTop: 14, fontSize: 13, fontWeight: '700' }}>Quêtes du jour : {nq}/3{nq < 3 ? ' · le coffre s\'ouvre quand elles sont finies' : ''}</Text>
        </SlideIn>
      )}

      <SpringIn delay={base + 900 + list.length * 380} style={{ marginTop: 16 }}>
        <Pressable onPress={onHome} style={({ pressed }) => ({ backgroundColor: '#fff', borderRadius: 18, paddingVertical: 15, alignItems: 'center', borderBottomWidth: 5, borderColor: '#C7D2FE', transform: [{ translateY: pressed ? 3 : 0 }] })}>
          <Text style={{ color: '#4338CA', fontWeight: '900', fontSize: 17 }}>Retour à l'accueil</Text>
        </Pressable>
      </SpringIn>
      <Text style={{ color: '#C7D2FE', textAlign: 'center', marginTop: 12, fontSize: 12 }}>Les questions ratées reviendront demain, celles que tu sais reviendront plus tard.</Text>
      {p >= 70 && <Confetti run={1} count={34} />}
      <ChestOpening visible={chest} onOpen={() => { const r = openChest(); setOpened(true); return r; }} onClose={() => setChest(false)} />
    </View>
  );
}

export function SessionEnd({ st, xpGain, rewards, onHome }) {
  const streakR = rewards.find((r) => r.type === 'streak');
  const [step, setStep] = useState(streakR ? 'streak' : 'sum');
  if (step === 'streak') return <StreakCelebration n={streakR.n} r={streakR} onNext={() => setStep('sum')} />;
  return <Summary st={st} xpGain={xpGain} rewards={rewards} onHome={onHome} />;
}
