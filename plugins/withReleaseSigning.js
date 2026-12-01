// Plugin Expo : l'APK « release » est signé avec la clé de Note Book (pas la clé de test du modèle Expo).
// La clé n'est jamais dans le dépôt : la fabrication (GitHub Actions) la recrée depuis les secrets
// ANDROID_KEYSTORE_BASE64 et ANDROID_KEYSTORE_PASSWORD, puis passe son chemin et son mot de passe à Gradle
// par les variables d'environnement NOTEBOOK_KEYSTORE et NOTEBOOK_KEYSTORE_PASSWORD (alias « notebook »).
// Sans ces variables (fabrication locale), l'APK release reste signé avec la clé de test : il ne doit pas être publié.
// Toujours la même clé : les téléphones refusent une mise à jour signée par une autre clé.
const { withAppBuildGradle } = require('expo/config-plugins');

const RELEASE = `
        release {
            if (System.getenv('NOTEBOOK_KEYSTORE')) {
                storeFile file(System.getenv('NOTEBOOK_KEYSTORE'))
                storePassword System.getenv('NOTEBOOK_KEYSTORE_PASSWORD')
                keyAlias 'notebook'
                keyPassword System.getenv('NOTEBOOK_KEYSTORE_PASSWORD')
            }
        }`;

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    let g = cfg.modResults.contents;
    if (g.includes("System.getenv('NOTEBOOK_KEYSTORE')")) return cfg;
    if (!/signingConfigs\s*\{/.test(g)) throw new Error('withReleaseSigning : bloc signingConfigs introuvable dans build.gradle');
    g = g.replace(/signingConfigs\s*\{/, (m) => m + RELEASE);
    // Dans buildTypes.release, la clé de test est remplacée par la clé de Note Book quand elle est fournie.
    const rel = g.indexOf('release {', g.indexOf('buildTypes'));
    const at = g.indexOf('signingConfig signingConfigs.debug', rel);
    if (rel < 0 || at < 0) throw new Error('withReleaseSigning : buildTypes.release introuvable dans build.gradle');
    g =
      g.slice(0, at) +
      "signingConfig System.getenv('NOTEBOOK_KEYSTORE') ? signingConfigs.release : signingConfigs.debug" +
      g.slice(at + 'signingConfig signingConfigs.debug'.length);
    cfg.modResults.contents = g;
    return cfg;
  });
};
