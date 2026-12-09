# 06 — Charte UX/UI, Glassmorphisme Empilé & Accessibilité

> **Chapitre 6** | **Statut :** Obligatoire (synchro `frontend/src/constants/theme.ts` + Livre Blanc UX) | **Maj :** 2026-12-01
> **Usage :** Appliquer à tout écran ou composant React Native / Web. Navigation ancrée & CLS : [05_frontend_spa_offline.md](./05_frontend_spa_offline.md).

## 1. Principes Ergonomiques & « Normalité » Visuelle

- **Loi de Jakob (emplacements canoniques) :** logo / retour accueil en **haut-gauche** ; profil / panier / paramètres en **haut-droite** ; CTA principal en **bas-droite** du conteneur ou sur l'axe de lecture. Affordances explicites : tout élément cliquable doit *ressembler* à un cliquable (contraste, bordure, curseur, hover).
- **Loi de Hick :** masquer la complexité secondaire ; n'afficher au premier plan que l'utile à l'instant $t$ (1 seule intention/action principale par écran ou carte).
- **Loi de Fitts :** cibles d'action larges (≥ `48 × 48 px`), proches du foyer d'attention, espacées d'au moins `8px`.

## 2. Chromie Douce & Glassmorphisme Empilé (Style Apple / « Clouds »)

**Règle :** ne pas utiliser de blanc pur comme fond global ni de noir absolu comme surface ou texte. Les surfaces claires peuvent employer du blanc, le texte sombre doit rester lisible.

### Design Tokens réels `[IMPL]` (`frontend/src/constants/theme.ts`)
| Token | Clair (`Colors.light`) | Sombre (`Colors.dark`) | Rôle |
| :--- | :--- | :--- | :--- |
| `background` / `backgroundElement` / `backgroundSelected` | `#F4F5F7` / `#FFFFFF` / `#e9e8ff` | `#212134` / `#32324d` / `#4a4a6a` | Fond nuancé / sections / sélection |
| `text` / `textSecondary` | `#242936` / `#687081` | `#ffffff` / `#a5a5ba` | Texte principal & secondaire |
| `accent` / `accentSoft` / `accentHover` | `#4945ff` / `#7b79ff` / `#271fe0` | `#7b79ff` / `#9b98ff` / `#a5a3ff` | CTA, focus, liens |
| `glass` / `glassBorder` | `#FFFFFF` / `#E2E5EB` | `#32324d` / `#4a4a6a` | Surface & bordure |
| `danger` / `success` / `warning` | `#d02b20` / `#328048` / `#d9822f` | `#ff9d94` / `#8fd6a9` / `#f0b26b` | Erreurs, confirmations & avertissements |

- **Spacing :** `half: 2`, `one: 4`, `two: 8`, `three: 16`, `four: 24`, `five: 32`, `six: 64`. `MaxContentWidth: 1080`.

### Translucidité Empilée (Assombrissement Optique Naturel) `[SPEC]`
Une **unique couche de verre dépoli translucide** (faible opacité teintée + léger dégradé vertical + filet spéculaire `1px`) est réutilisée à chaque niveau ; leur superposition physique assombrit progressivement chaque niveau imbriqué selon $\alpha_{\text{cumulée}}(n) = 1 - (1 - \alpha)^n$ :

| Niveau | Mode Clair (base albâtre `#F6F7F9` / ciel `#f3f9ff`) | Mode Sombre (base ardoise `#2B303A` / `#0f172a`) | Construction |
| :--- | :--- | :--- | :--- |
| **0 (Fond)** | `#F6F7F9` / `#f3f9ff` | `#2B303A` / `#0f172a` | Canevas de départ doux |
| **1 (Domaine)** | $\approx$ `#EEF0F4` | $\approx$ `#242932` | $1\times$ vitre (`rgba(20,28,44,0.035)` clair / `rgba(10,13,18,0.20)` sombre) + `blur(20..22px) saturate(135..140%)` |
| **2 (Fonctionnel)** | $\approx$ `#E6E9EF` | $\approx$ `#1E222A` | $2\times$ même vitre empilée |
| **3 (Atomique)** | $\approx$ `#DEE2EA` | $\approx$ `#191C23` | $3\times$ même vitre empilée (dernier niveau de carte autorisé) |
| **Bouton / Action** | $\approx$ `#D3D8E3` | $\approx$ `#14171D` (> `#000`) | $4\times$ couche ; `:hover`/`:active` = +4–6 % de voile sombre + renforcement bordure |

