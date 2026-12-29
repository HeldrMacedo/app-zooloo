const { withAndroidStyles, withMainActivity, AndroidConfig } = require('@expo/config-plugins');
const { mergeContents } = require('@expo/config-plugins/build/utils/generateCode');

const { assignStylesValue, getAppThemeGroup } = AndroidConfig.Styles;

/**
 * Tira o véu que o Android desenha atrás dos botões: a faixa é a cor da tela, pintada pelo `Screen` e pelo `TabBarBackground`.
 * `android:enforceNavigationBarContrast` no tema não basta, porque o React Native religa a opção ao criar a Activity.
 */
function semVeuNaBarraDeNavegacao(mainActivity) {
  return mergeContents({
    src: mainActivity,
    newSrc: `    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      window.isNavigationBarContrastEnforced = false
    }`,
    tag: 'zooloo-barra-de-navegacao',
    anchor: /super\.onCreate\(/,
    offset: 1,
    comment: '//',
  }).contents;
}

/**
 * Ajusta o AppTheme nativo para bater com o visual do app.
 *
 * Feito como config plugin (e não editando android/app/src/main/res/values/styles.xml
 * na mão) porque o diretório android/ é regenerado por `expo prebuild`.
 *
 * O que corrige:
 * - `android:statusBarColor` vinha como #ffffff, contradizendo a cor pintada pelo
 *   componente Screen. Sob edge-to-edge o Android 15+ ignora essa chave, mas de
 *   Android 10 a 14 ela pintava a status bar de branco por cima da faixa.
 * - `android:enforceNavigationBarContrast`: ver `semVeuNaBarraDeNavegacao`.
 * - O parent DayNight.NoActionBar faz os avisos nativos (`Alert`) seguirem o tema claro
 *   ou escuro do app (userInterfaceStyle: "automatic" no app.json).
 */
const withZoolooAndroidTheme = (config) => {
  config = withMainActivity(config, (mod) => {
    mod.modResults.contents = semVeuNaBarraDeNavegacao(mod.modResults.contents);
    return mod;
  });

  return withAndroidStyles(config, (mod) => {
    mod.modResults = assignStylesValue(mod.modResults, {
      add: false,
      parent: getAppThemeGroup(),
      name: 'android:statusBarColor',
      value: '',
    });

    mod.modResults = assignStylesValue(mod.modResults, {
      add: true,
      parent: getAppThemeGroup(),
      name: 'android:enforceNavigationBarContrast',
      value: 'false',
    });

    mod.modResults.resources.style = mod.modResults.resources.style.map((style) => {
      if (style.$.name === 'AppTheme') {
        style.$.parent = 'Theme.AppCompat.DayNight.NoActionBar';
      }
      return style;
    });

    return mod;
  });
};

module.exports = withZoolooAndroidTheme;
module.exports.semVeuNaBarraDeNavegacao = semVeuNaBarraDeNavegacao;
