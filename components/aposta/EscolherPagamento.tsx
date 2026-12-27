import { colors } from '@/assets/styles/colors';
import type { MeioDisponivel } from '@/types/pagamento';
import { Ionicons } from '@expo/vector-icons';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

interface Props {
  meios: MeioDisponivel[];
  /** Estimativa da tela (ADR-004). */
  total: number;
  onEscolher: (meio: MeioDisponivel | null) => void;
}

/** Confirma a venda escolhendo como o apostador paga. `null` = voltar ao carrinho. */
export default function EscolherPagamento({ meios, total, onEscolher }: Props) {
  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => onEscolher(null)}>
      <View style={styles.fundo}>
        <View style={styles.caixa}>
          <Text style={styles.titulo}>Como o apostador vai pagar?</Text>
          <Text style={styles.texto}>{`Total estimado: R$ ${total.toFixed(2).replace('.', ',')}`}</Text>
          {meios.map((meio) => (
            <TouchableOpacity
              key={meio.codigo}
              testID={`pagar-${meio.codigo}`}
              accessibilityRole="button"
              onPress={() => onEscolher(meio)}
              style={styles.botao}
            >
              <Ionicons name={meio.codigo === 'PIX' ? 'qr-code-outline' : 'cash-outline'} size={28} color={colors.white} />
              <Text style={styles.botaoTexto}>{meio.descricao}</Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity
            testID="pagar-cancelar"
            accessibilityRole="button"
            onPress={() => onEscolher(null)}
            style={styles.voltar}
          >
            <Text style={styles.voltarTexto}>Voltar</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fundo: { flex: 1, justifyContent: 'center', padding: 20, backgroundColor: colors.overlay.escuro },
  caixa: { backgroundColor: colors.white, borderRadius: 12, padding: 20, gap: 12 },
  titulo: { fontSize: 18, fontWeight: '700', color: colors.gray[800], textAlign: 'center' },
  texto: { fontSize: 16, color: colors.gray[700], textAlign: 'center' },
  botao: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    borderRadius: 12,
    backgroundColor: colors.green[600],
  },
  botaoTexto: { fontSize: 20, fontWeight: '700', color: colors.white },
  voltar: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  voltarTexto: { fontSize: 16, fontWeight: '600', color: colors.gray[600] },
});
