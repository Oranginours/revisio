# Idées en attente (demandées par Gaël, 29 décembre 2026)
Rien de tout ceci n'est commencé. À ne construire que sur demande.

## 1. Lecture guidée du cours
Demande : un guide de révision avec des parties interactives pour relire son cours, très vivant (« juicy »), mental, avec de vrais conseils, bonne ambiance. Pas seulement des questions.

Plan proposé (vue plein écran depuis un chapitre, reprise possible là où on s'est arrêté) :
- **Départ** : « Comment te sens-tu ? » (fatigué / normal / en forme) règle la durée : 1 partie, 2 parties ou tout. Respiration de 20 s, facultative.
- **Voyage** : le personnage avance dans un décor en pixels ; chaque partie du cours a son décor (scènes déjà dans pixel.js).
- **Pour chaque partie** :
  1. Deviner avant de lire : choisir les mots qui font partie du sujet (sans pénalité).
  2. Lire un point à la fois, mots qui apparaissent, mots-clés à découvrir en touchant, puis « Compris » ou « Flou ».
  3. Une activité qui change : phrase à reconstruire, mots à relier, image mentale (10 s les yeux fermés), expliquer à voix haute à son personnage puis cocher ce qu'on a dit.
  4. Écrire son astuce personnelle, gardée dans le cours.
- **Fin** : retour sur les points flous, cartes « À retenir » à retourner, bilan, conseil pour le lendemain, « 5 questions » ou « Terminer ».
- **Conseils** donnés au bon moment par le personnage (se tester, espacer, se demander pourquoi, dormir, téléphone loin). Pas de chiffres inventés.
- **IA facultative** : un appel par chapitre (accroche, analogie, image mentale, moyen mnémotechnique, « pourquoi ? »), uniquement d'après le cours. « Expliquer autrement » sur un point flou. Doit marcher sans IA.
- Technique : `ch.guide` (étapes faites, flous, astuces), XP limité à une fois par partie et par jour, bulles bloquées pendant la lecture, tuile dans S'entraîner, à vider si le cours est remis en forme, pas d'expressions familières.

## 2. Musique dynamique
Demande : des musiques pour le cours et le reste, qui changent selon ce qu'il y a à l'écran. Gaël les génère avec Gemini.
- **Il faut un module audio natif (expo-audio), donc une nouvelle APK.** À regrouper avec le build de la surveillance Pronote en arrière-plan. L'appel doit rester protégé si le module est absent.
- Principe : une boucle par situation, fondu enchaîné d'environ 1,5 s. Réglages : volume, coupure, silence pendant la lecture. Ne pas couper la musique de l'élève sans le demander.
- Couper les débuts et fins calmes des morceaux pour qu'ils bouclent ; mettre au même volume (ils sont vers -12 à -13 LUFS).

Morceaux reçus (dossier `musiques`, tempo et tonalité estimés par logiciel, pas à l'oreille) :
| Morceau | Durée | Tempo | Tonalité | Usage prévu |
|---|---|---|---|---|
| midnight_at_the_desk | 179 s | 81 | fa mineur | lecture du cours |
| the_arbor_s_quickening | 174 s | 99 | fa mineur | progression, changement de partie |
| the_methodical_ascent | 176 s | 118 | mi bémol majeur | questions |
| the_daily_ascent | 162 s | 118 | la bémol majeur | accueil, fin de session |

Manquent : respiration, lecture (seconde boucle), questions version légère, défi 60 s, bonne série, victoire. Tout en fa mineur ou la bémol majeur (mêmes notes), à 80 ou 118 bpm.
