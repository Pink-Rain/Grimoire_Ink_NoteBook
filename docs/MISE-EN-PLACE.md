# Mise en place — GitHub, Google Cloud, et plus tard le Play Store

Tout ce que **toi** tu dois faire côté comptes, dans l'ordre. Le code, c'est moi.

| Quoi | Pour quoi | Coût | Quand |
|---|---|---|---|
| **GitHub** (Partie 1) | la page de présentation, la fabrication du .exe et de l'APK, les mises à jour | gratuit | ✅ fait le 1er décembre 2026 |
| **Google Cloud** (Partie 2) | la synchro PC ↔ téléphone par ton Drive | gratuit, sans carte | ✅ fait le 1er décembre 2026 |
| Google Play Console (Partie 3) | publier sur le Play Store | 25 $ une seule fois | plus tard, je te dirai |

À savoir : **le téléchargement et les mises à jour automatiques ne passent pas par Google**. Ils passent par
GitHub (onglet « Releases » du dépôt) :
- **PC** : l'app regarde toutes les 4 heures s'il existe une nouvelle version, la télécharge en silence, et se
  recharge (petite mise à jour) ou propose de redémarrer (grosse mise à jour). Comme Dream Map.
- **Android** (hors Play Store) : l'app voit la nouvelle version et propose « Mettre à jour » ; Android demande
  seulement de confirmer l'installation. Android n'autorise pas une mise à jour sans confirmation hors Play Store.
Google Cloud ne sert qu'à la **synchronisation** par Google Drive.

Les écrans de GitHub et de Google changent parfois de nom ou de place. Si quelque chose ne correspond pas,
envoie-moi une capture d'écran et je t'indique où cliquer.

---

## Partie 1 — GitHub (maintenant)

### Étape 1 : activer la page de présentation
1. Sur la page du dépôt **Grimoire_Ink_NoteBook** : **Settings** (en haut) → **Pages** (menu de gauche).
2. **Source** : choisis **« GitHub Actions »**. C'est tout, il n'y a pas de bouton à valider.

L'adresse sera **https://pink-rain.github.io/Grimoire_Ink_NoteBook/**. Elle se met en ligne toute seule à chaque
version, et quand je change la page.

### Étape 2 : donner à GitHub la clé de signature Android
L'APK doit toujours être signé avec **la même clé** : un téléphone refuse une mise à jour signée par une autre.
J'ai fabriqué la clé de Note Book ; je te l'envoie dans la conversation (trois fichiers). Elle ne va jamais dans
le dépôt : GitHub la garde comme « secret ».

1. **Settings** → **Secrets and variables** → **Actions** → bouton **« New repository secret »**.
2. Premier secret :
   - **Name** : `ANDROID_KEYSTORE_BASE64`
   - **Secret** : tout le contenu du fichier `ANDROID_KEYSTORE_BASE64.txt` (une seule longue ligne), copié-collé.
   - **Add secret**.
3. Deuxième secret :
   - **Name** : `ANDROID_KEYSTORE_PASSWORD`
   - **Secret** : le contenu du fichier `ANDROID_KEYSTORE_PASSWORD.txt`.
   - **Add secret**.

### Étape 3 : ranger la clé en lieu sûr
Garde **`notebook.jks`** et **`ANDROID_KEYSTORE_PASSWORD.txt`** à deux endroits (par exemple une clé USB et ton
Drive personnel). Si la clé est perdue, les téléphones qui ont déjà l'app ne pourront plus se mettre à jour
sans la désinstaller. Elle servira aussi pour le Play Store (Partie 3).

Pour info, son empreinte (ce n'est pas un secret) :
- SHA-1 : `AD:8E:BA:46:36:F0:02:D9:37:27:A9:EE:BB:64:0A:25:D0:22:43:8D`
- SHA-256 : `D5:F9:97:40:E8:16:1E:19:21:DD:7E:D2:3C:0A:A2:EE:94:E4:59:E9:4C:2F:5B:FB:9F:DF:DA:5D:62:C1:5D:88`

### Ensuite
Quand ma branche est fusionnée dans **main**, GitHub fabrique tout seul le .exe et l'APK (≈ 20 minutes, onglet
« Actions »), les publie dans « Releases », puis met la page en ligne. Chaque nouvelle version suit le même chemin.

