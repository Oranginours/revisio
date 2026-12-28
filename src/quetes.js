// 🎯 Écran « Quêtes » : jour, semaine, long terme, avec les coffres et les thèmes à débloquer.
import { rad, T9 } from './look';
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, Animated, Platform } from 'react-native';
import { useApp, Txt, Progress, FadeIn } from './ui';
import { quests, weekQuests, longQuests, daysLeft, chestReady, weekChestReady, openChest, qd, qw, WEEK_NEED, canSwap, swapQuest } from './streak';
import { SKINS, own, condOf } from './shop';
import { ItemArt } from './item-art';
import { Gem, QuestMedal, ChestArt, ChestOpening, Breathe, Wiggle, SpringIn, PixBurst, Sparkles, buzz } from './juice';

// Quêtes dont la réussite a déjà été fêtée à l'écran
const partied = new Set();

const LV = { 1: '#4F8FEA', 2: '#E0851B', 3: '#D0447A' }; // couleur selon la difficulté

export function QuestRow({ q, onSwap }) {
  const { C } = useApp();
  const col = q.ok ? C.ok : LV[q.lvl];
  const pk = q.id ? qd().day + q.id : '';
  const [party] = useState(() => !!(q.ok && pk && !partied.has(pk)));
  useEffect(() => { if (q.ok && pk) partied.add(pk); }, [q.ok]);
  return (
    <View style={{ backgroundColor: C.card, borderRadius: rad(18), padding: 14, marginTop: 9, borderWidth: C.shadow ? 0 : 1, borderColor: C.line, ...(C.px ? { borderWidth: 2, borderBottomWidth: 5, borderColor: C.edge } : {}) }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: C.ink, fontWeight: '800', fontSize: 16 }}>{q.label}</Text>
          <Text style={{ color: q.ok ? C.ok : C.muted, fontSize: 13, marginTop: 2, fontWeight: '600' }}>{q.ok ? q.bravo : q.title}</Text>
        </View>
        {q.ok ? (party ? <SpringIn delay={250}><QuestMedal size={34} /><PixBurst trigger={1} n={12} r={46} size={6} /></SpringIn> : <QuestMedal size={34} />) : (
          <View style={{ alignItems: 'flex-end' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Text style={{ color: C.ink, ...T9(), fontSize: 15 }}>{q.gems}</Text><Gem size={19} /></View>
            <Text style={{ color: C.muted, fontSize: 13, fontWeight: '700', marginTop: 3 }}>{q.v.toLocaleString('fr-FR')}/{q.goal.toLocaleString('fr-FR')}</Text>
          </View>
        )}
      </View>
      {!q.ok && <Progress value={(q.v / q.goal) * 100} height={7} color={col} />}
      {onSwap && !q.ok && <Pressable onPress={onSwap} hitSlop={8} style={{ alignSelf: 'flex-start', marginTop: 6 }}><Text style={{ color: C.priInk, fontWeight: '700', fontSize: 13 }}>Changer cette quête</Text></Pressable>}
    </View>
  );
}

export function ChestCard({ week, onShow }) {
  const { C } = useApp();
  const [show, setSh] = useState(''); // 'jour' ou 'semaine' : figé pendant l'ouverture
  const [last, setLast] = useState('jour');
  const setShow = (v) => { if (v) setLast(v); setSh(v); if (onShow) onShow(!!v); };
  const ready = week ? weekChestReady() : chestReady();
  const opened = week ? qw().chest : qd().chest;
  const list = week ? weekQuests() : quests(), n = list.filter((q) => q.ok).length, need = week ? WEEK_NEED : list.length;
  return (
    <Breathe on={ready} style={{ marginTop: 14 }}>
      <Pressable onPress={() => ready && setShow(week ? 'semaine' : 'jour')} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 16, padding: 16, borderRadius: rad(22), backgroundColor: ready ? '#FBBF24' : C.priSoft, borderBottomWidth: ready || C.px ? 5 : 0, borderWidth: C.px ? 2 : 0, borderColor: ready ? '#B45309' : C.edge || C.line, transform: [{ translateY: pressed && ready ? 3 : 0 }] })}>
        <Wiggle on={ready} deg={7} style={{ opacity: opened ? 0.45 : 1 }}><ChestArt size={78} />{ready && <View style={{ position: 'absolute', left: -10, top: -14 }}><Sparkles size={98} n={6} color="#FFFFFF" /></View>}</Wiggle>
        <View style={{ flex: 1 }}>
          <Text style={{ color: ready ? '#451A03' : C.ink, ...T9(), fontSize: 18 }}>{week ? 'Coffre de la semaine' : 'Coffre du jour'}</Text>
          <Text style={{ color: ready ? '#451A03' : C.muted, fontSize: 14, marginTop: 2, fontWeight: '600' }}>{opened ? (week ? 'Ouvert. Le prochain arrive lundi.' : 'Ouvert. Le prochain arrive demain.') : ready ? 'Touche pour l\'ouvrir' : `${n}/${need} quêtes${week ? '. Il contient toujours un objet ou 120 gemmes.' : ' réussies'}`}</Text>
        </View>
      </Pressable>
      <ChestOpening visible={!!show} title={last === 'semaine' ? 'COFFRE DE LA SEMAINE' : 'COFFRE DU JOUR'} onOpen={() => openChest(last)} onClose={() => setShow('')} />
    </Breathe>
  );
}

