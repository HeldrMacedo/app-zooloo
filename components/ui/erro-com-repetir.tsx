import { tipografia } from '@/assets/styles/tipografia';
import { Botao } from '@/components/ui/botao';
import { Icone } from '@/components/ui/icone';
import { criarEstilos, useTema } from '@/hooks/use-tema';
import { Text, View } from 'react-native';

type Props = {
  mensagem: string;
  /** Sem ele, repetir não mudaria nada e o botão não aparece. */
  onRepetir?: () => void;
  textoBotao?: string;
};

/** No lugar do conteúdo que não carregou. */
export function ErroComRepetir({ mensagem, onRepetir, textoBotao = 'Tentar novamente' }: Props) {
  const styles = useStyles();
  const { cores } = useTema();
  return (
    <View style={styles.caixa}>
      <Icone nome="erro" tamanho={44} cor={cores.erro} />
      <Text style={styles.texto}>{mensagem}</Text>
      {onRepetir ? <Botao titulo={textoBotao} onPress={onRepetir} /> : null}
    </View>
  );
}

const useStyles = criarEstilos((cores) => ({
  caixa: { alignItems: 'center', gap: 16, padding: 24 },
  texto: { ...tipografia.texto, color: cores.texto, textAlign: 'center' },
}));
