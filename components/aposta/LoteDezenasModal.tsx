import { fontFamily } from '@/assets/styles/fontFamily';
import { tipografia } from '@/assets/styles/tipografia';
import SeletorModalidadeDezenas from '@/components/aposta/SeletorModalidadeDezenas';
import { Botao } from '@/components/ui/botao';
import { criarEstilos, useTema } from '@/hooks/use-tema';
import type { Modalidade } from '@/types/aposta';
import { limparValorDigitado } from '@/utils/bilheteHelpers';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Alert, Modal, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';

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
  const styles = useStyles();
  const { cores } = useTema();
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
      {/* Rola: com o teclado aberto o cartão não cabe em tela pequena. */}
      <ScrollView style={styles.fundo} contentContainerStyle={styles.centro} keyboardShouldPersistTaps="handled">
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
              placeholderTextColor={cores.textoApoio}
              value={valorStr}
              onChangeText={(t) => setValorStr(limparValorDigitado(t))}
              accessibilityLabel="Valor de cada cartela"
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
              <Ionicons name="remove" size={24} color={cores.link} />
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
              <Ionicons name="add" size={24} color={cores.link} />
            </TouchableOpacity>
          </View>

          <View style={styles.acoes}>
            <Botao
              testID="lote-confirmar"
              titulo={`Gerar ${quantidade} ${quantidade === 1 ? 'cartela' : 'cartelas'}`}
              onPress={confirmar}
            />
            <Botao testID="lote-cancelar" variante="contorno" titulo="Cancelar" onPress={onFechar} />
          </View>
        </View>
      </ScrollView>
    </Modal>
  );
}

const useStyles = criarEstilos((cores) => ({
  fundo: { flex: 1, backgroundColor: cores.veu },
  centro: { flexGrow: 1, justifyContent: 'center', padding: 20 },
  cartao: { backgroundColor: cores.superficie, borderRadius: 20, paddingVertical: 20 },
  titulo: { ...tipografia.secao, color: cores.texto, paddingHorizontal: 20 },
  explicacao: { ...tipografia.apoio, color: cores.textoApoio, marginTop: 4, marginBottom: 4, paddingHorizontal: 20 },
  rotulo: { ...tipografia.rotulo, color: cores.texto, marginTop: 12, marginBottom: 6, paddingHorizontal: 20 },
  seletor: { marginHorizontal: 4 },
  campoValor: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    borderWidth: 1.5,
    borderColor: cores.bordaCampo,
    borderRadius: 14,
    paddingHorizontal: 14,
    minHeight: 54,
  },
  prefixo: { ...tipografia.texto, color: cores.textoApoio, marginRight: 6 },
  inputValor: { flex: 1, fontFamily: fontFamily.forte, fontSize: 20, color: cores.texto },
  contador: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 24 },
  botaoContador: {
    width: 52,
    height: 52,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: cores.bordaCampo,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quantidade: { ...tipografia.titulo, minWidth: 56, textAlign: 'center', fontVariant: ['tabular-nums'], color: cores.texto },
  acoes: { gap: 10, marginTop: 20, paddingHorizontal: 20 },
}));
