// Écrans principaux : accueil, session, chapitre, réglages.
import { rad, T9 } from './look';
import React, { useState } from 'react';
import { View, Text, Pressable, Alert, Switch, Linking, ScrollView } from 'react-native';
import * as Updates from 'expo-updates';
import { useApp, Card, H2, Txt, Btn, Row, Chip, Dot, DsBadge, Progress, Label, Input, Err, IconBtn, FadeIn, Pop, toast, ACCENTS, makeTheme, ask, isWeb } from './ui';
import { planFor, today, addDays, diffDays, fmtDate, longDate, dayLetter, isArchived, items, askable, mastery, grade, buildSession, randomItems, errorItems, dsInfo, normPack, mergePack, promptMore, promptVariants, applyVariants } from './logic';
import { NewsBanner, LATEST } from './changelog';
import { ReviewBanner, QualitySettings, AnswerSettings } from './quality';
import { gemini, PROVIDERS, providerOf, keyList, syncKeys } from './ai';
import { askPermission, reschedule, testNotification } from './notifs';
import { CATS, catOn } from './plan-notifs';
import { check, canWatch, startWatch } from './veille';
import { Item } from './item';
import { TCours } from './cours';
import { skipItem, TFiches, TPractice, TOrdre, TExos, TRedac, TBilan } from './tabs';
import { S, commit, matOf, activeChs } from './store';
import { ExpressChapter } from './express';
import { Courses, Recent } from './home-courses';
import { Hero } from './hero';
import { HomeQuests } from './quetes';
import { setInSession, takeRewards } from './rewards';
import { SessionEnd } from './session-end';
import { FlameArt, FloatUp, PixBurst, SpringIn, buzz } from './juice';
import { Avatar } from './avatar';
import { learned, learnPct, partsOf, partDone, setKnown } from './apprendre';
import { combo as heat, canPlay, toggleMusic, refreshMusic, playing } from './musique';
import { MatiereForm, ChapitreForm, AddNotesForm, ChSettings, loadExamples } from './forms';
import { ImportForm, ShareChoice, exportBackup, importBackup } from './share';
import { DsDetected, QrLogin, logoutPronote, firstName, NextLesson } from './school';
import { levelInfo, levelTitle, sessionDone } from './progress';
import { StreakNotices } from './streak-ui';
import { doneToday, xpGoal, xpToday, quests, boostOn } from './streak';
import { WakeCard, WakeSettings } from './alarm';
import { HomeworkCard } from './devoirs';
import { TomorrowCard, openBagEditor } from './tomorrow';
import { dailyFresh } from './daily';
import { ClassSettings, ClassNotes } from './classe';
import { EntSettings } from './ent';
import { addJob, jobFor, activeJobs, retryJob, cancelJob, KIND_LABEL } from './jobs';

