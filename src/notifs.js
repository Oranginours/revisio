// Notifications locales : programmées sur le téléphone, elles marchent sans internet.
import { Platform, AppState } from 'react-native';
import * as Notifications from 'expo-notifications';
import { today, addDays } from './logic';
import { planDay } from './plan-notifs';
import { wakeCfg, wakePlan } from './alarm';
import { returnPlan } from './bus';

export const inside = { show: null }; // branché par veille.js
if (Platform.OS !== 'web') Notifications.setNotificationHandler({
  handleNotification: async (n) => {
    // Appli ouverte : le rappel devient une bulle dans l'appli plutôt qu'une bannière
    const c = n.request.content, d = c.data || {};
    const inApp = d.daily && !d.wake && inside.show && AppState.currentState === 'active' && inside.show(c.title, c.body, d);
    return { shouldShowAlert: !inApp, shouldShowBanner: !inApp, shouldShowList: !inApp, shouldPlaySound: !inApp, shouldSetBadge: false };
  },
});

const CHANNEL = 'rappels', NEWS = 'nouveautes';

export async function askPermission() {
  if (Platform.OS === 'web') return false;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Rappels de révision', importance: Notifications.AndroidImportance.HIGH,
    });
  }
  const cur = await Notifications.getPermissionsAsync();
  if (cur.status === 'granted') return true;
  const r = await Notifications.requestPermissionsAsync();
  return r.status === 'granted';
}

// Reprogramme les rappels des 7 prochains jours (à l'ouverture, en quittant l'appli, après une session…).
// Les appels se suivent sans se chevaucher : deux programmations en même temps créeraient des doublons.
let running = null, again = false;
export function reschedule(S) {
  if (Platform.OS === 'web') return Promise.resolve();
  if (running) { again = true; return running; }
  running = (async () => { do { again = false; await program(S); } while (again); })().finally(() => { running = null; });
  return running;
}
// Infos sur les coffres, branchées par veille.js (évite une dépendance circulaire)
export const planInfo = { get: () => ({}) };
async function program(S) {
  try {
    const all = await Notifications.getAllScheduledNotificationsAsync();
    for (const n of all) { if (n.content && n.content.data && n.content.data.daily) await Notifications.cancelScheduledNotificationAsync(n.identifier); }
    const perm = await Notifications.getPermissionsAsync();
    if (perm.status !== 'granted') return;
    await channels();
    await scheduleWake(S);
    if (!(S.settings || {}).notifOn) return;
    const x = { ...planInfo.get(), tpl: (d) => pickTemplate(S, d) };
    for (let d = 0; d < 7; d++) {
      for (const c of planDay(S, d, x)) {
        await Notifications.scheduleNotificationAsync({
          identifier: c.id, content: { title: c.title, body: c.body, data: { daily: true, cat: c.cat, to: c.to } },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: c.date, channelId: CHANNEL },
        });
      }
    }
  } catch (e) {
    // Les rappels ne doivent jamais bloquer l'appli.
  }
}
async function channels() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Rappels de révision', importance: Notifications.AndroidImportance.HIGH });
  await Notifications.setNotificationChannelAsync(NEWS, { name: 'Notes, devoirs et cours', importance: Notifications.AndroidImportance.HIGH });
}
// Notification immédiate (nouvelle note, devoir, cours annulé)
export async function pushNow(title, body, to) {
  if (Platform.OS === 'web') return false;
  try {
    if ((await Notifications.getPermissionsAsync()).status !== 'granted') return false;
    await channels();
    await Notifications.scheduleNotificationAsync({ content: { title, body, data: { news: true, to } }, trigger: Platform.OS === 'android' ? { channelId: NEWS } : null });
    return true;
  } catch (e) { return false; }
}
export async function granted() {
  if (Platform.OS === 'web') return true;
  try { return (await Notifications.getPermissionsAsync()).status === 'granted'; } catch (e) { return true; }
}
// Toucher une notification ouvre le bon écran (appli ouverte ou fermée)
export function onOpenNotif(fn) {
  if (Platform.OS === 'web') return () => {};
  const use = (r) => {
    const to = r && r.notification && r.notification.request.content.data && r.notification.request.content.data.to;
    try { Notifications.clearLastNotificationResponse(); } catch (e) {}
    if (to && to.name) fn(to);
  };
  try { const r = Notifications.getLastNotificationResponse(); if (r) use(r); } catch (e) {}
  const sub = Notifications.addNotificationResponseReceivedListener(use);
  return () => sub.remove();
}

