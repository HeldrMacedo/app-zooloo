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
            } else {
                def recusar = {
                    throw new GradleException('Assinatura de release ausente: defina ' + props.join(', ') + ' em ~/.gradle/gradle.properties.')
                }
                // Sem assinatura o AGP nem cria a installRelease: só dá para vê-la pelo nome pedido.
                if (gradle.startParameter.taskNames.any { it.tokenize(':').contains('installRelease') }) recusar()
                // As demais, pelas tarefas resolvidas: cobre abreviações (aR) e não barra tarefa que
                // só tem "release" no nome.
                gradle.taskGraph.whenReady { grafo ->
                    if (['packageRelease', 'packageReleaseBundle'].any { grafo.hasTask(project.path + ':' + it) }) recusar()
                }
            }
        }`;

const BLOCO_INJETADO = new RegExp(`\\n {8}release \\{\\n {12}${MARCA}[\\s\\S]*?\\n {8}\\}`);

/**
 * Injeta signingConfigs.release e troca a assinatura do buildType release. Exportada para teste;
 * o android/ é gerado pelo `expo prebuild`, por isso a mudança vive num config plugin.
 */
function aplicarAssinaturaRelease(gradle) {
  // Prebuild sem --clean mantém o build.gradle: troca o bloco que uma versão anterior deixou.
  if (gradle.includes(MARCA)) return gradle.replace(BLOCO_INJETADO, () => SIGNING_RELEASE);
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
