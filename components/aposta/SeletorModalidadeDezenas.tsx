import { colors } from '@/assets/styles/colors';
import type { Modalidade } from '@/types/aposta';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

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
                <Text style={[styles.premio, selecionada && styles.premioSelecionado]}>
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

const styles = StyleSheet.create({
  lista: {
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 4,
  },
  opcao: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 52,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: colors.border.default,
    backgroundColor: colors.background.card,
  },
  opcaoSelecionada: {
    borderColor: colors.brand.primary,
    backgroundColor: colors.brand.primary,
  },
  qtd: {
    fontSize: 26,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    color: colors.brand.primary,
  },
  rotulo: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text.body,
  },
  premio: {
    fontSize: 12,
    color: colors.text.muted,
  },
  textoSelecionado: {
    color: colors.white,
  },
  premioSelecionado: {
    color: colors.blue[100],
  },
});
