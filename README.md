# Petal — Vision Board

Starter React + TypeScript pour construire un vision board annuel, avec une interface pastel inspirée de la palette fournie.

## Démarrer

Prérequis : Node.js 20.19+ ou 22.12+ recommandé.

```bash
npm install
npm run dev
```

Puis ouvrir l'URL affichée par Vite (généralement http://localhost:5173).

## Commandes

```bash
npm run dev       # serveur de développement
npm run build     # vérification TypeScript + build de production
npm run preview   # prévisualiser le build
npm run lint      # ESLint
node --test tests/arc.test.mjs  # tests des dates et statistiques des arcs
```

## Structure

```text
src/
├── app/
│   └── App.tsx                 # composition de l'application
├── components/
│   ├── layout/
│   │   └── Sidebar.tsx
│   └── ui/
│       ├── ProgressBar.tsx
│       └── Modal.tsx
├── features/
│   ├── dashboard/
│   │   ├── DashboardPage.tsx    # page d’accueil
│   │   └── components/
│   │       └── DashboardWelcome.tsx
│   └── goals/
│       ├── components/
│       │   ├── GoalsPageHeader.tsx
│       │   ├── OverviewPanel.tsx
│       │   ├── GoalCard.tsx
│       │   ├── GoalForm.tsx
│       │   └── StepList.tsx
│       ├── data/
│       │   └── initialGoals.ts
│       ├── hooks/
│       │   └── useGoals.ts
│       ├── services/
│       │   └── goalStorage.ts
│       └── types/
│           └── goal.ts
├── styles/
│   └── global.css
├── main.tsx
└── vite-env.d.ts
```

## Fonctionnalités incluses

- Dashboard, page d’accueil : profil, routines quotidiennes, tâches manuelles ou organisées par IA,
  notes, règles de l’arc actif et agenda Google Calendar en lecture seule.
- Goals : progression annuelle et gestion des objectifs.
- Routines : timeblocks quotidiens ou routines sans horaire, avec une fréquence
  par tâche (quotidienne, jour de semaine ou intervalle après réalisation). Les
  tâches dues apparaissent sur le Dashboard ; les coches sont conservées par date
  pour calculer la prochaine échéance. Les chevauchements horaires sont signalés
  sans empêcher l’enregistrement.

- Création d'objectifs avec titre, description, catégorie et image (URL).
- Ajout d'étapes à chaque objectif.
- Validation / dévalidation des étapes.
- Progression calculée automatiquement à partir des étapes.
- Suppression d'un objectif.
- Persistance locale via `localStorage`.
- Filtre « Tous / En cours / Terminés ».
- Mise en page responsive.
- Onglet Arcs : défis datés, règles quotidiennes et hebdomadaires à fréquence
  configurable, récompenses et objectifs chiffrés (avec unité facultative) ou
  à accomplir, ajoutables également après la création de l’arc.
- Wishlist : listes personnalisées et envies avec prix, lien et image facultatifs,
  catégories personnelles, recherche et tri. Après 30 jours calendaires, une envie peut être marquée comme
  achetée ou abandonnée ; les décisions restent accessibles et réversibles.

Les listes, envies et catégories sont synchronisées avec le compte Supabase.
Chaque envie peut appartenir à une liste ; les envies existantes restent sans liste
jusqu’à leur affectation. Supprimer une liste conserve ses envies sans liste.
Le filtre par liste s’applique aussi aux indicateurs.
Sur une base existante, appliquer la migration
`supabase/migrations/202612240003_wishlist_documents.sql` avant de l’utiliser.
Les indicateurs comptent les envies en attente et les économies correspondant
aux envies abandonnées. Les cartes peuvent être modifiées ou supprimées depuis
leur menu ou par clic droit.

Les arcs sont synchronisés avec le compte Supabase. Pour une base existante,
appliquer la migration `supabase/migrations/202612230005_arc_documents.sql`
avant de les utiliser. Un seul arc peut être actif à la fois ; les règles
hebdomadaires sont suivies par semaine calendaire (du lundi au dimanche). La
modification de leur fréquence s’applique à toutes les semaines de l’arc.
Les règles peuvent être ajoutées, renommées ou supprimées pendant l’arc : leur
renommage conserve le suivi, tandis que leur suppression efface ce suivi et
recalcule les statistiques de l’ensemble de l’arc.
Sur le Dashboard, les règles hebdomadaires ne comptent qu’une fois par jour :
décocher annule la contribution de ce jour. La règle reste visible le jour où
elle est cochée, puis disparaît les jours suivants lorsque sa cible est atteinte.
À la création, le mode Soft met la série en pause les jours incomplets. Le mode
Hard propose de recommencer après un jour incomplet, sans redémarrage automatique :
après confirmation, la tentative précédente est archivée et une nouvelle commence
avec la même durée, les mêmes règles et récompenses, mais sans coches ni progression
d’objectifs. Un jour est considéré incomplet le lendemain si une règle quotidienne
n’a pas été cochée. Les arcs créés avant ces modes conservent leur calcul de série.

