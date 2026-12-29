import { tipografia } from '@/assets/styles/tipografia';
import { Botao } from '@/components/ui/botao';
import { criarEstilos, useTema } from '@/hooks/use-tema';
import type { MeioDisponivel } from '@/types/pagamento';
import { Ionicons } from '@expo/vector-icons';
import { Modal, Text, View } from 'react-native';

interface Props {
  meios: MeioDisponivel[];
  /** Estimativa da tela (ADR-004). */
  total: number;
  onEscolher: (meio: MeioDisponivel | null) => void;
}

/** Confirma a venda escolhendo como o apostador paga. `null` = voltar ao carrinho. */
export default function EscolherPagamento({ meios, total, onEscolher }: Props) {
  const styles = useStyles();
  const { cores } = useTema();
  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => onEscolher(null)}>
      <View style={styles.fundo}>
        <View style={styles.caixa}>
          <Text style={styles.titulo}>Como o apostador vai pagar?</Text>
          <Text style={styles.texto}>{`Total estimado: R$ ${total.toFixed(2).replace('.', ',')}`}</Text>
          {meios.map((meio) => (
            <Botao
              key={meio.codigo}
              testID={`pagar-${meio.codigo}`}
              titulo={meio.descricao}
              onPress={() => onEscolher(meio)}
              icone={<Ionicons name={meio.codigo === 'PIX' ? 'qr-code' : 'cash'} size={24} color={cores.botaoTexto} />}
            />
          ))}
          <Botao variante="contorno" testID="pagar-cancelar" titulo="Voltar" onPress={() => onEscolher(null)} />
        </View>
      </View>
    </Modal>
  );
}

const useStyles = criarEstilos((cores) => ({
  fundo: { flex: 1, justifyContent: 'center', padding: 20, backgroundColor: cores.veu },
  caixa: { backgroundColor: cores.superficie, borderRadius: 20, padding: 20, gap: 12 },
  titulo: { ...tipografia.secao, color: cores.texto, textAlign: 'center' },
  texto: { ...tipografia.texto, color: cores.texto, textAlign: 'center' },
}));
