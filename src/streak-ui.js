// Interface de la série : quêtes du jour, coffre, fiche « Ma série » (calendrier, gels, boutique, objectifs).
import React, { useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { useApp, Card, H2, Txt, Btn, Progress, Pop, FadeIn, toast } from './ui';
import { S, commit } from './store';
import { levelOf } from './progress';
import { FlameArt, Gem, IceArt, Coin, StarBurst, QuestMedal, ChestArt, ChestOpening, Breathe, Rays, Confetti, SpringIn } from './juice';
import { today, addDays, dayLetter } from './logic';
import {
  GOALS, SGOALS, PRICES, MAX_GELS, xpGoal, xpToday, doneToday, gems, gels, boostOn, nextMilestone, streakGoal,
  quests, questReward, chestReady, openChest, qd, buy, lostActive, repairStreak,
} from './streak';

const plural = (n, w) => `${n} ${w}${n > 1 ? 's' : ''}`;

/* ---------- petite ligne de compteurs (gemmes, gels, boost) ---------- */
export function Wallet({ light }) {
  const col = light ? '#fff' : undefined;
  const { C } = useApp();
  const pill = (t) => <View style={{ backgroundColor: light ? 'rgba(255,255,255,0.18)' : C.bg, borderRadius: 99, paddingVertical: 4, paddingHorizontal: 10 }}><Text style={{ color: col || C.ink, fontWeight: '800', fontSize: 13 }}>{t}</Text></View>;
  return (
    <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
      {pill(`💎 ${gems()}`)}
      {pill(`🧊 ${gels()}/${MAX_GELS}`)}
      {boostOn() && pill(`⚡ x2 · ${Math.ceil(((S.profil.boost || 0) - Date.now()) / 60000)} min`)}
    </View>
  );
}

/* ---------- bloc « objectif du jour » dans la carte d'accueil ---------- */
export function GoalBar() {
  const g = xpGoal(), x = xpToday(), done = doneToday();
  const h = new Date().getHours();
  const st = S.profil.streak || 0;
  const late = !done && h >= 18 && st > 0;
  return (
    <View style={{ marginTop: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
        <Text style={{ flex: 1, color: '#fff', fontWeight: '800', fontSize: 13 }}>{done ? '✅ Objectif du jour atteint' : `🎯 Objectif du jour : ${Math.min(x, g)}/${g} XP`}</Text>
        {!done && <Text style={{ color: '#fff', opacity: 0.85, fontSize: 12, fontWeight: '700' }}>encore {g - Math.min(x, g)} XP</Text>}
      </View>
      <View style={{ height: 10, borderRadius: 99, backgroundColor: 'rgba(255,255,255,0.22)', overflow: 'hidden' }}>
        <View style={{ height: 10, width: `${Math.min(100, (x / g) * 100)}%`, backgroundColor: done ? '#FFD54A' : '#FFFFFF', borderRadius: 99 }} />
      </View>
      {late && <Text style={{ color: '#FFE08A', fontWeight: '800', fontSize: 13, marginTop: 8 }}>⚠️ Ta série s'arrête à minuit : 5 questions suffisent.</Text>}
    </View>
  );
}

/* ---------- 🔥 flamme cliquable (en haut de l'accueil) ---------- */
export function Flame() {
  const { C, setModal } = useApp();
  const st = S.profil.streak || 0, done = doneToday();
  return (
    <Pressable onPress={() => setModal(<StreakSheet />)} hitSlop={6} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: done ? '#FF9F1C' : C.card, borderRadius: 99, paddingVertical: 7, paddingHorizontal: 13, borderWidth: done ? 0 : 1, borderColor: C.line, transform: [{ scale: pressed ? 0.95 : 1 }] })}>
      <FlameArt size={22} lit={done || st > 0} flicker={done} />
      <Text style={{ color: done ? '#fff' : C.ink, fontWeight: '900', fontSize: 17 }}>{st}</Text>
    </Pressable>
  );
}

/* ---------- ligne compacte : quêtes, niveau, gemmes ---------- */
export function StatusStrip() {
  const { C, setModal, go } = useApp();
  const [chest, setChest] = useState(false);
  const [, setT] = useState(0);
  const qs = quests(), n = qs.filter((q) => q.ok).length, ready = chestReady();
  const lvl = levelOf(S.profil.xp || 0);
  const Pill = ({ onPress, children, hot }) => (
    <Pressable onPress={onPress} style={({ pressed }) => ({ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 8, borderRadius: 16, backgroundColor: hot ? '#FBBF24' : C.card, borderWidth: hot ? 0 : C.dark ? 1 : 0, borderBottomWidth: hot ? 4 : C.dark ? 1 : 3, borderColor: hot ? '#B45309' : C.line, transform: [{ translateY: pressed ? 2 : 0 }] })}>
      {children}
    </Pressable>
  );
  const T = ({ children, hot }) => <Text style={{ color: hot ? '#451A03' : C.ink, fontWeight: '900', fontSize: 14 }}>{children}</Text>;
  return (
    <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
      <Breathe on={ready} style={{ flex: 1 }}>
        <Pill hot={ready} onPress={() => (ready ? setChest(true) : setModal(<QuestsModal />))}>
          {ready ? <ChestArt size={30} /> : <QuestMedal size={24} />}<T hot={ready}>{ready ? 'Coffre !' : `${n}/3`}</T>
        </Pill>
      </Breathe>
      <View style={{ flex: 1 }}><Pill onPress={() => go({ name: 'progres', back: 'home' })}><StarBurst size={26} label={lvl} /><T>Niveau</T></Pill></View>
      <View style={{ flex: 1 }}><Pill onPress={() => setModal(<StreakSheet />)}><Gem size={26} /><T>{gems()}</T></Pill></View>
      <ChestOpening visible={chest} onOpen={openChest} onClose={() => { setChest(false); setT((x) => x + 1); }} />
    </View>
  );
}
function QuestsModal() {
  const { setModal } = useApp();
  return <View><QuestsCard /><Btn kind="ghost" label="Fermer" onPress={() => setModal(null)} /></View>;
}

/* ---------- semaine (✓ fait, 🧊 gelé) ---------- */
export function WeekDots() {
  const { C } = useApp();
  const t = today(), P = S.profil, sd = P.sdays || {};
  const week = [...Array(7)].map((_, i) => addDays(t, i - 6));
  return (
    <View style={{ flexDirection: 'row', gap: 6, marginTop: 16 }}>
      {week.map((d) => {
        const s = sd[d] || (P.hist && P.hist[d] ? 'ok' : '');
        return (
          <View key={d} style={{ flex: 1, alignItems: 'center' }}>
            <View style={{ height: 28, alignSelf: 'stretch', borderRadius: 9, backgroundColor: s === 'ok' ? '#FFFFFF' : s === 'gel' ? '#BFE6FF' : 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' }}>
              {s === 'ok' ? <Text style={{ color: C.pri, fontWeight: '900' }}>✓</Text> : s === 'gel' ? <Text>🧊</Text> : null}
            </View>
            <Text style={{ fontSize: 11, color: '#fff', opacity: d === t ? 1 : 0.7, marginTop: 4, fontWeight: d === t ? '900' : '600' }}>{dayLetter(d)}</Text>
          </View>
        );
      })}
    </View>
  );
}

/* ---------- messages : palier, gel utilisé, série perdue ---------- */
export function StreakNotices() {
  const { C } = useApp();
  const [, setT] = useState(0);
  const P = S.profil, t = today();
  const close = (k) => { delete P[k]; commit(); setT((x) => x + 1); };
  const cel = P.celebrate && P.celebrate.day === t ? P.celebrate : null;
  const fz = P.frozeNote && P.frozeNote.day === t ? P.frozeNote : null;
  const sg = P.sgoalDone && P.sgoalDone.day === t ? P.sgoalDone : null;
  const lost = lostActive();
  const need = 2 * xpGoal();
  return (
    <View>
      {cel && (
        <FadeIn>
          <Pressable onPress={() => close('celebrate')} style={{ backgroundColor: '#FF8A00', borderRadius: 24, padding: 20, marginBottom: 14, alignItems: 'center', overflow: 'hidden' }}>
            <View style={{ position: 'absolute', top: -80, alignItems: 'center', justifyContent: 'center', width: 360, height: 360 }}><Rays size={360} color="#FFD166" opacity={0.4} /></View>
            <SpringIn from={0}><FlameArt size={84} /></SpringIn>
            <Text style={{ color: '#fff', fontSize: 28, fontWeight: '900' }}>{cel.n} jours de suite !</Text>
            <Text style={{ color: '#fff', fontSize: 15, fontWeight: '700', marginTop: 4, textAlign: 'center' }}>Palier atteint : +{cel.gems} 💎{cel.gel ? ' et un gel 🧊 offert' : ''}.{'\n'}Prochain palier : {nextMilestone(cel.n)} jours.</Text>
            <Text style={{ color: '#fff', opacity: 0.8, fontSize: 12, marginTop: 8 }}>Touche pour fermer</Text>
            <Confetti run={cel.n} count={40} />
          </Pressable>
        </FadeIn>
      )}
      {sg && (
        <Card style={{ backgroundColor: C.okSoft }}>
          <Txt bold>🏁 Objectif de série tenu : {sg.n} jours ! +30 💎</Txt>
          <Txt muted style={{ fontSize: 13, marginTop: 4 }}>Fixe-toi le prochain dans 🔥 Ma série.</Txt>
          <Btn small kind="ghost" label="OK" style={{ marginTop: 8, alignSelf: 'flex-start' }} onPress={() => close('sgoalDone')} />
        </Card>
      )}
      {fz && (
        <Card style={{ backgroundColor: '#E3F4FF' }}>
          <Text style={{ color: '#0B4A6F', fontWeight: '800', fontSize: 15 }}>🧊 {fz.n > 1 ? `${fz.n} gels utilisés` : 'Un gel utilisé'} : ta série de {plural(P.streak || 0, 'jour')} est sauvée.</Text>
          <Text style={{ color: '#0B4A6F', fontSize: 13, marginTop: 4 }}>Il t'en reste {gels()}. Tu peux en racheter avec tes gemmes.</Text>
          <Btn small kind="ghost" label="OK" style={{ marginTop: 8, alignSelf: 'flex-start' }} onPress={() => close('frozeNote')} />
        </Card>
      )}
      {lost && (
        <Card style={{ borderWidth: 2, borderColor: C.warn }}>
          <Txt bold>💔 Ta série de {lost.n} jours s'est arrêtée</Txt>
          <Txt muted style={{ fontSize: 13, marginTop: 4 }}>Ce n'est pas grave : rattrape-la avant demain soir en gagnant {need} XP dans la journée (2× ton objectif), ou répare-la avec {PRICES.repair} 💎.</Txt>
          <View style={{ marginTop: 8 }}><Progress value={Math.min(100, (xpToday() / need) * 100)} height={8} /></View>
          <Txt muted style={{ fontSize: 12, marginTop: 4 }}>{Math.min(xpToday(), need)}/{need} XP aujourd'hui</Txt>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
            <Btn small label={`🔧 Réparer (${PRICES.repair} 💎)`} disabled={gems() < PRICES.repair} onPress={() => { if (repairStreak(false)) setT((x) => x + 1); }} />
          </View>
        </Card>
      )}
    </View>
  );
}

/* ---------- 🎯 Quêtes du jour + coffre ---------- */
export function QuestsCard() {
  const { C } = useApp();
  const [res, setRes] = useState(null);
  const qs = quests();
  const ready = chestReady();
  const opened = !!qd().chest;
  const nOk = qs.filter((q) => q.ok).length;
  const h = 24 - new Date().getHours();
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <H2 style={{ flex: 1, marginBottom: 0 }}>🎯 Quêtes du jour</H2>
        <Text style={{ color: C.muted, fontSize: 12, fontWeight: '700' }}>{nOk}/3 · encore {h} h</Text>
      </View>
      {qs.map((q, i) => (
        <View key={q.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 }}>
          {q.ok ? <QuestMedal size={30} /> : <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 16 }}>{q.icon}</Text></View>}
          <View style={{ flex: 1 }}>
            <Text style={{ color: q.ok ? C.muted : C.ink, fontWeight: '700', fontSize: 14, textDecorationLine: q.ok ? 'line-through' : 'none' }}>{q.label}</Text>
            <View style={{ marginTop: 4 }}><Progress value={(q.v / q.goal) * 100} height={6} color={q.ok ? C.ok : undefined} /></View>
          </View>
          <Text style={{ color: C.muted, fontSize: 12, fontWeight: '700', minWidth: 54, textAlign: 'right' }}>{q.ok ? `+${questReward(i)} 💎` : `${q.v}/${q.goal}`}</Text>
        </View>
      ))}
      <ChestOpening visible={!!res} onOpen={openChest} onClose={() => setRes(null)} />
      {ready && !res ? (
        <Breathe style={{ marginTop: 14 }}>
          <Pressable onPress={() => setRes(1)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: '#FBBF24', borderRadius: 18, paddingVertical: 10, borderBottomWidth: 5, borderColor: '#B45309', transform: [{ translateY: pressed ? 3 : 0 }] })}>
            <ChestArt size={40} /><Text style={{ color: '#451A03', fontWeight: '900', fontSize: 16 }}>Ouvrir le coffre du jour</Text>
          </Pressable>
        </Breathe>
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, opacity: opened ? 0.6 : 1 }}>
          <View style={{ opacity: opened ? 0.5 : 1 }}><ChestArt size={34} /></View>
          <Txt muted style={{ fontSize: 13, flex: 1 }}>{opened ? 'Coffre ouvert. De nouvelles quêtes arrivent demain.' : 'Réussis les 3 quêtes pour ouvrir le coffre : gemmes, gel de série ou double XP…'}</Txt>
        </View>
      )}
    </Card>
  );
}