---

## Partie 2 — Google Cloud et Google Auth Platform (maintenant)

Utilise le compte Google que tu veux voir « propriétaire » de l'app. Il n'a rien à voir avec les comptes des gens
qui utiliseront l'app : chacun se connectera avec **son** compte, et ses livres iront dans **son** Drive.
Note Book a son **propre projet**, séparé de celui de Dream Map : chaque app de la suite a son propre dossier
caché dans le Drive.

### Étape 1 : créer le projet
1. Va sur **https://console.cloud.google.com**.
2. En haut à gauche, le **sélecteur de projet** (à côté du logo « Google Cloud ») → **« Nouveau projet »**.
3. Nom du projet : `Grimoire Note Book`. « Emplacement » : « Aucune organisation ». **« Créer »**.
4. Vérifie qu'en haut de la page, c'est bien **Grimoire Note Book** qui est sélectionné
   (pas Grimoire Dream Map).
5. Si Google propose un « essai gratuit » avec carte bancaire : **ignore-le**.

### Étape 2 : activer l'accès à Google Drive
1. Dans la barre de recherche en haut, tape **`Google Drive API`** et ouvre le résultat.
2. **« Activer »**.

### Étape 3 : l'écran de connexion
1. Dans la barre de recherche, tape **`Google Auth Platform`** et ouvre-le.
2. **« Commencer »** (Get started) et remplis :
   - **Nom de l'application** : `Grimoire - Note Book`
   - **Adresse e-mail d'assistance** : ton adresse
   - **Audience** : **« Externe »**
   - **Coordonnées** : ton adresse
   - coche l'acceptation du règlement, puis **« Créer »**.
3. **N'ajoute pas de logo** : un logo oblige Google à une vérification de plusieurs semaines.

### Étape 4 : ce que l'app demande (le dossier caché)
1. Menu de gauche : **« Accès aux données »** (Data Access).
2. **« Ajouter ou supprimer des champs d'application »** (Add or remove scopes).
3. Dans le filtre, tape `drive.appdata` et coche **`.../auth/drive.appdata`**
   (« Afficher, créer et supprimer ses propres données de configuration dans votre Google Drive »).
4. **« Mettre à jour »**, puis **« Enregistrer »** en bas de la page.

L'app n'aura accès **qu'à son propre dossier caché** dans le Drive de la personne : ni vue ni accès à ses autres
fichiers. C'est aussi ce qui évite la longue vérification de Google.

