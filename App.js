// Mes révisions : structure de l'appli (en-tête, onglets du bas, fenêtres).
import { rad, T9, look, loadPixelFont } from './src/look';
import React, { useEffect, useState } from 'react';
import { View, Text, Image, ScrollView, Pressable, Modal, BackHandler, AppState, ActivityIndicator, Platform, StatusBar as RNStatusBar, useColorScheme, KeyboardAvoidingView, RefreshControl } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { FadeIn, Ctx, makeTheme, Btn, Chip, ToastHost, pull, isWeb, useKeyboard, KScroll } from './src/ui';
import { S, load, commit, persistNow, setRefresher } from './src/store';
import { settleStreak } from './src/streak';
import { reschedule } from './src/notifs';
import { checkClipboard } from './src/share';
import { Edt, Notes } from './src/school';
import { check, tip, startWatch } from './src/veille';
import { onOpenNotif } from './src/notifs';
import { BubbleHost, Bell, Boite } from './src/bulles';
import { Guide } from './src/guide';
import { screenMusic } from './src/musique';
import { Hop, buzz } from './src/juice';
import { Home, Cours, Session, sessionTitle, Chapter, Settings, RUB } from './src/screens';
import { Quetes, SegBar } from './src/quetes';
import { Perso } from './src/perso';
import { Px, Motif } from './src/avatar';
import { chestReady, weekChestReady } from './src/streak';
import { Train, Tool, TOOL_TITLES } from './src/tools';
import './src/progress';
import { Progres } from './src/progres-screen';
import { Search } from './src/search';
import { Devoirs, todoCount } from './src/devoirs';
import { DefiPlay } from './src/defi';
import { PhotosScreen } from './src/photos';
import { News } from './src/changelog';
import { dailyFresh } from './src/daily';
import { resumeJobs, retryWaiting } from './src/jobs';
import { syncClass } from './src/classe';

// Cinq onglets. « Cours » et « École » regroupent plusieurs écrans.
const NAV = [['home', 'home', 'Accueil'], ['cours', 'book', 'Cours'], ['quetes', 'flag', 'Quêtes'], ['ecole', 'cal', isWeb ? 'Devoirs' : 'École'], ['perso', 'me', 'Perso']];
const SUBS = { cours: [['cours', 'Mes cours'], ['train', "S'entraîner"]], ecole: isWeb ? [['devoirs', 'Devoirs']] : [['edt', 'Emploi du temps'], ['devoirs', 'Devoirs'], ['notes', 'Notes']] };
const tabOf = (n) => (['edt', 'devoirs', 'notes'].includes(n) ? 'ecole' : n === 'train' ? 'cours' : n);
const TOP = ['home', 'cours', 'train', 'quetes', 'edt', 'devoirs', 'notes', 'perso'];
const addDaysStr = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