- **Bordures spéculaires (`1px`) :** clair `rgba(255,255,255,0.65)` (haut) / `rgba(20,28,44,0.08)` ; sombre `rgba(255,255,255,0.09)` ; ombre diffuse `0 10px 30px rgba(74,159,232,0.12)` ; `radial-gradient` décoratifs avec `pointer-events: none`.
- **Budget GPU & replis :** max **2 couches `backdrop-filter` actives** superposées sur appareils modestes (les couches plus profondes conservent l'empilement alpha translucide sans blur additionnel) ; jamais animer `backdrop-filter` ; repli `@supports not (backdrop-filter: blur(...))` opaque (`#eef6ff` / `#1e293b`) ; respecter `prefers-reduced-transparency` et `prefers-reduced-motion`.

## 3. Cartes Récursives (≤ 3 Niveaux) & Arrondi Unique Normé

1. **Niveau 1 — Carte Domaine (macro) :** thématique ou étape complète, `padding: 24px`, porte l'ancre `id="section-..."`.
2. **Niveau 2 — Carte Fonctionnelle (méso) :** sous-ensemble logique comparable, `padding: 16px`.
3. **Niveau 3 — Carte Atomique (micro) :** unité indivisible / option sélectionnable, `padding: 12px`. **INTERDIT d'imbriquer une carte dans un Niveau 3** (uniquement boutons & tags).
- **Zéro angle vif ($90^\circ$ / `< 10px` interdit) :** cartes L1–L3, boutons, inputs, nav, modales, médias et squelettes partagent un **rayon d'arrondi unique normé** (`--radius-standard: 14px..16px` ; `theme.ts` : `input: 14`, `tag: 16`, `card: 20`, `pill: 9999`).

## 4. Tags, Micro-Labels & Formulaires Progressifs (TDAH-Friendly)

- **Segmentation par Tags :** encapsuler les attributs d'un même niveau en tags arrondis (`--radius-standard` ou `9999px`), alignés en `flex-wrap: wrap; gap: 6px..8px` :
  - *Statut* : voile pastel translucide + texte contrasté même famille (ex. vert sauge + `#1E6B38`).
  - *Contexte / Localisation* : surface empilée + icône `12px` à gauche (`[📍 Lyon]`, `[📦 Lot #402]`).
  - *Métriques / Quantités* : `font-variant-numeric: tabular-nums`.
- **Test de masquage + Micro-label discret :** chaque donnée doit être intelligible **sans label** (formatage explicite : `149,00 € TTC`, `En stock`, icône, position) ET accompagnée d'un **micro-label de réassurance** (`10–11px`, teinte secondaire atténuée, au-dessus/préfixe : `TARIF`, `RÉFÉRENCE`) levant tout doute sans surcharger le scan.
- **Proximité & Formulaires progressifs :** actions (modifier/supprimer/ajouter) en tag collé à la valeur cible, regroupées dans une bulle contextuelle de **1 à 2 champs max** (placeholders évocateurs, zéro formulaire monolithique ouvert en permanence).
- **Zones destructives :** masquées par défaut sous un accordéon discret ouvert sur intention explicite.

## 5. Accessibilité Intergénérationnelle (Personnes Âgées & WCAG AA)

- **Typographie :** texte courant **≥ 17–18px** (micro-labels optionnels `10–11px` uniquement en filet de sécurité non indispensable), titres `24–32px`, interligne `1.5–1.6`.
- **Contraste & Clarté :** WCAG AA (`≥ 4.5:1` texte, `≥ 3:1` titres), jamais d'information uniquement par couleur ; vocabulaire simple, libellés explicites (`Enregistrer mes informations` > `OK`), icônes + texte, retour visible.
- **Focus & Zoom :** cibles ≥ `48 × 48 px`, focus clavier contrasté, utilisable à **200 % de zoom** sans chevauchement, aucune action chronométrée.

## 6. Craft CMS 5 Control Panel — Système éditorial `[IMPL]`

- **Tokens Craft (`craft-tokens.ts`) :** centraliser couleurs de surfaces, typographie, espacements, rayons, ombres, focus et états sémantiques. Les tokens Craft priment dans le Control Panel éditorial, sans casser les tokens de marque du site public ; contraste AA et focus clavier restent obligatoires.
- **CraftSidebar :** navigation persistante à gauche, largeur stable et mode réduit accessible. Employer le vocabulaire métier Craft (`Entrées`, `Catégories`, `Assets`, `Modélisation`, `Paramètres`) et conserver le lanceur rapide `Cmd/Ctrl+K` avec recherche filtrante.
- **Two-Column Entry Editor :** colonne principale dédiée au contenu, `DetailsPane` secondaire pour état, dates, slug et métadonnées. Sur écrans étroits, le panneau passe en tiroir sans perte de contexte ni déplacement des actions principales.
- **Matrix :** offrir les modes `Blocs`, `Cartes` et `Index` sur le même contenu ; réordonner, réduire et éditer les blocs sans perdre leurs valeurs. `SlideOutDrawer` porte les éditions imbriquées et revient à l'éditeur parent à la fermeture.
- **Element Index :** vues `Tableau` et `Cartes` conservent filtres, sélection et personnalisation des colonnes. Les bascules d'affichage doivent être explicites, persistantes et accessibles au clavier.
- **Menus Control Panel & hubs :** le tableau de bord Craft regroupe `Recent Entries`, `Quick Post` et `Queue Monitor` avec le menu utilisateur. La `CraftSidebar` garde une largeur repère de `240px` (compacte `64px`), état actif visible et groupes repliables ; elle ne doit jamais recouvrir le contenu. `Utilities` et `Settings` présentent des outils regroupés en blocs cohérents, avec sous-routes explicites et navigation sans 404.
- **Sources, Inline & Assets :** l'index d'entrées expose la provenance (`Sources`) et permet de passer entre `Structure` et `Inline` sans perdre les sélections. Le concepteur de Field Layout présente clairement tabs, champs, largeurs et règles conditionnelles ; l'éditeur d'image Assets s'ouvre en modal/tiroir et conserve les métadonnées au retour.
- **Dark Mode :** le basculement Craft utilise les tokens sémantiques de surface/texte/focus, persiste la préférence et garde les états actifs, modales et contrôles conformes AA ; ne jamais inverser les couleurs avec des filtres CSS globaux.
- **Parité Control Panel 5.x :** vérifier sidebar réduite/étendue, sous-navigation, fil d'Ariane, Sources, actions d'index, tiroirs latéraux et thème sombre au clavier ; aucun écran de contrôle ne doit générer d'erreur console ou d'hydratation.
- **Validation navigateur :** utiliser le compte administrateur E2E provisionné (`NEON_TESTER_ADMIN_EMAIL` / `NEON_TESTER_ADMIN_PASSWORD`) pour les parcours authentifiés ; journaliser et faire échouer le contrôle sur erreurs runtime, console ou réseau inattendues.
- **Modules unifiés :** Commerce, CRM, Flows, Social, Utilities, Settings et GraphQL conservent `ScreenShell` et `CraftSidebar` comme chrome partagé ; chaque route doit afficher son contenu et rester sans erreur console, réseau ni hydratation.
- **Édition visuelle & livraison :** les marqueurs click-to-edit ouvrent un overlay sans perdre le contexte de prévisualisation ; Releases Pro expose comparaison, publication/rollback ; le diff/sync de configuration projet doit rendre les écarts lisibles et confirmer les changements sans erreurs runtime/réseau.
- **Commerce & intégrations :** paiement checkout, coupon appliqué et confirmation du total doivent rester explicites ; les Edge Hooks affichent leurs livraisons, et les clés API présentent leurs scopes avant création, usage et révocation.
- **Notifications, connaissances & réservation :** signaler clairement le nombre non lu et l’accusé de lecture ; représenter les connaissances en arborescence parent/enfant navigable ; proposer des créneaux réservables avec date, heure et confirmation explicites.
- **Pipelines, temps réel & sauvegardes :** afficher chaque étape de pipeline avec statut et résultat explicites ; les flux SSE doivent signaler la connexion et se fermer au démontage ; les snapshots de sauvegarde doivent permettre prévisualisation du diff et restauration contrôlée.
- **Flows, quotas & DLQ :** un dry-run distingue clairement simulation et exécution réelle ; les quotas de clés API exposent utilisé/restant ; le rejeu DLQ indique le nombre d’éléments et conserve une action de reprise explicite.
- **Analytics & collections :** les funnels distinguent étapes et conversions ; l’attribution UTM reste lisible par source, support et campagne ; les collections sauvegardées ont un nom clair et un résultat de réouverture vérifiable.
- **Email & audiences :** construire les campagnes par blocs ordonnés accessibles, avec aperçu cohérent ; les segments indiquent leurs critères (tags/statut) avant envoi et le nombre ciblé reste explicite.
- **Formulaires, panier & cartes cadeaux :** les embranchements expliquent les champs conditionnels et leurs validations ; le panier confirme les quantités et le total avant paiement ; une carte cadeau affiche solde avant/après utilisation.
- **Audit Craft CMS 5.x :** chaque route Studio conserve `CraftSidebar`, `ScreenShell`, titre `h1` et fil d’Ariane ; l’audit de toutes les routes authentifiées doit rester sans erreur console, runtime ou API 4xx/5xx.
- **Smart Tables & palette :** les tables exposent tri/requête et export CSV lisible ; le lanceur `Cmd/Ctrl+K` s’ouvre au clavier, filtre les destinations et conserve le focus dans une boîte de dialogue accessible.
- **Qualité des écrans Studio :** boutons contrastés AA et visibles, termes/breadcrumbs réellement cliquables, cartes imbriquées bornées, formulaires utilisables au clavier ; la recherche `⌘K` et l’Inbox Notifications doivent s’ouvrir sans erreur réseau ou runtime.
- **Audit Web V2 :** pages publiques conservent leurs métadonnées SEO ; routes Studio restent `noindex` ; absences retournent 404 ; vérifier le reflow à 375/768/1280 px et les quatre états chargement/succès/vide/erreur, sans erreur console/API.
- **Layout de champs & entités :** conserver des tests ciblés sur FieldLayoutDesigner (onglets/largeurs) et EntityCreateBubble (UID normalisé, champs initiaux, rappel de liste) ; corriger le composant source avant de réactiver une spec dont le module manque.

## 7. Checklist UI avant Mise en Production

- [ ] **Jakob / SPA :** conventions canoniques respectées, zéro rechargement de page.
- [ ] **Chromie douce :** zéro `#FFFFFF` en fond clair, zéro `#000000` atteint en sombre.
- [ ] **Verre empilé :** même couche translucide empilée L1→L3→boutons (≤ 2 blurs actifs si appareil modeste) + repli opaque.
- [ ] **Profondeur & Arrondi :** ≤ 3 niveaux de cartes, zéro coin vif, `--radius-standard` uniforme.
- [ ] **Tags & Intuitivité :** données segmentées en tags, test de masquage réussi + micro-labels discrets.
- [ ] **Asynchronisme & Ancres :** micro-spinner adjacent sans CLS, valeur préservée (`opacity: 0.6`), fil d'Ariane ScrollSpy + `scroll-margin-top`.