### Étape 5 : t'ajouter comme « utilisateur test »
1. Menu de gauche : **« Audience »**.
2. **« Utilisateurs tests »** → **« + Add users »** → ton adresse Gmail (celle avec laquelle tu utiliseras l'app)
   → **« Enregistrer »**.

L'app reste en mode **Test** tant qu'on construit la synchro : seules les personnes ajoutées ici peuvent se
connecter (100 au maximum), et il faut se reconnecter environ une fois par semaine.

### Étape 6 : l'identifiant de l'app PC
1. Menu de gauche : **« Clients »** → **« Créer un client »**.
2. **Type d'application** : **« Application de bureau »** (Desktop app). **Nom** : `Note Book PC`. **« Créer »**.
3. La fenêtre affiche un **ID client** (finit par `.apps.googleusercontent.com`) et un **code secret du client**.
   Clique **« Télécharger le fichier JSON »** pour les garder.
4. Le **code secret** va dans GitHub, pas dans la conversation : **Settings** → **Secrets and variables** →
   **Actions** → **New repository secret** :
   - **Name** : `GOOGLE_DESKTOP_CLIENT_SECRET`
   - **Secret** : le code secret du client.

> Ce « code secret » n'est pas un mot de passe : pour une app installée sur un ordinateur, Google sait qu'il
> sera visible dans l'app, et il ne donne accès à rien sans que la personne se connecte elle-même. On le garde
> quand même hors du dépôt public. Ne m'envoie **jamais** ton mot de passe Google.

### Étape 7 : l'identifiant de l'app Android
1. Toujours dans **« Clients »** → **« Créer un client »**.
2. **Type d'application** : **« Android »**. **Nom** : `Note Book Android`.
3. **Nom du package** : `com.pinkrain.grimoire.notebook`
4. **Empreinte du certificat SHA-1** : `AD:8E:BA:46:36:F0:02:D9:37:27:A9:EE:BB:64:0A:25:D0:22:43:8D`
5. **« Créer »**. Il n'y a rien à m'envoyer pour celui-là : Google reconnaît l'app grâce au package et à l'empreinte.

### Étape 8 : la page d'accueil et la confidentialité (quand la page est en ligne)
Quand **https://pink-rain.github.io/Grimoire_Ink_NoteBook/** s'affiche (après la Partie 1) :
1. Google Auth Platform → **« Branding »** (Personnalisation). Toujours **pas de logo**. Remplis :
   - **Page d'accueil de l'application** : `https://pink-rain.github.io/Grimoire_Ink_NoteBook/`
   - **Lien vers les règles de confidentialité** : `https://pink-rain.github.io/Grimoire_Ink_NoteBook/confidentialite.html`
   - **Conditions d'utilisation** : laisse vide.
   - **Domaines autorisés** → « Ajouter un domaine » : `pink-rain.github.io`
   - **Enregistrer**.
2. **Ne publie pas encore** l'app (bouton « Publier l'application » dans « Audience ») : on le fera quand la
   synchro marchera, je te dirai. Après la publication, tout le monde peut se connecter, sans liste de
   testeurs ni reconnexion chaque semaine.

Si Google demande de « valider la propriété du domaine », envoie-moi une capture : c'est une petite manipulation
sur la page.

### ✉️ Ce que tu m'envoies à la fin de la Partie 2
- l'**ID client** de « Note Book PC » (pas le code secret : lui est dans GitHub).

---

## Partie 3 — Google Play Console (plus tard)

**Ne paie pas tout de suite.** Mais ne t'y prends pas au dernier moment : la vérification d'identité peut prendre
quelques jours, et Google impose un test fermé de **14 jours avec au moins 12 personnes** avant la publication.

- Compte développeur **« Pour vous-même »** (personnel), **25 $** une seule fois, sur
  https://play.google.com/console/signup ; pièce d'identité, téléphone Android, app « Google Play Console ».
- Commence à chercher **12 personnes** avec un téléphone Android (adresse Gmail), qui acceptent de garder l'app
  installée 2 semaines.
- La clé : à la création de l'app, on choisira d'utiliser **notre propre clé** (celle de la Partie 1) plutôt
  qu'une clé créée par Google. Ainsi, les téléphones qui ont installé l'APK passeront au Play Store **sans
  désinstaller** l'app ni perdre leurs livres. Je te guiderai écran par écran.

---

## Récapitulatif

| Où | Nom | Contenu | Qui |
|---|---|---|---|
| GitHub → Settings → Pages | Source | GitHub Actions | toi |
| GitHub → secret | `ANDROID_KEYSTORE_BASE64` | `ANDROID_KEYSTORE_BASE64.txt` | toi |
| GitHub → secret | `ANDROID_KEYSTORE_PASSWORD` | `ANDROID_KEYSTORE_PASSWORD.txt` | toi |
| GitHub → secret | `GOOGLE_DESKTOP_CLIENT_SECRET` | code secret de « Note Book PC » | toi |
| Conversation | ID client de « Note Book PC » | `….apps.googleusercontent.com` | toi → moi |
| Google Cloud | client Android | package + SHA-1 ci-dessus | toi |
