// Le numéro de version vient de package.json (un seul endroit à changer).
// Android exige un « versionCode » qui augmente à chaque version : il est calculé depuis ce numéro
// (0.1.0 → 1000, 1.2.3 → 1002003), on n'a donc jamais à le changer à la main.
const { version } = require('./package.json');

module.exports = ({ config }) => {
  const [major, minor, patch] = version.split('.').map((n) => parseInt(n, 10) || 0);
  return {
    ...config,
    version,
    android: { ...config.android, versionCode: major * 1000000 + minor * 1000 + patch },
  };
};
