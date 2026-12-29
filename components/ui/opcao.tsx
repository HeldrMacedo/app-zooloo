import { fontFamily } from '@/assets/styles/fontFamily';
import { tipografia } from '@/assets/styles/tipografia';
import { criarEstilos } from '@/hooks/use-tema';
import { Text, TouchableOpacity } from 'react-native';

type Props = {
  titulo: string;
  selecionada: boolean;
  onPress: () => void;
  /** Ocupa a linha com as vizinhas; com fonte grande, passa para a linha de baixo em vez de partir a palavra. */
  esticada?: boolean;
  testID?: string;
};

/** Item de um grupo de escolha única: filtro ou ajuste. */
export function Opcao({ titulo, selecionada, onPress, esticada = false, testID }: Props) {
  const styles = useStyles();
  return (
    <TouchableOpacity
      style={[styles.opcao, esticada && styles.esticada, selecionada && styles.selecionada]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: selecionada }}
      testID={testID}
    >
      <Text style={[styles.texto, selecionada && styles.textoSelecionado]}>{titulo}</Text>
    </TouchableOpacity>
  );
}

const useStyles = criarEstilos((cores) => ({
  opcao: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: cores.bordaCampo,
    backgroundColor: cores.superficie,
  },
  esticada: { flexGrow: 1 },
  selecionada: { borderColor: cores.botao, backgroundColor: cores.botao },
  texto: { ...tipografia.apoio, fontFamily: fontFamily.forte, color: cores.texto, textAlign: 'center' },
  textoSelecionado: { color: cores.botaoTexto },
}));
