// Plugin Expo : l'icône de l'app Android (la pile de notes, version Nuit), fournie toute prête dans assets/icone/android/res
// (icône adaptative + monochrome pour les icônes à thème d'Android 13+, et anciennes icônes pour Android 7 et avant).
// On retire d'abord les icônes du modèle Expo (sinon deux fichiers porteraient le même nom).
// L'écran de démarrage prend aussi le fond Nuit (au lieu du blanc du modèle).
const { withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

module.exports = function withAppIcon(config) {
  return withDangerousMod(config, [
    'android',
    async (cfg) => {
      const src = path.join(cfg.modRequest.projectRoot, 'assets/icone/android/res');
      const res = path.join(cfg.modRequest.platformProjectRoot, 'app/src/main/res');
      for (const dir of fs.readdirSync(res)) {
        if (!dir.startsWith('mipmap')) continue;
        for (const f of fs.readdirSync(path.join(res, dir))) if (f.startsWith('ic_launcher')) fs.rmSync(path.join(res, dir, f));
      }
      fs.cpSync(src, res, { recursive: true });
      const colors = path.join(res, 'values/colors.xml');
      if (fs.existsSync(colors)) {
        fs.writeFileSync(colors, fs.readFileSync(colors, 'utf8').replace(/(<color name="splashscreen_background">)[^<]*(<\/color>)/, '$1#0e0e0f$2'));
      }
      return cfg;
    },
  ]);
};