const segLast = {}; // position de départ de la pastille quand l'écran change
export function SegBar({ options, value, onChange }) {
  const { C } = useApp();
  const i = Math.max(0, options.findIndex((o) => o[0] === value)), n = options.length;
  const [w, setW] = useState(0);
  const x = useRef(new Animated.Value(segLast[options.map((o) => o[0]).join()] ?? i)).current;
  useEffect(() => { segLast[options.map((o) => o[0]).join()] = i; Animated.spring(x, { toValue: i, friction: 8, tension: 90, useNativeDriver: Platform.OS !== 'web' }).start(); }, [i]);
  const cell = (w - 4 * (n - 1)) / n;
  return (
    <View style={{ flexDirection: 'row', backgroundColor: C.card, borderRadius: rad(16), padding: 4, gap: 4, marginBottom: 12, borderWidth: C.px ? 2 : 1, borderColor: C.px ? C.edge : C.line }}>
      <View pointerEvents="none" onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ position: 'absolute', left: 4, right: 4, top: 4, bottom: 4 }}>
        {w > 0 && <Animated.View style={{ width: cell, height: '100%', borderRadius: rad(12), backgroundColor: C.pri, transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [0, cell + 4], extrapolate: 'extend' }) }] }} />}
      </View>
      {options.map(([k, l, dot]) => (
        <Pressable key={k} onPress={() => { if (k !== value) buzz(6); onChange(k); }} style={{ flex: 1, minHeight: 42, borderRadius: rad(12), alignItems: 'center', justifyContent: 'center', backgroundColor: value === k && !w ? C.pri : 'transparent' }}>
          <Text style={{ color: value === k ? '#fff' : C.muted, fontWeight: '800', fontSize: 14, textAlign: 'center' }}>{l}{dot ? ` · ${dot}` : ''}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Quetes({ seg = 'jour', setSeg }) {
  const { C, go } = useApp();
  const D = quests(), W = weekQuests(), L = longQuests(), left = daysLeft();
  const lng = [...L].sort((a, b) => (a.ok - b.ok) || (b.v / b.goal - a.v / a.goal));
  return (
    <View>
      <SegBar options={[['jour', 'Jour', `${D.filter((q) => q.ok).length}/${D.length}`], ['semaine', 'Semaine', `${W.filter((q) => q.ok).length}/${W.length}`], ['long', 'Long terme']]} value={seg} onChange={setSeg} />
      {seg === 'jour' && <View>
        <Txt muted>Trois nouvelles quêtes chaque jour.{canSwap() ? ' Tu peux en changer une.' : ''}</Txt>
        {D.map((q, i) => <FadeIn key={q.id} delay={i * 70}><QuestRow q={q} onSwap={canSwap() ? () => swapQuest(q.id) : null} /></FadeIn>)}
        <ChestCard />
      </View>}
      {seg === 'semaine' && <View>
        <Txt muted>{left > 1 ? `Encore ${left} jours pour les finir.` : 'Dernier jour pour les finir.'} Réussis-en {WEEK_NEED} sur {W.length} pour ouvrir le coffre.</Txt>
        {W.map((q, i) => <FadeIn key={q.id} delay={i * 70}><QuestRow q={q} /></FadeIn>)}
        <ChestCard week />
      </View>}
      {seg === 'long' && <View>
        <Text style={{ color: C.ink, fontSize: 19, ...T9(), marginBottom: 8 }}>Thèmes à débloquer</Text>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {['ville', 'cartes', 'affiche'].map((k) => {
            const ok = own('skin', k), c = condOf('skin', k);
            return (
              <Pressable key={k} onPress={() => go({ name: 'perso', slot: 'skin' })} style={{ flex: 1, backgroundColor: C.card, borderRadius: rad(18), padding: 10, alignItems: 'center', borderWidth: C.shadow ? 0 : 1, borderColor: C.line }}>
                <ItemArt g="skin" k={k} size={108} />
                <Text style={{ color: C.ink, fontWeight: '800', fontSize: 14, marginTop: 8 }}>{SKINS[k][0]}</Text>
                <Text style={{ color: ok ? C.ok : C.muted, fontSize: 12, textAlign: 'center', marginTop: 2, fontWeight: '600' }}>{ok ? 'Débloqué' : c.txt}</Text>
                {!ok && <View style={{ alignSelf: 'stretch' }}><Progress value={(c.v / c.goal) * 100} height={6} /></View>}
              </Pressable>
            );
          })}
        </View>
        <Text style={{ color: C.ink, fontSize: 19, ...T9(), marginTop: 22 }}>Sans limite de temps · {L.filter((q) => q.ok).length}/{L.length}</Text>
        {lng.map((q) => <QuestRow key={q.id} q={q} />)}
      </View>}
    </View>
  );
}

// Les quêtes du jour sur l'accueil
export function HomeQuests() {
  const { C, go } = useApp();
  const [hold, setHold] = useState(false);
  const D = quests(), chest = chestReady(), w = weekChestReady();
  if (!D.length) return null;
  const open = D.filter((q) => !q.ok);
  return (
    <View style={{ marginBottom: 18 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Text style={{ flex: 1, color: C.ink, fontSize: 19, ...T9() }}>Quêtes du jour</Text>
        <Pressable onPress={() => go({ name: 'quetes' })} hitSlop={10}><Text style={{ color: C.priInk, fontWeight: '800', fontSize: 15 }}>Tout voir</Text></Pressable>
      </View>
      {chest || w || hold ? <ChestCard week={!chest && w} onShow={setHold} /> : open.length ? D.map((q) => <QuestRow key={q.id} q={q} />) : <QuestRow q={{ ...D[0], label: 'Les 3 quêtes sont réussies', bravo: 'De nouvelles arrivent demain.' }} />}
    </View>
  );
}
