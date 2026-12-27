import { colors } from '@/assets/styles/colors';
import SeletorModalidadeDezenas from '@/components/aposta/SeletorModalidadeDezenas';
import type { Modalidade } from '@/types/aposta';
import { limparValorDigitado } from '@/utils/bilheteHelpers';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Alert, Modal, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

export const LOTE_MIN = 1;
export const LOTE_MAX = 99;

type Props = {
  modalidades: Modalidade[];
  modalidadeInicial: Modalidade;
  valorInicial: string;
  onConfirmar: (modalidade: Modalidade, valor: number, quantidade: number) => void;
  onFechar: () => void;
};

/** Lote: N cartelas com números aleatórios da modalidade, todas com o mesmo valor. */
export default function LoteDezenasModal({
  modalidades,
  modalidadeInicial,
  valorInicial,
  onConfirmar,
  onFechar,
}: Props) {
  const [modalidade, setModalidade] = useState(modalidadeInicial);
  const [valorStr, setValorStr] = useState(valorInicial);
  const [quantidade, setQuantidade] = useState(LOTE_MIN);
  const valor = Number(valorStr.replace(',', '.')) || 0;

  const mudarQuantidade = (delta: number) =>
    setQuantidade((q) => Math.min(LOTE_MAX, Math.max(LOTE_MIN, q + delta)));

  const confirmar = () => {
    if (valor <= 0) {
      Alert.alert('Valor inválido', 'Digite o valor de cada cartela.');
      return;
    }
    onConfirmar(modalidade, valor, quantidade);
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onFechar}>
      <View style={styles.fundo}>
        <View style={styles.cartao} testID="lote-modal">
          <Text style={styles.titulo}>Lote de cartelas</Text>
          <Text style={styles.explicacao}>
            O app escolhe os números de cada cartela. Todas vão para o carrinho com o mesmo valor.
          </Text>

          <Text style={styles.rotulo}>Modalidade</Text>
          <View style={styles.seletor}>
            <SeletorModalidadeDezenas
              modalidades={modalidades}
              selecionadaId={modalidade.id}
              onSelecionar={setModalidade}
              testIDPrefixo="lote-modalidade"
            />
          </View>

          <Text style={styles.rotulo}>Valor de cada cartela</Text>
          <View style={styles.campoValor}>
            <Text style={styles.prefixo}>R$</Text>
            <TextInput
              style={styles.inputValor}
              keyboardType="numeric"
              placeholder="0,00"
              placeholderTextColor={colors.text.placeholder}
              value={valorStr}
              onChangeText={(t) => setValorStr(limparValorDigitado(t))}
            />
          </View>

          <Text style={styles.rotulo}>Quantidade de cartelas</Text>
          <View style={styles.contador}>
            <TouchableOpacity
              testID="lote-menos"
              accessibilityLabel="Menos uma cartela"
              onPress={() => mudarQuantidade(-1)}
              style={styles.botaoContador}
            >
              <Ionicons name="remove" size={24} color={colors.brand.primary} />
            </TouchableOpacity>
            <Text style={styles.quantidade} testID="lote-quantidade">
              {quantidade}
            </Text>
            <TouchableOpacity
              testID="lote-mais"
              accessibilityLabel="Mais uma cartela"
              onPress={() => mudarQuantidade(1)}
              style={styles.botaoContador}
            >
              <Ionicons name="add" size={24} color={colors.brand.primary} />
            </TouchableOpacity>
          </View>

          <View style={styles.acoes}>
            <TouchableOpacity testID="lote-cancelar" onPress={onFechar} style={styles.botaoSecundario}>
              <Text style={styles.textoSecundario}>Cancelar</Text>
            </TouchableOpacity>
            <TouchableOpacity testID="lote-confirmar" onPress={confirmar} style={styles.botaoPrimario}>
              <Text style={styles.textoPrimario}>
                Gerar {quantidade} {quantidade === 1 ? 'cartela' : 'cartelas'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fundo: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
    backgroundColor: colors.overlay.claro,
  },
  cartao: {
    backgroundColor: colors.background.card,
    borderRadius: 14,
    paddingVertical: 20,
  },
  titulo: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.text.body,
    paddingHorizontal: 20,
  },
  explicacao: {
    fontSize: 14,
    color: colors.text.muted,
    marginTop: 4,
    marginBottom: 12,
    paddingHorizontal: 20,
  },
  rotulo: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text.label,
    marginTop: 12,
    marginBottom: 6,
    paddingHorizontal: 20,
  },
  seletor: {
    marginHorizontal: 4,
  },
  campoValor: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    borderWidth: 1,
    borderColor: colors.border.default,
    borderRadius: 10,
    paddingHorizontal: 12,
    minHeight: 52,
  },
  prefixo: {
    fontSize: 18,
    color: colors.text.muted,
    marginRight: 6,
  },
  inputValor: {
    flex: 1,
    fontSize: 20,
    fontWeight: '600',
    color: colors.text.body,
  },
  contador: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 24,
  },
  botaoContador: {
    width: 52,
    height: 52,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.blue[200],
    alignItems: 'center',
    justifyContent: 'center',
  },
  quantidade: {
    minWidth: 56,
    textAlign: 'center',
    fontSize: 32,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    color: colors.brand.primary,
  },
  acoes: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 24,
    paddingHorizontal: 20,
  },
  botaoSecundario: {
    flex: 1,
    minHeight: 52,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.gray[100],
  },
  textoSecundario: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text.body,
  },
  botaoPrimario: {
    flex: 2,
    minHeight: 52,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.green[600],
  },
  textoPrimario: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.white,
  },
});
