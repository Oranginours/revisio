// ⚡ Chapitre express : un titre suffit, l'IA prépare le chapitre d'après le programme officiel.
// Pour réviser même quand on n'a pas envie de prendre ses cours en photo.
import { rad } from './look';
import React, { useState } from 'react';
import { View, Text, Pressable, ActivityIndicator } from 'react-native';
import { useApp, Card, H2, Txt, Btn, Row, Label, Input, Err, toast } from './ui';
import { S, commit } from './store';
import { normPack, uid } from './logic';
import { gemini } from './ai';
import { addJob } from './jobs';
import { reschedule, askPermission } from './notifs';
import { MatiereForm } from './forms';

const classe = () => S.profil.classe || 'seconde';

export function ExpressCard() {
  const { C, setModal } = useApp();
  if (!S.profil.matieres.length) return null;
  return (
    <Pressable onPress={() => setModal(<ExpressChapter />)} style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.98 : 1 }] })}>
      <Card style={{ borderWidth: 2, borderColor: C.soft, borderStyle: 'dashed' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Text style={{ fontSize: 30 }}>⚡</Text>
          <View style={{ flex: 1 }}>
            <Txt bold>Chapitre express</Txt>
            <Txt muted style={{ fontSize: 13 }}>Pas envie de photographier tes cours ? Choisis un chapitre : l'IA le prépare d'après le programme. Tu ajouteras tes photos plus tard si tu veux.</Txt>
          </View>
        </View>
      </Card>
    </Pressable>
  );
}

export function ExpressChapter({ mid }) {
  const { C, setModal, go } = useApp();
  const [mat, setMat] = useState(mid || (S.profil.matieres[0] && S.profil.matieres[0].id));
  const [titre, setTitre] = useState('');
  const [prec, setPrec] = useState('');
  const [ideas, setIdeas] = useState({});
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');
  const m = S.profil.matieres.find((x) => x.id === mat);
  if (!S.profil.matieres.length) return <View><Txt>Ajoute d'abord une matière.</Txt><Btn label="＋ Ajouter une matière" style={{ marginTop: 10 }} onPress={() => setModal(<MatiereForm />)} /></View>;
  const suggest = async () => {
    if (!S.settings.apiKey) return setErr("Ajoute d'abord une clé IA dans ⚙️ Réglages.");
    setLoading(true); setErr('');
    try {
      const have = Object.values(S.chs).filter((c) => c.matiereId === mat).map((c) => c.titre);
      const r = await gemini({ apiKey: S.settings.apiKey, model: S.settings.model, prompt: `Liste les chapitres du programme officiel français de ${m.nom} en classe de ${classe()} (Éducation nationale), dans l'ordre habituel de l'année. Titres courts et clairs (6 mots maximum), sans numéro. Ne mets pas ceux-ci, que l'élève a déjà : ${JSON.stringify(have)}. Réponds UNIQUEMENT en JSON : {"chapitres":["...", "..."]} (10 au maximum).` });
      const list = (r && r.chapitres || []).filter((x) => typeof x === 'string').slice(0, 10);
      setIdeas({ ...ideas, [mat]: list });
      if (!list.length) setErr("Aucune idée reçue, écris le titre toi-même.");
    } catch (e) { setErr('Impossible de proposer des chapitres : ' + e.message); }
    setLoading(false);
  };
  const create = () => {
    if (!titre.trim()) return setErr('Choisis ou écris un chapitre.');
    if (!S.settings.apiKey) return setErr("Ajoute d'abord une clé IA dans ⚙️ Réglages.");
    const id = uid();
    S.chs[id] = { id, matiereId: mat, titre: titre.trim(), ds: '', dsTime: '', pack: normPack({}), srs: {}, auto: {}, skip: {}, consigne: '', focus: '', created: Date.now(), prog: true };
    commit(); setModal(null); reschedule(S); go({ name: 'ch', id, tab: 'cours' });
    toast("⚡ L'IA prépare ton chapitre d'après le programme. Je te préviens quand c'est prêt !");
    askPermission().catch(() => {});
    addJob({ kind: 'chapter', chId: id, text: prec.trim(), prog: true });
  };
  const list = ideas[mat];
  return (
    <View>
      <H2>⚡ Chapitre express</H2>
      <Txt muted style={{ fontSize: 13 }}>Pas besoin de photos : l'IA crée la fiche et les questions d'après le programme de {classe()}. Ton professeur peut avoir fait un peu différemment : tu pourras ajouter tes photos ensuite (📷 Notes) pour coller à ton cours.</Txt>
      <Label>Matière</Label>
      <Row>{S.profil.matieres.map((x) => <Btn key={x.id} small kind={x.id === mat ? 'pri' : 'sec'} label={x.nom} onPress={() => { setMat(x.id); setErr(''); }} />)}</Row>
      <Label>Chapitre</Label>
      <Input value={titre} onChangeText={(t) => { setTitre(t); setErr(''); }} placeholder="Ex. : la cellule, unité du vivant" />
      {list ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
          {list.map((x) => (
            <Pressable key={x} onPress={() => { setTitre(x); setErr(''); }} style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: rad(99), backgroundColor: titre === x ? C.pri : C.priSoft }}>
              <Text style={{ color: titre === x ? '#fff' : C.priInk, fontWeight: '700', fontSize: 13 }}>{x}</Text>
            </Pressable>
          ))}
        </View>
      ) : loading ? <ActivityIndicator style={{ marginTop: 10 }} color={C.pri} /> : (
        <Btn small kind="sec" label="💡 Proposer les chapitres du programme" style={{ marginTop: 8, alignSelf: 'flex-start' }} onPress={suggest} />
      )}
      <Label>Précisions (facultatif)</Label>
      <Input value={prec} onChangeText={setPrec} placeholder="Ex. : surtout la mitose et le schéma de la cellule" />
      <Err>{err}</Err>
      <Row style={{ marginTop: 14 }}><Btn label="⚡ Créer le chapitre" onPress={create} /><Btn kind="ghost" label="Annuler" onPress={() => setModal(null)} /></Row>
    </View>
  );
}