## Configuration du Dashboard

Appliquer `supabase/migrations/202612240005_dashboard_documents.sql` sur une
base existante. Les routines, tâches et notes sont enregistrées dans Supabase ;
les arcs restent partagés avec la page Arcs. Sans configuration externe, les
tâches manuelles, routines, notes et arcs restent disponibles.

Pour enregistrer l’ordre personnalisé des modules de la barre latérale sur une
base existante, appliquer `supabase/migrations/202612240007_navigation_order.sql`
dans l’éditeur SQL Supabase (ou via les migrations du projet). Cette migration
autorise la clé `navigation_order` sans modifier les documents existants. Après
son application, réessaie le déplacement pour enregistrer l’ordre.

### Google Calendar

1. Dans Google Cloud, créer un projet, activer Google Calendar API et configurer
   l’écran de consentement OAuth. Ajouter les utilisateurs de test si nécessaire.
2. Créer un client OAuth **Application Web** et ajouter l’origine exacte de
   l’application (par exemple `http://localhost:5173`) aux origines JavaScript
   autorisées. Le scope demandé est `https://www.googleapis.com/auth/calendar.readonly`.
   La publication peut nécessiter une validation par Google.
3. Appliquer `supabase/migrations/202612240008_google_calendar.sql`. Elle crée
   une table inaccessible aux rôles navigateur pour les connexions chiffrées.
4. Dans les secrets des Edge Functions Supabase, configurer :
   - `GOOGLE_CLIENT_ID` : l’identifiant public du client OAuth ;
   - `GOOGLE_CLIENT_SECRET` : le secret de ce même client, uniquement côté serveur ;
   - `GOOGLE_CALENDAR_ALLOWED_ORIGINS` : les origines exactes autorisées,
     séparées par des virgules, par exemple `http://localhost:5173,https://vision.example.com`
     (sans chemin ni barre finale) ;
   - `GOOGLE_CALENDAR_ENCRYPTION_KEY` : une clé aléatoire de 32 octets encodée en
     base64. On peut en générer une avec
     `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"`.
     Conserver cette clé de façon sûre : la remplacer sans migration rend les
     connexions existantes indéchiffrables.
5. Déployer la fonction avec
   `supabase functions deploy google-calendar --no-verify-jwt`. La fonction
   vérifie elle-même le jeton Supabase et l’accès au profil via les règles RLS
   avant toute opération ; elle refuse aussi les origines non configurées.
6. Renseigner l’identifiant public dans `VITE_GOOGLE_CLIENT_ID` dans `.env.dev`
   et/ou `.env.prod`, puis redémarrer ou reconstruire l’application. Ne jamais
   placer les secrets serveur ni la clé de chiffrement dans un fichier Vite,
   dans Git ou dans le navigateur. Les fichiers `.env.*` sont ignorés par Git :
   si l’hébergeur construit l’application depuis le dépôt, configurer aussi
   `VITE_GOOGLE_CLIENT_ID` dans ses variables d’environnement de build, puis
   lancer un nouveau déploiement. Le secret Supabase `GOOGLE_CLIENT_ID` ne
   configure pas le build du navigateur.
7. Dans Profil et paramètres, reconnecter Google Calendar et choisir les
   agendas. Tous sont sélectionnés par défaut ; après modification, seuls les
   choix explicites restent sélectionnés, y compris si un nouvel agenda apparaît.
   La sélection est propre au compte Vision. L’autorisation Google reste une
   autorisation de lecture de tous les agendas accessibles ; la sélection
   contrôle les événements consultés par Vision, pas la portée du consentement.

La connexion et la sélection sont conservées après actualisation et
reconnexion à Vision. Les événements du jour sont chargés à la connexion et
au changement de jour, puis sur demande avec « Actualiser l’agenda ».
La déconnexion Google révoque l’accès et supprime la connexion enregistrée.
Si Google ne fournit pas de jeton de renouvellement, révoquer l’accès de
l’application dans les autorisations du compte Google puis la reconnecter.
En mode test OAuth externe, l’autorisation Google expire après sept jours ;
une révocation ou une expiration impose également une nouvelle connexion.

Si Google refuse le client OAuth, vérifier que `GOOGLE_CLIENT_ID` dans les
secrets Supabase est identique à `VITE_GOOGLE_CLIENT_ID`, et que
`GOOGLE_CLIENT_SECRET` appartient à ce même client Google Cloud de type
Application Web. Après une modification de variable `VITE_`, redémarrer
Vite ou reconstruire l’application. Ne pas partager le secret.

### IA : Brain dump et débrief (Cloudflare Workers + Groq)

Les deux fonctions utilisent le même Worker et la même clé Groq, mais des
instructions distinctes. Le texte du brain dump n’est envoyé qu’après un clic
sur « Organiser en to-do ». Ne pas y inclure de données sensibles.