/* ================= Accueil ================= */
export function Home() {
  const { C, go, setModal } = useApp();
  const P = S.profil, t = today(), all = Object.values(S.chs), chs = activeChs();
  if (!P.matieres.length) {
    return (
      <View>
        <FadeIn>
          <View style={{ backgroundColor: C.pri, borderRadius: rad(26), padding: 22, marginBottom: 14 }}>
            <Text style={{ fontSize: 44 }}>👋</Text>
            <Text style={{ color: '#fff', fontSize: 28, ...T9(), marginTop: 6, letterSpacing: -0.6 }}>Bienvenue sur Révisio</Text>
            <Text style={{ color: '#fff', opacity: 0.9, fontSize: 15, marginTop: 8, lineHeight: 22 }}>Prends tes cours en photo : l'IA en fait des fiches, des quiz et des exercices. Chaque jour, une petite session t'attend, avec plus de questions quand un DS approche.</Text>
          </View>
        </FadeIn>
        <FadeIn delay={80}>
          <View style={{ gap: 10 }}>
            {!S.pronote && !isWeb && <Btn label="🏫 Connecter Pronote (matières auto)" onPress={() => setModal(<QrLogin />)} />}
            <Btn kind={S.pronote || isWeb ? 'pri' : 'sec'} label="＋ Ajouter une matière à la main" onPress={() => setModal(<MatiereForm />)} />
            <Btn kind="sec" label="📥 Importer les chapitres d'un camarade" onPress={() => setModal(<ImportForm />)} />
            <Btn kind="ghost" label="Essayer avec 2 chapitres d'exemple" onPress={loadExamples} />
          </View>
        </FadeIn>
        {!S.settings.apiKey && <Txt muted center style={{ marginTop: 16 }}>Pour que l'IA lise tes photos, ajoute une clé IA (Gemini gratuite, ou ChatGPT, Claude…) dans ⚙️ Réglages.</Txt>}
      </View>
    );
  }
  const sess = buildSession(chs, S.settings.goal), done = P.lastDay === t;
  const up = chs.filter((c) => c.ds && diffDays(t, c.ds) >= 0).sort((a, b) => (a.ds < b.ds ? -1 : 1));
  const first = up[0] && diffDays(t, up[0].ds) <= 7 ? up[0] : sess[0] ? sess[0].ch : chs[0];
  const min = Math.max(3, Math.round(sess.length * 0.4));
  const ds = up[0] && diffDays(t, up[0].ds) <= 7 ? `${dsInfo(up[0].ds).label} en ${matOf(up[0]).nom}` : '';
  const btn = (label, onPress) => (
    <Pressable onPress={onPress} style={({ pressed }) => ({ backgroundColor: C.skin === 'affiche' ? C.i2 : '#FFFFFF', borderRadius: C.skin === 'affiche' ? 2 : rad(18), ...(C.px ? { borderWidth: 2, borderBottomWidth: 6, borderColor: '#1A1630' } : {}), minHeight: 56, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center', marginTop: 14, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
      <Text style={{ color: C.skin === 'affiche' ? C.i1 : C.skin === 'cartes' ? '#2A1E3C' : C.skin ? C.pri : C.dark ? C.soft : C.priInk, ...T9(), fontSize: 18 }}>{label}</Text>
    </Pressable>
  );
  const link = (label, onPress) => <Pressable onPress={onPress} style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: 2 }}><Text style={{ color: C.skin === 'affiche' ? C.i2 : '#fff', fontWeight: '800', fontSize: 15 }}>{label}</Text></Pressable>;
  // Un cours encore jamais lu passe avant les questions (DS proche, chapitre récent, ou rien d'autre à faire)
  const fresh = chs.filter((c) => c.pack && !learned(c) && ((c.ds && diffDays(t, c.ds) >= 0 && diffDays(t, c.ds) <= 14) || Date.now() - (c.created || 0) < 7 * 864e5 || !sess.length))
    .sort((a, b) => { const x = a.ds && a.ds >= t ? a.ds : '9', y = b.ds && b.ds >= t ? b.ds : '9'; return x < y ? -1 : x > y ? 1 : (b.created || 0) - (a.created || 0); })[0];
  const hero = fresh ? { title: learnPct(fresh) ? 'On continue le cours ?' : 'Un cours à découvrir', sub: `${fresh.titre}${fresh.ds && fresh.ds >= t ? ', ' + dsInfo(fresh.ds).label : ''}`, actions: <View>{btn(learnPct(fresh) ? 'Reprendre la lecture' : 'Apprendre le cours', () => go({ name: 'guide', id: fresh.id, back: 'home' }))}{sess.length > 0 && link(`Réviser ${sess.length} questions`, () => setModal(<SessionSetup />))}</View> }
    : !chs.length ? { title: 'Crée ton premier chapitre', sub: 'Avec ou sans photos de tes cours.', actions: <View>{btn('Chapitre express, sans photos', () => setModal(<ExpressChapter />))}{link('Avec mes cours en photo', () => setModal(<ChapitreForm />))}</View> }
    : !sess.length ? { title: 'Tout est à jour', sub: ds || 'Rien à revoir aujourd\'hui.', actions: btn('S\'entraîner', () => go({ name: 'train' })) }
      : { title: done ? 'Série prolongée' : `${sess.length} questions aujourd'hui`, sub: [done ? `${sess.length} questions en bonus` : `Environ ${min} minutes`, ds].filter(Boolean).join(', '), actions: <View>{btn(done ? 'Continuer' : 'Commencer', () => setModal(<SessionSetup />))}{!done && link('Seulement 5 questions', () => go({ name: 'session', mode: 'mini' }))}</View> };
  return (
    <View>
      <NewsBanner />
      <StreakNotices />
      <Hero {...hero} bar={chs.length > 0} ch={fresh || first} />
      <JobBanner />
      <GettingStarted />
      <HomeQuests />
      <Recent />
      <TomorrowCard />
      <HomeworkCard />
      <WakeCard />
      <NextLesson />
      <WebInstall />
      <DsDetected />
    </View>
  );
}

/* ================= Cours ================= */
export function Cours() {
  return <View><JobBanner /><Recent title="Derniers chapitres" /><Courses /></View>;
}

// Plan jour par jour jusqu'au DS (affiché dans le chapitre)
function PlanCard({ ch }) {
  const { C } = useApp();
  const [open, setOpen] = useState(false);
  const plan = planFor(ch);
  if (!plan.length) return null;
  const t = today();
  ch.plan = ch.plan || {};
  const cur = plan.find((p) => p.date === t) || plan.find((p) => p.date > t) || plan[plan.length - 1];
  const done = plan.filter((p) => ch.plan[p.date]).length;
  const Line = ({ p }) => {
    const ok = !!ch.plan[p.date], isToday = p.date === t, past = p.date < t;
    return (
      <Pressable onPress={() => { ch.plan[p.date] = !ok; commit(); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, opacity: past && !ok ? 0.5 : 1 }}>
        <View style={{ width: 26, height: 26, borderRadius: rad(9), borderWidth: 2, borderColor: ok ? C.ok : C.line, backgroundColor: ok ? C.ok : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
          {ok ? <Text style={{ color: '#fff', ...T9() }}>✓</Text> : null}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: isToday ? C.pri : C.muted, fontWeight: '800', fontSize: 12 }}>{isToday ? "AUJOURD'HUI" : p.d === 0 ? 'JOUR DU DS' : 'J-' + p.d + ' · ' + fmtDate(p.date).toUpperCase()}</Text>
          <Text style={{ color: C.ink, textDecorationLine: ok ? 'line-through' : 'none' }}>{p.icon} {p.text}</Text>
        </View>
      </Pressable>
    );
  };
  return (
    <Card>
      <Pressable onPress={() => setOpen(!open)} style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Text style={{ flex: 1, color: C.ink, ...T9(), fontSize: 17 }}>🗓️ Mon plan avant le DS</Text>
        <Text style={{ color: C.muted, fontWeight: '700' }}>{done}/{plan.length} {open ? '▲' : '▼'}</Text>
      </Pressable>
      {open ? plan.map((p) => <Line key={p.date} p={p} />) : <Line p={cur} />}
    </Card>
  );
}

// Dans le navigateur : proposer d'ajouter Révisio à l'écran d'accueil
function WebInstall() {
  const { C } = useApp();
  if (!isWeb || S.profil.webTipDone) return null;
  let standalone = false;
  try { standalone = window.navigator.standalone || window.matchMedia('(display-mode: standalone)').matches; } catch (e) {}
  if (standalone) return null;
  const ios = /iPhone|iPad|iPod/.test((typeof navigator !== 'undefined' && navigator.userAgent) || '');
  return (
    <Card style={{ backgroundColor: C.priSoft }}>
      <Text style={{ color: C.priInk, ...T9(), fontSize: 16 }}>📱 Mets Révisio sur ton écran d'accueil</Text>
      <Text style={{ color: C.ink, marginTop: 6, lineHeight: 21 }}>{ios ? "Dans Safari, touche le bouton Partager (carré avec une flèche ↑), puis « Sur l'écran d'accueil »." : "Dans le menu du navigateur (⋮), choisis « Ajouter à l'écran d'accueil » ou « Installer l'application »."} Elle s'ouvrira comme une vraie appli.</Text>
      <Text style={{ color: C.muted, marginTop: 6, fontSize: 12 }}>Tes données restent dans ce navigateur : fais une 💾 sauvegarde de temps en temps (Réglages).</Text>
      <Pressable onPress={() => { S.profil.webTipDone = true; commit(); }} style={{ marginTop: 8 }}><Text style={{ color: C.pri, fontWeight: '800' }}>C'est fait / masquer</Text></Pressable>
    </Card>
  );
}

// Premiers pas : une petite liste à cocher tant que tout n'est pas prêt
function GettingStarted() {
  const { C, go, setModal } = useApp();
  if (S.profil.onboarded) return null;
  const steps = [
    ['👋', 'Dis-moi ton prénom', !!(S.profil.prenom || (S.pronote && S.pronote.name)), () => go({ name: 'settings', sec: 'profil', back: 'home' })],
    ...(isWeb ? [] : [['🏫', 'Connecte Pronote (matières auto)', !!S.pronote, () => setModal(<QrLogin />)]]),
    ['🤖', 'Ajoute ta clé IA gratuite', !!S.settings.apiKey, () => go({ name: 'settings', sec: 'ia', back: 'home' })],
    ['📷', 'Crée ton premier chapitre', Object.keys(S.chs).length > 0, () => setModal(<ChapitreForm />)],
    ['🧍', 'Crée ton personnage', !!S.profil.av, () => go({ name: 'perso' })],
    ['🎯', 'Fais ta première session', ((S.profil.stats || {}).sessions || 0) > 0, () => setModal(<SessionSetup />)],
  ];
  const n = steps.filter((x) => x[2]).length;
  if (n === steps.length) { S.profil.onboarded = true; return null; }
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Text style={{ flex: 1, color: C.ink, ...T9(), fontSize: 17 }}>🚀 Bien démarrer · {n}/{steps.length}</Text>
        <Pressable onPress={() => { S.profil.onboarded = true; commit(); }} hitSlop={10}><Text style={{ color: C.muted, fontSize: 13 }}>Masquer</Text></Pressable>
      </View>
      <Progress value={(n / steps.length) * 100} height={8} />
      {steps.map(([icon, label, ok, act]) => (
        <Pressable key={label} onPress={ok ? undefined : act} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 }}>
          <View style={{ width: 30, height: 30, borderRadius: rad(10), backgroundColor: ok ? C.ok : C.priSoft, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: '#fff', ...T9() }}>{ok ? '✓' : ''}</Text>{!ok ? <Text style={{ position: 'absolute', fontSize: 15 }}>{icon}</Text> : null}
          </View>
          <Text style={{ flex: 1, color: ok ? C.muted : C.ink, fontWeight: ok ? '500' : '700', textDecorationLine: ok ? 'line-through' : 'none' }}>{label}</Text>
          {!ok && <Text style={{ color: C.muted, fontSize: 20 }}>›</Text>}
        </Pressable>
      ))}
    </Card>
  );
}

