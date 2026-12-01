// Plugin Expo : l'app Android affiche le dossier web/ (fabriqué par scripts/port-maquette.mjs) dans une WebView.
// Il est copié dans les « assets » de l'APK, lus à l'adresse file:///android_asset/web/index.html.
const { withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

module.exports = function withWebAssets(config) {
  return withDangerousMod(config, [
    'android',
    async (cfg) => {
      const src = path.join(cfg.modRequest.projectRoot, 'web');
      if (!fs.existsSync(path.join(src, 'index.html'))) throw new Error('web/ manquant : lancer d’abord « node scripts/port-maquette.mjs ».');
      const dest = path.join(cfg.modRequest.platformProjectRoot, 'app/src/main/assets/web');
      fs.rmSync(dest, { recursive: true, force: true });
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.cpSync(src, dest, { recursive: true });
      return cfg;
    },
  ]);
};
