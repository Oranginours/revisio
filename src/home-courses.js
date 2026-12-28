// 📚 « Mes cours » sur l'accueil : chapitres récents, matières en grille (les plus actives d'abord),
// matières sans chapitre regroupées, et une fiche par matière.
import { rad, T9 } from './look';
import React, { useState } from 'react';
import { View, Text, Pressable, ScrollView } from 'react-native';
import { useApp, Card, H2, Txt, Btn, Dot, DsBadge, Progress, FadeIn } from './ui';
import { S, commit, activeChs } from './store';
import { isArchived, mastery, dsInfo, fmtDate, diffDays, today } from './logic';
import { reschedule } from './notifs';
import { MatiereForm, ChapitreForm } from './forms';
import { ExpressChapter } from './express';
import { ImportForm } from './share';
import { ChapCard } from './chap-card';

const lastAct = (c) => Math.max(c.seenAt || 0, c.created || 0);
const matAct = (mid) => Math.max(0, ...Object.values(S.chs).filter((c) => c.matiereId === mid).map(lastAct));
const plural = (n, w) => `${n} ${w}${n > 1 ? 's' : ''}`;
const ago = (ts) => {
  if (!ts) return '';
  const d = diffDays(new Date(ts).toISOString().slice(0, 10), today());
  return d <= 0 ? "aujourd'hui" : d === 1 ? 'hier' : d < 7 ? `il y a ${d} jours` : d < 30 ? `il y a ${Math.round(d / 7)} sem.` : '';
};

