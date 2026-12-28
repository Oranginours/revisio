// Écran « Mes progrès » : niveau, activité des 14 derniers jours, réussite par matière, succès.
import { rad, T9 } from './look';
import React, { useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { useApp, Card, H2, Txt, Progress, FadeIn, Dot } from './ui';
import { addDays, today, dayLetter } from './logic';
import { S } from './store';
import { levelInfo, levelTitle, getStats, ACH, CATS, progressOf } from './progress';

export function Progres() {
  const { C } = useApp();
  const L = levelInfo();
  const st = getStats();
  const days = [...Array(14)].map((_, i) => addDays(today(), i - 13));
  const max = Math.max(5, ...days.map((d) => (st.days[d] ? st.days[d].a : 0)));
  const rate = st.a ? Math.round((st.c / st.a) * 100) : 0;
  const got = S.profil.badges || {};
  const mats = S.profil.matieres.map((m) => ({ m, s: st.mats[m.id] })).filter((o) => o.s && o.s.a >= 3)
    .map((o) => ({ ...o, r: Math.round((o.s.c / o.s.a) * 100) })).sort((a, b) => a.r - b.r);
  const Stat = ({ v, l }) => (
    <View style={{ flex: 1, backgroundColor: C.bg, borderRadius: rad(16), padding: 12, alignItems: 'center' }}>
      <Text style={{ color: C.ink, fontSize: 22, ...T9() }}>{v}</Text>
      <Text style={{ color: C.muted, fontSize: 12, marginTop: 2, textAlign: 'center' }}>{l}</Text>
    </View>
  );
  return (
    <View>
      <FadeIn>
        <View style={{ backgroundColor: C.pri, borderRadius: rad(24), padding: 20, marginBottom: 14 }}>
          <Text style={{ color: '#fff', opacity: 0.85, fontWeight: '800', fontSize: 13 }}>NIVEAU</Text>
          <Text style={{ color: '#fff', fontSize: 44, ...T9(), letterSpacing: -1 }}>{L.lvl} <Text style={{ fontSize: 18 }}>· {levelTitle(L.lvl)}</Text></Text>
          <View style={{ height: 12, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: rad(99), overflow: 'hidden', marginTop: 10 }}>
            <View style={{ height: '100%', width: `${L.pct}%`, backgroundColor: '#fff', borderRadius: rad(99) }} />
          </View>
          <Text style={{ color: '#fff', opacity: 0.85, marginTop: 6, fontSize: 13 }}>{L.into} / {L.need} XP avant le niveau {L.lvl + 1} · {L.xp} XP au total</Text>
        </View>
      </FadeIn>

      <Card>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Stat v={st.c} l="bonnes réponses" />
          <Stat v={rate + ' %'} l="de réussite" />
          <Stat v={'🔥 ' + (S.profil.streak || 0)} l="jours de suite" />
        </View>
      </Card>

      <Card>
        <H2>📅 14 derniers jours</H2>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 120, gap: 5 }}>
          {days.map((d) => {
            const x = st.days[d] || { a: 0, c: 0 };
            const h = (x.a / max) * 100, hc = (x.c / max) * 100;
            return (
              <View key={d} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: '100%' }}>
                <View style={{ width: '100%', height: `${Math.max(h, 3)}%`, backgroundColor: x.a ? C.soft : C.line, borderRadius: rad(6), justifyContent: 'flex-end', overflow: 'hidden' }}>
                  <View style={{ height: x.a ? `${(hc / h) * 100}%` : 0, backgroundColor: C.pri }} />
                </View>
              </View>
            );
          })}
        </View>
        <View style={{ flexDirection: 'row', gap: 5, marginTop: 6 }}>
          {days.map((d) => <Text key={d} style={{ flex: 1, textAlign: 'center', fontSize: 10, color: d === today() ? C.ink : C.muted, fontWeight: d === today() ? '900' : '500' }}>{dayLetter(d)}</Text>)}
        </View>
        <View style={{ flexDirection: 'row', gap: 14, marginTop: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Dot color={C.pri} /><Txt muted>bonnes réponses</Txt></View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Dot color={C.soft} /><Txt muted>erreurs</Txt></View>
        </View>
      </Card>

      {mats.length > 0 && (
        <Card>
          <H2>🎯 Réussite par matière</H2>
          {mats.map(({ m, s, r }) => (
            <View key={m.id} style={{ marginBottom: 6 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Dot color={m.couleur} /><Txt style={{ flex: 1 }} bold>{m.nom}</Txt>
                <Text style={{ ...T9(), color: r >= 75 ? C.ok : r >= 50 ? C.warn : C.bad }}>{r} %</Text>
              </View>
              <Progress value={r} color={m.couleur} height={8} />
            </View>
          ))}
          <Txt muted style={{ fontSize: 12 }}>La matière la plus faible est en haut : c'est là que tu gagneras le plus de points.</Txt>
        </Card>
      )}

      <Achievements />
    </View>
  );
}

/* ---------- 🏅 Succès ---------- */
function Achievements() {
  const { C } = useApp();
  const [filt, setFilt] = useState('tout');
  const [open, setOpen] = useState(null);
  const got = S.profil.badges || {};
  const n = ACH.filter((a) => got[a.id]).length;
  // les 3 succès les plus proches d'être débloqués
  const next = ACH.filter((a) => !got[a.id] && !a.hidden).map((a) => ({ a, p: progressOf(a) })).filter((o) => o.p.pct > 0).sort((x, y) => y.p.pct - x.p.pct).slice(0, 3);
  const Tile = ({ a }) => {
    const on = !!got[a.id];
    const p = progressOf(a);
    const secret = a.hidden && !on;
    const sel = open === a.id;
    return (
      <Pressable onPress={() => setOpen(sel ? null : a.id)} style={{ width: '31%', backgroundColor: on ? C.priSoft : C.bg, borderRadius: rad(16), padding: 10, alignItems: 'center', borderWidth: sel ? 2 : 0, borderColor: C.pri }}>
        <Text style={{ fontSize: 28, opacity: on ? 1 : 0.35 }}>{secret ? '❓' : on ? a.icon : a.icon}</Text>
        <Text style={{ color: on ? C.ink : C.muted, fontWeight: '800', fontSize: 12, textAlign: 'center', marginTop: 4 }} numberOfLines={2}>{secret ? 'Secret' : a.name}</Text>
        {!on && !secret && a.goal > 1 ? <View style={{ alignSelf: 'stretch', marginTop: 5 }}><Progress value={p.pct} height={4} /></View> : null}
        {on ? <Text style={{ color: C.priInk, fontSize: 10, marginTop: 3, fontWeight: '700' }}>✓ {String(got[a.id]).split('-').reverse().slice(0, 2).join('/')}</Text> : null}
        {sel && <Text style={{ color: C.muted, fontSize: 11, textAlign: 'center', marginTop: 4 }}>{secret ? 'Succès caché : à toi de le trouver…' : a.desc}{!on && !secret && a.goal > 1 ? `\n${p.v.toLocaleString('fr-FR')} / ${a.goal.toLocaleString('fr-FR')}` : ''}</Text>}
      </Pressable>
    );
  };
  const list = (cat) => ACH.filter((a) => a.cat === cat && (filt === 'tout' || (filt === 'ok' ? got[a.id] : !got[a.id])));
  return (
    <View>
      <Card>
        <H2>🏅 Succès · {n}/{ACH.length}</H2>
        <Progress value={(n / ACH.length) * 100} height={10} />
        <Txt muted style={{ fontSize: 12, marginTop: 6 }}>Chaque succès rapporte de l'XP. Touche un succès pour voir comment le débloquer.</Txt>
        {next.length > 0 && <View style={{ marginTop: 12 }}>
          <Txt bold style={{ fontSize: 13 }}>🎯 Bientôt débloqués</Txt>
          {next.map(({ a, p }) => (
            <View key={a.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 }}>
              <Text style={{ fontSize: 22 }}>{a.icon}</Text>
              <View style={{ flex: 1 }}>
                <Text style={{ color: C.ink, fontWeight: '700', fontSize: 13 }}>{a.name} <Text style={{ color: C.muted, fontWeight: '400' }}>· {a.desc}</Text></Text>
                <Progress value={p.pct} height={6} />
              </View>
              <Text style={{ color: C.muted, fontSize: 12, fontWeight: '700' }}>{p.pct} %</Text>
            </View>
          ))}
        </View>}
        <View style={{ flexDirection: 'row', gap: 6, marginTop: 14 }}>
          {[['tout', 'Tous'], ['ok', 'Débloqués'], ['non', 'À débloquer']].map(([k, l]) => (
            <Pressable key={k} onPress={() => setFilt(k)} style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: rad(999), backgroundColor: filt === k ? C.pri : C.bg }}>
              <Text style={{ color: filt === k ? '#fff' : C.ink, fontWeight: '700', fontSize: 13 }}>{l}</Text>
            </Pressable>
          ))}
        </View>
      </Card>
      {CATS.map(([cat, title]) => {
        const l = list(cat);
        if (!l.length) return null;
        const all = ACH.filter((a) => a.cat === cat);
        return (
          <Card key={cat}>
            <H2>{title} · {all.filter((a) => got[a.id]).length}/{all.length}</H2>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 }}>
              {l.map((a) => <Tile key={a.id} a={a} />)}
              {[...Array((3 - (l.length % 3)) % 3)].map((_, i) => <View key={'f' + i} style={{ width: '31%' }} />)}
            </View>
          </Card>
        );
      })}
    </View>
  );
}
