// 🏠 La grande carte de l'accueil : ton personnage, ta série, et un seul gros bouton.
// Elle change de décor selon le thème (base, ville, cartes, affiche).
import { rad, T9 } from './look';
import React, { useState } from 'react';
import { View, Text, Pressable, Image, Platform } from 'react-native';
import { useApp } from './ui';
import { S } from './store';
import { Avatar, Decor } from './avatar';
import { VILLE, Print } from './item-art';
import { FEN } from './fenetres';
import { AMB } from './themes';
import { ChapCard } from './chap-card';
import { FlameArt, Gem, StarBurst, PixBurst, Bubble, Bump, buzz } from './juice';
import { GoalBar, StreakSheet } from './streak-ui';
import { doneToday, gems, quests, weekQuests, chestReady, xpGoal, xpToday, nextMilestone } from './streak';
import { levelOf } from './progress';

const WIN = require('../assets/themes/fenetre.png'), HALO = require('../assets/themes/halo.png');

function Chips({ fg, dim }) {
  const { setModal, go } = useApp();
  const it = (onPress, art, txt, label) => <Pressable onPress={onPress} hitSlop={8} accessibilityLabel={label}><Bump value={txt}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: dim, borderRadius: rad(99), paddingVertical: 5, paddingHorizontal: 10 }}>{art}<Text style={{ color: fg, ...T9(), fontSize: 15 }}>{txt}</Text></View></Bump></Pressable>;
  const n = S.profil.streak || 0;
  return (
    <View style={{ flexDirection: 'row', gap: 7 }}>
      {it(() => setModal(<StreakSheet />), <FlameArt size={21} lit={doneToday()} flicker={doneToday()} />, `${n} jour${n > 1 ? 's' : ''}`, `Série de ${n} jours`)}
      {it(() => go({ name: 'perso' }), <Gem size={21} />, gems(), `${gems()} gemmes`)}
      <View style={{ flex: 1 }} />
      {it(() => go({ name: 'progres', back: 'home' }), <StarBurst size={22} />, `Niv. ${levelOf(S.profil.xp || 0)}`, 'Mes progrès')}
    </View>
  );
}

// La ville : une fenêtre allumée par jour de révision
function City({ amb, height, children }) {
  const n = Math.max((S.profil.cnt || {}).activeDays || 0, Object.values(S.profil.sdays || {}).filter((x) => x === 'ok').length);
  const list = FEN[amb] || FEN.bleue, on = list.slice(0, n), next = !doneToday() && list[n];
  const [w, setW] = useState(0);
  const H = w * 1.3265, off = H - height; // l'image garde ses proportions, calée en bas
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height, overflow: 'hidden' }}>
      {w > 0 && <View style={{ position: 'absolute', left: 0, top: -Math.max(0, off), width: w, height: H }}>
        <Image source={VILLE[amb]} style={{ width: w, height: H }} />
        {on.length < 40 && on.map((f, i) => <Image key={'h' + i} source={HALO} style={{ position: 'absolute', left: `${f[0] + f[2] / 2 - 6}%`, top: `${f[1] + f[3] / 2 - 4.5}%`, width: '12%', height: '9%' }} />)}
        {on.map((f, i) => <Image key={i} source={WIN} style={{ position: 'absolute', left: `${f[0]}%`, top: `${f[1]}%`, width: `${f[2]}%`, height: `${f[3]}%` }} />)}
        {next && <View style={{ position: 'absolute', left: `${next[0] - 0.7}%`, top: `${next[1] - 0.5}%`, width: `${next[2] + 1.4}%`, height: `${next[3] + 1}%`, borderWidth: 2, borderColor: '#fff', borderRadius: rad(3) }} />}
      </View>}
      {children}
    </View>
  );
}

// Ce que dit le personnage quand on le touche : des informations utiles, à tour de rôle
function lines(sub) {
  const q = quests().filter((x) => !x.ok), n = S.profil.streak || 0, w = weekQuests().filter((x) => x.ok).length, nx = nextMilestone(n) - n, h = new Date().getHours(), out = [];
  if (chestReady()) out.push('Le coffre du jour est prêt !');
  if (!doneToday()) out.push(`Encore ${Math.max(0, xpGoal() - xpToday())} XP et ta série continue.`);
  else out.push('Objectif atteint. Bien joué !');
  if (q.length) out.push(`Prochaine quête : ${q[0].label.charAt(0).toLowerCase() + q[0].label.slice(1)}.`);
  if (/DS/.test(sub || '')) out.push(sub.slice(sub.indexOf('DS')) + '. On s\'y met ?');
  out.push(`Palier des ${nextMilestone(n)} jours dans ${nx} jour${nx > 1 ? 's' : ''}.`);
  if (w < 3) out.push(`${3 - w} quête${3 - w > 1 ? 's' : ''} avant le coffre de la semaine.`);
  if (h >= 22) out.push('Il est tard. Cinq questions, puis au lit.');
  return out;
}

