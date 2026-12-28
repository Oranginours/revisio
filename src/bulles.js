// 💬 Notifications dans l'appli : une bulle du personnage, puis une boîte pour les retrouver.
// Une seule bulle à la fois, et jamais pendant une session : elles attendent la fin.
import { rad, T9 } from './look';
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, Animated, Platform } from 'react-native';
import { useApp, Txt, Btn, FadeIn } from './ui';
import { S, commit } from './store';
import { uid } from './logic';
import { AvatarPic, Px } from './avatar';
import { PixBurst, buzz, Wiggle } from './juice';

const ND = Platform.OS !== 'web';
let queue = [], poke = null;
const box = () => (S.cache.inbox = S.cache.inbox || []);
export const unread = () => box().filter((x) => !x.read).length;
const push = (x) => { if (queue.some((q) => q.id === x.id)) return; queue.push(x); if (poke) poke(); };
// Nouveauté : bulle + gardée dans la boîte
export function addBubble(e) {
  const x = { id: e.id || uid(), cat: e.cat, title: e.title, body: e.body, to: e.to, at: Date.now() };
  S.cache.inbox = [x, ...box()].slice(0, 30);
  push({ ...x, news: true });
}
// Simple conseil : bulle seulement
export const nudge = (e) => push({ ...e });
const markRead = (id) => { const x = box().find((y) => y.id === id); if (x && !x.read) { x.read = true; commit(); } };

const ICON = { notes: 'star', devoirs: 'book', ds: 'flag', cours: 'cal', trou: 'coin', oubli: 'book', coffre: 'chest', serie: 'flame', rappel: 'flame' };
const TINT = ['book', 'flag', 'cal'];
const Ico = ({ cat, size = 20 }) => { const { C } = useApp(), n = ICON[cat] || 'star'; return <Px name={n} size={size} tint={TINT.includes(n) ? C.pri : undefined} />; };

// hold : ne rien montrer (session, fenêtre ouverte…) ; bottom : place laissée à la barre d'onglets
export function BubbleHost({ hold, bottom }) {
  const { C, go } = useApp();
  const [x, setX] = useState(null);
  const [joy, setJoy] = useState(false);
  const [, tick] = useState(0);
  const who = useRef(new Animated.Value(0)).current, say = useRef(new Animated.Value(0)).current, out = useRef(new Animated.Value(0)).current;
  const timer = useRef(null), closing = useRef(false);
  useEffect(() => { poke = () => tick((t) => t + 1); return () => { poke = null; }; }, []);
  useEffect(() => {
    if (hold || x || !queue.length) return undefined;
    const t = setTimeout(() => {
      const news = queue.filter((q) => q.news);
      let n;
      if (news.length > 2) { queue = queue.filter((q) => !q.news); n = { id: 'groupe', cat: news[0].cat, title: `${news.length} nouveautés`, body: news.slice(0, 2).map((q) => q.title).join(', ') + '…', to: { name: 'boite', back: 'home' }, news: true }; } else n = queue.shift();
      closing.current = false; setX(n); setJoy(true); buzz(n.news ? [0, 18, 60, 18] : 10);
      who.setValue(0); say.setValue(0); out.setValue(0);
      Animated.sequence([
        Animated.spring(who, { toValue: 1, friction: 5, tension: 90, useNativeDriver: ND }),
      ]).start();
      Animated.sequence([Animated.delay(170), Animated.spring(say, { toValue: 1, friction: 6, tension: 110, useNativeDriver: ND })]).start();
      setTimeout(() => setJoy(false), 1700);
      timer.current = setTimeout(() => close(), n.news ? 9000 : 7000);
    }, 700);
    return () => clearTimeout(t);
  });
  useEffect(() => { if (hold && x) close(); }, [hold]);
  const close = (then) => {
    if (closing.current) return; closing.current = true; clearTimeout(timer.current);
    Animated.timing(out, { toValue: 1, duration: 170, useNativeDriver: ND }).start(() => { setX(null); if (then) then(); });
  };
  if (!x) return null;
  const open = () => { buzz(); close(() => { if (x.news) markRead(x.id); if (x.to) go(x.to); }); };
  return (
    <Animated.View pointerEvents="box-none" style={{ position: 'absolute', left: 12, right: 12, bottom, flexDirection: 'row', alignItems: 'flex-end', zIndex: 40, opacity: out.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }), transform: [{ translateY: out.interpolate({ inputRange: [0, 1], outputRange: [0, 60] }) }] }}>
      <Animated.View style={{ transform: [{ translateY: who.interpolate({ inputRange: [0, 1], outputRange: [130, 0] }) }, { rotate: who.interpolate({ inputRange: [0, 1], outputRange: ['-16deg', '0deg'] }) }] }}>
        <Pressable onPress={open} style={{ width: 66, height: 66, borderRadius: rad(20), overflow: 'hidden', backgroundColor: C.pri, alignItems: 'center', justifyContent: 'flex-end', borderWidth: 2, borderBottomWidth: C.px ? 5 : 2, borderColor: C.px ? C.edge : C.card }}><AvatarPic cut="tete" height={56} mood={joy ? 'joie' : ''} /></Pressable>
      </Animated.View>
      <Animated.View style={{ flex: 1, marginLeft: 12, marginBottom: 6, opacity: say.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] }), transform: [{ translateX: say.interpolate({ inputRange: [0, 1], outputRange: [-70, 0] }) }, { scale: say.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }] }}>
        {/* pointe de la bulle */}
        <View style={{ position: 'absolute', left: -7, bottom: 16, width: 14, height: 14, backgroundColor: C.card, borderLeftWidth: C.px ? 2 : 1.5, borderBottomWidth: C.px ? 2 : 1.5, borderColor: C.px ? C.edge : C.pri, transform: [{ rotate: '45deg' }], zIndex: 2 }} />
        <Pressable onPress={open} accessibilityLabel={x.title} style={({ pressed }) => ({ backgroundColor: C.card, borderRadius: rad(18), borderWidth: C.px ? 2 : 1.5, borderBottomWidth: C.px ? 5 : 1.5, borderColor: C.px ? C.edge : C.pri, paddingVertical: 11, paddingLeft: 14, paddingRight: 34, shadowColor: '#000', shadowOpacity: 0.22, shadowRadius: 14, shadowOffset: { width: 0, height: 5 }, elevation: 10, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}><Ico cat={x.cat} /><Text style={{ flex: 1, color: C.ink, fontSize: 16, ...T9() }} numberOfLines={2}>{x.title}</Text></View>
          {!!x.body && <Text style={{ color: C.muted, fontSize: 13.5, lineHeight: 18, marginTop: 3, fontWeight: '600' }} numberOfLines={3}>{x.body}</Text>}
        </Pressable>
        {x.news && <PixBurst trigger={x.id} n={14} r={80} />}
        <Pressable onPress={() => close()} hitSlop={12} accessibilityLabel="Fermer la bulle" style={{ position: 'absolute', right: 8, top: 7, padding: 4, zIndex: 3 }}><Text style={{ color: C.muted, fontWeight: '800', fontSize: 14 }}>✕</Text></Pressable>
      </Animated.View>
    </Animated.View>
  );
}

