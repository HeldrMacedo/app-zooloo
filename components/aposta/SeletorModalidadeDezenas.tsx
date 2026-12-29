import { fontFamily } from '@/assets/styles/fontFamily';
import { tipografia } from '@/assets/styles/tipografia';
import { criarEstilos } from '@/hooks/use-tema';
import type { Modalidade } from '@/types/aposta';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';

type Props = {
  modalidades: Modalidade[];
  selecionadaId: number | null;
  onSelecionar: (modalidade: Modalidade) => void;
  /** Prefixo do testID de cada opção (`<prefixo>-<id>`). */
  testIDPrefixo?: string;
};

const formatarPremio = (premio: number) =>
  premio.toLocaleString('pt-BR', { maximumFractionDigits: 2 });

/** Escolha da modalidade (quantidade de dezenas) da Quininha/Seninha/Lotinha. */
export default function SeletorModalidadeDezenas({
  modalidades,
  selecionadaId,
  onSelecionar,
  testIDPrefixo = 'modalidade',
}: Props) {
  const styles = useStyles();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.lista}
      accessibilityRole="radiogroup"
    >
      {modalidades.map((mod) => {
        const selecionada = mod.id === selecionadaId;
        const premio = mod.multiplicador_colocacao_01;
        return (
          <TouchableOpacity
            key={mod.id}
            testID={`${testIDPrefixo}-${mod.id}`}
            accessibilityRole="radio"
            accessibilityState={{ selected: selecionada }}
            accessibilityLabel={`${mod.qtd_dezenas} dezenas${premio ? `, paga ${formatarPremio(premio)} vezes` : ''}`}
            onPress={() => onSelecionar(mod)}
            activeOpacity={0.8}
            style={[styles.opcao, selecionada && styles.opcaoSelecionada]}
          >
            <Text style={[styles.qtd, selecionada && styles.textoSelecionado]}>{mod.qtd_dezenas}</Text>
            <View>
              <Text style={[styles.rotulo, selecionada && styles.textoSelecionado]}>dezenas</Text>
              {premio ? (
                <Text style={[styles.premio, selecionada && styles.textoSelecionado]}>
                  paga {formatarPremio(premio)}x
                </Text>
              ) : null}
            </View>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

const useStyles = criarEstilos((cores) => ({
  lista: { gap: 8, paddingHorizontal: 16, paddingVertical: 4 },
  opcao: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 54,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: cores.bordaCampo,
    backgroundColor: cores.superficie,
  },
  opcaoSelecionada: { borderColor: cores.botao, backgroundColor: cores.botao },
  qtd: {
    fontFamily: fontFamily.titulo,
    fontSize: 26,
    lineHeight: 32,
    fontVariant: ['tabular-nums'],
    color: cores.texto,
  },
  rotulo: { ...tipografia.rotulo, fontSize: 14, lineHeight: 18, color: cores.texto },
  premio: { ...tipografia.apoio, lineHeight: 18, color: cores.textoApoio },
  textoSelecionado: { color: cores.botaoTexto },
}));