// Derniers chapitres ouverts ou révisés (accueil et onglet Cours)
export function Recent({ title = 'Reprendre' }) {
  const { C, go } = useApp();
  const mats = S.profil.matieres;
  const recent = [...activeChs()].sort((a, b) => lastAct(b) - lastAct(a)).slice(0, C.skin === 'cartes' ? 8 : 5);
  const matOf = (id) => mats.find((m) => m.id === id) || { nom: '?', couleur: C.muted };
  if (!recent.length) return null;
  return (
    <View style={{ marginBottom: 18 }}>
      <Text style={{ color: C.ink, fontSize: 19, ...T9(), marginBottom: 10 }}>{title}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -14 }} contentContainerStyle={{ gap: 10, paddingHorizontal: 14 }}>
        {recent.map((c) => {
          const m = matOf(c.matiereId), mast = mastery(c), ds = c.ds ? dsInfo(c.ds) : null;
          if (C.skin === 'cartes') return <ChapCard key={c.id} ch={c} />;
          return (
            <Pressable key={c.id} onPress={() => go({ name: 'ch', id: c.id, tab: 'cours' })} style={({ pressed }) => ({ width: 160, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
              <View style={{ backgroundColor: C.card, borderRadius: rad(18), padding: 12, minHeight: 118, borderLeftWidth: 5, borderLeftColor: m.couleur, borderWidth: C.px ? 2 : C.dark ? 1 : 0, borderColor: C.px ? C.edge : C.line }}>
                <Text style={{ color: C.muted, fontSize: 11, fontWeight: '800' }} numberOfLines={1}>{m.nom.toUpperCase()}</Text>
                <Text style={{ color: C.ink, fontWeight: '800', fontSize: 15, marginTop: 4 }} numberOfLines={2}>{c.titre}</Text>
                <View style={{ flex: 1 }} />
                <Progress value={mast} color={m.couleur} height={5} />
                <Text style={{ color: C.muted, fontSize: 11 }}>{mast} %{ds ? ' · ' + ds.label : ago(lastAct(c)) ? ' · ' + ago(lastAct(c)) : ''}</Text>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

export function Courses() {
  const { C, go, setModal } = useApp();
  const [showEmpty, setShowEmpty] = useState(false);
  const chs = activeChs();
  const mats = S.profil.matieres;
  const count = (mid) => chs.filter((c) => c.matiereId === mid).length;
  const full = mats.filter((m) => count(m.id)).sort((a, b) => matAct(b.id) - matAct(a.id));
  const empty = mats.filter((m) => !count(m.id));
  return (
    <View style={{ marginBottom: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10, marginLeft: 2 }}>
        <Text style={{ flex: 1, color: C.ink, fontSize: 19, ...T9() }}>Mes matières</Text>
        <Pressable onPress={() => setModal(<AddMenu />)} hitSlop={8}><Text style={{ color: C.pri, fontWeight: '800', fontSize: 15 }}>＋ Ajouter</Text></Pressable>
      </View>


      {full.length > 0 && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 }}>
          {full.map((m, i) => {
            const list = chs.filter((c) => c.matiereId === m.id);
            const avg = Math.round(list.reduce((a, c) => a + mastery(c), 0) / list.length);
            const next = list.filter((c) => c.ds).sort((a, b) => (a.ds < b.ds ? -1 : 1))[0];
            return (
              <FadeIn key={m.id} delay={Math.min(i, 8) * 45} from={18} style={{ width: '48.5%' }}><Pressable onPress={() => setModal(<MatiereSheet mid={m.id} />)} style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.95 : 1 }] })}>
                <View style={{ backgroundColor: C.card, borderRadius: rad(18), padding: 12, borderWidth: C.px ? 2 : C.dark ? 1 : 0, borderColor: C.px ? C.edge : C.line, minHeight: 92 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                    <Dot color={m.couleur} size={11} />
                    <Text style={{ flex: 1, color: C.ink, fontWeight: '800', fontSize: 15 }} numberOfLines={1}>{m.nom}</Text>
                  </View>
                  <Text style={{ color: C.muted, fontSize: 12, marginTop: 4 }}>{plural(list.length, 'chapitre')}</Text>
                  {next ? <Text style={{ color: dsInfo(next.ds).lvl === 'hot' ? C.bad : C.warn, fontSize: 12, fontWeight: '800', marginTop: 2 }} numberOfLines={1}>📅 {dsInfo(next.ds).label}</Text> : <View style={{ height: 16 }} />}
                  <View style={{ marginTop: 6 }}><Progress value={avg} color={m.couleur} height={5} /></View>
                </View>
              </Pressable></FadeIn>
            );
          })}
          {full.length % 2 === 1 && <View style={{ width: '48.5%' }} />}
        </View>
      )}

      {empty.length > 0 && (
        <View style={{ marginTop: 12 }}>
          <Pressable onPress={() => setShowEmpty(!showEmpty)} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 6, paddingHorizontal: 2 }}>
            <Text style={{ flex: 1, color: C.muted, fontWeight: '700', fontSize: 14 }}>{full.length ? `${plural(empty.length, 'matière')} sans chapitre` : `${plural(empty.length, 'matière')} : choisis-en une pour commencer`}</Text>
            <Text style={{ color: C.muted }}>{showEmpty || !full.length ? '▲' : '▼'}</Text>
          </Pressable>
          {(showEmpty || !full.length) && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
              {empty.map((m) => (
                <Pressable key={m.id} onPress={() => setModal(<MatiereSheet mid={m.id} />)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.card, borderRadius: rad(99), paddingVertical: 8, paddingHorizontal: 12, borderWidth: 1, borderColor: C.line }}>
                  <Dot color={m.couleur} size={9} /><Text style={{ color: C.ink, fontWeight: '700', fontSize: 13 }}>{m.nom}</Text>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      )}

    </View>
  );
}

/* ---------- menu « Ajouter » ---------- */
function AddMenu() {
  const { setModal } = useApp();
  return (
    <View style={{ gap: 8 }}>
      <H2>Ajouter</H2>
      <Btn label="📷 Un chapitre avec mes cours" onPress={() => setModal(<ChapitreForm />)} />
      <Btn kind="sec" label="⚡ Un chapitre express (sans photos)" onPress={() => setModal(<ExpressChapter />)} />
      <Btn kind="sec" label="📚 Une matière" onPress={() => setModal(<MatiereForm />)} />
      <Btn kind="sec" label="📥 Les chapitres d'un camarade" onPress={() => setModal(<ImportForm />)} />
      <Btn kind="ghost" label="Annuler" onPress={() => setModal(null)} />
    </View>
  );
}

/* ---------- fiche d'une matière ---------- */
export function MatiereSheet({ mid }) {
  const { C, go, setModal } = useApp();
  const [openArch, setOpenArch] = useState(false);
  const [, setT] = useState(0);
  const m = S.profil.matieres.find((x) => x.id === mid);
  if (!m) return null;
  const all = Object.values(S.chs).filter((c) => c.matiereId === mid);
  const list = all.filter((c) => !isArchived(c)).sort((a, b) => lastAct(b) - lastAct(a));
  const arch = all.filter((c) => isArchived(c)).sort((a, b) => ((b.ds || '') < (a.ds || '') ? -1 : 1));
  const open = (c) => { setModal(null); go({ name: 'ch', id: c.id, tab: 'cours' }); };
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 }}>
        <Dot color={m.couleur} size={14} />
        <Text style={{ flex: 1, color: C.ink, fontSize: 22, ...T9() }}>{m.nom}</Text>
        <Btn small kind="ghost" label="✏️" onPress={() => setModal(<MatiereForm id={m.id} />)} />
      </View>
      {list.length && C.skin === 'cartes' ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 6 }}>{list.map((c) => <ChapCard key={c.id} ch={c} width={148} onPress={() => open(c)} />)}</View> : list.length ? list.map((c) => (
        <Pressable key={c.id} onPress={() => open(c)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, borderTopWidth: 1, borderColor: C.line, opacity: pressed ? 0.6 : 1 })}>
          <View style={{ flex: 1 }}>
            <Txt bold>{c.titre}</Txt>
            <Progress value={mastery(c)} color={m.couleur} height={6} />
            <Text style={{ color: C.muted, fontSize: 11 }}>maîtrisé à {mastery(c)} %{ago(lastAct(c)) ? ' · ' + ago(lastAct(c)) : ''}</Text>
          </View>
          <DsBadge info={dsInfo(c.ds)} />
        </Pressable>
      )) : <Txt muted style={{ marginBottom: 6 }}>{arch.length ? 'Aucun chapitre en cours.' : "Aucun chapitre pour l'instant."}</Txt>}
      {arch.length > 0 && (
        <View style={{ borderTopWidth: 1, borderColor: C.line, paddingTop: 8 }}>
          <Pressable onPress={() => setOpenArch(!openArch)}><Txt muted>🗄️ {plural(arch.length, 'chapitre')} archivé{arch.length > 1 ? 's' : ''} {openArch ? '▲' : '▼'}</Txt></Pressable>
          {openArch && arch.map((c) => (
            <View key={c.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 }}>
              <Pressable style={{ flex: 1 }} onPress={() => open(c)}><Txt style={{ color: C.muted }}>{c.titre}{c.ds ? ' · DS du ' + fmtDate(c.ds) : ''}</Txt></Pressable>
              <Btn small kind="ghost" label="Désarchiver" onPress={() => { c.archived = false; commit(); reschedule(S); setT((x) => x + 1); }} />
            </View>
          ))}
        </View>
      )}
      <View style={{ gap: 8, marginTop: 14 }}>
        <Btn label="📷 Nouveau chapitre avec mes cours" onPress={() => setModal(<ChapitreForm mid={m.id} />)} />
        <Btn kind="sec" label="⚡ Chapitre express (sans photos)" onPress={() => setModal(<ExpressChapter mid={m.id} />)} />
        <Btn kind="ghost" label="Fermer" onPress={() => setModal(null)} />
      </View>
    </View>
  );
}
