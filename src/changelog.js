// 🆕 Nouveautés : ce qui a été ajouté ou corrigé dans l'appli, version par version.
import { rad, T9 } from './look';
import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { useApp, Card, H2, Txt } from './ui';
import { S, commit } from './store';
import { flag } from './progress';

// La plus récente en premier. Ajouter une entrée ici à chaque mise à jour.
export const VERSIONS = [
  {
    v: '5.0', date: '1 janvier 2027', titre: 'Apprendre avant de se tester',
    items: [
      ['📖', 'Lecture guidée : ton personnage traverse un décor par partie du cours et t\'aide à deviner, lire, imaginer, raconter et retenir.'],
      ['🧩', 'L\'IA est plus libre pour écrire le cours : schémas découpés dans tes photos, tableaux, frises, enchaînements, cartes d\'idées.'],
      ['🧭', 'Chaque partie indique comment l\'apprendre : par cœur, à expliquer ou à refaire.'],
      ['🔓', 'Les questions portent seulement sur les parties déjà apprises.'],
      ['✨', '« Améliorer ce cours » complète tes anciens chapitres sans toucher aux questions.'],
      ['🎵', 'Musique qui change selon l\'écran (Réglages, Révision). Sur téléphone, il faut la prochaine APK.'],
    ],
  },
  {
    v: '4.3', date: '28 décembre 2026', titre: 'Notifications et bulles',
    items: [
      ['⭐', 'Nouvelle note : ton personnage te prévient, et tu la découvres en retournant une carte.'],
      ['📝', 'Devoirs : un rappel à la sortie des cours, puis à 20 h 30 s\'il en reste pour le lendemain.'],
      ['📅', 'DS (7 jours, 3 jours, la veille et le matin), cours annulés, heures libres, chapitres à revoir, coffres prêts.'],
      ['💬', 'Des bulles dans l\'appli, jamais pendant une session, et une cloche sur l\'accueil pour les retrouver.'],
      ['🎚️', 'Choisis ce que tu veux recevoir et combien par jour dans Réglages, Notifications.'],
      ['💥', 'Plus d\'animations : onglets, devoirs cochés, quêtes réussies, coffres prêts, barres de progression.'],
    ],
  },
  {
    v: '4.2', date: '28 décembre 2026', titre: 'Thèmes rétro',
    items: [
      ['🕹️', '10 thèmes rétro pour toute l\'appli : Console, Chambre, Forêt, Bonbon, Plage, Montagne, Bibliothèque, Terminal, Arcade et Espace.'],
      ['🔲', 'Allure rétro : coins carrés, contours épais et titres en pixels. Elle marche avec tous les thèmes (Perso, Thème, Allure).'],
      ['🎨', 'Nouvelles couleurs pour le thème Révisio, dont une assortie au haut de ton personnage.'],
      ['🔗', 'Un décor et le thème du même nom se débloquent ensemble.'],
    ],
  },
  {
    v: '4.1', date: '28 décembre 2026', titre: 'Grande garde-robe',
    items: [
      ['🎩', 'Une soixantaine de nouveaux objets : chapeaux, lunettes, cape, ailes, guitare, chaussures, objets à tenir en main…'],
      ['🐶', '7 nouveaux compagnons : canard, lapin, chien, pingouin, robot, fantôme et dragon.'],
      ['🎨', 'Choisis la couleur du chapeau, du bas et de l\'accessoire, mais aussi celle de la flamme, des gemmes et du coffre.'],
      ['🏞️', 'Des décors en pixels derrière ton personnage : chambre, forêt, plage, montagne, bibliothèque, arcade, espace.'],
      ['💥', 'Ton personnage t\'accompagne pendant les sessions : il saute quand c\'est juste et réagit quand c\'est raté.'],
      ['💬', 'Touche ton personnage sur l\'accueil : il te dit où tu en es.'],
      ['📳', 'Petites vibrations, à couper dans Réglages, Révision.'],
    ],
  },
  {
    v: '4.0', date: '28 décembre 2026', titre: 'Ton personnage',
    items: [
      ['🧍', 'Crée ton personnage en pixels dans le nouvel onglet Perso : coiffure, peau, vêtements, lunettes, accessoires et même un compagnon.'],
      ['🎯', 'Onglet Quêtes : 3 par jour (tu peux en changer une), 4 par semaine et 19 de long terme.'],
      ['🎁', 'Deux coffres : celui du jour, et celui de la semaine qui contient un objet ou 120 gemmes.'],
      ['🎨', 'Trois thèmes à débloquer : La ville (série de 14 jours), Les cartes (5 chapitres maîtrisés), L\'affiche (50 sessions).'],
      ['🏠', 'Accueil refait : ton personnage, un gros bouton, puis tes quêtes. Cours, Quêtes, École et Perso ont chacun leur onglet.'],
      ['⚙️', 'Réglages rangés en rubriques, avec une recherche.'],
      ['🔕', 'Plus de messages en rafale : les récompenses arrivent en un seul message.'],
    ],
  },
  {
    v: '3.9', date: '27 décembre 2026', titre: 'Accueil plus clair',
    items: [
      ['🧹', 'Accueil allégé : une seule carte pour réviser, une ligne avec tes quêtes, ton niveau et tes gemmes, puis tes cours. La flamme 🔥 en haut ouvre ta série.'],
      ['⏮️', '« Reprendre » : tes derniers chapitres, en haut de l\'accueil, à un seul geste.'],
      ['🗂️', 'Les matières en grille, celles où tu travailles le plus récemment en premier.'],
      ['🫥', 'Les matières sans chapitre sont regroupées sur une ligne, au lieu de prendre toute la page.'],
      ['📘', 'Touche une matière : ses chapitres, les archives, et la création d\'un chapitre (avec photos ou express).'],
    ],
  },
  {
    v: '3.8', date: '27 décembre 2026', titre: 'Ta série 🔥',
    items: [
      ['🎯', 'Objectif du jour en XP, réglable (Tranquille, Normal, Sérieux, Intense) : toutes les activités comptent pour la série, même le défi 60 s et les exos de maths.'],
      ['⚡', '« Juste 5 questions » sur l\'accueil : une minute suffit pour garder sa série.'],
      ['🧊', 'Gels de série : ils protègent la série un jour de pause. Une série perdue peut être récupérée le jour même ou le lendemain.'],
      ['🗓️', 'Touche la flamme 🔥 : calendrier, record, paliers, objectif de série et boutique.'],
      ['🎁', '3 quêtes du jour qui changent chaque jour, et un coffre surprise quand elles sont finies.'],
      ['💎', 'Des gemmes à gagner (objectif, quêtes, paliers, niveaux) pour acheter des gels ou du double XP.'],
      ['⚡', 'Chapitre express : juste un titre, et l\'IA prépare le chapitre d\'après le programme. Elle peut aussi proposer la liste des chapitres de l\'année.'],
      ['🔔', 'Rappels plus variés, et un rappel à 21 h 30 si ta série est en danger (désactivable).'],
    ],
  },
  {
    v: '3.7', date: '27 décembre 2026', titre: '102 succès',
    items: [
      ['🏅', 'Plus de 100 succès à débloquer (au lieu de 18), rangés en catégories : régularité, réponses, sessions et défis, chapitres, écrit et rédaction, maths, vie scolaire, niveaux… et des succès secrets.'],
      ['🎯', 'Barre de progression sur chaque succès, « Bientôt débloqués » pour savoir quoi viser, et filtre Débloqués / À débloquer.'],
      ['💰', 'Chaque nouveau succès rapporte de l\'XP (25, 50 ou 100).'],
    ],
  },
  {
    v: '3.6', date: '14 décembre 2026', titre: 'Moyennes corrigées',
    items: [
      ['🧮', 'Les moyennes suivent les règles de Pronote : notes de coefficient 0 ignorées, « Abs. zéro » et « Non rendu zéro » comptés 0, notes bonus et facultatives, notes ramenées ou non sur 20.'],
      ['🎯', 'Le simulateur part des moyennes affichées par Pronote : sans changement, il affiche exactement les mêmes. « Note à viser » est calculée de la même façon.'],
      ['📈', "La courbe d'évolution se termine sur ta vraie moyenne générale ; si Pronote ne l'affiche pas, l'appli l'estime."],
    ],
  },
  {
    v: '3.5', date: '3 décembre 2026', titre: 'Connexion à Pronote',
    items: [
      ['🌐', "Nouvelle connexion « Avec l'ENT » : tu te connectes à Ma Classe directement dans l'appli, sans ordinateur (expérimental)."],
      ['🖼️', "QR code en image : génère le QR code sur ton téléphone, fais une capture d'écran et choisis-la."],
      ['🔑', 'Connexion avec un identifiant et un mot de passe Pronote, pour les établissements qui en donnent.'],
    ],
  },
  {
    v: '3.4', date: '1er décembre 2026', titre: 'Atelier de rédaction',
    items: [
      ['✍️', "Atelier de rédaction (onglet S'entraîner) : dissertation, commentaire, essai, réponse argumentée, synthèse, résolution de problème… Sujet proposé par l'IA, tapé ou pris en photo ; on travaille une partie (problématique, plan, introduction, paragraphe, conclusion) ou la copie entière ; correction détaillée par l'IA (note, méthode, passages à revoir, orthographe, exemple d'amélioration) et suivi des versions."],
      ['🎯', 'Réponses écrites plus tolérantes : CO2 = dioxyde de carbone = gaz carbonique, O2 = dioxygène, H2O = eau… et les fautes d\'orthographe courantes sont acceptées (« dyoxyde »).'],
      ['⏱️', 'Défi 60 s corrigé : les questions ne changent plus toutes seules.'],
      ['⌨️', 'Le clavier ne cache plus ce que tu écris : la page remonte automatiquement.'],
      ['🆕', 'Cette page de nouveautés.'],
    ],
  },
  {
    v: '3.3', date: '30 novembre 2026', titre: 'Révision plus exigeante',
    items: [
      ['🧠', 'Mode « Sans QCM » : la question seule, tu réponds dans ta tête puis tu t\'évalues. Mode progressif : QCM au début, puis sans les choix.'],
      ['✍️', 'Onglet Définitions : on écrit la réponse, l\'appli vérifie les mots-clés du cours.'],
      ['☑️', 'QCM à plusieurs bonnes réponses ; difficulté Accessible / Normal / Exigeant ; case « J\'ai hésité » ; indices.'],
      ['📘', 'Le cours présenté en fiches (sommaire, une partie à la fois, « À retenir ») et le mode « Réciter une partie ».'],
      ['🖼️', 'Photos du cours : les revoir, masquer des zones pour l\'IA, surligner, annoter, rogner, pivoter, puis compléter ou refaire le chapitre.'],
      ['🛡️', "Consignes de l'IA réécrites matière par matière ; questions sans contexte (graphique, document) écartées et récupérables ; « Vérifier ce chapitre »."],
      ['⚖️', 'Vrai/faux : la correction est toujours affichée quand l\'affirmation est fausse.'],
    ],
  },
  {
    v: '3.2', date: '30 novembre 2026', titre: 'Vocabulaire et garde-fous',
    items: [
      ['📒', 'Listes de vocabulaire tapées ou en photo, verrouillables ; « Écris le mot » et QCM de ta liste.'],
      ['🛡️', "Double vérification des questions par l'IA, tri rapide, signalement, modification, annulation du dernier ajout."],
      ['🎓', 'Ta classe et la quantité de questions sont prises en compte par l\'IA.'],
    ],
  },
  {
    v: '3.1', date: '28 novembre 2026', titre: 'Plusieurs IA',
    items: [
      ['🔑', 'Clés ChatGPT, Claude, Mistral et OpenRouter en plus de Gemini, avec passage automatique à la clé suivante.'],
    ],
  },
  {
    v: '3.0', date: 'Novembre 2026', titre: 'Les grandes fonctions',
    items: [
      ['🏫', 'Ma classe : cours partagés automatiquement et notes pour les autres.'],
      ['📚', 'Devoirs Pronote, ENT (Skolengo) et ajoutés à la main.'],
      ['⏳', 'Génération en arrière-plan qui reprend toute seule, avec notification.'],
      ['🧮', 'Exos de maths en 5 niveaux et exercices avec méthode en maths et en physique.'],
      ['🚌', 'Horaires de bus en photo, simulateur de moyenne, groupes pour le sac, nouvelles questions chaque jour.'],
    ],
  },
];
export const LATEST = VERSIONS[0].v;
export const hasNews = () => (S.settings.seenLog || '') !== LATEST;
export function markSeen() { S.settings.seenLog = LATEST; commit(); }