// Cloche de l'accueil : se balance quand il y a du nouveau
export function Bell({ style }) {
  const { C, go } = useApp(), n = unread();
  return (
    <Pressable onPress={() => go({ name: 'boite', back: 'home' })} hitSlop={10} accessibilityLabel={n ? `Notifications, ${n} non lues` : 'Notifications'} style={style}>
      <Wiggle on={n > 0}><Text style={{ fontSize: 17 }}>🔔</Text></Wiggle>
      {n > 0 && <View style={{ position: 'absolute', top: -5, right: -5, minWidth: 18, height: 18, borderRadius: rad(9), backgroundColor: C.bad, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}><Text style={{ color: '#fff', fontSize: 11, ...T9() }}>{n}</Text></View>}
    </Pressable>
  );
}

const when = (at) => { const m = Math.round((Date.now() - at) / 60000); return m < 2 ? "à l'instant" : m < 60 ? `il y a ${m} min` : m < 1440 ? `il y a ${Math.round(m / 60)} h` : `il y a ${Math.round(m / 1440)} j`; };
export function Boite() {
  const { C, go } = useApp(), l = box();
  return (
    <View>
      {!l.length && <View style={{ alignItems: 'center', paddingVertical: 50, gap: 14 }}><AvatarPic cut="tete" height={90} /><Txt muted center>{Platform.OS === 'web' ? 'Rien pour le moment. Les nouvelles notes et les devoirs arrivent ici dans l\'appli du téléphone, connectée à Pronote.' : 'Rien pour le moment. Les nouvelles notes, les devoirs et les cours annulés arriveront ici.'}</Txt></View>}
      {l.map((x, i) => (
        <FadeIn key={x.id} delay={Math.min(i, 8) * 45}>
          <Pressable onPress={() => { x.read = true; commit(); if (x.to) go({ ...x.to, back: 'boite' }); }} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: x.read ? C.card : C.priSoft, borderRadius: rad(18), padding: 14, marginBottom: 9, borderWidth: C.px ? 2 : 1, borderBottomWidth: C.px ? 5 : 1, borderColor: C.px ? C.edge : C.line, transform: [{ scale: pressed ? 0.98 : 1 }] })}>
            <Ico cat={x.cat} size={28} />
            <View style={{ flex: 1 }}><Text style={{ color: C.ink, fontWeight: '800', fontSize: 15 }}>{x.title}</Text>{!!x.body && <Text style={{ color: C.muted, fontSize: 13.5, marginTop: 2 }}>{x.body}</Text>}<Text style={{ color: C.muted, fontSize: 12, marginTop: 4 }}>{when(x.at)}</Text></View>
            {!x.read && <View style={{ width: 10, height: 10, borderRadius: rad(5), backgroundColor: C.bad }} />}
          </Pressable>
        </FadeIn>
      ))}
      {l.some((x) => !x.read) && <Btn kind="sec" small label="Tout marquer comme lu" style={{ alignSelf: 'center', marginTop: 6 }} onPress={() => { l.forEach((x) => { x.read = true; }); commit(); }} />}
      <Btn kind="ghost" small label="Choisir mes notifications" style={{ alignSelf: 'center', marginTop: 10 }} onPress={() => go({ name: 'settings', sec: Platform.OS === 'web' ? undefined : 'rappels', back: 'boite' })} />
    </View>
  );
}
