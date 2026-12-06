# 14 — UX TDAH-Friendly & Zéro Friction (référentiel Studio)

> **Chapitre 14** | **Statut :** Obligatoire pour toute page `/studio/*` et page publique | **Maj :** 2026-12-01
> **Voir aussi :** [06_charte_ux_ui.md](./06_charte_ux_ui.md) (tokens, verre empilé) · [10_cms_cartes_studio.md](./10_cms_cartes_studio.md) (ateliers) · [02_regles_ia_pieges.md](./02_regles_ia_pieges.md)
> **Source :** guide technique externe « Conception TDAH-Friendly & Zéro Friction », condensé et adapté à realstackCMS.

## 1. Fondements : réduire la charge cognitive

Trois charges mentales : **intrinsèque** (le métier, incompressible), **extrinsèque** (décoder l'interface — à ramener à zéro), **pertinente** (apprendre le produit — à encourager). Le design vise une charge extrinsèque proche de zéro (effet *Curb-Cut* : ce qui aide un cerveau TDAH aide 100 % des utilisateurs).

| Friction | Réponse obligatoire dans le Studio |
| :--- | :--- |
| Paralysie décisionnelle (loi de Hick) | 3–5 choix max visibles par groupe, 1 seule action primaire, valeurs par défaut intelligentes |
| Saturation mémoire de travail (loi de Miller) | Reconnaissance plutôt que rappel : listes, autocomplétion, aperçus contextuels — jamais retenir une info d'un autre écran |
| Paralysie exécutive | Micro-étapes chronologiques, templates prêts à l'emploi, premier clic guidé |
| Cécité attentionnelle / anxiété d'erreur | UI calme, sauvegarde auto, droit à l'erreur absolu (`Annuler` visible, actions destructrices derrière confirmation) |

Lois appliquées : Jakob (conventions connues), Tesler (la complexité est absorbée par le système, pas transférée), Fitts (cibles ≥ 44–48 px proches du foyer), affordance explicite, seuil de Doherty (< 400 ms de feedback, *optimistic UI*), effet Zeigarnik (barre/liste d'étapes cochables honnête).

## 2. Groupement fractal « grouper les groupes »

Jamais de « mur de champs ». Structure stricte en 3 niveaux (déjà imposée par la charte §3, renforcée ici) :

```text
[NIVEAU 1 — Super-groupe]  titre orienté objectif + phrase d'intention (1 ligne)
  [NIVEAU 2 — Groupe]     carte visuelle, titre court
    [NIVEAU 3 — Contrôle atomique]  3 à 5 contrôles max par carte
```

- **Espacements proportionnels :** 40–56 px entre super-groupes, 20–24 px entre groupes, 12–16 px entre champs d'une même carte, 4–6 px entre libellé et champ.
- **Colonne unique** pour les formulaires (sauf paires indissociables ex. code postal + ville) ; largeur de lecture max ~640–760 px (`MaxContentWidth: 800` dans `theme.ts`).
- **Divulgation progressive en 3 strates :** Strate 1 essentiel (visible, 20 % des réglages couvrant 80 % des cas) → Strate 2 personnalisation (accordéons « Options avancées ») → Strate 3 expert (jamais supprimé, masqué derrière un geste explicite).

## 3. Matrice des contrôles : privilégier la sélection à la saisie

| Nature du choix | Contrôle | À éviter |
| :--- | :--- | :--- |
| Binaire | Interrupteur (toggle) avec effet immédiat | Liste « Oui / Non » |
| 2–4 choix exclusifs | Boutons segmentés / cartes cliquables | Menu déroulant qui cache |
| 5–15 choix connus | Liste déroulante filtrante | Radios non groupés |
| > 15 choix / valeurs dynamiques | Autocomplétion (combobox) groupée | Texte libre sans suggestion |
| Choix multiples (2–8) | Puces sélectionnables (chips) | Sélecteur multi-lignes natif |
| Nombre borné | Boutons `− / +` ou slider + champ synchronisé | Texte non contrôlé |

## 4. Navigation temporelle & menu « boussole »

La navigation suit la **ligne temporelle métier** du projet, du plus amont (structure) au plus aval (diffusion) :

```text
[1. Structure] → [2. Logique] → [3. Forme] → | [4. Données quotidiennes] → [5. Diffusion]
   Entités          Vues/règles     Cartes/Pages |   Contenus            Domaines/mise en ligne
```

Règles du menu du bas (Studio) :

1. **Max 5–6 entrées principales** ; le reste est regroupé dans un écran dédié organisé par catégories (écran « Plus »).
2. **Icône + libellé texte toujours** ; état actif fort (pilule colorée + gras).
3. **Séparation Conception / Exploitation** visible (construire à gauche, utiliser/diffuser à droite).
4. **Guidage doux, jamais de verrouillage rigide** : un repère d'avancement discret (`À configurer` / `En cours` / `Prêt`) ; si l'utilisateur saute une étape, écran d'accueil contextuel bienveillant avec bouton direct vers l'élément manquant — jamais de blocage.
5. Sous-tâches de détail en **tiroir latéral ou édition en ligne**, jamais de rechargement complet ; fil d'Ariane cliquable au-delà de 2 niveaux.

## 5. Vulgarisation du vocabulaire (glossaire Studio)

| Jargon technique | Libellé Studio | Micro-aide |
| :--- | :--- | :--- |
| Entity type / schéma | **Type de fiche** | « Définit les informations à collecter (ex. : un produit). » |
| Field | **Champ** | « Un élément précis de la fiche (titre, prix, photo). » |
| Relation | **Lien vers une autre fiche** | « Relie cet élément à un autre (ex. : un article à son auteur). » |
| View / query | **Liste intelligente** | « Sélectionne, filtre et trie automatiquement vos éléments. » |
| Documents / records | **Contenus** | « Ajoutez et modifiez vos fiches au quotidien. » |
| Slug / path | **Adresse web** | « Le lien utilisé par vos visiteurs pour ouvrir cette page. » |
| RBAC / tokens | **Accès et autorisations** | « Choisissez qui peut voir ou modifier. » |
| Webhook | **Automatisation** | « Quand X arrive → faire Y automatiquement. » |

Règles de rédaction : boutons orientés résultat (**verbe + objet** : « Créer le type de fiche », jamais « OK/Valider ») ; erreurs en 3 parties (quoi + où + comment réparer) ; validation à la sortie du champ, jamais de saisie effacée après erreur.

## 6. Constructeur visuel de briques (zéro code)

Toute configuration logique (filtres de vues, automatisations, blocs de page) se fait par **assemblage de briques visuelles** :

```text
1. SOURCE      →  [▼ Catalogue produits]
        ↓
2. CONDITION   →  [▼ Statut] [▼ est égal à] [En stock]  ET  [▼ Prix] [▼ inférieur à] [50]
                 [+ Ajouter une règle]
        ↓
3. ORGANISATION→  Trier par [▼ Popularité] [▼ Du plus élevé au plus bas] · Limiter à [12]
        ↓
4. SORTIE      →  Afficher en (•) Cartes ( ) Liste ( ) Tableau
```

Principes obligatoires :

1. **Type-Safe UI** : le choix du champ adapte opérateurs et saisie (date → calendrier, nombre → saisie numérique, relation → autocomplétion des fiches existantes).
2. **Pastilles dynamiques** au lieu de syntaxe (`$eq`, `-createdAt`, `{{var}}` jamais tapés).
3. **Aperçu en direct + compteurs** à chaque brique (ex. `240 éléments → 32 → 12`) ; un filtre à 0 est immédiatement visible.
4. **Presets** prêts à l'emploi (« Les plus récents », « Recherche filtrable ») modifiables ensuite.
5. **Manipulation réversible** : monter/descendre (boutons, pas que drag & drop), activer/désactiver, dupliquer.

## 7. Les 5 états de chaque écran

1. **Vide guidé** : jamais de page blanche — 1 phrase d'intention + bouton d'action principal (+ « Charger un exemple » quand pertinent).
2. **Chargement** : squelettes à la forme exacte (zéro CLS) ; > 2 s → indiquer ce qui se passe.
3. **Partiel** : valoriser l'avancement et suggérer la prochaine étape.
4. **Plein** : lecture rapide, recherche instantanée, 1 action primaire.
5. **Erreur bienveillante** : quoi + où + réparer en 1 clic, saisies jamais effacées.

Droit à l'erreur absolu : sauvegarde auto discrète, `Annuler` visible (toast ≥ 6–8 s), corbeille/historique avant destruction, analyse d'impact avant suppression d'un élément utilisé ailleurs.

## 8. Confort sensoriel (WCAG / COGA)

Pas de `#FFFFFF`/`#000000` purs (charte §2) ; texte ≥ 16–17 px, interligne 1.5–1.6, aligné gauche ; contraste AA ≥ 4,5:1 ; rouge réservé aux erreurs bloquantes/destructif, ambre avertissements, bleu info, vert confirmation ; zéro distraction parasite (pas de carrousel auto, pas de pop-up intempestive), respecter `prefers-reduced-motion`.

## 9. Checklist d'acceptation UX (10 tests avant mise en prod)

1. **5 secondes** : un inconnu comprend à quoi sert l'écran et voit l'unique bouton principal.
2. **Groupement fractal** : chaque élément dans une carte logique (3–5 champs max), groupes séparés.
3. **Mémoire zéro** : listes/boutons/autocomplétion pour toutes les valeurs connues, rien à retenir d'un autre écran.
4. **Vulgarisation** : aucun jargon bloquant en strate 1 ; boutons = résultat exact.
5. **Chronologie** : onglets/étapes du plus structurel au plus quotidien.
6. **Zéro code** : configurations complexes réalisables par briques visuelles type-sûres, incassables.
7. **Feedback < 400 ms** + aperçu concret du résultat.
8. **Sécurité & réversibilité** : annuler facile, impact prévenu, saisies sauvegardées.
9. **État vide** : point de départ clair + exemple en 1 clic pour un projet de zéro.
10. **Non-plafonnement** : l'expert retrouve toute la flexibilité en strates 2–3.
