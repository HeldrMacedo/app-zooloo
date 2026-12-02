const { withAppBuildGradle } = require('@expo/config-plugins');

const MARCA = '// zooloo-release-signing';

const SIGNING_RELEASE = `
        release {
            ${MARCA}
            // Keystore própria, fora do repo (ver ARCHITECTURE.md > Release e atualização). O
            // Android só instala update com a mesma assinatura: release nunca cai na debug.
            def props = ['ZOOLOO_STORE_FILE', 'ZOOLOO_STORE_PASSWORD', 'ZOOLOO_KEY_ALIAS', 'ZOOLOO_KEY_PASSWORD']
            if (props.every { project.hasProperty(it) }) {
                storeFile file(project.property('ZOOLOO_STORE_FILE'))
                storePassword project.property('ZOOLOO_STORE_PASSWORD')
                keyAlias project.property('ZOOLOO_KEY_ALIAS')
                keyPassword project.property('ZOOLOO_KEY_PASSWORD')
            } else if (gradle.startParameter.taskNames.any { it.toLowerCase().contains('release') }) {
                throw new GradleException('Assinatura de release ausente: defina ' + props.join(', ') + ' em ~/.gradle/gradle.properties.')
            }
        }`;

/**
 * Injeta signingConfigs.release e troca a assinatura do buildType release. Exportada para teste;
 * o android/ é gerado pelo `expo prebuild`, por isso a mudança vive num config plugin.
 */
function aplicarAssinaturaRelease(gradle) {
  if (gradle.includes(MARCA)) return gradle;
  const comConfig = gradle.replace(/signingConfigs\s*\{/, (m) => `${m}${SIGNING_RELEASE}`);
  return comConfig.replace(
    /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig signingConfigs\.debug/,
    '$1signingConfig signingConfigs.release',
  );
}

const withReleaseSigning = (config) =>
  withAppBuildGradle(config, (mod) => {
    mod.modResults.contents = aplicarAssinaturaRelease(mod.modResults.contents);
    return mod;
  });

module.exports = withReleaseSigning;
module.exports.aplicarAssinaturaRelease = aplicarAssinaturaRelease;
