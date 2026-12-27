// Notifications locales : programmées sur le téléphone, elles marchent sans internet.
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { today, addDays, diffDays, isArchived } from './logic';
import { wakeCfg, wakePlan } from './alarm';
import { returnPlan } from './bus';

if (Platform.OS !== 'web') Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true, shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false,
  }),
});

const CHANNEL = 'rappels';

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

// Reprogramme les rappels des 7 prochains jours (appelé à l'ouverture, en quittant l'appli, après une session...).
export async function reschedule(S) {
  if (Platform.OS === 'web') return;
  try {
    const all = await Notifications.getAllScheduledNotificationsAsync();
    for (const n of all) { if (n.content && n.content.data && n.content.data.daily) await Notifications.cancelScheduledNotificationAsync(n.identifier); }
    const set = S.settings || {};
    const perm = await Notifications.getPermissionsAsync();
    if (perm.status !== 'granted') return;
    await scheduleWake(S);
    if (!set.notifOn) return;
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Rappels de révision', importance: Notifications.AndroidImportance.HIGH });
    }
    const [h, m] = (set.notifTime || '18:00').split(':').map((x) => parseInt(x, 10));
    const t = today();
    const chs = Object.values(S.chs || {}).filter((c) => !isArchived(c));
    const matName = (c) => ((S.profil.matieres || []).find((x) => x.id === c.matiereId) || {}).nom || '';
    // devoirs non faits pour un jour donné (Pronote + ajoutés à la main)
    const dv = S.devoirs || {}, doneP = dv.doneP || {};
    const hwFor = (day) => {
      const out = [];
      (S.cache.hw || []).forEach((h) => { const done = doneP[h.id] !== undefined ? doneP[h.id] : h.done; if (!done && h.due === day) out.push(h.subject); });
      if (S.sko) (S.cache.hwEnt || []).forEach((h) => { const done = dv.doneE && dv.doneE[h.id] !== undefined ? dv.doneE[h.id] : h.done; if (!done && h.due === day) out.push(h.subject); });
      (dv.manual || []).forEach((h) => { if (!h.done && h.due === day) out.push(((S.profil.matieres || []).find((m) => m.id === h.mid) || {}).nom || 'Autre'); });
      return out;
    };
    const pretty = (s) => { const x = String(s).toLowerCase(); return x.charAt(0).toUpperCase() + x.slice(1); };
    for (let d = 0; d < 7; d++) {
      const day = addDays(t, d);
      const hw = hwFor(addDays(day, 1));
      const hwTxt = hw.length ? `📝 ${hw.length} devoir${hw.length > 1 ? 's' : ''} pour demain : ${[...new Set(hw.map(pretty))].slice(0, 3).join(', ')}.` : '';
      if (d === 0 && S.profil.lastDay === t && !hw.length) continue; // session déjà faite aujourd'hui
      const date = new Date(day + 'T12:00:00');
      date.setHours(isNaN(h) ? 18 : h, isNaN(m) ? 0 : m, 0, 0);
      if (date.getTime() <= Date.now() + 60000) continue;
      const soon = chs.filter((c) => c.ds && diffDays(day, c.ds) >= 0 && diffDays(day, c.ds) <= 3)
        .sort((a, b) => (a.ds < b.ds ? -1 : 1));
      let [title, body] = pickTemplate(S, d);
      if (soon.length) {
        const c = soon[0]; const n = diffDays(day, c.ds);
        title = n === 0 ? `🚨 DS aujourd'hui : ${matName(c)}` : n === 1 ? `⏰ DS demain : ${matName(c)}` : `📅 DS dans ${n} jours : ${matName(c)}`;
        body = `Révise « ${c.titre} ». Ta session met l'accent dessus.`;
      }
      if (hw.length) {
        if (d === 0 && S.profil.lastDay === t) { title = '📝 Devoirs pour demain'; body = hwTxt.replace(/^📝 /, ''); }
        else body = hwTxt + ' ' + body;
      }
      await Notifications.scheduleNotificationAsync({
        content: { title, body, data: { daily: true } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: CHANNEL },
      });
      // 2e rappel en fin de soirée, seulement s'il y a une série à garder (annulé dès que l'objectif est atteint)
      const st = (S.profil.streak || 0) + (d > 0 && S.profil.lastDay === t ? d : 0);
      if (set.lateOn !== false && st > 0 && !(d === 0 && S.profil.lastDay === t)) {
        const late = new Date(day + 'T12:00:00'); late.setHours(21, 30, 0, 0);
        if (late.getTime() > date.getTime() + 30 * 60000 && late.getTime() > Date.now() + 60000) {
          const g = S.profil.gels || 0;
          await Notifications.scheduleNotificationAsync({
            content: { title: `⚠️ Ta série de ${st} jour${st > 1 ? 's' : ''} s'arrête à minuit`, body: g ? `Un gel 🧊 la protégera, mais 5 questions suffisent pour la prolonger vraiment.` : 'Il reste deux heures et demie. 5 questions (1 minute) suffisent pour la garder 🔥', data: { daily: true } },
            trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: late, channelId: CHANNEL },
          });
        }
      }
    }
  } catch (e) {
    // Les rappels ne doivent jamais bloquer l'appli.
  }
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
