const { withAndroidManifest, AndroidConfig } = require('@expo/config-plugins');

/**
 * Habilita `android:usesCleartextTraffic="true"` no AndroidManifest.xml quando
 * `android.usesCleartextTraffic` ou `extra.allowInsecureHttp` estiver ativo no app.json.
 *
 * O `expo prebuild` ignora `android.usesCleartextTraffic` nativamente; sem esse atributo,
 * builds de release no Android 9+ bloqueiam requisições HTTP locais.
 */
const withCleartextTraffic = (config) =>
  withAndroidManifest(config, (mod) => {
    const enabled = Boolean(
      config.android?.usesCleartextTraffic || config.extra?.allowInsecureHttp,
    );
    const mainApplication = AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults);
    if (enabled) {
      mainApplication.$['android:usesCleartextTraffic'] = 'true';
    } else {
      delete mainApplication.$['android:usesCleartextTraffic'];
    }
    return mod;
  });

module.exports = withCleartextTraffic;