// Bandeau sur l'accueil après une mise à jour
export function NewsBanner() {
  const { C, go } = useApp();
  if (!hasNews()) return null;
  const v = VERSIONS[0];
  return (
    <Pressable onPress={() => go({ name: 'news', back: 'home' })} style={{ backgroundColor: C.priSoft, borderRadius: rad(18), padding: 14, marginBottom: 12, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Text style={{ fontSize: 26 }}>🆕</Text>
      <View style={{ flex: 1 }}>
        <Text style={{ color: C.priInk, ...T9(), fontSize: 15 }}>Nouveau : {v.titre}</Text>
        <Text style={{ color: C.muted, fontSize: 13 }} numberOfLines={2}>{v.items.slice(0, 3).map((i) => i[0]).join(' ')} Touche pour voir ce qui a changé.</Text>
      </View>
      <Pressable hitSlop={10} onPress={markSeen}><Text style={{ color: C.muted, fontSize: 16 }}>✕</Text></Pressable>
    </Pressable>
  );
}

export function News() {
  const { C } = useApp();
  React.useEffect(() => { flag('news'); markSeen(); }, []);
  return (
    <View>
      {VERSIONS.map((v, k) => (
        <Card key={v.v}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <H2 style={{ flex: 1, marginBottom: 0 }}>{v.titre}</H2>
            {k === 0 && <View style={{ backgroundColor: C.pri, borderRadius: rad(999), paddingHorizontal: 8, paddingVertical: 2 }}><Text style={{ color: '#fff', fontWeight: '800', fontSize: 11 }}>NOUVEAU</Text></View>}
          </View>
          <Txt muted style={{ fontSize: 12, marginBottom: 6 }}>Version {v.v} · {v.date}</Txt>
          {v.items.map(([i, t], j) => (
            <View key={j} style={{ flexDirection: 'row', gap: 10, paddingVertical: 5 }}>
              <Text style={{ fontSize: 16 }}>{i}</Text>
              <Txt style={{ flex: 1, fontSize: 14, lineHeight: 20 }}>{t}</Txt>
            </View>
          ))}
        </Card>
      ))}
    </View>
  );
}
