// File des récompenses : pendant une session, rien ne s'affiche (pas de messages qui coupent la révision).
// Tout est gardé et montré à la fin, avec les animations. En dehors d'une session : un petit message.
import { toast } from './ui';

let inSession = false;
let queue = [];
let wait = null, buf = [];

export function setInSession(v) { inSession = v; if (v) queue = []; }
export function reward(r) {
  if (inSession) { queue.push(r); return; }
  // Hors session : tout ce qui arrive en même temps tient dans un seul message
  buf.push(r);
  clearTimeout(wait);
  wait = setTimeout(() => {
    const b = buf; buf = [];
    if (inSession) { queue.push(...b); return; } // une session vient de commencer : on garde pour la fin
    if (b.length === 1) { toast(b[0].msg); return; }
    const n = (t) => b.filter((x) => x.type === t).length, pl = (k, w, e = 's') => (k ? `${k} ${w}${k > 1 ? e : ''}` : '');
    toast([pl(n('quest'), 'quête') && pl(n('quest'), 'quête') + (n('quest') > 1 ? ' réussies' : ' réussie'), n('badge') ? `${n('badge')} succès débloqué${n('badge') > 1 ? 's' : ''}` : '', n('item') ? `${pl(n('item'), 'nouvel objet').replace('nouvel objets', 'nouveaux objets')}` : '', n('level') ? 'niveau supérieur' : '', n('streak') ? 'série prolongée' : ''].filter(Boolean).join(', ').replace(/^./, (x) => x.toUpperCase()) + ' !');
  }, 700);
}
export function takeRewards() { const q = queue; queue = []; return q; }
