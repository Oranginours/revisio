// 🎵 Musique dynamique : une boucle par situation, avec un fondu quand l'écran change. Coupée par défaut.
// Demande expo-audio, présent à partir du prochain APK (et déjà dans la version web).
import { AppState, Platform } from 'react-native';
import { S } from './store';

const web = Platform.OS === 'web';
const has = (() => { if (web) return true; try { const { requireOptionalNativeModule } = require('expo'); return !!requireOptionalNativeModule('ExpoAudio'); } catch (e) { return false; } })();
export const canPlay = has;
const SRC = { lecture: require('../assets/musiques/lecture.m4a'), passage: require('../assets/musiques/passage.m4a'), questions: require('../assets/musiques/questions.m4a'), accueil: require('../assets/musiques/accueil.m4a') };
export const VOLS = { doux: 0.22, normal: 0.42, fort: 0.7 };
const pl = {}; // lecteurs déjà créés
let want = '', forced = '', heat = 1, timer = null, lib = null, awake = true;
export const playing = () => has && S.settings.music === true;
const vol = () => (VOLS[S.settings.musicVol] || VOLS.normal) * heat;

function player(k) {
  if (pl[k]) return pl[k];
  if (!lib) { lib = require('expo-audio'); lib.setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers', shouldPlayInBackground: false }).catch(() => {}); }
  const p = lib.createAudioPlayer(SRC[k]); p.loop = true; p.volume = 0;
  return (pl[k] = { p, v: 0, on: false });
}
// Rapproche peu à peu chaque lecteur de son volume voulu (fondu d'environ 1,5 s)
function tick() {
  const cur = playing() && awake ? forced || want : '';
  let move = false;
  try {
    if (cur) player(cur);
    Object.entries(pl).forEach(([k, x]) => {
      const t = k === cur ? vol() : 0;
      if (t > 0 && !x.on) { x.p.play(); x.on = true; }
      const d = t - x.v;
      if (Math.abs(d) > 0.005) { x.v += Math.sign(d) * Math.min(Math.abs(d), 0.03); x.p.volume = Math.max(0, Math.min(1, x.v)); move = true; } else if (!t && x.on) { x.v = 0; x.p.volume = 0; x.p.pause(); x.on = false; }
    });
  } catch (e) { move = false; } // la musique ne doit jamais bloquer l'appli
  if (!move) { clearInterval(timer); timer = null; }
}
const kick = () => { if (has && !timer && (playing() || Object.keys(pl).length)) timer = setInterval(tick, 80); };

// Écran affiché -> ambiance
const ZONE = { session: 'questions', tool: 'questions', defi: 'questions', guide: 'lecture', ch: 'lecture' };
export function screenMusic(name) { want = ZONE[name] || 'accueil'; heat = 1; kick(); }
// Moment précis d'un écran (lecture, passage à la partie suivante, fin). '' : on revient à l'écran.
export function zone(z) { forced = z === 'fin' ? 'accueil' : z || ''; heat = 1; kick(); }
// La musique monte un peu quand les bonnes réponses s'enchaînent, et redescend après une erreur
export function combo(n) { heat = n >= 10 ? 1.45 : n >= 5 ? 1.25 : n >= 2 ? 1.1 : 0.85; kick(); }
export function toggleMusic(v) { S.settings.music = v === undefined ? !playing() : v; kick(); }
export const refreshMusic = () => kick();
if (has) AppState.addEventListener('change', (st) => {
  awake = st === 'active';
  if (!awake) Object.values(pl).forEach((x) => { try { x.p.pause(); x.on = false; x.v = 0; } catch (e) {} });
  else kick();
});
