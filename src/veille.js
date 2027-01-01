// 📡 Surveille Pronote et l'ENT : à l'ouverture, au retour dans l'appli, et en arrière-plan si l'APK le permet.
import { AppState, Platform } from 'react-native';
import { S, load, commit, persistNow, disk } from './store';
import { silentRefresh, refreshGrades } from './school';
import { fetchHomework, todoCount } from './devoirs';
import { fetchEntHomework } from './skolengo';
import { detect } from './nouveautes';
import { pushNow, reschedule, inside, planInfo, granted } from './notifs';
import { addBubble, nudge } from './bulles';
import { chestReady, weekChestReady, qw } from './streak';
import { activeChs } from './store';
import { mastery, today, addDays, diffDays } from './logic';
import { lastSeen, catOn } from './plan-notifs';
import { learned } from './apprendre';

const TASK = 'revisio-veille';
const web = Platform.OS === 'web';

planInfo.get = () => { try { return { chest: chestReady(), weekChest: weekChestReady(), weekLeft: !qw().chest }; } catch (e) { return {}; } };
inside.show = (title, body, d) => { nudge({ id: 'r' + today() + title, cat: d.cat, title, body, to: d.to }); return true; };

// Annonce les nouveautés : bulle si l'appli est à l'écran, notification du téléphone sinon
export function announce() {
  const evs = detect();
  evs.forEach((e) => {
    addBubble(e);
    if (!web && AppState.currentState !== 'active' && S.settings.notifOn) pushNow(e.title, e.body, e.to);
  });
  return evs;
}

let last = 0, busy = null;
// Au plus une vérification toutes les 10 minutes
export function check(force) {
  if (web || (!S.pronote && !S.sko)) return Promise.resolve([]);
  if (busy) return busy;
  if (!force && Date.now() - last < 10 * 60000) return Promise.resolve([]);
  last = Date.now();
  busy = (async () => {
    // ce qui est déjà en mémoire compte comme connu (première utilisation)
    if (!S.cache.seen) detect();
    if (S.pronote) {
      await silentRefresh().catch(() => {});
      await refreshGrades().catch(() => {});
      await fetchHomework().catch(() => {});
    }
    if (S.sko) await fetchEntHomework().catch(() => {});
    const evs = announce();
    S.cache.watchAt = Date.now();
    commit(); await reschedule(S);
    return evs;
  })().catch(() => []).finally(() => { busy = null; });
  return busy;
}

/* ---------- Conseil du moment : une bulle au plus par ouverture, jamais deux fois le même dans la journée ---------- */
let lastTip = 0;
export async function tip() {
  if (Date.now() - lastTip < 20 * 60000 || !(S.profil.matieres || []).length) return;
  const t = today(), h = new Date().getHours(), chs = activeChs().filter((c) => c.pack), out = [];
  const hw = h >= 15 ? todoCount(addDays(t, 1)) : 0;
  if (!web && S.settings.notifOn && !(await granted())) out.push({ k: 'perm', title: 'Je peux te prévenir', body: 'Une nouvelle note, un devoir, un DS : active les notifications ici.', to: { name: 'settings', sec: 'rappels', back: 'home' } });
  if (catOn(S, 'devoirs') && hw) out.push({ k: 'hw', cat: 'devoirs', title: `${hw} devoir${hw > 1 ? 's' : ''} pour demain`, body: 'Touche pour voir la liste.', to: { name: 'devoirs' } });
  const ds = chs.filter((c) => c.ds && diffDays(t, c.ds) >= 0 && diffDays(t, c.ds) <= 5 && mastery(c) < 70).sort((a, b) => (a.ds < b.ds ? -1 : 1))[0];
  if (catOn(S, 'ds') && ds) { const n = diffDays(t, ds.ds); const todo = !learned(ds); out.push({ k: 'ds' + ds.id, cat: 'ds', title: n === 0 ? "DS aujourd'hui" : `DS dans ${n} jour${n > 1 ? 's' : ''}`, body: todo ? `« ${ds.titre} » n'est pas encore appris. On lit le cours ensemble ?` : `« ${ds.titre} » est à ${mastery(ds)} %. On le travaille ?`, to: todo ? { name: 'guide', id: ds.id } : { name: 'ch', id: ds.id, tab: 'cours' } }); }
  if (catOn(S, 'coffre') && weekChestReady()) out.push({ k: 'wk', cat: 'coffre', title: 'Coffre de la semaine prêt', body: 'Il t\'attend dans Quêtes.', to: { name: 'quetes', seg: 'semaine' } });
  const old = chs.filter((c) => !(c.ds && c.ds < t) && lastSeen(c) && Date.now() - lastSeen(c) > 7 * 864e5 && mastery(c) < 85).sort((a, b) => lastSeen(a) - lastSeen(b))[0];
  if (catOn(S, 'oubli') && old) out.push({ k: 'old' + old.id, cat: 'oubli', title: 'Un chapitre s\'efface', body: `« ${old.titre} » n'a pas été revu depuis ${Math.round((Date.now() - lastSeen(old)) / 864e5)} jours.`, to: { name: 'ch', id: old.id, tab: 'cours' } });
  const said = S.cache.tips && S.cache.tips.day === t ? S.cache.tips : (S.cache.tips = { day: t, k: [] });
  const x = out.find((o) => !said.k.includes(o.k));
  if (!x) return;
  lastTip = Date.now(); said.k.push(x.k); commit();
  nudge({ id: 'tip' + t + x.k, ...x });
}

/* ---------- Arrière-plan : demande deux modules natifs, présents à partir du prochain APK ---------- */
const has = (n) => { try { const { requireOptionalNativeModule } = require('expo'); return !!requireOptionalNativeModule(n); } catch (e) { return false; } };
export const canWatch = !web && has('ExpoTaskManager') && has('ExpoBackgroundTask');
if (canWatch) {
  try {
    require('expo-task-manager').defineTask(TASK, async () => {
      const { BackgroundTaskResult: R } = require('expo-background-task');
      try {
        await load();
        if (!disk.ok || (!S.pronote && !S.sko) || !S.settings.notifOn) return R.Success;
        const h = new Date().getHours();
        if (h >= 22 || h < 7) return R.Success; // rien la nuit
        await check(true);
        await persistNow();
        return R.Success;
      } catch (e) { return R.Failed; }
    });
  } catch (e) {}
}
export async function startWatch() {
  if (!canWatch) return;
  try {
    const B = require('expo-background-task');
    if (S.settings.notifOn && (S.pronote || S.sko)) await B.registerTaskAsync(TASK, { minimumInterval: 30 });
    else await B.unregisterTaskAsync(TASK);
  } catch (e) {}
}
