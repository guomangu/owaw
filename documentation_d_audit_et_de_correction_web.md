# Référentiel Complet d'Audit, de Débogage et d'Optimisation Web

> **Objectif de ce document :** Fournir à un agent de développement autonome une taxonomie exhaustive des bugs, failles de sécurité, goulots d'étranglement et carences fonctionnelles pouvant affecter une application web, accompagnée de leurs symptômes et de leurs directives de résolution.

---

## Table des matières
1. [Protocole d'Exécution pour l'Agent](#1-protocole-dexécution-pour-lagent)
2. [Sécurité & Confidentialité (AppSec)](#2-sécurité--confidentialité-appsec)
3. [Bugs Logiques, Asynchronisme & Stabilité](#3-bugs-logiques-asynchronisme--stabilité)
4. [Base de Données & Architecture Backend](#4-base-de-données--architecture-backend)
5. [Performance Frontend & Core Web Vitals](#5-performance-frontend--core-web-vitals)
6. [Interface Utilisateur (UI), UX & Responsive](#6-interface-utilisateur-ui-ux--responsive)
7. [Accessibilité (a11y) & SEO Technique](#7-accessibilité-a11y--seo-technique)
8. [Qualité de Code, Maintenabilité & DevOps](#8-qualité-de-code-maintenabilité--devops)

---

## 1. Protocole d'Exécution pour l'Agent

Avant toute modification du code source, l'agent doit appliquer le cycle suivant :
1. **Cartographie** : Identifier la stack technique (frameworks, ORM, base de données, système d'authentification, hébergement).
2. **Diagnostic** : Parcourir chaque section de ce document et consigner les anomalies dans un rapport d'audit avec : `[Sévérité]`, `[Fichier:Ligne]`, `[Description du problème]`, `[Correction prévue]`.
3. **Priorisation** : Traiter les problèmes dans l'ordre strict suivant : **Sécurité > Stabilité/Bugs bloquants > Intégrité des données > Performance > UI/UX > SEO/Accessibilité > Refactoring**.
4. **Validation** : Exécuter les linters, la vérification de types, les tests unitaires/E2E et le build de production après chaque correction atomique.

---

## 2. Sécurité & Confidentialité (AppSec)

### 2.1. Injections de Code et de Commandes
* **Cross-Site Scripting (XSS)** :
  * *À chercher* : Insertion de données utilisateur non assainies dans le DOM (`innerHTML`, `dangerouslySetInnerHTML`, `v-html`, interpolation non échappée dans les templates serveur).
  * *Correction* : Utiliser l'échappement natif du framework ou filtrer le HTML via une bibliothèque reconnue (ex: `DOMPurify`).
* **Injections SQL / NoSQL** :
  * *À chercher* : Concaténation ou interpolation directe de variables dans des requêtes (`"SELECT * FROM users WHERE id = " + req.params.id`) ou passage direct d'objets `req.body` dans des filtres MongoDB (`$ne`, `$gt`).
  * *Correction* : Utiliser exclusivement des requêtes préparées (paramétrées), un ORM typé, et valider le type primitif des entrées.
* **Injection de Commandes OS & Path Traversal** :
  * *À chercher* : Appels à `exec()`, `spawn()`, `eval()`, ou lecture/écriture de fichiers utilisant un nom de fichier fourni par l'utilisateur (`../` permettant d'accéder aux fichiers système).
  * *Correction* : Éviter `exec()`, utiliser `path.basename()` et vérifier que le chemin résolu reste strictement dans le répertoire autorisé.
* **SSRF (Server-Side Request Forgery)** :
  * *À chercher* : Endpoints effectuant un `fetch()` ou `axios.get()` vers une URL passée en paramètre (ex: import d'avatar par URL, webhooks).
  * *Correction* : Bloquer les plages d'IP privées (`127.0.0.1`, `169.254.169.254`, `10.0.0.0/8`) et imposer une liste blanche de domaines.

### 2.2. Authentification & Contrôle d'Accès
* **IDOR (Insecure Direct Object Reference)** :
  * *À chercher* : Endpoints de lecture, modification ou suppression (`/api/invoices/:id`) qui vérifient que l'utilisateur est connecté, mais pas qu'il est le propriétaire de la ressource.
  * *Correction* : Ajouter systématiquement une clause d'appartenance dans la requête (`WHERE id = :id AND user_id = :currentUserId`).
* **Élévation de privilèges / Routes non protégées** :
  * *À chercher* : Endpoints sensibles ou d'administration protégés uniquement par masquage côté frontend sans middleware de vérification de rôle côté backend.
  * *Correction* : Appliquer un contrôle d'accès basé sur les rôles (RBAC) sur chaque route serveur.
* **Gestion défaillante des sessions et JWT** :
  * *À chercher* : Tokens stockés dans `localStorage` ou `sessionStorage` (exposés au XSS), absence de date d'expiration (`exp`), algorithme `none` accepté, ou secrets JWT faibles.
  * *Correction* : Stocker les tokens de session dans des cookies avec les attributs `HttpOnly`, `Secure` et `SameSite=Strict` (ou `Lax`).
* **Protection CSRF manquante** :
  * *À chercher* : Endpoints modifiant l'état (POST, PUT, DELETE) authentifiés par cookies sans vérification de jeton anti-CSRF ou d'en-tête `Origin`/`Referer`.
  * *Correction* : Implémenter des jetons CSRF ou utiliser `SameSite=Strict` combiné à des en-têtes personnalisés.

### 2.3. Exposition des Données & Configuration Serveur
* **Secrets codés en dur ou exposés au client** :
  * *À chercher* : Clés API privées, identifiants BDD, clés privées dans le code source ou dans des variables d'environnement préfixées pour le navigateur (`NEXT_PUBLIC_`, `VITE_`, `REACT_APP_`).
  * *Correction* : Déplacer les secrets dans un fichier `.env` ignoré par Git et les utiliser uniquement côté serveur.
* **Fuite de données dans les réponses API (Excessive Data Exposure)** :
  * *À chercher* : Retour direct d'objets complets de la base de données contenant des champs sensibles (`password_hash`, `reset_token`, `stripe_customer_id`, adresses internes).
  * *Correction* : Utiliser des DTO (Data Transfer Objects) ou des projections explicites (`select`) pour ne renvoyer que les champs strictement nécessaires.
* **Absence de Rate Limiting (Force brute & DDoS applicatif)** :
  * *À chercher* : Routes de connexion, d'inscription, de réinitialisation de mot de passe ou d'envoi d'e-mails sans limitation de requêtes par IP/utilisateur.
  * *Correction* : Mettre en place un limiteur de débit (ex: 5 tentatives par minute sur `/login`).
* **Validation uniquement côté client** :
  * *À chercher* : Formulaires validés en JS dans le navigateur mais acceptant n'importe quel payload JSON malformé sur l'API.
  * *Correction* : Valider toutes les entrées (body, query, params) côté serveur avec un schéma strict (ex: Zod, Joi, Pydantic).
* **Upload de fichiers non sécurisé** :
  * *À chercher* : Upload basé uniquement sur l'extension du fichier ou l'en-tête `Content-Type` falsifiable, sans limite de poids.
  * *Correction* : Vérifier les "Magic Bytes" du fichier, limiter la taille, renommer le fichier avec un UUID et le stocker hors du répertoire d'exécution web (ex: bucket S3).
* **En-têtes HTTP de sécurité & CORS** :
  * *À chercher* : Configuration `Access-Control-Allow-Origin: *` avec `credentials: true`, absence de `Content-Security-Policy` (CSP), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` et `Strict-Transport-Security` (HSTS).
  * *Correction* : Restreindre les origines CORS aux domaines légitimes et configurer les en-têtes de sécurité (ex: via `helmet`).

---

## 3. Bugs Logiques, Asynchronisme & Stabilité

### 3.1. Gestion des Valeurs et Cas Limites (Edge Cases)
* **Déréférencement de `null` ou `undefined`** :
  * *À chercher* : Accès chaînés non sécurisés (`user.profile.avatar.url`) sur des données issues d'une API ou d'une base de données.
  * *Correction* : Utiliser l'optional chaining (`?.`), des valeurs par défaut (`??`) et typer strictement les valeurs nullables.
* **Conditions aux limites sur les collections et chaînes** :
  * *À chercher* : Division par zéro lors du calcul de moyennes sur un tableau vide, chaînes très longues cassant les mises en page ou dépassant les limites SQL (`VARCHAR(255)`), caractères spéciaux/emojis non supportés.
  * *Correction* : Ajouter des gardes sur les tableaux vides et tronquer/valider les longueurs maximales.
* **Erreurs de fuseaux horaires et de dates** :
  * *À chercher* : Manipulation de dates locales au lieu d'UTC, décalages d'un jour lors de la conversion de dates sans heure, formats de date ambigus (`MM/DD` vs `DD/MM`).
  * *Correction* : Stocker et manipuler toutes les dates en UTC (ISO 8601) côté backend et formater selon la locale uniquement à l'affichage.
* **Calculs financiers en virgule flottante** :
  * *À chercher* : Utilisation de `Number` / `float` pour additionner des prix (`0.1 + 0.2 === 0.30000000000000004`).
  * *Correction* : Stocker les montants en centimes (entiers) ou utiliser une bibliothèque décimale dédiée (`decimal.js`, `big.js`).

### 3.2. Asynchronisme, Concurrence et Mémoire
* **Conditions de concurrence (Race Conditions)** :
  * *À chercher* : Double-clic sur un bouton de paiement ou de soumission créant deux commandes ; requêtes de recherche (autocomplétion) dont les réponses arrivent dans le désordre et affichent d'anciens résultats.
  * *Correction* : Désactiver les boutons pendant la requête, implémenter l'idempotence côté API, et utiliser `AbortController` pour annuler les requêtes obsolètes.
* **Promesses non gérées et erreurs silencieuses** :
  * *À chercher* : Appels `async` sans `await` ni `.catch()`, ou blocs `catch (err) {}` vides qui masquent les dysfonctionnements.
  * *Correction* : Capturer toutes les erreurs, les journaliser avec contexte et afficher un retour explicite à l'utilisateur.
* **Fuites mémoire (Memory Leaks)** :
  * *À chercher* : `addEventListener`, `setInterval`, `setTimeout`, `ResizeObserver` ou souscriptions WebSocket créés dans un composant sans nettoyage lors de son démontage (`useEffect` sans fonction de cleanup).
  * *Correction* : Nettoyer systématiquement tous les écouteurs et timers lors de la destruction du composant.
* **Boucles de rendu infinies** :
  * *À chercher* : Mise à jour d'état dans un hook d'effet dont les dépendances changent à chaque rendu (objets ou fonctions recréés à la volée).
  * *Correction* : Stabiliser les dépendances (`useMemo`, `useCallback`) ou sortir les constantes hors du composant.

---

## 4. Base de Données & Architecture Backend

### 4.1. Performance des Requêtes
* **Problème N+1** :
  * *À chercher* : Boucle `for` ou `.map()` exécutant une requête SQL/ORM à chaque itération pour récupérer une relation.
  * *Correction* : Utiliser le chargement groupé (`include`, `JOIN`, `DataLoader`) pour résoudre les relations en une ou deux requêtes.
* **Absence d'indexation** :
  * *À chercher* : Colonnes fréquemment utilisées dans les clauses `WHERE`, `JOIN`, `ORDER BY` ou clés étrangères dépourvues d'index dans le schéma de base de données.
  * *Correction* : Ajouter des index simples ou composites sur les colonnes filtrées et triées.
* **Absence de pagination** :
  * *À chercher* : Endpoints retournant l'intégralité d'une table (`findAll()` sans `limit`/`offset` ni curseur).
  * *Correction* : Imposer une pagination par défaut (ex: `limit=20`, `maxLimit=100`) sur toutes les listes.
* **Sur-sélection de colonnes (`SELECT *`)** :
  * *À chercher* : Récupération de colonnes lourdes (champs `TEXT` volumineux, JSON blobs) inutilement dans les vues de liste.
  * *Correction* : Sélectionner uniquement les champs requis par la vue.

### 4.2. Intégrité et Fiabilité des Données
* **Opérations critiques non atomiques** :
  * *À chercher* : Écritures multiples dépendantes (ex: création d'une commande + mise à jour du stock + débit du solde) exécutées séquentiellement sans transaction.
  * *Correction* : Encapsuler ces opérations dans une transaction de base de données (`BEGIN ... COMMIT / ROLLBACK`).
* **Absence de contraintes d'unicité en base** :
  * *À chercher* : Vérification de l'unicité d'un email ou d'un slug uniquement par une requête `SELECT` préalable dans le code applicatif (faillible en cas de requêtes simultanées).
  * *Correction* : Définir une contrainte `UNIQUE` directement au niveau de la table SQL et gérer l'erreur de violation de contrainte.
* **Suppression de données orphelines** :
  * *À chercher* : Suppression d'un enregistrement parent laissant des enregistrements enfants invalides ou provoquant des erreurs de clé étrangère.
  * *Correction* : Définir explicitement les règles `ON DELETE CASCADE` ou `ON DELETE SET NULL`, ou utiliser le *Soft Delete* (`deleted_at`).

---

## 5. Performance Frontend & Core Web Vitals

### 5.1. Chargement des Ressources et Médias
* **Images non optimisées** :
  * *À chercher* : Images lourdes en PNG/JPEG non compressées, dimensions intrinsèques bien supérieures à la taille d'affichage, absence d'attributs `srcset` / `sizes`.
  * *Correction* : Convertir en WebP/AVIF, redimensionner à la taille cible et activer le chargement adaptatif.
* **Dégradation du LCP (Largest Contentful Paint)** :
  * *À chercher* : Image principale (Hero) chargée en `loading="lazy"` ou chargée tardivement via CSS `background-image`.
  * *Correction* : Appliquer `loading="eager"` et `fetchpriority="high"` sur l'élément LCP visible au-dessus de la ligne de flottaison.
* **Instabilité visuelle / CLS (Cumulative Layout Shift)** :
  * *À chercher* : Balises `<img>`, `<video>`, `<iframe>` ou conteneurs dynamiques sans attributs `width` et `height` ou propriété CSS `aspect-ratio`, provoquant un saut de mise en page au chargement.
  * *Correction* : Réserver systématiquement l'espace vertical avant le chargement du média.
* **Polices web bloquantes (FOIT/FOUT)** :
  * *À chercher* : Chargement de nombreuses variantes de polices externes sans `font-display: swap` ni préchargement.
  * *Correction* : Limiter les graisses chargées, auto-héberger les polices en `.woff2` et utiliser `font-display: swap`.

### 5.2. JavaScript, CSS et Réseau
* **Bundles JavaScript monolithiques** :
  * *À chercher* : Importation statique de pages entières, de modales complexes ou de bibliothèques lourdes (graphiques, éditeurs riches) dès le chargement initial.
  * *Correction* : Implémenter le *Code Splitting* via des imports dynamiques (`React.lazy`, `import()`).
* **Importations de bibliothèques non optimisées** :
  * *À chercher* : Importation complète de bibliothèques utilitaires (`import _ from 'lodash'`, `moment.js`) empêchant le *Tree Shaking*.
  * *Correction* : Remplacer par des fonctions natives modernes, des imports ciblés ou des alternatives légères (`date-fns`, `dayjs`).
* **Re-rendus inutiles (React/Vue/etc.)** :
  * *À chercher* : Contextes globaux mis à jour fréquemment provoquant le re-rendu de toute l'arborescence, ou listes longues rendues sans virtualisation.
  * *Correction* : Découper les contextes, mémoïser les composants coûteux et virtualiser les listes de plus de 100 éléments.
* **Requêtes réseau en cascade (Waterfalls) et absence de cache** :
  * *À chercher* : Requêtes API indépendantes exécutées séquentiellement avec `await` au lieu d'être parallélisées ; absence d'en-têtes `Cache-Control` sur les ressources statiques.
  * *Correction* : Utiliser `Promise.all()` pour les appels indépendants et configurer une politique de cache HTTP adaptée.

---

## 6. Interface Utilisateur (UI), UX & Responsive

### 6.1. Carences d'États d'Interface (Les 4 états obligatoires)
* **Absence d'état de chargement (Loading State)** :
  * *À chercher* : Écran blanc ou données figées pendant une requête réseau.
  * *Correction* : Afficher des *Skeletons* ou indicateurs de chargement contextuels.
* **Absence d'état vide (Empty State)** :
  * *À chercher* : Tableau ou liste vide s'affichant comme un espace blanc sans explication ni action.
  * *Correction* : Afficher un message clair explicatif accompagné d'un bouton d'action (ex: "Aucun projet trouvé. Créer votre premier projet").
* **Absence d'état d'erreur (Error State)** :
  * *À chercher* : Échec d'appel API silencieux ou crash global de l'application (écran blanc complet).
  * *Correction* : Implémenter des *Error Boundaries* et afficher des messages d'erreur compréhensibles avec une option "Réessayer".
* **Absence de retour d'action (Feedback utilisateur)** :
  * *À chercher* : Sauvegarde, suppression ou copie dans le presse-papier sans confirmation visuelle.
  * *Correction* : Ajouter des notifications temporaires (*Toasts*) ou des états de confirmation inline.

### 6.2. Ergonomie, Formulaires et Responsive
* **Débordements horizontaux sur mobile** :
  * *À chercher* : Conteneurs avec largeurs fixes (`width: 800px`), tableaux larges sans `overflow-x: auto`, ou mots longs sans `overflow-wrap: break-word` provoquant un scroll horizontal sur écran étroit (`320px` - `375px`).
  * *Correction* : Utiliser des unités fluides (`%`, `rem`, `minmax()`), `max-width: 100%` et tester la vue mobile.
* **Zones tactiles insuffisantes** :
  * *À chercher* : Boutons, liens de navigation ou icônes cliquables de taille inférieure à `44x44px` sur mobile, ou trop rapprochés.
  * *Correction* : Augmenter le `padding` ou la zone interactive des contrôles tactiles.
* **Formulaires peu ergonomiques** :
  * *À chercher* : Perte des données saisies en cas d'erreur serveur, validation trop agressive avant que l'utilisateur n'ait fini de taper, mauvais type d'`input` sur mobile (`type="text"` au lieu de `type="email"`, `type="tel"`, `inputmode="numeric"`).
  * *Correction* : Préserver l'état du formulaire, valider au `onBlur` puis à la soumission, et utiliser les types HTML5 appropriés.
* **Navigation et modales défaillantes** :
  * *À chercher* : Perte de l'état des filtres/pagination lors du rechargement de la page ou du clic sur "Retour" navigateur ; modales impossibles à fermer avec la touche `Échap` ou un clic à l'extérieur.
  * *Correction* : Synchroniser les filtres/recherches avec les paramètres d'URL (`searchParams`) et gérer la fermeture des modales au clavier.

---

## 7. Accessibilité (a11y) & SEO Technique

### 7.1. Accessibilité (Normes WCAG)
* **HTML non sémantique** :
  * *À chercher* : Utilisation de `<div onClick={...}>` ou `<span>` pour des actions interactives au lieu de `<button>` ou `<a>` ; absence de balises structurantes (`<header>`, `<nav>`, `<main>`, `<footer>`).
  * *Correction* : Remplacer les éléments génériques par leurs équivalents sémantiques natifs.
* **Navigation clavier cassée** :
  * *À chercher* : Suppression de l'anneau de focus (`outline: none`) sans alternative visuelle, ordre de tabulation illogique, focus non piégé dans les modales ouvertes.
  * *Correction* : Conserver ou personnaliser `:focus-visible` et gérer le *Focus Trap* dans les fenêtres modales.
* **Alternatives textuelles et labels manquants** :
  * *À chercher* : Images informatives sans attribut `alt` (ou images décoratives sans `alt=""`), boutons ne contenant qu'une icône sans `aria-label`, champs `<input>` sans `<label for="...">` associé.
  * *Correction* : Associer explicitement chaque contrôle de formulaire à un label et décrire les éléments visuels.
* **Contrastes insuffisants** :
  * *À chercher* : Texte gris clair sur fond blanc ou texte sur image sans superposition sombre (ratio de contraste inférieur à `4.5:1` pour le texte normal).
  * *Correction* : Ajuster les couleurs de premier plan et d'arrière-plan pour respecter les seuils WCAG AA.

### 7.2. Référencement Naturel (SEO Technique)
* **Métadonnées manquantes ou dupliquées** :
  * *À chercher* : Balises `<title>` et `<meta name="description">` absentes, vides ou identiques sur toutes les routes du site.
  * *Correction* : Générer des titres et descriptions uniques et pertinents pour chaque page.
* **Structure des titres (Hn) incohérente** :
  * *À chercher* : Absence de balise `<h1>`, plusieurs `<h1>` par page, ou saut de niveaux hiérarchiques (`<h1>` suivi directement d'un `<h4>` pour des raisons purement esthétiques).
  * *Correction* : Respecter une hiérarchie logique (`h1` > `h2` > `h3`) et utiliser CSS pour la taille des polices.
* **Problèmes d'indexation et de partage** :
  * *À chercher* : Absence de fichiers `robots.txt` et `sitemap.xml`, absence de balises `<link rel="canonical">` (risque de contenu dupliqué), absence de balises Open Graph (`og:title`, `og:description`, `og:image`), ou attribut `lang` manquant sur la balise `<html>`.
  * *Correction* : Générer dynamiquement le sitemap, définir l'attribut `lang` (ex: `<html lang="fr">`) et configurer les balises sociales et canoniques.
* **Liens morts et redirections** :
  * *À chercher* : Liens internes menant vers des pages 404, chaînes de redirections multiples (301 -> 301 -> 200), ou absence de page 404 personnalisée renvoyant le bon code statut HTTP `404`.
  * *Correction* : Corriger les URL brisées et s'assurer que les pages introuvables renvoient un vrai statut HTTP 404 (et non 200).

---

## 8. Qualité de Code, Maintenabilité & DevOps

### 8.1. Hygiène du Code Source
* **Contournement du typage et erreurs de lint** :
  * *À chercher* : Utilisation abusive de `any`, `@ts-ignore`, `@ts-expect-error` non justifiés, variables non utilisées, avertissements du linter ignorés.
  * *Correction* : Typer strictement les interfaces et résoudre tous les avertissements de compilation.
* **Code mort et résidus de débogage** :
  * *À chercher* : `console.log()` en production, blocs de code commentés, fonctions ou composants jamais importés, fichiers orphelins.
  * *Correction* : Supprimer le code mort et remplacer les logs de débogage par un logger structuré côté serveur.
* **Duplication et complexité excessive** :
  * *À chercher* : Logique métier dupliquée entre plusieurs composants/routes, fonctions dépassant 100 lignes avec imbrications profondes (`if/else` imbriqués), valeurs magiques codées en dur.
  * *Correction* : Factoriser la logique partagée dans des fonctions utilitaires/services et nommer les constantes.

### 8.2. Dépendances, Environnement et Déploiement
* **Vulnérabilités dans les dépendances tierces** :
  * *À chercher* : Paquets obsolètes présentant des failles de sécurité connues (via `npm audit`, `pip-audit`, `composer audit`, etc.).
  * *Correction* : Mettre à jour les dépendances vulnérables vers leurs versions corrigées et vérifier la non-régression.
* **Gestion des variables d'environnement** :
  * *À chercher* : Variables d'environnement utilisées dans le code sans vérification au démarrage (provoquant un crash tardif en cours d'exécution) et absentes du fichier `.env.example`.
  * *Correction* : Valider toutes les variables d'environnement au lancement du serveur et maintenir `.env.example` à jour.
* **Exploitation en production** :
  * *À chercher* : Absence d'endpoint de santé (`/api/health`) pour le monitoring, absence de gestion propre de l'arrêt du serveur (`SIGTERM` / `SIGINT` fermant proprement les connexions BDD), ou fichiers temporaires/sauvegardes (`.bak`, `.sql`, `.log`) suivis par Git.
  * *Correction* : Implémenter le *Graceful Shutdown*, ajouter un healthcheck et nettoyer le `.gitignore`.