// Messages variés : un même rappel répété tous les jours finit par ne plus être lu.
function pickTemplate(S, d) {
  const P = S.profil || {}, t = today();
  const st = (P.streak || 0) + (d > 0 && P.lastDay === t ? d : 0); // série si l'élève continue d'ici là
  const best = P.bestStreak || 0;
  const pl = (n, w) => `${n} ${w}${n > 1 ? 's' : ''}`;
  const list = [];
  if (st > 0) {
    list.push([`🔥 ${pl(st, 'jour')} de suite`, 'Ta série t\'attend : quelques questions suffisent pour la prolonger.']);
    list.push(['⏱️ Une minute pour ta série', `Fais « Juste 5 questions » et ta série passe à ${st + 1} jours.`]);
    const ms = [3, 7, 10, 14, 21, 30, 50, 75, 100, 150, 200, 365].find((m) => m > st);
    if (ms && ms - st <= 3) list.push([`🏅 Plus que ${pl(ms - st, 'jour')} avant le palier des ${ms} jours`, 'Le palier rapporte des gemmes. Continue aujourd\'hui !']);
    if (best > st && best - st <= 5) list.push([`🏆 Ton record : ${pl(best, 'jour')}`, `Encore ${pl(best - st + 1, 'jour')} pour le battre.`]);
  } else {
    list.push(['🌱 On repart ?', 'Une mini-session de 5 questions suffit pour lancer une nouvelle série.']);
    list.push(['📚 C\'est l\'heure de réviser', 'Ta session du jour t\'attend. Quelques minutes suffisent.']);
  }
  list.push(['🎁 Ton coffre du jour t\'attend', 'Termine les 3 quêtes du jour pour l\'ouvrir : gemmes, gel de série ou double XP.']);
  list.push(['🧠 Le bon moment pour réviser', 'Revoir un peu chaque jour fait mieux retenir que tout réviser la veille du contrôle.']);
  // rotation : jamais deux fois de suite le même message
  const k = (Number(t.replace(/-/g, '')) + d) % list.length;
  return list[k];
}

export async function testNotification() {
  await Notifications.scheduleNotificationAsync({
    content: { title: '📚 Test réussi', body: 'Les rappels de révision fonctionnent.' },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 5, channelId: CHANNEL },
  });
}

// Minuteur de travail (méthode Pomodoro) : prévient à la fin, même si l'appli est fermée.
export async function scheduleTimer(seconds, title, body) {
  try {
    if (!(await askPermission())) return null;
    return await Notifications.scheduleNotificationAsync({
      content: { title, body },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: Math.max(1, Math.round(seconds)), channelId: CHANNEL },
    });
  } catch (e) { return null; }
}
export async function cancelTimer(id) {
  try { if (id) await Notifications.cancelScheduledNotificationAsync(id); } catch (e) {}
}

// Réveil et départ calés sur le premier cours (7 prochains jours)
const WAKE = 'reveil';
async function scheduleWake(S) {
  const c = wakeCfg();
  const busOn = !!(c.bus && c.bus.on);
  if ((!c.on && !busOn) || !S.pronote || (!c.notif && !c.depart)) return;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(WAKE, {
      name: 'Réveil', importance: Notifications.AndroidImportance.MAX, sound: 'default', vibrationPattern: [0, 600, 400, 600, 400, 600], enableVibrate: true,
    });
  }
  const now = Date.now();
  for (let d = 0; d < 7; d++) {
    const p = wakePlan(addDays(today(), d));
    if (!p) continue;
    const where = p.lesson.room ? ` en ${p.lesson.room}` : '';
    if (c.on && c.notif && p.wake.getTime() > now + 60000) {
      await Notifications.scheduleNotificationAsync({
        content: { title: `⏰ Debout ! Il est ${p.label.wake}`, body: `${p.lesson.subject} à ${p.label.start}${where}. Départ à ${p.label.depart}${p.bus ? ` pour le bus de ${p.bus.label.bus}` : ''}.`, data: { daily: true, wake: true }, sound: 'default', priority: 'max' },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: p.wake, channelId: WAKE },
      });
    }
    if (c.depart && p.bus && p.depart.getTime() > now + 60000) {
      await Notifications.scheduleNotificationAsync({
        content: { title: "🚌 C'est l'heure de partir !", body: p.bus ? `Bus de ${p.bus.label.bus} · ${p.lesson.subject} à ${p.label.start}${where}.` : `${p.lesson.subject} à ${p.label.start}${where}.`, data: { daily: true, wake: true }, sound: 'default' },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: p.depart, channelId: WAKE },
      });
    }
    const r = c.depart ? returnPlan(c, p.day) : null;
    if (r && r.leave.getTime() > now + 60000) {
      await Notifications.scheduleNotificationAsync({
        content: { title: "🏠 C'est l'heure d'aller au bus !", body: `Bus de ${r.label.bus} : sors maintenant pour être à l'arrêt à l'heure.`, data: { daily: true, wake: true }, sound: 'default' },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.leave, channelId: WAKE },
      });
    }
  }
}