Dans le Diet Journal, le bouton « Générer le débrief » envoie à Cloudflare et
Groq les repas, calories et protéines de la journée sélectionnée, les objectifs
nutritionnels actuels, le contexte libre et les pesées et activités des sept
jours se terminant à la date sélectionnée, même si le poids est masqué. Les
objectifs actuels peuvent différer de ceux d’une journée passée. Le contexte et
les textes libres peuvent contenir des données de santé sensibles. Le résultat
est enregistré dans le document Supabase du journal ; modifier les données
envoyées invalide les débriefs concernés.
Le débrief est un résumé généré, pas un avis médical. Il est masqué lorsque le
poids l’est, car il pourrait le mentionner.

1. Créer un compte Cloudflare Workers et une clé API dans la
   [console Groq](https://console.groq.com/keys). Vérifier les conditions de
   traitement des données et les tarifs et quotas de ces services avant usage.
2. Dans `workers/brain-dump/wrangler.toml`, remplacer les valeurs publiques :
   - `APP_ORIGIN` : origines exactes autorisées, séparées par une virgule
     (par exemple `http://localhost:5173,https://mon-site.netlify.app`) ;
   - `SUPABASE_URL` et `SUPABASE_ANON_KEY` : URL et clé publique du projet ;
   - `GROQ_MODEL` : identifiant d’un modèle Groq compatible avec le mode JSON,
     à choisir dans la [documentation Groq](https://console.groq.com/docs/models).
3. Depuis la racine du projet, se connecter à Cloudflare et déployer :
   ```powershell
   Set-Location workers\brain-dump
   npx wrangler login
   npx wrangler secret put GROQ_API_KEY
   npx wrangler deploy
   ```
   Saisir la clé Groq uniquement à l’invite. Ne pas placer la clé Groq ou la
   clé Supabase service-role dans le navigateur, les variables `VITE_` ou Git.
   Le seuil est de 10 demandes par minute et par utilisateur, partagé entre les
   deux fonctions ; cette limite Cloudflare est approximative et par localisation.
4. Renseigner l’URL HTTPS affichée au déploiement dans `VITE_AI_WORKER_URL`
   dans `.env.dev` et/ou les variables de build Netlify, puis redémarrer Vite ou
   reconstruire et redéployer le site. Le Worker vérifie la session Supabase et
   l’accès au profil avant d’appeler Groq. Ne tester qu’avec des données fictives.

Pour tester le Worker localement avec l’environnement Wrangler `dev`, créer
`workers/brain-dump/.dev.vars.dev` contenant `GROQ_API_KEY=<clé Groq>`.
Ce fichier est ignoré par Git ; ne jamais le partager. Depuis
`workers/brain-dump`, lancer `npx wrangler dev --env dev`, puis renseigner l’URL
locale affichée par Wrangler (généralement `http://localhost:8787`) dans
`VITE_AI_WORKER_URL` de `.env.dev`. Redémarrer Vite après modification.
Le Worker local contacte toujours le projet Supabase configuré pour `dev` et
Groq : les appels Groq peuvent être facturés. Utiliser uniquement des données
fictives pour les essais.
La mascotte évolue selon les cases cochées sur le total prévu pour l’arc
(règles quotidiennes et fréquences hebdomadaires), avec cinq étapes. Modifier
les dates ou les règles peut donc changer son étape.

## Architecture et évolutions

Le code est organisé par **feature** : la logique métier des objectifs vit dans `features/goals`, tandis que les composants génériques et de mise en page sont séparés.

La persistance est isolée derrière `goalStorage.ts`. Pour brancher plus tard une API Spring Boot, tu pourras remplacer cette implémentation par un client HTTP sans réécrire les composants. Les fonctions de mise à jour restent centralisées dans `useGoals.ts`.

### Prochaines évolutions possibles

- Authentification et synchronisation multi-appareils.
- Upload d'images vers un stockage distant (plutôt que des URLs).
- Dates cibles, priorités et rappels.
- Vue calendrier / timeline.
- Tests unitaires (Vitest) et tests end-to-end (Playwright).
- API REST Spring Boot et base PostgreSQL.

## Palette

Les palettes de l’application incluent Blue et Dreamland. Pour les enregistrer
sur une base existante, appliquer la migration
`supabase/migrations/202612240004_blue_dreamland_palettes.sql`.

| Nom | HEX | Usage |
|---|---|---|
| Vanilla Cream | `#FFF7E6` | fond clair |
| Blush Petal | `#F7C8D3` | accents doux |
| Rosewood | `#B46A72` | accent principal |
| Sage Leaf | `#A8B58A` | succès / progression |
| Misty Sky | `#A9B7C6` | accent secondaire |
| Midnight Lagoon | `#2D3A47` | texte / actions |

Les données de démonstration sont fictives et peuvent être supprimées depuis l'interface.