// Niveau et XP, touche pour voir « Mes progrès »

/* ================= Choix avant la session ================= */
function SessionSetup() {
  const { setModal, go } = useApp();
  const [mats, setMats] = useState([]);
  const chs = activeChs().filter((c) => !mats.length || mats.includes(c.matiereId));
  const n = buildSession(chs, S.settings.goal).length;
  const toggle = (id) => setMats(mats.includes(id) ? mats.filter((x) => x !== id) : [...mats, id]);
  return (
    <View>
      <H2>Qu'est-ce qu'on révise ?</H2>
      <Txt muted>Touche les matières voulues (rien de coché = toutes).</Txt>
      <Row style={{ marginVertical: 12 }}>{S.profil.matieres.map((m) => <Btn key={m.id} small kind={mats.includes(m.id) ? 'pri' : 'sec'} label={m.nom} onPress={() => toggle(m.id)} />)}</Row>
      <Txt muted style={{ fontSize: 13 }}>Façon de répondre</Txt>
      <Row style={{ marginTop: 6, marginBottom: 12 }}>
        {[['auto', '📈 Progressive'], ['tete', '🧠 Sans QCM'], ['qcm', '☑️ Avec choix']].map(([k, l]) => <Btn key={k} small kind={(S.settings.answer || 'auto') === k ? 'pri' : 'sec'} label={l} onPress={() => { S.settings.answer = k; commit(); setMats([...mats]); }} />)}
      </Row>
      <View style={{ gap: 10 }}>
        <Btn label={`📅 Session du jour (${n} questions)`} disabled={!n} onPress={() => { setModal(null); go({ name: 'session', mode: 'jour', mats }); }} />
        <Txt muted>Les questions à revoir aujourd'hui, plus de questions pour les DS proches.</Txt>
        <Btn kind="sec" label="⚡ Mode rapide (20 questions en vrac)" onPress={() => { setModal(null); go({ name: 'session', mode: 'rapide', mats }); }} />
        <Txt muted>Des questions au hasard, pour s'entraîner sans réfléchir à quoi réviser.</Txt>
        <Btn kind="ghost" label="Annuler" onPress={() => setModal(null)} />
      </View>
    </View>
  );
}

/* ================= Session (du jour, rapide, erreurs) ================= */
const MODE_TITLES = { mini: '⚡ 5 questions', jour: 'Session du jour', rapide: '⚡ Mode rapide', erreurs: '❌ Mes erreurs' };
export const sessionTitle = (mode) => MODE_TITLES[mode] || 'Session';
export function Session({ mode, mats, chId }) {
  const { go, C } = useApp();
  const [st, setSt] = useState(() => {
    const chs = mode === 'chapitre' ? [S.chs[chId]].filter(Boolean) : activeChs().filter((c) => !mats || !mats.length || mats.includes(c.matiereId));
    const list = mode === 'chapitre' ? (buildSession(chs, S.settings.goal || 15).length ? buildSession(chs, S.settings.goal || 15) : randomItems(chs, S.settings.goal || 15)) : mode === 'mini' ? (buildSession(chs, 5).length >= 5 ? buildSession(chs, 5).slice(0, 5) : randomItems(chs, 5)) : mode === 'rapide' ? randomItems(chs, 20) : mode === 'erreurs' ? errorItems(chs).slice(0, 20) : buildSession(chs, S.settings.goal);
    return { list, i: 0, ok: 0, again: {}, combo: 0, best: 0, wasDone: doneToday(), xp0: S.profil.xp || 0, pops: 0, miss: 0 };
  });
  const [ended, setEnded] = useState(false);
  const rw = React.useRef(null);
  React.useEffect(() => { setInSession(true); return () => setInSession(false); }, []);
  if (!st.list.length) return <Card><Txt>{activeChs().some((c) => !learned(c)) ? 'Aucune question pour l\'instant : apprends d\'abord le cours avec la lecture guidée.' : 'Rien à revoir pour l\'instant 🎉'}</Txt><Btn label="Retour" style={{ marginTop: 10 }} onPress={() => go({ name: 'home' })} /></Card>;
  const finish = () => {
    const P = S.profil, t = today(); P.hist = P.hist || {};
    P.hist[t] = (P.hist[t] || 0) + st.list.length;
    Object.keys(P.hist).forEach((d) => { if (diffDays(d, t) > 60) delete P.hist[d]; });
    sessionDone(st.list.length, st.ok);
    commit(); reschedule(S); setEnded(true);
  };
  if (ended) {
    if (!rw.current) { rw.current = takeRewards(); setInSession(false); }
    return <SessionEnd st={st} xpGain={Math.max(0, (S.profil.xp || 0) - st.xp0)} rewards={rw.current} onHome={() => go({ name: 'home' })} />;
  }
  const it = st.list[st.i]; const m = matOf(it.ch);
  const big = st.combo >= 5 && st.combo % 5 === 0;
  const next = () => { if (st.i + 1 >= st.list.length) finish(); else setSt({ ...st, i: st.i + 1 }); };
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1 }}><Progress value={(st.i / st.list.length) * 100} height={12} /></View>
        <Text style={{ color: C.muted, fontWeight: '800' }}>{st.i + 1}/{st.list.length}</Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, minHeight: 82 }}>
        <View style={{ flex: 1, paddingBottom: 10, gap: 6, alignItems: 'flex-start' }}>
          <Chip color={m.couleur}>{m.nom}</Chip>
          <Text style={{ color: C.muted, fontSize: 13 }} numberOfLines={1}>{it.ch.titre}</Text>
        </View>
        <View style={{ paddingBottom: 14 }}>
          {st.combo >= 2 && <Pop trigger={st.combo}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 2, backgroundColor: st.combo >= 5 ? '#FF8A00' : C.warnSoft, borderRadius: rad(99), paddingVertical: 2, paddingRight: 10, paddingLeft: 4 }}><FlameArt size={22 + Math.min(10, st.combo)} /><Text style={{ color: st.combo >= 5 ? '#fff' : C.warn, ...T9(), fontSize: 14 + Math.min(6, st.combo / 2) }}>x{st.combo}</Text></View></Pop>}
          <FloatUp trigger={st.pops} style={{ position: 'absolute', right: 0, top: -14 }}><Text style={{ color: '#F59E0B', ...T9(), fontSize: 16 }}>+{boostOn() ? 20 : 10} XP</Text></FloatUp>
        </View>
        <View style={{ marginRight: 8 }}><PixBurst trigger={st.pops} n={big ? 34 : 14} r={big ? 130 : 62} size={big ? 9 : 6} /><Avatar height={big ? 82 : 78} joy={st.pops} sad={st.miss} /></View>
      </View>
      {big && <SpringIn key={'c' + st.combo} style={{ alignSelf: 'center', marginTop: -6, marginBottom: 8, backgroundColor: '#FF8A00', borderRadius: rad(12), paddingVertical: 7, paddingHorizontal: 16 }}><Text style={{ color: '#fff', ...T9(), fontSize: 16 }}>{st.combo} d'affilée ! {st.combo >= 20 ? 'Incroyable.' : st.combo >= 10 ? 'Impressionnant.' : 'Continue.'}</Text></SpringIn>}
      <FadeIn key={st.i}>
        <Card>
          <Item it={it}
            onGrade={(ok, half) => {
              grade(it.ch, it.id, ok, half); commit();
              if (ok) { st.ok++; st.combo++; st.pops++; st.best = Math.max(st.best, st.combo); buzz(st.combo % 5 === 0 ? [0, 20, 60, 35] : 14); } else { st.combo = 0; st.miss++; buzz([0, 35, 70, 35]); if (!st.again[it.id]) { st.again[it.id] = 1; st.list.push(it); } }
              heat(st.combo); setSt({ ...st });
            }}
            onNext={next}
            onSkip={() => { skipItem(it.ch, it.id); st.list = st.list.filter((x, k) => k <= st.i || x.id !== it.id || x.ch !== it.ch); next(); }} />
        </Card>
      </FadeIn>
    </View>
  );
}

