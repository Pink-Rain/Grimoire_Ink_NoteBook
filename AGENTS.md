# Notes pour l'agent qui code Note Book

La personne dirige le projet et décide de tout ce qui touche au design et aux fonctions. Elle tient un document
de passation (hors dépôt) avec les décisions de design ; la maquette validée est un artefact claude.ai.
- Maquette de l'app : https://claude.ai/artifact/4ZfRqhQYHPnNbXPTPeN2yo (recopiée dans `maquette/`, identique au 1er déc. 2026)
- Design (planches) : https://claude.ai/artifact/EtQ7BVkJg9NcZJ2i4GBLnN (ne pas y toucher sans demande)
- Depuis la 0.4.0, l'app est en avance sur la maquette et sur la passation : ce qui est ajouté vit dans `app/` et
  dans les retouches de `scripts/port-maquette.mjs`. En cas de doute, le code du dépôt fait foi.
Langue du projet : français (code commenté en français, textes de l'app en français).

## Comment l'app est faite (depuis la 0.2.0)

**L'app est la maquette.** La maquette validée (artefact claude.ai) est recopiée telle quelle dans `maquette/`
(index.html, ink.js, sceau.js, etiquettes.js, menu/, encre/). `scripts/port-maquette.mjs` en fabrique l'app dans
`web/` (pas dans le dépôt) : le script principal devient `web/notebook.js`, avec une liste de **retouches** précises
(bibliothèque vide au départ, enregistrement sur l'appareil, livre neuf, vocaux réels, gros fichiers, plein écran…).
Si la maquette change à un endroit retouché, le script s'arrête et dit lequel : adapter la retouche, jamais
`maquette/` à la main. Pour reprendre une nouvelle maquette : la relire (Artifact read), la recopier dans `maquette/`,
relancer `npm run app`, vérifier.

Ce que l'app ajoute (`app/`, copié dans `web/`) :
- `host.js` : enregistrement (remplace localStorage) ; les données « data: » de plus de 4 Ko (images, vocaux,
  fichiers) deviennent des médias à part (`nbmedia:<clé>`, clé = empreinte) ; chaque élément reçoit sa date de
  modification `_m` (et `db._stamps` pour les collections-objets et l'ordre) pour la synchro.
- `merge.js` : la fusion de deux versions (élément par élément, le plus récent gagne ; « deleted » se propage ;
  l'ordre suit le côté changé en dernier, les nouveaux à la fin). Tests : `src/sync/merge.test.ts`.
- `ext.js` : livre neuf (`nbCreateBook`), vocaux (`nbRec`, `togglePlay`), Réglages (Synchronisation, Mises à jour),
  synchro Drive (`NBSync`, fichier `notebook.json` + un fichier par média dans appDataFolder), intégrations réelles
  (au toucher), ouverture des fichiers joints, bouton Retour Android (`nbBack`).
- `organiser.js` : étiquettes réglées depuis la note (pop-up), favorites (`note.fav`, Réglages de la note),
  tableaux de bord du livre (vue `book`) et de chaque chapitre (vue `chap`, `state.chap`) : même code (`nbRenderGarde(nbLieu())`),
  modules propres à chacun (`db.garde[id du livre ou du chapitre]`) ; l'Atelier s'ouvre depuis le tableau de bord (pinceau ;
  celui d'un chapitre : `state.nbAtChap`, lien « Atelier du livre ») ; plus d'Atelier ni de tronçon Brouillon dans le menu :
  en bas, « Pages volantes » (`nbVolantes()`, boot.js) ; + discret en dernière ligne de chaque chapitre du menu (`data-nbadd`) ;
  règle d'une page : l'entonnoir en haut à droite de la page (pop-up). Atelier › Sommaire (glisser = `parentId`/`order`, ✕ = `deleted` + `delBy`, remis depuis la corbeille), règles des pages
  (`page.rule` : `{ mode: 'lie' | 'miroir', tag, op, val, scope }` ; `op` selon la sorte : eq (Choix), coche/pascoche,
  passe/auj/avenir/semaine/mois/sansdate (Date, Automatique), plus/moins (Nombre), min (Note), contient (Texte), a ;
  `nbMatches()`, `nbRehome()` déplace les notes des pages liées, `nbGiveValue()` donne la valeur de la page, `nbPageNotes()` pour les miroirs). Le sommaire `nbToc(livre, edit)` : éditable dans Atelier › Sommaire (seul endroit pour créer, renommer —
  double-clic / appui long —, glisser ⋮⋮, ✕ corbeille, règles) ; en lecture seule et cliquable dans le module Sommaire
  de la page de garde. Étiquette Case à cocher : sur la ligne du titre de la note (`nbCaseWrap`, boot.js), cochée au toucher. Page de garde = `renderBook`
  remplacée (et `nbRenderChap` pour un chapitre) : grille de 6 colonnes, modules `db.garde[livre]` = `[{ id, kind, span: 2|3|4|6, … }]`, mode « arranger ».
- `regard.js` (0.6.0) : le « regard », une condition commune aux règles des pages et aux modules
  (`{ k, tag, op, val, n, sauf }`, `nbMatches`, `nbPhrase`/`nbRuleText`, pop-up `nbCondHTML`) ; `nbRehome()` (pages liées :
  sœurs, puis pages qui attirent — `rule.scope` = 'soeurs' | id d'un chapitre au-dessus | 'livre' ; valeur donnée à une note posée
  à la main, `_nbp` ; toast « Annuler », `nbStay`) ; miroirs (`scope` parent | livre | tous) ; « Pas avant le » (`note.until`, `nbBack`).
  Les notes rouvertes et les pages visitées restent sur l'appareil (localStorage `nb-ouvertes`, `nb-vues`).
- `formes.js` (0.6.0) : ordre des notes (`nbSortNotes`), formes des modules (`m.forme`, `ordre`, `limite`, `dateSrc`, `groupTag`,
  `pxTag`), modules `notes` (`m.regard`, `m.scope`), `repart` (filtre `state.nbFiltre`), `pages`, `une` ; tableau de bord en mosaïque
  (`nbPackGarde`) ; `db.gardeModele[livre]` ; Réglages de la page (`page.vue` : `ordre`, `ordreTag`, `nouv`) ; une note à la fois
  (`state.nbOne`) ; pages liées d'un coup (`nbCreateSerie`, `rule.serie`).
- `regard.js` (suite) : trois tiroirs `tiroirs: { toutes, une, aucune }` (`nbR`, `nbMatchR`, `nbPhraseR`, `nbRegardHTML`) ;
  règles `mode: 'reflet'` (`page`), `reste`, `attente` / `depuis` (l'aperçu), `note.passages` ; page de repos (`page.vue.repos`) ;
  gestes d'arrivée (`page.vue.arrivee`, `nbArrive`).
- `pages.js` : Réglages de la page (`page.vue` : forme, groupe, ordre, montrer, plus, resume, dateSrc, nouv, modele, arrivee, main,
  voisines, repos ; `page.etat`), formes de page, intercalaires / onglets, glisser vers les onglets des pages liées / un intercalaire /
  le menu, Rangement « aussi dans », Pages volantes par livre (`nbDrafts`, `state.nbDraftBook`), livre `b-griffonnees`.
- `modules.js` : Aujourd'hui, pioche (`note.pioche`), micro-saison, Ce qui a bougé, filtre, matin/soir (`m.soir`, `m.soirH`),
  modules proposés (`db.gardeNon`), style (`m.style`), taille (`m.taille`), résumé (`m.resume`).
- `types.js` : le type Observation (`{ t: 'observe', a, av, b }`), l'objectif par semaine du Suivi d'habitudes (`b.obj`).
- `gestes.js` (0.6.2) : les gestes sur une note. Clic = agir (plus de pop-up au simple clic sur une étiquette) ;
  double-clic / double toucher (`nbDouble`, détection maison au téléphone) = modification sur place (`startInline`), le
  curseur là où l'on a touché (`nbCaretAt`) ; sur une étiquette : texte/nombre modifiés à leur place (`nbTagInPlace`, `.nbtv`),
  les autres sortes dans `nbTagEditHTML(n, i)` (une seule étiquette), un lien dans le menu ; le verso d'une note retournée se
  modifie sur place (faces échangées, `persist` remet le recto à sa place). Clic droit / appui long (retouche du port) = menu de
  la note `nbCtxOpen` : c'est le formulaire (`form.ctx`, `formHTML` remplacé par `nbCtxHTML`) en trois rubriques — Style
  (presets, fond, contour, autocollants), Étiquettes, Paramètres (réglages + largeur, rangement) — puis « Ouvrir en grand »
  (le formulaire) et la corbeille ; PC : au pointeur, téléphone : feuille du bas ; bouton ⋯ pendant la modification.
  Créer une note passe toujours par le formulaire (bouton +).
- `telephone.js` (0.6.2, chargé en dernier) : le clavier du téléphone. L'app Android est « bord à bord » (Android 15+) : le
  clavier se pose par-dessus la WebView ; `src/App.tsx` réserve sa hauteur en bas (événements `keyboardDidShow/Hide`), la page
  rétrécit. Ici : pas de redessin du formulaire quand seule la hauteur change pendant qu'on écrit (`nbKbResize`, retouche du
  port), champ ou curseur ramené en vue (`nbRevealFocus`), pop-up replacé (`nbPopPlace`, organiser.js, toujours dans l'écran),
  bouton + retiré pendant qu'on écrit (`#app.nbecrit`) ; messages (toasts) lisibles en entier.
- **0.7.0 : le nouvel habit** (maquette « planches » et cahiers A–H ; moins de mots, des dessins ; une phrase qui explique va dans un ⓘ) :
  - `habit.js` : les pièces communes. `nbI` (le ⓘ, bulle `#nbibulle`) ; `nbSel` (menu déroulant) ; `nbChk` (case à cocher) ;
    `nbTabs` (onglets dessinés) ; `nbThumbs` (vignettes fond / contour) ; `nbNotch` (curseur à crans) ; `nbChipsHTML` ;
    `nbFindHTML` (chercher une page / une note) ; `nbWinHTML` ; les icônes `NB_ICONES` / `nbIconSVG` ; les formes de Nombre
    `nbNumFormSVG` ; `nbVisSVG`, `nbGearSVG`.
  - `sortes.js` : le modèle des étiquettes.
    - **Choix** : kind 'choix', ou 'multi' = « plusieurs valeurs » ; `opts.niveaux`, `opts.nombres` ; valeurs `{ id, label, num, precis }`.
      Sur la note : `tg.v`, et `tg.p` pour les nuances « plus précis ».
    - **Nombre** : `opts { unit, min, max, forme, icone }`.
    - **Moment** (kind 'date') : `opts { genre: evenement|emploi|periode, heure, plage, pauses }`.
      Valeur d'un emploi du temps : `{ r, j, d, t, t2 }`.
    - Échelle et Note n'existent plus : `nbMigrateSortes` les convertit au chargement et après chaque synchro. La migration est
      idempotente et donne des identifiants fixes.
    - `numOf` / `emptyValue` sont devenus `let` (retouches du port) et sont remplacés ici.
    - La recherche d'étiquettes : `nbTagSearch`, `nbTagApply`, `nbTagCreate`, `nbPropsHTML`.
    - Les éditeurs de valeur : `nbMomentEditHTML`, `nbNombreEditHTML`, `nbChoixEditHTML`.
  - `atelier.js` (A–C) : Atelier › Étiquettes par familles, tuile ouverte sur une ligne ; une nouvelle étiquette ou un nouveau style
    existe dès qu'il a un nom ; Types en mosaïque ; Styles. Le sommaire éditable (`nbTocEdit`, organiser.js) a, au bout de chaque
    ligne, le nombre de notes, la roue `data-nbtocset` (→ `nbPageSetOpen`) et ✕.
  - `reglages.js` (D–E) : la fenêtre « Réglages de la page » `nbPageSetOpen(ancre, nœud, 'regle'|'vue'|'notes'|'page')` ; un chapitre
    a l'onglet « Chapitre ». Plus d'entonnoir : la phrase de la règle est dans un ⓘ à côté du titre (`.nbh1i`).
    Ordre propre à chaque page : `note.places = { idPage: place }`.
  - `tableau.js` (F) : les réglages d'un module (Réglages · Visuel) ; « + module » avec recherche ; `m.nom` (renommer) ;
    `m.taille = 'grande'`.
  - `note.js` (G) : le petit menu de la note (recherche d'étiquettes en tête), les onglets de Style et de Paramètres, la note en grand.
  - `autres.js` (H) : Réglages de l'app, Chercher partout, le menu de la bibliothèque, Notes griffonnées (une seule page),
    Pages volantes, Corbeille, « Où le ranger ? ».
- **0.7.1** :
  - `boot.js` appelle `render()` une fois tous les fichiers chargés. Sans ça, le premier écran et le menu restaient ceux
    de la maquette.
  - Notes griffonnées garde son sceau dans la bibliothèque : `nbGriffon()` est appelé dès `renderLibrary`.
  - Supprimer un livre (`autres.js`, `nbAutDelBook`) : `book.deleted` et `delBy`, comme pour les chapitres. La Corbeille a
    une section « Livres ».
  - Pinceau `data-nbatpage` (`reglages.js`).
  - Case à cocher dans la zone des étiquettes (`tagGroups`, `sortes.js`). `nbCaseWrap` ne pose plus rien sur le titre.
  - Les nuances `tg.p` vont avec le choix dont elles sont le détail (`nbPrecisOf`, `nbPrecisRowHTML`).
  - Mise en forme `nbFmtRun` (`note.js`, remplace `fmtApply` pour taille, couleur et ⌀). Elle enlève aussi les styles en
    dur de Chrome.
  - `stripH` décode les entités HTML.
  - Pas de + dans les onglets ni dans les intercalaires : le + du bas donne la valeur de l'onglet ouvert
    (`nbTabGives`, `pages.js`).
- **0.7.2** : « Recharger » (mise à jour légère PC) gardait l'ancienne version : après `reloadIgnoringCache`, Chromium reprend de sa
  mémoire les scripts ajoutés par boot.js (mêmes adresses `app://notebook/…`), sans les redemander — ni `clearCache` ni
  `Cache-Control: no-store` n'y font rien (essayé dans Electron 45). `boot.js` les charge donc avec `?r=<instant>` (sauf en
  file://, Android, où chaque version a son dossier). Les scripts écrits dans index.html, eux, sont bien redemandés.
- `boot.js` : attend les données, puis charge, dans l'ordre : notebook.js, habit.js, sortes.js, ext.js, organiser.js, regard.js,
  formes.js, pages.js, modules.js, types.js, gestes.js, atelier.js, reglages.js, tableau.js, note.js, autres.js et telephone.js.
  Quand tout est chargé : `window.NB_READY = true`. `?demo` ouvre avec les livres d'exemple de la maquette (`NB_DEMO`, pour les
  essais). `NB_OUT=<dossier> node scripts/port-maquette.mjs` fabrique ailleurs que dans `web/`. `fonts/` : les polices, sans internet.
- **Noms globaux** : tous les fichiers partagent les mêmes noms (`const`/`function` au niveau du fichier). Ne jamais réutiliser
  un nom de `window.…` : en 0.6.0, `const nbBack` (regard.js) a caché `window.nbBack` et le bouton Retour d'Android ne
  faisait plus rien (devenu `nbRevenue`). `window.nbBack` (ext.js) ferme dans l'ordre : pop-up, arc du +, édition sur
  place, panneau du formulaire, fenêtre, menu, autocollants, « arranger », puis revient en arrière.

Les plateformes :
- **PC** (`desktop/`) : Electron sert `web/` en `app://notebook/`. Données : `userData/notebook/data.json`
  (+ `data.sauvegarde.json` à chaque lancement) et `media/<clé>.txt`. Google : `google.js` (navigateur + 127.0.0.1 + PKCE).
- **Android** (`src/App.tsx`) : une WebView sur `file:///android_asset/web/index.html` (copié par
  `plugins/withWebAssets.js`). Le pont : `src/android/bridge.ts` (window.NBAndroid, fetch des fichiers locaux) ;
  données dans `documentDirectory/notebook/` (`src/android/storage.ts`, médias exclus de la sauvegarde Android) ;
  Google natif (`src/android/google.ts`) ; fichiers joints ouverts par Android (`src/android/files.ts`).
- Dans un navigateur (développement : `npx http-server web` ou équivalent) : localStorage + IndexedDB.

## Fabrication et publication (`.github/workflows/build.yml`)

- Se lance sur `main`, sur une branche `claude/...` si le message du commit contient `[build]`, ou à la main.
  Depuis une session Claude dans le cloud (0.6.2), l'envoi sur `main` n'a déclenché aucune fabrication : la lancer à la main
  (`gh api -X POST repos/Pink-Rain/Grimoire_Ink_NoteBook/actions/workflows/build.yml/dispatches -f ref=main`), puis vérifier
  `releases/latest/download/web-update.json`.
- `check` : `tsc` + `vitest`. `windows` : `expo export -p web` → electron-builder (NSIS) + `scripts/pack-web.mjs`.
  `android` : `expo prebuild` → `gradlew assembleRelease`, signé avec la clé de Note Book.
- Publication dans Releases, étiquette `v<version>` ; sur une branche, en « préversion » (ignorée par les apps).
  Depuis `main`, la page de présentation est remise en ligne avec les liens de la nouvelle version.
- **Numéro de version : seulement dans `package.json`** (`app.config.js` en tire la version Expo et le
  `versionCode` Android : 0.1.0 → 1000, 1.2.3 → 1002003). Il doit augmenter à chaque publication sur `main`.
  Ajouter une entrée dans `src/data/changelog.json` (page « Nouveautés »).

## Mises à jour automatiques

- **PC** (`desktop/main.js`) : d'abord la **mise à jour légère** (`web-update.json` + `web-<v>.gz` : l'app sans
  les dessins, ≈ 600 Ko, qui se recharge) ; si la version demande une coque plus récente (`notebookShell` dans
  `desktop/package.json`) ou d'autres dessins (`web/assets.json`), installateur complet par electron-updater.
  **Augmenter `notebookShell`** dès qu'on modifie `desktop/main.js`, `preload.js` ou les dépendances Electron.
  Ordre du redémarrage (appris sur Dream Map) : enregistrer (`flushRenderer`) → `allowClose = true` →
  `quitAndInstall(true, true)`. Journal : `userData/update.log`. Test local : `NOTEBOOK_TEST_UPDATES=<url>/`.
- **Android** (`src/platform/updates.ts`, `src/android/live.ts`) : d'abord la **mise à jour légère**, avec les mêmes
  fichiers que le PC : l'intérieur de l'app est écrit dans `documentDirectory/web-live/<version>/` et la WebView se
  recharge dessus (« Recharger ») ; sinon elle s'applique au prochain lancement. Les dessins restent ceux de l'APK
  (le pont redirige `encre/` et `menu/illustrations/` vers `file:///android_asset/web/`). Si la version demande un
  nouvel APK (`nbAndroidShell` dans package.json, à **augmenter dès qu'on modifie src/, app.json, plugins/ ou une
  dépendance native**, ou d'autres dessins), l'APK est téléchargé dans le cache de l'app puis Android demande
  confirmation ; les APK sont effacés au lancement suivant.

## Le nom

« Grimoire Ink Notebook » (avant la 0.3.0 : « Grimoire - Note Book ») ; sous l'icône du téléphone, seulement « Ink Notebook » (Grimoire est le nom de la suite). Le dossier des données PC garde l'ancien nom
(`app.setPath('userData', …'Grimoire - Note Book')` dans desktop/main.js) : ne jamais le changer, sinon les livres
disparaissent. `desktop/installer.nsh` retire les anciens raccourcis. Identifiants inchangés :
`com.pinkrain.grimoire.notebook`, projet Google « Grimoire Note Book ». Icône : `assets/icone/` (pile de notes, Nuit),
posée par `plugins/withAppIcon.js` (Android) et `desktop/icon.ico` / `icon.png` (PC).

## Signature Android

- Clé propre à Note Book (alias `notebook`, PKCS12), **jamais dans le dépôt** : secrets GitHub
  `ANDROID_KEYSTORE_BASE64` et `ANDROID_KEYSTORE_PASSWORD`, branchés par `plugins/withReleaseSigning.js`.
  Sans eux la fabrication s'arrête (pas d'APK signé avec la clé de test Expo). SHA-1 :
  `AD:8E:BA:46:36:F0:02:D9:37:27:A9:EE:BB:64:0A:25:D0:22:43:8D`.
- Ne jamais changer de clé : les téléphones refuseraient la mise à jour. Pour le Play Store, utiliser cette même
  clé comme clé de signature de l'app (Play App Signing, « utiliser ma propre clé »).

## Google (synchro)

- Projet Google Cloud « Grimoire Note Book », séparé de Dream Map ; portée `drive.appdata` seulement ;
  pas de logo dans Branding (sinon vérification longue). Marche à suivre : `docs/MISE-EN-PLACE.md`.
- Projet Google Cloud créé (identifiant `grimoire-note-book`), clients créés le 1er décembre 2026 :
  - PC (« Note Book PC », Application de bureau) : `403770867311-8j5q1u7bg2mgje64d39l3hkh6vrc4g5n.apps.googleusercontent.com`
  - Android (« Note Book Android ») : `403770867311-4h941sat0i5kq4j3022ptuh1nqe8avrv.apps.googleusercontent.com`
    (pas besoin dans le code : Google reconnaît l'app par le package et la SHA-1).
- PC : l'ID client est dans `desktop/google.js` ; le code secret est le secret GitHub `GOOGLE_DESKTOP_CLIENT_SECRET`,
  écrit dans `desktop/google-oauth.json` au moment de la fabrication (build.yml). Sans lui : « Pas disponible ».
- Android : client « Android », package `com.pinkrain.grimoire.notebook` + SHA-1 ci-dessus ;
  `@react-native-google-signin/google-signin` sans Firebase (comme Dream Map).

## Page de présentation (`site/`)

- GitHub Pages, source « GitHub Actions ». `scripts/build-site.mjs` remplace `__VERSION__`, `__REPO__`,
  `__RELEASE__` et génère `nouveautes.html`. `site.yml` la remet en ligne quand seule la page change.
- `site/sceau.js` est le fichier de ClaudeIcones (Pink-Rain/ClaudeIcones, export/notebook) : ne pas le retoucher.
  Les deux livres dessinés sont ceux de la maquette (exemple.html, tirages 40 et 41), affichés ×2,5 sur PC,
  ×1,5 sur téléphone.
- Polices hébergées avec la page (pas de Google Fonts en ligne : la politique de confidentialité dit « aucun
  traceur »).
- La politique de confidentialité (`site/confidentialite.html`) doit suivre l'app : la mettre à jour si l'app
  envoie un jour quelque chose ailleurs que dans le Drive de la personne.
