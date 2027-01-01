// 📘 Le cours, présenté comme une fiche : sommaire, une partie à la fois (on glisse pour passer à la suivante),
// points courts, « À retenir », exemple, et un mode « Réciter » pour s'interroger sur chaque partie.
import { rad, T9 } from './look';
import React, { useMemo, useRef, useState } from 'react';
import { View, Text, Pressable, PanResponder, ScrollView } from 'react-native';
import { useApp, Card, H2, Txt, Rich, Btn, Row, Note, Input, FadeIn, ask, toast } from './ui';
import { S, commit } from './store';
import { hasAI } from './ai';
import { addJob, jobFor } from './jobs';
import { learned, setKnown } from './apprendre';
import { Bloc, How } from './blocs';
import { stripTags, checkKeywords } from './logic';
import { EditItem } from './quality';
import { VocabAdd } from './vocab';

const plain = (t) => stripTags(t);
// Points d'une partie : ceux de l'IA, ou découpés dans l'ancien texte
export function pointsOf(r) {
  if (r.points && r.points.length) return r.points;
  const t = String(r.texte || '').trim();
  if (!t) return [];
  let l = t.split(/\n+|•|(?:^|\s)- /).map((x) => x.trim()).filter(Boolean);
  if (l.length < 2) l = t.replace(/([.!?])\s+(?=[A-ZÀ-ÖØ-Þ0-9«<])/g, '$1\n').split('\n').map((x) => x.trim()).filter(Boolean);
  return l;
}
// Mots-clés d'une partie : les mots en gras (ou, à défaut, les mots longs de « À retenir »)
function keysOf(r) {
  const all = [...pointsOf(r), r.retenir || ''].join(' ');
  const b = [...all.matchAll(/<b>(.*?)<\/b>/g)].map((m) => plain(m[1]).trim()).filter((w) => w.length > 1 && w.length < 40);
  const uniq = [...new Set(b.map((w) => w.toLowerCase()))].map((w) => b.find((x) => x.toLowerCase() === w));
  return uniq.slice(0, 10).map((w) => [w]);
}