/* ================= Chapitre ================= */
const TABS = [['cours', '📘 Cours'], ['fiches', '🃏 Fiches'], ['defs', '✍️ Définitions'], ['quiz', '❓ Quiz'], ['vf', '⚖️ Vrai/faux'], ['ordre', '🔢 Ordre'], ['exos', '✏️ Exos'], ['redac', '📝 Rédaction'], ['bilan', '✅ Bilan']];
export function Chapter({ id, tab, setTab }) {
  const { C, setModal, runAI, go } = useApp();
  const ch = S.chs[id], m = matOf(ch), p = ch.pack;
  React.useEffect(() => { if (S.chs[id]) S.chs[id].seenAt = Date.now(); }, [id]);
  const tabs = TABS.filter(([k]) => (k === 'ordre' ? p.ordres.length : k === 'redac' ? p.ouvertes.length : k === 'vf' ? p.vf.length : k === 'fiches' ? true : k === 'quiz' ? p.qcm.length : k === 'defs' ? (p.defs || []).length || p.resume.length : true));
  const cur = tabs.some((t) => t[0] === tab) ? tab : 'cours';
  const more = (kind) => {
    if (!S.settings.apiKey) return toast("Ajoute d'abord une clé IA dans ⚙️ Réglages.", 'bad');
    if (jobFor(ch.id)) return toast("L'IA travaille déjà sur ce chapitre, patience…", 'info');
    addJob({ kind: 'more', chId: ch.id, moreKind: kind });
    toast(kind === 'ex' ? "⏳ L'IA prépare de nouveaux exercices en arrière-plan" : "⏳ L'IA prépare de nouvelles questions en arrière-plan");
  };
  const vary = () => {
    if (!S.settings.apiKey) return toast("Ajoute d'abord une clé IA dans ⚙️ Réglages.", 'bad');
    if (!p.qcm.length && !p.vf.length) return toast("Ce chapitre n'a pas encore de questions.", 'info');
    if (jobFor(ch.id)) return toast("L'IA travaille déjà sur ce chapitre, patience…", 'info');
    addJob({ kind: 'vary', chId: ch.id });
    toast("⏳ L'IA reformule tes questions en arrière-plan");
  };
  const Tab = { cours: TCours, fiches: TFiches, defs: TPractice, quiz: TPractice, vf: TPractice, ordre: TOrdre, exos: TExos, redac: TRedac, bilan: TBilan }[cur];
  const size = items(ch, true).length + p.exercices.length;
  const mast = mastery(ch), toLearn = !learned(ch), nAsk = askable(ch).length;
  return (
    <View>
      <JobBanner chId={ch.id} />
      {!jobFor(ch.id) && <ReviewBanner ch={ch} />}
      <ClassNotes ch={ch} />
      {isArchived(ch) && (
        <View style={{ backgroundColor: C.warnSoft, borderRadius: rad(16), padding: 12, marginBottom: 12, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Txt style={{ flex: 1 }}>🗄️ Archivé : n'apparaît plus dans tes sessions.</Txt>
          <Btn small label="Désarchiver" onPress={() => { ch.archived = false; commit(); reschedule(S); }} />
        </View>
      )}
      <Card style={{ paddingBottom: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <Chip color={m.couleur}>{m.nom}</Chip>
          <DsBadge info={dsInfo(ch.ds)} />
          {ch.ds ? <Text style={{ color: C.muted, fontSize: 13 }}>{fmtDate(ch.ds)}{ch.dsTime ? ' · ' + ch.dsTime.replace(':', 'h') : ''}</Text> : null}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 }}>
          <View style={{ flex: 1 }}><Progress value={mast} color={m.couleur} height={10} /></View>
          <Text style={{ color: C.ink, ...T9() }}>{mast} %</Text>
        </View>
        <Text style={{ color: C.muted, fontSize: 12 }}>maîtrisé</Text>
        {toLearn && <View style={{ marginTop: 14 }}>
          <Btn label={learnPct(ch) ? 'Continuer la lecture guidée' : 'Apprendre ce cours'} onPress={() => go({ name: 'guide', id, back: { name: 'ch', id, tab: cur } })} />
          <Txt muted style={{ fontSize: 13, marginTop: 6 }}>{learnPct(ch) ? `${partsOf(ch).filter((o) => partDone(ch, o.i)).length} partie(s) apprise(s) sur ${partsOf(ch).length}. Les questions portent seulement sur celles-là.` : 'Les questions arriveront après la lecture, partie par partie.'}</Txt>
        </View>}
        {nAsk > 0 && <Btn label="🎯 Réviser ce chapitre" kind={toLearn ? 'sec' : 'pri'} style={{ marginTop: 14 }} onPress={() => go({ name: 'session', mode: 'chapitre', chId: id, back: { name: 'ch', id, tab: cur } })} />}
        {!toLearn && p.resume.length > 0 && <Btn small kind="ghost" label="Relire avec la lecture guidée" style={{ marginTop: 10 }} onPress={() => go({ name: 'guide', id, back: { name: 'ch', id, tab: cur } })} />}
        {toLearn && <Btn small kind="ghost" label="Je connais déjà ce cours" style={{ marginTop: 10 }} onPress={() => { setKnown(ch); commit(); toast('Tu peux être interrogé sur tout le chapitre.'); }} />}
        <View style={{ flexDirection: 'row', marginTop: 14 }}>
          <IconBtn icon="📷" label="Notes" onPress={() => setModal(<AddNotesForm id={id} />)} />
          <IconBtn icon="✨" label="Questions" onPress={() => more('q')} />
          <IconBtn icon="🖼️" label="Photos" onPress={() => go({ name: 'photos', id, back: { name: 'ch', id, tab: cur } })} />
          <IconBtn icon="📤" label="Partager" onPress={() => setModal(<ShareChoice ch={ch} />)} />
          <IconBtn icon="⚙️" label="Réglages" onPress={() => setModal(<ChSettings id={id} />)} />
        </View>
      </Card>
      {!isArchived(ch) && <PlanCard ch={ch} />}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }} contentContainerStyle={{ gap: 6, paddingRight: 8 }}>
        {tabs.map(([k, l]) => (
          <Pressable key={k} onPress={() => setTab(k)} style={{ paddingVertical: 9, paddingHorizontal: 14, borderRadius: rad(99), backgroundColor: k === cur ? C.pri : C.card, borderWidth: k === cur ? 0 : 1, borderColor: C.line }}>
            <Text style={{ color: k === cur ? '#fff' : C.ink, fontSize: 14, fontWeight: k === cur ? '800' : '600' }}>{l}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <Tab key={cur + size} ch={ch} kind={cur === 'quiz' ? 'q' : cur === 'defs' ? 'd' : 'f'} onMore={() => more('ex')} />
    </View>
  );
}

/* ================= Réglages ================= */
// Petit sélecteur en « pastilles »
function Seg({ options, value, onChange }) {
  const { C } = useApp();
  return (
    <View style={{ flexDirection: 'row', backgroundColor: C.bg, borderRadius: rad(14), padding: 4, gap: 4 }}>
      {options.map(([v, l]) => (
        <Pressable key={String(v)} onPress={() => onChange(v)} style={{ flex: 1, paddingVertical: 9, borderRadius: rad(11), alignItems: 'center', backgroundColor: value === v ? C.card : 'transparent',
          shadowColor: '#000', shadowOpacity: value === v && !C.dark ? 0.08 : 0, shadowRadius: 4, elevation: value === v && !C.dark ? 1 : 0 }}>
          <Text style={{ color: value === v ? C.ink : C.muted, fontWeight: value === v ? '800' : '600', fontSize: 14 }}>{l}</Text>
        </Pressable>
      ))}
    </View>
  );
}
// Rubriques : [clé, titre, résumé, ce qu'on y trouve (pour la recherche)]
export const RUB = [
  ['profil', 'Profil et apparence', 'Prénom, thème clair ou sombre, couleur, sac', ['Ton prénom', 'Thème clair ou sombre', 'Couleur de l\'appli', 'Mes classeurs et cahiers', 'Personnage']],
  ['ecole', 'École', isWeb ? 'Classe' : 'Pronote, ENT, classe, bus et réveil', isWeb ? ['Ma classe'] : ['Connexion à Pronote', 'ENT', 'Ma classe', 'Bus', 'Réveil', 'Trajet']],
  ['revision', 'Révision', 'Questions par jour, type de réponses', ['Questions par jour', 'Réponses écrites ou à choix', 'Nouvelles questions chaque jour', 'Musique', ...(isWeb ? [] : ['Vibrations'])]],
  ...(isWeb ? [] : [['rappels', 'Notifications', 'Notes, devoirs, contrôles, rappels', ['Rappel de réviser', 'Heure du rappel', 'Rappel de 21 h 30', 'Nouvelles notes', 'Devoirs', 'Cours annulés', 'Nombre par jour', 'Cacher la note', 'Tester une notification']]]),
  ['ia', 'Intelligence artificielle', 'Clés, modèle, vérification', ['Mes clés IA', 'Clé Gemini', 'Modèle utilisé', 'Vérification des questions', 'Qualité']],
  ['donnees', 'Sauvegarde et appli', 'Copie de tes données, mises à jour', ['Sauvegarder', 'Restaurer', 'Rechercher une mise à jour', 'Nouveautés', 'Chapitres d\'exemple']],
];
const RCOL = { profil: '#D0447A', ecole: '#2F6FDB', revision: '#2A9A7E', rappels: '#E0851B', ia: '#7B4FD1', donnees: '#5B6478' };
export function Settings({ sec, back }) {
  const { C, setModal, runAI, go } = useApp();
  const st = S.settings;
  const [time, setTime] = useState(st.notifTime);
  const [prenom, setPrenom] = useState(S.profil.prenom || '');
  const [err, setErr] = useState('');
  const set = (k, v) => { st[k] = v; commit(); };
  const toggle = async (v) => {
    if (v && !(await askPermission())) { toast("Autorise les notifications pour l'appli dans les réglages du téléphone.", 'bad'); return; }
    st.notifOn = v; commit(); reschedule(S);
  };
  const saveTime = () => {
    const mm = time.trim().match(/^(\d{1,2})[:hH](\d{2})?$/);
    if (!mm || +mm[1] > 23 || +(mm[2] || 0) > 59) return setErr("Écris l'heure comme 18:30.");
    st.notifTime = String(+mm[1]).padStart(2, '0') + ':' + (mm[2] || '00'); setTime(st.notifTime); setErr(''); commit(); reschedule(S); toast('Rappel à ' + st.notifTime.replace(':', 'h') + ' ✅');
  };
  const checkUpdate = async () => {
    try {
      if (!Updates.isEnabled) return toast("Les mises à jour ne marchent que dans l'APK installée.", 'info');
      toast('Recherche…', 'info');
      const r = await Updates.checkForUpdateAsync();
      if (!r.isAvailable) return toast('Tu as déjà la dernière version ✅');
      await Updates.fetchUpdateAsync(); await Updates.reloadAsync();
    } catch (e) { toast('Impossible de vérifier (pas internet ?)', 'bad'); }
  };
  const [find, setFind] = useState('');
  const open = (k) => go({ name: 'settings', sec: k, back: { name: 'settings', back } });
  if (!sec) {
    const nz = (x) => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const q = nz(find.trim()), hits = q ? RUB.flatMap((r) => [r[1], ...r[3]].filter((x) => nz(x).includes(q)).map((x) => [x, r])) : [];
    return (
      <View>
        <Input value={find} onChangeText={setFind} placeholder="Chercher un réglage" />
        <View style={{ height: 12 }} />
        {q ? (hits.length ? hits.map(([x, r]) => (
          <Pressable key={x + r[0]} onPress={() => open(r[0])} style={{ backgroundColor: C.card, borderRadius: rad(16), padding: 14, marginBottom: 8 }}>
            <Txt bold>{x}</Txt><Txt muted>{r[1]}</Txt>
          </Pressable>
        )) : <Txt muted>Aucun réglage ne correspond. Essaie « rappel » ou « clé ».</Txt>) : RUB.map((r) => (
          <Pressable key={r[0]} onPress={() => open(r[0])} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: C.card, borderRadius: rad(20), padding: 14, marginBottom: 10, borderWidth: C.shadow ? 0 : 1, borderColor: C.line, transform: [{ scale: pressed ? 0.98 : 1 }] })}>
            <View style={{ width: 8, height: 44, borderRadius: rad(4), backgroundColor: RCOL[r[0]] }} />
            <View style={{ flex: 1 }}><Text style={{ color: C.ink, fontWeight: '800', fontSize: 17 }}>{r[1]}</Text><Text style={{ color: C.muted, fontSize: 14, marginTop: 1 }}>{r[2]}</Text></View>
            <Text style={{ color: C.muted, fontSize: 22 }}>›</Text>
          </Pressable>
        ))}
        <Txt muted center style={{ marginTop: 6, fontSize: 12 }}>Révisio v{LATEST}, fait avec Claude</Txt>
      </View>
    );
  }
  if (sec === 'profil') return (
    <View>
      <Card>
        <Label>Ton prénom</Label>
        <Input value={prenom} onChangeText={setPrenom} onBlur={() => { S.profil.prenom = prenom.trim(); commit(); }} placeholder={firstName(S.pronote && S.pronote.name) || 'Ton prénom'} />
        <Btn kind="sec" label={`🎒 Mes classeurs et cahiers${(S.profil.sac || []).length ? ` (${S.profil.sac.length})` : ''}`} style={{ marginTop: 14 }} onPress={() => openBagEditor(setModal)} />
      </Card>

      <Card>
        <Label>Personnage et style de l'appli</Label>
        <Btn kind="sec" label="Ouvrir l'onglet Perso" onPress={() => go({ name: 'perso' })} />
        {C.skin ? <Txt muted style={{ marginTop: 8 }}>Le style débloqué que tu utilises a ses propres couleurs. Les réglages ci-dessous servent au style Révisio.</Txt> : null}
        <Label>Thème</Label>
        <Seg options={[['auto', 'Auto'], ['light', '☀️ Clair'], ['dark', '🌙 Sombre']]} value={st.theme || 'auto'} onChange={(v) => set('theme', v)} />
        <Label>Couleur du thème Révisio</Label>
        <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
          {ACCENTS.map(([name, hex]) => {
            const on = (st.accent || 'indigo') === name;
            return (
              <Pressable key={name} onPress={() => set('accent', name)} accessibilityLabel={'Couleur ' + name}
                style={{ width: 44, height: 44, borderRadius: rad(22), backgroundColor: makeTheme(C.dark, name).pri, alignItems: 'center', justifyContent: 'center', borderWidth: on ? 3 : 0, borderColor: C.ink }}>
                {on ? <Text style={{ color: '#fff', ...T9(), fontSize: 18 }}>✓</Text> : null}
              </Pressable>
            );
          })}
        </View>
      </Card>

    </View>
  );
  if (sec === 'ecole') return (
    <View>
      {!isWeb && <View>
      <Card>
        <H2>🏫 Pronote</H2>
        {S.pronote ? (
          <View>
            <Txt>Connecté : {S.pronote.name}{S.pronote.className ? ' · ' + S.pronote.className : ''}</Txt>
            {S.pronote.school ? <Txt muted>{S.pronote.school}</Txt> : null}
            <Btn kind="ghost" small label="Se déconnecter" style={{ marginTop: 10, alignSelf: 'flex-start' }} onPress={() => ask('Se déconnecter de Pronote ?', '', [{ text: 'Annuler', style: 'cancel' }, { text: 'Oui', onPress: logoutPronote }])} />
          </View>
        ) : (
          <View>
            <Txt muted>Emploi du temps, notes, matières et DS repérés automatiquement.</Txt>
            <Btn small label="🔗 Connecter Pronote" style={{ marginTop: 10, alignSelf: 'flex-start' }} onPress={() => setModal(<QrLogin />)} />
          </View>
        )}
      </Card>
      <EntSettings />
      </View>}
      <ClassSettings />
      {isWeb ? <Card><Txt muted>Version navigateur : Pronote, le réveil et les rappels ne sont disponibles que dans l'appli Android.</Txt></Card> : (
      <WakeSettings onChange={async (k, v) => { if ((k === 'on' && v) || (k === 'bus' && v && v.on)) await askPermission(); reschedule(S); }} />
      )}
    </View>
  );
  if (sec === 'revision') return (
    <View>
      <Card>
        <Label>Objectif par jour</Label>
        <Seg options={[[10, '10'], [15, '15'], [20, '20'], [30, '30']]} value={st.goal || 15} onChange={(v) => { set('goal', v); toast(`Objectif : ${v} questions par jour 🎯`); }} />
        <Txt muted style={{ marginTop: 8 }}>Questions dans ta session du jour (+5 quand un DS est dans 3 jours ou moins).</Txt>
      </Card>
      {!isWeb && <Card>
        <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
          <Txt style={{ flex: 1 }}>Vibrations pendant les révisions</Txt>
          <Switch value={st.vib !== false} onValueChange={(v) => { set('vib', v); if (v) buzz(30); }} trackColor={{ true: C.pri }} />
        </Row>
      </Card>}
      <Card>
        <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
          <View style={{ flex: 1 }}><Txt bold>Musique</Txt><Txt muted style={{ fontSize: 13 }}>{canPlay ? 'Elle change selon l\'écran : lecture du cours, questions, accueil.' : 'Il faut la prochaine APK pour entendre la musique.'}</Txt></View>
          <Switch disabled={!canPlay} value={playing()} onValueChange={(v) => { toggleMusic(v); commit(); }} trackColor={{ true: C.pri }} />
        </Row>
        {playing() && <View style={{ marginTop: 10 }}><Seg options={[['doux', 'Douce'], ['normal', 'Normale'], ['fort', 'Forte']]} value={st.musicVol || 'normal'} onChange={(v) => { set('musicVol', v); refreshMusic(); }} /></View>}
      </Card>
      <Card><AnswerSettings /></Card>
      <Card>
        <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap', marginTop: 0 }}>
          <View style={{ flex: 1 }}>
            <Txt bold>✨ Nouvelles questions chaque jour</Txt>
            <Txt muted style={{ fontSize: 12 }}>Chaque jour, l'IA ajoute des questions inédites à 2 chapitres en cours (DS proches en priorité). Elles passent en premier dans ta session.</Txt>
          </View>
          <Switch value={st.daily !== false} onValueChange={(v) => set('daily', v)} trackColor={{ true: C.pri }} />
        </Row>
        {st.daily !== false && !!st.apiKey && <Btn small kind="ghost" label="✨ En créer maintenant" style={{ alignSelf: 'flex-start', marginTop: 6 }}
          onPress={() => runAI('Questions du jour', () => dailyFresh(true), "L'IA prépare tes nouvelles questions…").then((n) => { if (n === 0) toast("Pas de chapitre en cours avec un cours à interroger.", 'info'); }).catch((e) => toast(e.message, 'bad'))} />}
      </Card>
    </View>
  );
  if (sec === 'rappels') return (
    <View>
      <Card>
        <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
          <View style={{ flex: 1 }}><Txt bold>Notifications</Txt><Txt muted>Un rappel par jour à l'heure choisie, et ce que tu coches plus bas.</Txt></View>
          <Switch value={!!st.notifOn} onValueChange={(v) => toggle(v).then(startWatch)} trackColor={{ true: C.pri }} />
        </Row>
        <Label>Heure du rappel</Label>
        <Row style={{ flexWrap: 'nowrap' }}>
          <Input style={{ flex: 1 }} value={time} onChangeText={(t) => { setTime(t); setErr(''); }} placeholder="18:00" keyboardType="numbers-and-punctuation" />
          <Btn small label="OK" onPress={saveTime} />
        </Row>
        <Err>{err}</Err>
        <Label>Combien au maximum par jour</Label>
        <Row>{[['peu', 'Peu (2)'], ['normal', 'Normal (4)'], ['max', 'Beaucoup (6)']].map(([k, l]) => <Btn key={k} small kind={(st.notifMax || 'normal') === k ? 'pri' : 'sec'} label={l} onPress={() => { set('notifMax', k); reschedule(S); }} />)}</Row>
        <Txt muted style={{ marginTop: 8 }}>Jamais la nuit, et au moins 50 minutes entre deux rappels. Les notes, les nouveaux devoirs et les cours annulés arrivent en plus.</Txt>
      </Card>
      <Card style={st.notifOn ? null : { opacity: 0.5 }}>
        <H2>Me prévenir pour</H2>
        {CATS.map(([k, l, d]) => (
          <Row key={k} style={{ justifyContent: 'space-between', flexWrap: 'nowrap', paddingVertical: 7 }}>
            <View style={{ flex: 1 }}><Txt bold>{l}</Txt><Txt muted style={{ fontSize: 13 }}>{d}</Txt></View>
            <Switch value={catOn(S, k)} onValueChange={(v) => { st.nt = { ...(st.nt || {}), [k]: v }; commit(); reschedule(S); }} trackColor={{ true: C.pri }} />
          </Row>
        ))}
        <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap', paddingVertical: 7 }}>
          <View style={{ flex: 1 }}><Txt bold>Série en danger</Txt><Txt muted style={{ fontSize: 13 }}>À 21 h 30, si l'objectif du jour n'est pas atteint</Txt></View>
          <Switch value={st.lateOn !== false} onValueChange={(v) => { st.lateOn = v; commit(); reschedule(S); }} trackColor={{ true: C.pri }} />
        </Row>
      </Card>
      <Card>
        <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
          <View style={{ flex: 1 }}><Txt bold>Cacher la note</Txt><Txt muted style={{ fontSize: 13 }}>La note n'apparaît pas dans la notification : tu la découvres en touchant la carte.</Txt></View>
          <Switch value={st.hideNote !== false} onValueChange={(v) => set('hideNote', v)} trackColor={{ true: C.pri }} />
        </Row>
        <Label>Pronote quand l'appli est fermée</Label>
        <Txt muted>{!S.pronote && !S.sko ? 'Connecte Pronote ou l\'ENT dans Réglages, École pour être prévenu des notes et des devoirs.' : canWatch ? 'Active : l\'appli vérifie en arrière-plan entre 7 h et 22 h. Android choisit le moment, donc une note peut mettre d\'une demi-heure à quelques heures à arriver.' : 'Pas encore possible avec la version installée : il faut une nouvelle APK. En attendant, l\'appli vérifie à chaque ouverture.'}</Txt>
        <Row style={{ marginTop: 12 }}>
          <Btn kind="sec" small label="Tester (dans 5 s)" onPress={async () => { if (await askPermission()) { await testNotification(); toast('Notification dans 5 secondes…', 'info'); } }} />
          {(!!S.pronote || !!S.sko) && <Btn kind="sec" small label="Vérifier maintenant" onPress={() => runAI('Vérification', () => check(true), 'Notes, devoirs et emploi du temps…').then((e) => { if (!e || !e.length) toast('Rien de nouveau.', 'info'); })} />}
        </Row>
      </Card>
    </View>
  );
  if (sec === 'ia') return (
    <View>
      <Card>
        <Txt muted>L'IA lit tes photos et crée les questions. Elle a besoin d'internet et d'au moins une clé : Gemini (gratuite) ou une clé payante ChatGPT, Claude, Mistral ou OpenRouter. Tes clés restent sur ton téléphone : elles ne sont jamais partagées.</Txt>
        <AIKeys />
      </Card>

      <Card><QualitySettings /></Card>
    </View>
  );
  return (
    <View>
      <Card>
        <Txt muted>Garde une copie de tes chapitres et de ta progression (Drive, Discord, e-mail…). Utile si tu changes de téléphone ou réinstalles l'appli.{st.lastBackup ? ` Dernière sauvegarde : ${fmtDate(st.lastBackup.slice(0, 10))}.` : ''}</Txt>
        <Row style={{ marginTop: 10 }}>
          <Btn small label="💾 Sauvegarder" onPress={exportBackup} />
          <Btn small kind="sec" label="♻️ Restaurer" onPress={importBackup} />
        </Row>
      </Card>

      <Card>
        <Txt muted>Les mises à jour s'installent toutes seules au démarrage (il faut parfois ouvrir l'appli deux fois).</Txt>
        <Row style={{ marginTop: 10 }}>
          <Btn kind="sec" small label="Rechercher une mise à jour" onPress={checkUpdate} />
          <Btn kind="sec" small label={`🆕 Nouveautés (v${LATEST})`} onPress={() => go({ name: 'news', back: 'settings' })} />
        </Row>
        <Txt muted style={{ marginTop: 12 }}>📴 Tout marche sans internet, sauf l'IA (création, nouvelles questions, explications, corrections) et Pronote.</Txt>
        <Btn kind="ghost" small label="Charger les 2 chapitres d'exemple" style={{ marginTop: 10, alignSelf: 'flex-start' }} onPress={loadExamples} />
      </Card>
    </View>
  );
}

