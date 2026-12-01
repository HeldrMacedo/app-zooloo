const { withProjectBuildGradle } = require('@expo/config-plugins');

const REPO_LINE =
  'maven { url "$rootDir/../modules/zooloo-printer/android/libs/maven" } // CloudPOS SDK';

/**
 * Registra o repositório Maven local do CloudPOS SDK (modules/zooloo-printer/android/libs)
 * no allprojects do android/build.gradle.
 *
 * Não dá para o módulo zooloo-printer injetar esse repositório sozinho: o `expo run:android`
 * builda com `--configure-on-demand`, e o :app resolve a dependência transitiva
 * com.wizarpos:cloudpossdk antes de o build.gradle do módulo rodar. Feito como config plugin
 * porque o diretório android/ é regenerado por `expo prebuild`.
 */
const withCloudPosMavenRepo = (config) =>
  withProjectBuildGradle(config, (mod) => {
    if (mod.modResults.contents.includes(REPO_LINE)) {
      return mod;
    }
    mod.modResults.contents = mod.modResults.contents.replace(
      /allprojects\s*\{\s*repositories\s*\{/,
      (match) => `${match}\n    ${REPO_LINE}`,
    );
    return mod;
  });

module.exports = withCloudPosMavenRepo;