export function TCours({ ch }) {
  const { C, setModal } = useApp();
  const p = ch.pack;
  const sk = ch.skip || {};
  const parts = p.resume.map((r, i) => ({ r, i })).filter((o) => !sk['r' + o.i]);
  const hidden = p.resume.map((r, i) => ({ r, i })).filter((o) => sk['r' + o.i]);
  const [k, setK] = useState(0);
  const [all, setAll] = useState(!!S.settings.coursAll);
  const [recite, setRecite] = useState(false);
  const cur = parts[Math.min(k, parts.length - 1)];
  const go = (n) => { setK(Math.max(0, Math.min(parts.length - 1, n))); setRecite(false); };
  const kRef = useRef(k); kRef.current = k;
  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dx) > 30 && Math.abs(g.dx) > Math.abs(g.dy) * 2,
    onPanResponderRelease: (_, g) => { if (g.dx < -60) go(kRef.current + 1); else if (g.dx > 60) go(kRef.current - 1); },
  })).current;
  const rich = p.resume.some((r) => (r.blocs && r.blocs.length) || r.apprendre);
  const nPh = (ch.photos || []).filter((x) => !x.off).length, working = jobFor(ch.id);
  const improve = () => {
    if (!hasAI()) return toast("Ajoute d'abord une clé IA dans Réglages.", 'bad');
    if (working) return toast("L'IA travaille déjà sur ce chapitre, patience…", 'info');
    addJob({ kind: 'cours', chId: ch.id, fromPhotos: true });
    toast('Le cours est réécrit en arrière-plan. Tes questions ne changent pas.');
  };
  const restore = () => ask('Revenir à l\'ancien cours ?', 'Le cours amélioré sera remplacé par la version d\'avant.', [{ text: 'Annuler', style: 'cancel' }, { text: 'Revenir', onPress: () => { const was = learned(ch), cur = ch.pack.resume; ch.pack.resume = ch.oldCours; ch.oldCours = cur; delete ch.guide; ch.known = 0; if (was) setKnown(ch); ch.skip = Object.fromEntries(Object.entries(ch.skip || {}).filter(([id]) => id[0] !== 'r')); commit(); go(0); } }]);
  const askPart = (i, name) => {
    ch.skip = ch.skip || {};
    if (ch.skip['r' + i]) ask('Remettre cette partie ?', `« ${name} » sera de nouveau à apprendre.`, [{ text: 'Annuler', style: 'cancel' }, { text: 'Remettre', onPress: () => { delete ch.skip['r' + i]; commit(); } }]);
    else ask('Hors programme ?', `« ${name} » sera masquée du cours.`, [{ text: 'Annuler', style: 'cancel' }, { text: 'Hors programme', style: 'destructive', onPress: () => { ch.skip['r' + i] = true; commit(); go(k); } }]);
  };

  const Part = ({ o, n }) => {
    const r = o.r;
    const pts = pointsOf(r);
    return (
      <View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 }}>
          <View style={{ width: 32, height: 32, borderRadius: rad(11), backgroundColor: C.pri, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: '#fff', ...T9() }}>{n + 1}</Text></View>
          <Pressable style={{ flex: 1 }} onLongPress={() => askPart(o.i, plain(r.titre))} delayLongPress={450}><Rich style={{ fontSize: 19, fontWeight: '800', lineHeight: 25 }}>{r.titre}</Rich></Pressable>
        </View>
        {r.intro ? <Rich style={{ color: C.muted, fontStyle: 'italic', fontSize: 15, lineHeight: 22, marginBottom: 8 }}>{r.intro}</Rich> : null}
        {pts.map((t, j) => (
          <View key={j} style={{ flexDirection: 'row', gap: 10, paddingVertical: 6 }}>
            <View style={{ width: 7, height: 7, borderRadius: rad(4), backgroundColor: C.pri, marginTop: 9 }} />
            <Rich style={{ flex: 1, fontSize: 16, lineHeight: 24 }}>{t}</Rich>
          </View>
        ))}
        {(r.blocs || []).map((b, j) => <Bloc key={'b' + j} b={b} style={{ marginTop: 14 }} />)}
        {r.retenir ? (
          <View style={{ backgroundColor: C.priSoft, borderLeftWidth: 4, borderLeftColor: C.pri, borderRadius: rad(12), padding: 12, marginTop: 10 }}>
            <Text style={{ color: C.priInk, ...T9(), fontSize: 12, letterSpacing: 0.6, marginBottom: 4 }}>📌 À RETENIR</Text>
            <Rich style={{ fontSize: 16, lineHeight: 23, fontWeight: '600' }}>{r.retenir}</Rich>
          </View>
        ) : null}
        {r.exemple ? (
          <View style={{ backgroundColor: C.bg, borderRadius: rad(12), padding: 12, marginTop: 10 }}>
            <Text style={{ color: C.muted, ...T9(), fontSize: 12, letterSpacing: 0.6, marginBottom: 4 }}>💡 EXEMPLE</Text>
            <Rich style={{ fontSize: 15, lineHeight: 22 }}>{r.exemple}</Rich>
          </View>
        ) : null}
        <How a={r.apprendre} style={{ marginTop: 10 }} />
        {((ch.guide || {}).astuces || {})[o.i] ? <View style={{ borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.pri, borderRadius: rad(12), padding: 12, marginTop: 10 }}><Text style={{ color: C.priInk, ...T9(), fontSize: 15 }}>Mon astuce</Text><Txt>{ch.guide.astuces[o.i]}</Txt></View> : null}
      </View>
    );
  };

  return (
    <View>
      {ch.focus ? <Note><Txt bold>🎯 À apprendre seulement</Txt><Txt>{ch.focus}</Txt></Note> : null}
      {ch.consigne ? <Note><Txt bold>🚫 Hors programme</Txt><Txt>{ch.consigne}</Txt></Note> : null}
      {p.alertes.map((a, i) => <Note key={i}><Rich style={{ fontSize: 15 }}>{'⚠️ ' + a}</Rich></Note>)}
      {p.resume.length > 0 && !rich && !working && <Card>
        <H2>Un cours plus complet</H2>
        <Txt style={{ fontSize: 15 }}>{nPh ? `L'IA relit tes ${nPh} photo${nPh > 1 ? 's' : ''} et ajoute au cours les schémas, les tableaux et la façon d'apprendre chaque partie.` : 'L\'IA réorganise le cours avec des tableaux, des enchaînements et la façon d\'apprendre chaque partie. Pour les schémas, ajoute d\'abord tes photos.'} Tes questions et ta progression ne bougent pas.</Txt>
        <Btn label="Améliorer ce cours" style={{ marginTop: 12 }} onPress={improve} />
      </Card>}
      {parts.length > 0 && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ gap: 6 }}>
            {!all && parts.map((o, n) => (
              <Pressable key={o.i} onPress={() => go(n)} style={{ maxWidth: 190, paddingVertical: 7, paddingHorizontal: 11, borderRadius: rad(12), backgroundColor: n === k ? C.pri : C.card, borderWidth: n === k ? 0 : 1, borderColor: C.line }}>
                <Text numberOfLines={1} style={{ color: n === k ? '#fff' : C.ink, fontWeight: n === k ? '800' : '600', fontSize: 13 }}>{n + 1}. {plain(o.r.titre)}</Text>
              </Pressable>
            ))}
            {all && <Text style={{ color: C.muted, fontWeight: '700', paddingVertical: 7 }}>{parts.length} parties</Text>}
          </ScrollView>
          <Pressable onPress={() => { setAll(!all); S.settings.coursAll = !all; commit(); }} hitSlop={8} style={{ paddingVertical: 7, paddingHorizontal: 10, borderRadius: rad(12), backgroundColor: C.card, borderWidth: 1, borderColor: C.line }}>
            <Text style={{ color: C.ink, fontWeight: '700', fontSize: 12 }}>{all ? '📖 Par partie' : '📜 Tout'}</Text>
          </Pressable>
        </View>
      )}
      {!all && cur && (
        <View {...pan.panHandlers}>
          <FadeIn key={cur.i}>
            <Card>
              {recite ? <Recite ch={ch} r={cur.r} n={k} onClose={() => setRecite(false)} /> : <Part o={cur} n={k} />}
              {!recite && <Btn kind="sec" small label="🧠 Réciter cette partie" style={{ marginTop: 14, alignSelf: 'flex-start' }} onPress={() => setRecite(true)} />}
            </Card>
          </FadeIn>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <Btn flex kind="sec" small label="‹ Précédente" disabled={k === 0} onPress={() => go(k - 1)} />
            <Text style={{ color: C.muted, fontWeight: '700' }}>{k + 1} / {parts.length}</Text>
            <Btn flex kind="sec" small label="Suivante ›" disabled={k >= parts.length - 1} onPress={() => go(k + 1)} />
          </View>
        </View>
      )}
      {all && parts.map((o, n) => <Card key={o.i}><Part o={o} n={n} /></Card>)}
      {rich && !working && <Row style={{ justifyContent: 'center', marginBottom: 12 }}>
        <Btn small kind="ghost" label="Réécrire le cours" onPress={() => ask('Réécrire le cours ?', `L'IA repart ${nPh ? 'de tes photos' : 'du cours actuel'}. Tes questions ne changent pas.`, [{ text: 'Annuler', style: 'cancel' }, { text: 'Réécrire', onPress: improve }])} />
        {ch.oldCours && <Btn small kind="ghost" label="Revenir à l'ancien" onPress={restore} />}
      </Row>}
      {p.formules.length > 0 && (
        <Card><H2>🧮 Formules</H2>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {p.formules.map((f, i) => (
              <View key={i} style={{ flexGrow: 1, flexBasis: 150, backgroundColor: C.priSoft, borderRadius: rad(14), padding: 12 }}>
                <Txt bold style={{ fontSize: 13 }}>{f.nom}</Txt>
                <Rich style={{ textAlign: 'center', fontSize: 18, fontWeight: '800', marginVertical: 6 }}>{f.formule}</Rich>
                {f.note ? <Rich style={{ color: C.muted, fontSize: 13 }}>{f.note}</Rich> : null}
              </View>
            ))}
          </View>
        </Card>
      )}
      {p.vocab.length > 0 && <VocabFold ch={ch} setModal={setModal} />}
      {hidden.length > 0 && (
        <Card style={{ backgroundColor: 'transparent', borderWidth: 1, borderColor: C.line, shadowOpacity: 0, elevation: 0 }}>
          <Txt muted bold>🚫 Parties hors programme</Txt>
          {hidden.map((o) => (
            <Pressable key={o.i} onPress={() => askPart(o.i, plain(o.r.titre))} style={{ paddingVertical: 6 }}>
              <Txt muted>{plain(o.r.titre)} · <Text style={{ color: C.pri, fontWeight: '700' }}>remettre</Text></Txt>
            </Pressable>
          ))}
        </Card>
      )}
      {!p.resume.length && !p.vocab.length && <Card><Txt muted>Pas encore de cours. Ajoute tes notes avec 📷 en haut.</Txt>
        <Btn kind="sec" small label="📒 Ou ajoute une liste de vocabulaire" style={{ marginTop: 10, alignSelf: 'flex-start' }} onPress={() => setModal(<VocabAdd ch={ch} />)} /></Card>}
      {parts.length > 1 && !all && <Txt muted center style={{ marginTop: 2, fontSize: 12 }}>Glisse vers la gauche ou la droite pour changer de partie. Appui long sur un titre : hors programme.</Txt>}
    </View>
  );
}