export default function App() {
  const scheme = useColorScheme();
  const [ready, setReady] = useState(false);
  const [pulling, setPulling] = useState(false);
  const kb = useKeyboard(); // hauteur du clavier : l'écran se réduit pour que le texte reste visible
  const themePref = S.settings.theme || 'auto';
  const C = makeTheme(themePref === 'dark' || (themePref !== 'light' && scheme === 'dark'), S.settings.accent, S.settings, S.profil.av);
  look.px = !!C.px;
  const topPad = Platform.OS === 'android' ? (RNStatusBar.currentHeight || 24) : isWeb ? 8 : 50;
  const [, setTick] = useState(0);
  const [view, setView] = useState({ name: 'home' });
  const [modal, setModal] = useState(null);
  const [busy, setBusy] = useState(null);

  const go = (v) => setView(v);
  useEffect(() => {
    let off = null;
    setRefresher(() => setTick((t) => t + 1));
    (async () => {
      await Promise.all([load(), loadPixelFont()]);
      try { settleStreak(); } catch (e) {}
      setReady(true);
      reschedule(S);
      check(true).finally(() => tip()); startWatch(); off = onOpenNotif((to) => go({ back: 'home', ...to })); // toucher une notification ouvre le bon écran
      if (!isWeb) setTimeout(() => checkClipboard(go), 800);
      setTimeout(() => { dailyFresh().catch(() => {}); }, 2500);
      resumeJobs(); // les générations interrompues reprennent
      setTimeout(() => syncClass({ quiet: false }), 4000); // cours de la classe
    })();
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') { try { settleStreak(); } catch (e) {} if (!isWeb) checkClipboard(go); dailyFresh().catch(() => {}); retryWaiting(); syncClass({ quiet: false }); check().finally(() => tip()); }
      else { persistNow(); reschedule(S); }
    });
    return () => { sub.remove(); if (off) off(); };
  }, []);

  const back = () => { const b = view.back; setView(b && typeof b === 'object' ? b : { name: b || 'home' }); };
  useEffect(() => {
    const h = BackHandler.addEventListener('hardwareBackPress', () => {
      if (busy) return true;
      if (modal) { setModal(null); return true; }
      if (view.name !== 'home') { back(); return true; }
      return false;
    });
    return () => h.remove();
  }, [view, modal, busy]);

  useEffect(() => { if (ready) screenMusic(view.name); }, [view.name, ready]);

  const runAI = async (title, fn, sub) => {
    setBusy({ title, sub });
    try { return await fn(); } finally { setBusy(null); }
  };
  const ctx = { C, S, commit, go, back, matOf: (ch) => S.profil.matieres.find((m) => m.id === ch.matiereId) || { nom: '?', couleur: '#888' }, setModal, runAI, view };

  if (!ready) return <View style={{ flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={C.pri} size="large" /></View>;

  let v = view;
  if ((v.name === 'ch' || v.name === 'guide') && !S.chs[v.id]) v = { name: 'home' };
  let title = null, screen = null;
  if (v.name === 'home') screen = <Home />;
  if (v.name === 'cours') { title = 'Cours'; screen = <Cours />; }
  if (v.name === 'quetes') { title = 'Quêtes'; screen = <Quetes seg={v.seg} setSeg={(seg) => setView({ ...v, seg })} />; }
  if (v.name === 'perso') { title = 'Perso'; screen = <Perso slot={v.slot} />; }
  if (v.name === 'edt') { title = 'École'; screen = <Edt />; }
  if (v.name === 'notes') { title = 'École'; screen = <Notes />; }
  if (v.name === 'devoirs') { title = isWeb ? 'Devoirs' : 'École'; screen = <Devoirs />; }
  if (v.name === 'defi') { title = '⚔️ Défi'; screen = <DefiPlay id={v.id} />; }
  if (v.name === 'train') { title = 'Cours'; screen = <Train />; }
  if (v.name === 'session') { title = v.mode === 'chapitre' && S.chs[v.chId] ? '🎯 ' + S.chs[v.chId].titre : sessionTitle(v.mode); screen = <Session mode={v.mode} mats={v.mats} chId={v.chId} />; }
  if (v.name === 'tool') { title = TOOL_TITLES[v.tool] || 'Outil'; screen = <Tool tool={v.tool} mats={v.mats} />; }
  if (v.name === 'ch') { title = S.chs[v.id].titre; screen = <Chapter id={v.id} tab={v.tab} setTab={(t) => setView({ ...v, tab: t })} />; }
  if (v.name === 'photos' && S.chs[v.id]) { title = '🖼️ ' + S.chs[v.id].titre; screen = <PhotosScreen id={v.id} />; }
  if (v.name === 'guide' && S.chs[v.id]) { title = S.chs[v.id].titre; screen = <Guide id={v.id} />; }
  if (v.name === 'boite') { title = 'Notifications'; screen = <Boite />; }
  if (v.name === 'news') { title = '🆕 Nouveautés'; screen = <News />; }
  if (v.name === 'settings') { title = (RUB.find((x) => x[0] === v.sec) || [0, 'Réglages'])[1]; screen = <Settings sec={v.sec} back={v.back} />; }
  if (v.name === 'progres') { title = 'Mes progrès'; screen = <Progres />; }
  if (v.name === 'search') { title = 'Rechercher'; screen = <Search />; }
  const isTop = TOP.includes(v.name);

  return (
    <Ctx.Provider value={ctx}>
      <StatusBar style={C.dark ? 'light' : 'dark'} />
      <View style={{ flex: 1, backgroundColor: C.bg, alignItems: 'center' }}>
      <View style={{ flex: 1, width: '100%', maxWidth: isWeb ? 640 : undefined, backgroundColor: C.bg, paddingTop: topPad, paddingBottom: kb }}>
        <Motif k={C.motif} col={C.bgdot} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 10 }}>
          {!isTop && <Pressable onPress={back} hitSlop={10} style={{ width: 40, height: 40, borderRadius: rad(14), backgroundColor: C.card, alignItems: 'center', justifyContent: 'center', borderWidth: C.px ? 2 : 1, borderBottomWidth: C.px ? 4 : 1, borderColor: C.px ? C.edge : C.line }}><Text style={{ fontSize: 20, color: C.ink, fontWeight: '800' }}>‹</Text></Pressable>}
          {title === null ? (
            <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <LogoMark C={C} />
              <Text style={{ fontSize: 24, fontWeight: '800', letterSpacing: -1, color: C.ink, ...(C.px ? T9() : {}) }}>révisio</Text>
            </View>
          ) : <Text numberOfLines={1} style={{ flex: 1, fontSize: isTop ? 26 : 20, ...T9(), letterSpacing: -0.6, color: C.ink }}>{title}</Text>}
          {v.name === 'home' && <Bell style={{ width: 40, height: 40, borderRadius: rad(14), backgroundColor: C.card, alignItems: 'center', justifyContent: 'center', borderWidth: C.px ? 2 : 1, borderBottomWidth: C.px ? 4 : 1, borderColor: C.px ? C.edge : C.line }} />}
          {isTop && <Pressable onPress={() => go({ name: 'search', back: v.name })} hitSlop={10} style={{ width: 40, height: 40, borderRadius: rad(14), backgroundColor: C.card, alignItems: 'center', justifyContent: 'center', borderWidth: C.px ? 2 : 1, borderBottomWidth: C.px ? 4 : 1, borderColor: C.px ? C.edge : C.line }}><Text style={{ fontSize: 17 }}>🔍</Text></Pressable>}
          {isTop && <Pressable onPress={() => go({ name: 'settings', back: v.name })} hitSlop={10} style={{ width: 40, height: 40, borderRadius: rad(14), backgroundColor: C.card, alignItems: 'center', justifyContent: 'center', borderWidth: C.px ? 2 : 1, borderBottomWidth: C.px ? 4 : 1, borderColor: C.px ? C.edge : C.line }}><Text style={{ fontSize: 18 }}>⚙️</Text></Pressable>}
        </View>
        <KScroll kb={modal ? 0 : kb} key={v.name + (v.id || '') + (v.tool || '') + (v.mode || '') + (v.sec || '') + (v.seg || '')} contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 4, paddingBottom: 40 }}
          refreshControl={(v.name === 'edt' || v.name === 'notes' || v.name === 'devoirs') ? <RefreshControl refreshing={pulling} colors={[C.pri]} tintColor={C.pri}
            onRefresh={async () => { if (!pull.fn) return; setPulling(true); try { await pull.fn(); } finally { setPulling(false); } }} /> : undefined}>
          {SUBS[tabOf(v.name)] && SUBS[tabOf(v.name)].length > 1 && <SegBar options={SUBS[tabOf(v.name)]} value={v.name} onChange={(k) => { S.settings['sub_' + tabOf(k)] = k; go({ name: k }); }} />}
          <Guard key={v.name + (v.id || '') + (v.tool || '') + (v.sec || '')} C={C} onHome={() => setView({ name: 'home' })}><FadeIn from={14}>{screen}</FadeIn></Guard>
        </KScroll>
        {isTop && !kb && (
          <View style={{ paddingHorizontal: 12, paddingTop: 2, paddingBottom: Platform.OS === 'android' ? 24 : isWeb ? 10 : 22, backgroundColor: C.motif ? 'transparent' : C.bg }}>
            <View style={{ flexDirection: 'row', backgroundColor: C.card, borderRadius: rad(20), padding: 4, borderWidth: C.px ? 2 : 1, borderBottomWidth: C.px ? 5 : 1, borderColor: C.px ? C.edge : C.line,
              shadowColor: '#000', shadowOpacity: C.dark ? 0.35 : 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 8 }}>
              {NAV.map(([k, icon, label]) => {
                const on = tabOf(v.name) === k;
                const badge = k === 'ecole' ? todoCount(addDaysStr(1)) : k === 'quetes' && (chestReady() || weekChestReady()) ? '!' : 0;
                const dest = k === 'ecole' ? S.settings.sub_ecole || (isWeb ? 'devoirs' : 'edt') : k === 'cours' ? S.settings.sub_cours || 'cours' : k;
                return (
                  <Pressable key={k} onPress={() => { if (!on) buzz(6); go({ name: dest }); }}
                    style={({ pressed }) => ({ flex: 1, alignItems: 'center', paddingVertical: 4, borderRadius: rad(16), backgroundColor: on ? C.priSoft : 'transparent', transform: [{ scale: pressed ? 0.92 : 1 }] })}>
                    <Hop on={on}><Px name={icon} size={24} tint={on ? C.priInk : C.muted} style={{ marginTop: 3, marginBottom: 3 }} /></Hop>
                    <Text numberOfLines={1} style={{ fontSize: 11.5, color: on ? C.priInk : C.muted, fontWeight: on ? '800' : '600' }}>{label}</Text>
                    {!!badge && <View style={{ position: 'absolute', top: 1, right: '22%', minWidth: 16, height: 16, borderRadius: rad(8), backgroundColor: C.bad, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 }}>
                      <Text style={{ color: '#fff', fontSize: 10, ...T9() }}>{badge}</Text>
                    </View>}
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}
        <BubbleHost hold={!!modal || !!busy || !!kb || ['session', 'tool', 'defi', 'guide'].includes(v.name)} bottom={isTop ? (Platform.OS === 'android' ? 104 : 92) : 24} />
      </View>
      </View>
      <Modal visible={!!modal} transparent animationType="slide" onRequestClose={() => setModal(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end', paddingBottom: kb }}>
          <View style={{ backgroundColor: C.card, borderTopLeftRadius: rad(26), borderTopRightRadius: rad(26), maxHeight: kb ? '96%' : '92%', width: '100%', maxWidth: isWeb ? 640 : undefined, alignSelf: 'center' }}>
            <View style={{ alignSelf: 'center', width: 44, height: 5, borderRadius: rad(3), backgroundColor: C.line, marginTop: 10 }} />
            <KScroll kb={modal ? kb : 0} contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
              {modal || null}
            </KScroll>
          </View>
        </View>
      </Modal>
      <Modal visible={!!busy} transparent animationType="fade">
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          {busy && <Busy title={busy.title} sub={busy.sub} C={C} />}
        </View>
      </Modal>
      <ToastHost C={C} top={topPad} />
    </Ctx.Provider>
  );
}

function Busy({ title, sub, C }) {
  const [s, setS] = useState(0);
  useEffect(() => { const t0 = Date.now(); const iv = setInterval(() => setS(Math.round((Date.now() - t0) / 1000)), 1000); return () => clearInterval(iv); }, []);
  return (
    <View style={{ backgroundColor: C.card, borderRadius: rad(24), padding: 26, alignItems: 'center', width: '100%', maxWidth: 400 }}>
      <Text style={{ fontSize: 34, marginBottom: 6 }}>🤖</Text>
      <Text style={{ fontSize: 19, ...T9(), color: C.ink, marginBottom: 14, textAlign: 'center' }}>{title}</Text>
      <ActivityIndicator size="large" color={C.pri} />
      <Text style={{ color: C.muted, marginTop: 14, textAlign: 'center' }}>{sub || "L'IA lit tes cours… Ça peut prendre 1 à 2 minutes. Garde l'appli ouverte."} {s} s</Text>
    </View>
  );
}

// Filet de sécurité : si un écran plante, on affiche l'erreur au lieu d'un écran blanc
class Guard extends React.Component {
  constructor(p) { super(p); this.state = { err: null }; }
  static getDerivedStateFromError(err) { return { err }; }
  render() {
    const { C, onHome } = this.props;
    if (!this.state.err) return this.props.children;
    return (
      <View style={{ backgroundColor: C.card, borderRadius: rad(20), padding: 20, marginTop: 10 }}>
        <Text style={{ fontSize: 40 }}>🐛</Text>
        <Text style={{ color: C.ink, fontSize: 20, ...T9(), marginTop: 6 }}>Oups, cet écran a planté</Text>
        <Text style={{ color: C.muted, marginTop: 8 }}>Fais une capture et envoie-la à Claude pour qu'il corrige :</Text>
        <Text style={{ color: C.bad, marginTop: 8, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', fontSize: 12 }}>{String(this.state.err && (this.state.err.stack || this.state.err.message || this.state.err)).slice(0, 600)}</Text>
        <Pressable onPress={onHome} style={{ backgroundColor: C.pri, borderRadius: rad(14), padding: 13, alignItems: 'center', marginTop: 16 }}>
          <Text style={{ color: '#fff', fontWeight: '800' }}>Retour à l'accueil</Text>
        </Pressable>
      </View>
    );
  }
}

// Logo dessiné (pas d'image à charger : il s'affiche toujours)
function LogoMark({ C }) {
  return (
    <View style={{ width: 30, height: 32 }}>
      <View style={{ position: 'absolute', right: 0, top: 0, width: 20, height: 26, borderRadius: rad(6), backgroundColor: '#C7D2FE' }} />
      <View style={{ position: 'absolute', left: 0, bottom: 0, width: 21, height: 26, borderRadius: rad(6), backgroundColor: '#4F46E5', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: C.bg }}>
        <Text style={{ color: '#fff', fontSize: 14, ...T9(), marginTop: -1 }}>✓</Text>
      </View>
    </View>
  );
}