/* ---------- 🔥 Fiche « Ma série » ---------- */
export function StreakSheet() {
  const { C, setModal } = useApp();
  const [, setT] = useState(0);
  const re = () => setT((x) => x + 1);
  const P = S.profil, t = today(), sd = P.sdays || {};
  const st = P.streak || 0;
  // 5 semaines, du lundi au dimanche
  const dow = (new Date(t + 'T12:00:00').getDay() + 6) % 7;
  const start = addDays(t, -dow - 28);
  const days = [...Array(35)].map((_, i) => addDays(start, i));
  const goalS = streakGoal();
  return (
    <View>
      <View style={{ alignItems: 'center', marginBottom: 6 }}>
        <FlameArt size={76} lit={doneToday() || st > 0} flicker={doneToday()} />
        <Text style={{ color: C.ink, fontSize: 30, fontWeight: '900' }}>{plural(st, 'jour')} de suite</Text>
        <Txt muted>{doneToday() ? "Série prolongée aujourd'hui ✅" : `Gagne encore ${Math.max(0, xpGoal() - xpToday())} XP aujourd'hui pour la prolonger`}</Txt>
        <Txt muted style={{ fontSize: 13, marginTop: 2 }}>Record : {plural(Math.max(P.bestStreak || 0, st), 'jour')} · prochain palier : {nextMilestone(st)} jours</Txt>
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 10 }}>
        {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, i) => <Text key={'h' + i} style={{ width: '14.28%', textAlign: 'center', color: C.muted, fontSize: 11, fontWeight: '700' }}>{d}</Text>)}
        {days.map((d) => {
          const s = sd[d] || (P.hist && P.hist[d] ? 'ok' : '');
          const fut = d > t;
          return (
            <View key={d} style={{ width: '14.28%', alignItems: 'center', paddingVertical: 3 }}>
              <View style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: s === 'ok' ? '#FF9F1C' : s === 'gel' ? '#BFE6FF' : 'transparent', borderWidth: d === t ? 2 : 0, borderColor: C.pri, opacity: fut ? 0.3 : 1 }}>
                {s === 'gel' ? <IceArt size={24} /> : <Text style={{ color: s === 'ok' ? '#fff' : C.ink, fontWeight: '800', fontSize: 12 }}>{Number(d.slice(8))}</Text>}
              </View>
            </View>
          );
        })}
      </View>

      <Card style={{ marginTop: 12, backgroundColor: C.bg }}>
        <Txt bold>🏁 Mon objectif de série</Txt>
        <Txt muted style={{ fontSize: 13, marginTop: 2 }}>{P.sgoal ? `Engagé : ${P.sgoal} jours · encore ${Math.max(0, P.sgoal - st)}. Tenu = +30 💎.` : "Engage-toi sur un nombre de jours : le tenir rapporte 30 💎."}</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
          {SGOALS.filter((g) => g > st).slice(0, 4).map((g) => (
            <Btn key={g} small kind={P.sgoal === g ? 'pri' : 'sec'} label={`${g} jours`} onPress={() => { P.sgoal = g; commit(); re(); toast(`🏁 C'est noté : objectif ${g} jours de suite !`); }} />
          ))}
        </View>
        {!P.sgoal && <Txt muted style={{ fontSize: 12, marginTop: 6 }}>Suggestion : {goalS} jours.</Txt>}
      </Card>

      <Card style={{ backgroundColor: C.bg }}>
        <Txt bold>🎯 Objectif du jour</Txt>
        <Txt muted style={{ fontSize: 13, marginTop: 2 }}>Le nombre d'XP pour prolonger la série. Toutes les activités comptent : sessions, défi 60 s, exos de maths…</Txt>
        <View style={{ gap: 6, marginTop: 8 }}>
          {GOALS.map(([v, l, d]) => (
            <Pressable key={v} onPress={() => { P.xpGoal = v; commit(); re(); }} style={{ flexDirection: 'row', alignItems: 'center', padding: 10, borderRadius: 12, backgroundColor: xpGoal() === v ? C.priSoft : C.card, borderWidth: xpGoal() === v ? 2 : 0, borderColor: C.pri }}>
              <Text style={{ flex: 1, color: C.ink, fontWeight: '800' }}>{l}</Text>
              <Text style={{ color: C.muted, fontSize: 12 }}>{v} XP · {d}</Text>
            </Pressable>
          ))}
        </View>
      </Card>

      <Card style={{ backgroundColor: C.bg }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
          <Txt bold style={{ flex: 1 }}>🛒 Boutique</Txt>
          <Wallet />
        </View>
        {[
          ['gel', <IceArt size={36} />, 'Gel de série', `Protège ta série un jour sans révision (max ${MAX_GELS}). Utilisé tout seul.`, gels() >= MAX_GELS],
          ['boost', <Coin size={34} label="x2" />, 'Double XP · 15 min', "Toutes les XP comptent double : l'objectif est atteint deux fois plus vite.", false],
          ...(lostActive() ? [['repair', <FlameArt size={34} lit={false} flicker={false} />, 'Réparer la série', `Récupère ta série de ${lostActive().n} jours.`, false]] : []),
        ].map(([k, icon, name, desc, dis]) => (
          <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 }}>
            <View style={{ width: 40, alignItems: 'center' }}>{icon}</View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: C.ink, fontWeight: '800' }}>{name}</Text>
              <Text style={{ color: C.muted, fontSize: 12 }}>{desc}</Text>
            </View>
            <Btn small kind={dis || gems() < PRICES[k] ? 'ghost' : 'pri'} label={`${PRICES[k]} 💎`} disabled={dis} onPress={() => { if (buy(k)) re(); }} />
          </View>
        ))}
        <Txt muted style={{ fontSize: 12, marginTop: 10 }}>Gagne des 💎 en atteignant ton objectif (+5), avec les quêtes du jour, le coffre, les paliers de série et les niveaux.</Txt>
      </Card>
      <Btn kind="ghost" label="Fermer" onPress={() => setModal(null)} />
    </View>
  );
}
