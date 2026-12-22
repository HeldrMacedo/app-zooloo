import { Alert, Platform } from 'react-native';

/** Revisão antes de repetir: `false` (voltar ou fechar) = nada entra no carrinho. */
export function confirmarRepeticao(avisos: string[]): Promise<boolean> {
  const titulo = 'Repetir bilhete';
  const texto = avisos.join('\n');
  // No react-native-web o Alert com botões não abre: usa o confirm do navegador.
  if (Platform.OS === 'web') return Promise.resolve(!!globalThis.confirm?.(`${titulo}\n\n${texto}`));
  return new Promise((resolver) => {
    Alert.alert(
      titulo,
      texto,
      [
        { text: 'Voltar', style: 'cancel', onPress: () => resolver(false) },
        { text: 'Incluir', onPress: () => resolver(true) },
      ],
      { cancelable: true, onDismiss: () => resolver(false) },
    );
  });
}