function VocabFold({ ch, setModal }) {
  const { C } = useApp();
  const [open, setOpen] = useState(false);
  const sk = ch.skip || {};
  const V = ch.pack.vocab;
  return (
    <Card>
      <Pressable onPress={() => setOpen(!open)} style={{ flexDirection: 'row', alignItems: 'center' }}>
        <H2 style={{ flex: 1, marginBottom: 0 }}>📖 Vocabulaire ({V.length})</H2>
        <Text style={{ color: C.muted, fontSize: 18 }}>{open ? '▴' : '▾'}</Text>
      </Pressable>
      {open && V.map((v, i) => (
        <Pressable key={i} onLongPress={() => setModal(<EditItem ch={ch} id={'v' + i} />)} delayLongPress={450}
          style={{ paddingVertical: 8, borderTopWidth: 1, borderColor: C.line, marginTop: i ? 0 : 8, opacity: sk['v' + i] ? 0.35 : 1 }}>
          <Rich style={{ textDecorationLine: sk['v' + i] ? 'line-through' : 'none' }}>{`<b>${v.terme}</b> : ${v.def}`}</Rich>
        </Pressable>
      ))}
      {open && <Txt muted style={{ fontSize: 12, marginTop: 6 }}>Appui long sur un mot pour le modifier.</Txt>}
    </Card>
  );
}