// title / sub : le message du jour ; actions : les boutons ; ch : chapitre à réviser en priorité
export function Hero({ title, sub, actions, bar, ch }) {
  const { C, go } = useApp();
  const [joy, setJoy] = useState(0);
  const [say, setSay] = useState('');
  React.useEffect(() => { if (!say) return undefined; const t = setTimeout(() => setSay(''), 3600); return () => clearTimeout(t); }, [say, joy]);
  const skin = C.skin || 'base';
  const me = (h, style) => <Pressable onPress={() => { if (!S.profil.av) { go({ name: 'perso' }); return; } const l = lines(sub); setSay(l[joy % l.length]); setJoy((x) => x + 1); buzz(); }} accessibilityLabel="Ton personnage" style={style}><PixBurst trigger={joy} r={h * 0.5} size={h * 0.045} /><Avatar height={h} joy={joy} /></Pressable>;
  const dec = (S.profil.av || {}).decor || C.scene;
  const wrap = { borderRadius: rad(26), overflow: 'hidden', marginBottom: 18, ...(C.px ? { borderWidth: 2, borderBottomWidth: 6, borderColor: C.edge } : {}) };
  const create = !S.profil.av && <Pressable onPress={() => go({ name: 'perso' })} style={{ alignSelf: 'center', backgroundColor: 'rgba(0,0,0,0.3)', borderRadius: rad(99), paddingVertical: 7, paddingHorizontal: 14, marginTop: 8 }}><Text style={{ color: '#fff', fontWeight: '800', fontSize: 14 }}>Créer ton personnage</Text></Pressable>;
  if (skin === 'ville') {
    const amb = S.settings.amb || 'bleue', fg = AMB[amb][6], dk = fg === '#FFFFFF';
    return (
      <View style={[wrap, { backgroundColor: C.pri }]}>
        <City amb={amb} height={400}>
          <View style={{ padding: 14 }}>
            <Chips fg="#fff" dim="rgba(10,10,30,0.42)" />
            <Text style={{ color: fg, fontSize: 25, ...T9(), letterSpacing: -0.6, marginTop: 12, textShadowColor: dk ? 'rgba(0,0,0,0.45)' : 'transparent', textShadowRadius: 8 }}>{doneToday() ? 'Une fenêtre de plus.' : 'Encore une fenêtre à allumer.'}</Text>
          </View>
          <Bubble text={say} style={{ left: 60, bottom: 142 }} />
          {me(112, { position: 'absolute', left: 26, bottom: 24 })}
        </City>
        <View style={{ padding: 18, paddingTop: 14 }}>{create}<Head title={title} sub={sub} fg="#fff" />{actions}{bar && <GoalBar />}</View>
      </View>
    );
  }
  if (skin === 'affiche') {
    const n = S.profil.streak || 0, cond = Platform.OS === 'android' ? 'sans-serif-condensed' : undefined;
    return (
      <View style={[wrap, { borderRadius: rad(4), backgroundColor: C.i1 }]}>
        <Print top ink={S.settings.ink} style={{ height: 440 }}>
          <View style={{ padding: 14 }}><Chips fg={C.i2} dim="transparent" /></View>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10, paddingLeft: 16, marginTop: 34 }}>
            <Text style={{ color: C.i2, fontFamily: cond, ...T9(), fontSize: n > 99 ? 96 : 128, lineHeight: n > 99 ? 110 : 138, letterSpacing: -4 }}>{n}</Text>
            <Text style={{ color: C.i2, fontFamily: cond, ...T9(), fontSize: 25, lineHeight: 28, marginBottom: 22 }}>{doneToday() ? 'jours\nde suite' : `jour${n > 1 ? 's' : ''}. Et\naujourd'hui ?`}</Text>
          </View>
          <Bubble text={say} style={{ left: 16, bottom: 130 }} />
          {me(158, { position: 'absolute', right: 26, bottom: 0 })}
        </Print>
        <View style={{ padding: 18, paddingTop: 12 }}>{create}<Head title={title} sub={sub} fg={C.i2} />{actions}{bar && <GoalBar fg={C.i2} />}</View>
      </View>
    );
  }
  return (
    <View style={[wrap, { backgroundColor: skin === 'cartes' ? '#2A1E3C' : C.pri }]}>
      <View>
      <Decor k={dec} />
      <View style={{ padding: 14, paddingBottom: 0, zIndex: 3 }}><Chips fg="#fff" dim={dec ? 'rgba(15,12,35,0.62)' : 'rgba(255,255,255,0.16)'} /></View>
      <View style={{ height: 206, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 22 }}>
        <View style={{ position: 'absolute', bottom: 4, left: skin === 'cartes' && ch ? '10%' : '25%', width: skin === 'cartes' && ch ? '36%' : '50%', height: 20, borderRadius: rad(99), backgroundColor: 'rgba(0,0,0,0.2)' }} />
        <Bubble text={say} style={skin === 'cartes' && ch ? { left: '46%', top: 4, maxWidth: 170 } : { left: 10, top: 6, maxWidth: 128 }} />
        {me(188, { marginBottom: 11 })}
        {skin === 'cartes' && ch && <View style={{ marginBottom: 14, transform: [{ rotate: '4deg' }] }}><ChapCard ch={ch} width={126} /></View>}
      </View>
      </View>
      <View style={{ padding: 18, paddingTop: 10 }}>{create}<Head title={title} sub={sub} fg="#fff" />{actions}{bar && <GoalBar />}</View>
    </View>
  );
}
function Head({ title, sub, fg }) {
  return <View style={{ marginTop: 6 }}><Text style={{ color: fg, fontSize: 23, ...T9(), letterSpacing: -0.5 }}>{title}</Text>{!!sub && <Text style={{ color: fg, opacity: 0.88, fontSize: 14, marginTop: 3, fontWeight: '600' }}>{sub}</Text>}</View>;
}
