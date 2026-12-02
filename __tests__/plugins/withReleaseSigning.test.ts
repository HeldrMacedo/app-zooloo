// @ts-nocheck
const { aplicarAssinaturaRelease } = require('../../plugins/withReleaseSigning');

const GRADLE = `
    signingConfigs {
        debug {
            storeFile file('debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
    }
    buildTypes {
        debug {
            signingConfig signingConfigs.debug
        }
        release {
            // Caution! In production, you need to generate your own keystore file.
            // see https://reactnative.dev/docs/signed-apk-android.
            signingConfig signingConfigs.debug
            minifyEnabled enableMinifyInReleaseBuilds
        }
    }
`;

describe('aplicarAssinaturaRelease', () => {
  const saida = aplicarAssinaturaRelease(GRADLE);

  it('cria signingConfigs.release lendo as propriedades ZOOLOO_*', () => {
    expect(saida).toContain('release {\n            // zooloo-release-signing');
    for (const p of ['ZOOLOO_STORE_FILE', 'ZOOLOO_STORE_PASSWORD', 'ZOOLOO_KEY_ALIAS', 'ZOOLOO_KEY_PASSWORD']) {
      expect(saida).toContain(p);
    }
    expect(saida).toContain('throw new GradleException');
  });

  it('build release usa a assinatura de release e o debug segue com a debug', () => {
    const [, buildTypes] = saida.split('buildTypes {');
    const [debug, release] = buildTypes.split('release {');
    expect(debug).toContain('signingConfig signingConfigs.debug');
    expect(release).toContain('signingConfig signingConfigs.release');
    expect(release).not.toContain('signingConfig signingConfigs.debug');
  });

  it('é idempotente', () => {
    expect(aplicarAssinaturaRelease(saida)).toBe(saida);
  });
});
