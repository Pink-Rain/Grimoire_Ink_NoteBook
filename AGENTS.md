# Notes pour l'agent qui code Note Book

La personne dirige le projet et décide de tout ce qui touche au design et aux fonctions. Elle tient un document
de passation (hors dépôt) avec les décisions de design ; la maquette validée est un artefact claude.ai.
Langue du projet : français (code commenté en français, textes de l'app en français).

## État actuel

L'app n'est **pas encore codée**. Le dépôt contient la chaîne de fabrication et de mise à jour, éprouvée avec une
**coquille de test** (`src/App.tsx` : titre, version, état de la mise à jour). Elle sera remplacée par la vraie app ;
garder `src/platform/updates.ts` et le bandeau de mise à jour qui en découlera.

Base technique reprise de Grimoire - Dream Map (dépôt Pink-Rain/Grimoire_Dream_Map, à relire au besoin) :
Expo SDK 58 / React Native 0.88 + TypeScript ; Electron pour le .exe ; synchro Google Drive (appDataFolder) à venir.

## Fabrication et publication (`.github/workflows/build.yml`)

- Se lance sur `main`, sur une branche `claude/...` si le message du commit contient `[build]`, ou à la main.
- `check` : `tsc` + `vitest`. `windows` : `expo export -p web` → electron-builder (NSIS) + `scripts/pack-web.mjs`.
  `android` : `expo prebuild` → `gradlew assembleRelease`, signé avec la clé de Note Book.
- Publication dans Releases, étiquette `v<version>` ; sur une branche, en « préversion » (ignorée par les apps).
  Depuis `main`, la page de présentation est remise en ligne avec les liens de la nouvelle version.
- **Numéro de version : seulement dans `package.json`** (`app.config.js` en tire la version Expo et le
  `versionCode` Android : 0.1.0 → 1000, 1.2.3 → 1002003). Il doit augmenter à chaque publication sur `main`.
  Ajouter une entrée dans `src/data/changelog.json` (page « Nouveautés »).

## Mises à jour automatiques

- **PC** (`desktop/main.js`) : d'abord la **mise à jour légère** (`web-update.json` + `web-<v>.gz` : seulement
  l'intérieur de l'app, qui se recharge) ; si la version demande une coque plus récente (`notebookShell` dans
  `desktop/package.json`), installateur complet par electron-updater (`latest.yml` + `.blockmap`).
  **Augmenter `notebookShell`** dès qu'on modifie `desktop/main.js`, `preload.js` ou les dépendances Electron.
  Ordre du redémarrage (appris sur Dream Map) : enregistrer (`flushRenderer`) → `allowClose = true` →
  `quitAndInstall(true, true)`. Journal : `userData/update.log`. Test local : `NOTEBOOK_TEST_UPDATES=<url>/`.
- **Android** (`src/platform/updates.ts`, `apk.android.ts`) : l'app lit `releases/latest` sur l'API GitHub,
  télécharge l'APK dans son cache et ouvre l'installation Android (confirmation obligatoire hors Play Store).

## Signature Android

- Clé propre à Note Book (alias `notebook`, PKCS12), **jamais dans le dépôt** : secrets GitHub
  `ANDROID_KEYSTORE_BASE64` et `ANDROID_KEYSTORE_PASSWORD`, branchés par `plugins/withReleaseSigning.js`.
  Sans eux la fabrication s'arrête (pas d'APK signé avec la clé de test Expo). SHA-1 :
  `AD:8E:BA:46:36:F0:02:D9:37:27:A9:EE:BB:64:0A:25:D0:22:43:8D`.
- Ne jamais changer de clé : les téléphones refuseraient la mise à jour. Pour le Play Store, utiliser cette même
  clé comme clé de signature de l'app (Play App Signing, « utiliser ma propre clé »).

## Google (synchro, à coder)

- Projet Google Cloud « Grimoire Note Book », séparé de Dream Map ; portée `drive.appdata` seulement ;
  pas de logo dans Branding (sinon vérification longue). Marche à suivre : `docs/MISE-EN-PLACE.md`.
- Projet Google Cloud créé (identifiant `grimoire-note-book`), clients créés le 1er décembre 2026 :
  - PC (« Note Book PC », Application de bureau) : `403770867311-8j5q1u7bg2mgje64d39l3hkh6vrc4g5n.apps.googleusercontent.com`
  - Android (« Note Book Android ») : `403770867311-4h941sat0i5kq4j3022ptuh1nqe8avrv.apps.googleusercontent.com`
    (pas besoin dans le code : Google reconnaît l'app par le package et la SHA-1).
- PC : client « Application de bureau » ; l'ID client ira dans le code, le code secret est le secret GitHub
  `GOOGLE_DESKTOP_CLIENT_SECRET`, à écrire dans `desktop/google-oauth.json` au moment de la fabrication
  (comme Dream Map : voir son `build.yml` et `desktop/google.js`), à ajouter avec la synchro.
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