/* ---------- ⏳ Générations en cours ---------- */
const el = (t) => { const s = Math.max(0, Math.round((Date.now() - t) / 1000)); return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')}`; };
export function JobBanner({ chId }) {
  const { C } = useApp();
  const list = chId ? activeJobs().filter((j) => j.chId === chId) : activeJobs();
  const [, tick] = useState(0);
  React.useEffect(() => { if (!list.length) return; const t = setInterval(() => tick((x) => x + 1), 1000); return () => clearInterval(t); }, [list.length]);
  if (!list.length) return null;
  return (
    <View>
      {list.map((j) => {
        const ch = S.chs[j.chId];
        // avancement : parties finies + estimation de la partie en cours (~90 s par partie)
        const nChunks = (j.chunks && j.chunks.length) || 1;
        const cur = j.status === 'running' && j.since ? Math.min(0.95, (Date.now() - j.since) / 90000) : 0;
        const pct = Math.round(((j.done + cur) / nChunks) * 100);
        const wait = j.status === 'wait', err = j.status === 'error', prep = j.status === 'prep';
        const secs = wait ? Math.max(0, Math.round(((j.next || 0) - Date.now()) / 1000)) : 0;
        return (
          <View key={j.id} style={{ backgroundColor: err ? C.badSoft : C.priSoft, borderRadius: rad(16), padding: 12, marginBottom: 12 }}>
            <Row style={{ flexWrap: 'nowrap' }}>
              <Text style={{ fontSize: 20 }}>{err ? '⚠️' : wait ? '📡' : '⏳'}</Text>
              <View style={{ flex: 1 }}>
                <Text style={{ color: C.ink, fontWeight: '800' }}>{KIND_LABEL[j.kind]}{!chId && ch ? ` · ${ch.titre}` : ''}</Text>
                <Text style={{ color: C.muted, fontSize: 12 }}>
                  {err ? j.err : wait ? `${j.err || 'Connexion perdue'} · nouvel essai ${secs > 60 ? `dans ${Math.round(secs / 60)} min` : `dans ${secs} s`}` : prep ? (j.stage || 'Préparation des photos…') : `${j.chunks.length > 1 ? `Partie ${Math.min(j.done + 1, j.chunks.length)} sur ${j.chunks.length}` : "L'IA écrit"}${j.since && j.status === 'running' ? ` · ${el(j.since)}` : j.status === 'queued' ? ' · en file d\'attente' : ''} · tu peux faire autre chose`}
                </Text>
              </View>
            </Row>
            {!err && !prep && <View style={{ marginTop: 6, flexDirection: 'row', alignItems: 'center', gap: 8 }}><View style={{ flex: 1 }}><Progress value={pct} /></View><Text style={{ color: C.muted, fontSize: 12, fontWeight: '800' }}>{pct} %</Text></View>}
            {!err && !wait && j.since && j.status === 'running' && Date.now() - j.since > 45000 && <Text style={{ color: C.muted, fontSize: 11, marginTop: 6 }}>C'est normal : l'IA écrit beaucoup de fiches et de questions (souvent 1 à 3 min par partie).</Text>}
            {!err && !wait && j.status === 'running' && <Row style={{ marginTop: 6 }}><Btn small kind="ghost" label="Annuler" onPress={() => ask('Annuler ?', j.done ? 'Ce qui est déjà créé est gardé.' : 'La génération sera abandonnée.', [{ text: 'Non', style: 'cancel' }, { text: 'Annuler la génération', style: 'destructive', onPress: () => cancelJob(j.id) }])} /></Row>}
            {(wait || err) && (
              <Row style={{ marginTop: 8 }}>
                <Btn small label="🔄 Réessayer" onPress={() => retryJob(j.id)} />
                <Btn small kind="ghost" label="Annuler" onPress={() => ask('Annuler ?', j.done ? 'Ce qui est déjà créé est gardé.' : 'La génération sera abandonnée.', [{ text: 'Non', style: 'cancel' }, { text: 'Annuler la génération', style: 'destructive', onPress: () => cancelJob(j.id) }])} />
              </Row>
            )}
          </View>
        );
      })}
    </View>
  );
}

/* ---------- Clés IA (plusieurs fournisseurs, avec relais automatique) ---------- */
function AIKeys() {
  const { C } = useApp();
  const [, setT] = useState(0);
  const [p, setP] = useState('gemini');
  const [k, setK] = useState('');
  const [model, setModel] = useState('');
  const [show, setShow] = useState(false);
  const [edit, setEdit] = useState(-1); // modifier le modèle d'une clé
  const [editModel, setEditModel] = useState('');
  const list = keyList();
  const prov = PROVIDERS[p];
  const save = (l) => { S.settings.keys = l; syncKeys(); commit(); setT((x) => x + 1); };
  const add = () => {
    const v = k.trim();
    if (!v) return;
    if (list.some((x) => x.key === v)) return toast('Cette clé est déjà enregistrée', 'info');
    if (p === 'gemini' && !/^AIza/.test(v)) toast('Une clé Gemini commence normalement par « AIza »', 'info');
    save([...list, { p, key: v, model: model.trim() }]); setK(''); setModel(''); toast(`🔑 Clé ${prov.name.split(' ')[0]} ajoutée`);
  };
  const del = (i) => save(list.filter((_, j) => j !== i));
  const first = (i) => { const l = [...list]; const [x] = l.splice(i, 1); save([x, ...l]); toast('Cette clé sera utilisée en premier'); };
  const hide = (v) => v.slice(0, 6) + '…' + v.slice(-4);
  return (
    <View>
      <Label>Mes clés IA {list.length ? `(${list.length})` : ''}</Label>
      {list.length > 1 && <Txt muted style={{ fontSize: 12, marginBottom: 6 }}>La 1re est utilisée d'abord. Si elle atteint sa limite, n'a plus de crédit ou ne marche plus, l'appli passe toute seule à la suivante.</Txt>}
      {!list.length && <Txt muted style={{ fontSize: 12, marginBottom: 6 }}>Aucune clé pour l'instant : ajoute-en une ci-dessous.</Txt>}
      {list.map((x, i) => {
        const pr = providerOf(x);
        return (
          <View key={x.key} style={{ paddingVertical: 8, borderTopWidth: 1, borderColor: C.line }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Text style={{ fontSize: 18 }}>{pr.icon}</Text>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ color: C.ink, fontWeight: '700' }} numberOfLines={1}>{i + 1}. {pr.name}</Text>
                <Text style={{ color: C.muted, fontSize: 12 }} numberOfLines={1}>{hide(x.key)} · {x.model || pr.model}</Text>
              </View>
              {i > 0 && <Pressable hitSlop={8} onPress={() => first(i)}><Text style={{ color: C.pri, fontSize: 12, fontWeight: '700' }}>⬆️ 1re</Text></Pressable>}
              <Pressable hitSlop={8} onPress={() => { setEdit(edit === i ? -1 : i); setEditModel(x.model || pr.model); }}><Text style={{ fontSize: 15 }}>⚙️</Text></Pressable>
              <Pressable hitSlop={10} onPress={() => ask('Retirer cette clé ?', `${pr.name} · ${hide(x.key)}`, [{ text: 'Annuler', style: 'cancel' }, { text: 'Retirer', style: 'destructive', onPress: () => del(i) }])}><Text style={{ color: C.muted, fontSize: 16 }}>✕</Text></Pressable>
            </View>
            {edit === i && <View style={{ marginTop: 6 }}>
              <Txt muted style={{ fontSize: 12 }}>Modèle (change-le seulement si l'IA dit « modèle introuvable »)</Txt>
              <Row style={{ flexWrap: 'nowrap' }}>
                <Input style={{ flex: 1, minWidth: 0 }} value={editModel} onChangeText={setEditModel} autoCapitalize="none" autoCorrect={false} />
                <Btn small label="OK" onPress={() => { const l = [...list]; l[i] = { ...x, model: editModel.trim() === pr.model ? '' : editModel.trim() }; save(l); setEdit(-1); toast('Modèle enregistré ✅'); }} />
              </Row>
            </View>}
          </View>
        );
      })}

      <Label>Ajouter une clé</Label>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {Object.entries(PROVIDERS).map(([id, x]) => (
          <Pressable key={id} onPress={() => setP(id)} style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: rad(999), borderWidth: 1.5, borderColor: p === id ? C.pri : C.line, backgroundColor: p === id ? C.priSoft : 'transparent' }}>
            <Text style={{ color: C.ink, fontWeight: p === id ? '800' : '600', fontSize: 13 }}>{x.icon} {x.name.split(' (')[0]}</Text>
          </Pressable>
        ))}
      </View>
      <Txt muted style={{ fontSize: 12, marginTop: 6 }}>{prov.free ? '🆓 Gratuite (avec une limite par jour).' : '💳 Payante : chaque génération est facturée sur ton compte (quelques centimes). Il faut ajouter du crédit sur le site.'}</Txt>
      <Btn kind="sec" small label={`Obtenir une clé (${prov.url.split('/')[2]})`} style={{ marginTop: 8, alignSelf: 'flex-start' }} onPress={() => Linking.openURL(prov.url)} />
      <Row style={{ flexWrap: 'nowrap', marginTop: 8 }}>
        <Input style={{ flex: 1, minWidth: 0 }} value={k} onChangeText={setK} secureTextEntry={!show} autoCapitalize="none" autoCorrect={false} placeholder={`Coller la clé ${prov.hint}`} onSubmitEditing={add} />
        <Btn small kind="ghost" label={show ? '🙈' : '👁️'} onPress={() => setShow(!show)} />
      </Row>
      <Input style={{ marginTop: 6 }} value={model} onChangeText={setModel} autoCapitalize="none" autoCorrect={false} placeholder={`Modèle (par défaut : ${prov.model})`} />
      <Btn small label="＋ Ajouter cette clé" style={{ marginTop: 8, alignSelf: 'flex-start' }} disabled={!k.trim()} onPress={add} />
    </View>
  );
}