/* ---------- 🧠 Réciter une partie (rappel actif) ---------- */
function Recite({ ch, r, n, onClose }) {
  const { C } = useApp();
  const keys = useMemo(() => keysOf(r), [r]);
  const [txt, setTxt] = useState('');
  const [res, setRes] = useState(null);
  const [show, setShow] = useState(false);
  const check = () => { setRes(keys.length ? checkKeywords(txt, keys, keys.length) : null); setShow(true); };
  const pts = pointsOf(r);
  return (
    <View>
      <Text style={{ color: C.muted, fontWeight: '800', fontSize: 12, letterSpacing: 0.6 }}>🧠 RÉCITER LA PARTIE {n + 1}</Text>
      <Rich style={{ fontSize: 19, fontWeight: '800', lineHeight: 25, marginVertical: 6 }}>{r.titre}</Rich>
      {!show ? <>
        <Txt muted style={{ fontSize: 13 }}>Écris (ou dis à voix haute) tout ce dont tu te souviens sur cette partie, sans regarder. {keys.length ? `L'appli vérifiera les ${keys.length} mots-clés.` : ''}</Txt>
        <Input multiline style={{ minHeight: 120, marginTop: 8 }} value={txt} onChangeText={setTxt} placeholder="Ce dont je me souviens…" autoCorrect={false} />
        <Row style={{ marginTop: 10 }}>
          <Btn label={txt.trim() ? 'Comparer avec le cours' : 'Voir le cours'} onPress={check} />
          <Btn kind="ghost" small label="Annuler" onPress={onClose} />
        </Row>
      </> : (
        <FadeIn>
          {res && txt.trim() ? (
            <View style={{ marginBottom: 10 }}>
              <Txt bold style={{ color: res.found.length === keys.length ? C.ok : res.found.length ? C.warn : C.bad }}>{res.found.length} / {keys.length} mots-clés retrouvés</Txt>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                {keys.map((g, i) => {
                  const f = res.found.includes(i);
                  return <View key={i} style={{ paddingHorizontal: 9, paddingVertical: 4, borderRadius: rad(999), backgroundColor: f ? C.okSoft : C.card, borderWidth: 1, borderColor: f ? C.ok : C.bad }}><Text style={{ color: f ? C.ok : C.bad, fontWeight: '700', fontSize: 13 }}>{f ? '✓ ' : '✗ '}{g[0]}</Text></View>;
                })}
              </View>
            </View>
          ) : null}
          <View style={{ backgroundColor: C.bg, borderRadius: rad(12), padding: 12 }}>
            {pts.map((t, j) => <Rich key={j} style={{ fontSize: 15, lineHeight: 22, marginBottom: 4 }}>{'• ' + t}</Rich>)}
            {r.retenir ? <Rich style={{ fontSize: 15, fontWeight: '700', marginTop: 4 }}>{'📌 ' + r.retenir}</Rich> : null}
          </View>
          <Row style={{ marginTop: 10 }}>
            <Btn small label="🔁 Recommencer" onPress={() => { setTxt(''); setRes(null); setShow(false); }} />
            <Btn small kind="ghost" label="Fermer" onPress={onClose} />
          </Row>
        </FadeIn>
      )}
    </View>
  );
}
