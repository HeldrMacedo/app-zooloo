import { Alert, Platform } from 'react-native';

/** Diálogo de duas opções. `false` = voltar ou fechar. */
export function confirmar(titulo: string, texto: string, acao: string, voltar = 'Voltar'): Promise<boolean> {
  // No react-native-web o Alert com botões não abre: usa o confirm do navegador.
  if (Platform.OS === 'web') return Promise.resolve(!!globalThis.confirm?.(`${titulo}\n\n${texto}`));
  return new Promise((resolver) => {
    Alert.alert(
      titulo,
      texto,
      [
        { text: voltar, style: 'cancel', onPress: () => resolver(false) },
        { text: acao, onPress: () => resolver(true) },
      ],
      { cancelable: true, onDismiss: () => resolver(false) },
    );
  });
}

/** Revisão antes de repetir: `false` = nada entra no carrinho. */
export const confirmarRepeticao = (avisos: string[]): Promise<boolean> =>
  confirmar('Repetir bilhete', avisos.join('\n'), 'Incluir');

/** Antes de gravar a venda. O total é a estimativa da tela; o oficial só existe na resposta (ADR-004). */
export const confirmarVenda = (totalEstimado: number, pagamento: string): Promise<boolean> =>
  confirmar(
    'Enviar aposta',
    `Total estimado: R$ ${totalEstimado.toFixed(2).replace('.', ',')}\nPagamento: ${pagamento}\n\n` +
      'Deseja enviar esta aposta? O valor oficial é o do comprovante.',
    'Enviar',
    'Cancelar',
  );
