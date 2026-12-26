import { colors } from '@/assets/styles/colors';
import { Screen } from '@/components/ui/screen';
import { PagamentoService } from '@/services/pagamentoService';
import type { VendaPendente } from '@/services/vendaPendente';
import type { BilheteRegistroResponse } from '@/types/aposta';
import type { CobrancaPix, SituacaoCobranca } from '@/types/pagamento';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, AppState, Modal, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

/** Intervalo entre consultas: começa curto e cresce até o teto. Voltar do navegador recomeça. */
const INTERVALO_INICIAL_MS = 3000;
const INTERVALO_MAXIMO_MS = 10000;

const TITULOS: Record<SituacaoCobranca, string> = {
  aguardando: 'Aguardando pagamento',
  expirada: 'Pagamento expirado',
  confirmando: 'Pagamento recebido. Emitindo o bilhete...',
  paga: 'Pagamento recebido',
  cancelada: 'Venda cancelada',
  estorno: 'Venda não concluída',
};

interface Props {
  venda: VendaPendente;
  inicial: CobrancaPix;
  /** Cancelamento em andamento. */
  ocupado: boolean;
  onPaga: (bilhete: BilheteRegistroResponse) => void;
  /** Desiste da venda e devolve as apostas ao carrinho. */
  onDescartar: () => void;
  /** Sai da tela sem desistir: a venda continua pendente no carrinho. */
  onFechar: () => void;
}

const relogio = (segundos: number) =>
  `${String(Math.floor(segundos / 60)).padStart(2, '0')}:${String(segundos % 60).padStart(2, '0')}`;

/** O vendedor abre o checkout na maquineta, escolhe Pix e mostra o QR; aqui só se acompanha o backend. */
export default function AguardandoPix({ venda, inicial, ocupado, onPaga, onDescartar, onFechar }: Props) {
  const [cobranca, setCobranca] = useState(inicial);
  const [prazo, setPrazo] = useState(() => Date.now() + inicial.segundos_restantes * 1000);
  const [agora, setAgora] = useState(() => Date.now());
  const [semResposta, setSemResposta] = useState(false);

  const onPagaRef = useRef(onPaga);
  useEffect(() => {
    onPagaRef.current = onPaga;
  }, [onPaga]);

  // Sem consulta nova a cobrança não muda mais.
  const encerrada = cobranca.situacao === 'cancelada' || cobranca.situacao === 'estorno';

  useEffect(() => {
    if (encerrada) return;
    let ativo = true;
    let consultando = false;
    let intervalo = INTERVALO_INICIAL_MS;
    let timer: ReturnType<typeof setTimeout>;

    const consultar = async () => {
      if (consultando) return;
      consultando = true;
      clearTimeout(timer);
      try {
        const atual = await PagamentoService.consultarPix(venda);
        if (!ativo) return;
        setSemResposta(false);
        if (atual.situacao === 'paga' && atual.bilhete?.jb_id) {
          ativo = false;
          onPagaRef.current(atual.bilhete);
          return;
        }
        setCobranca(atual);
        setPrazo(Date.now() + atual.segundos_restantes * 1000);
      } catch {
        if (ativo) setSemResposta(true);
      } finally {
        consultando = false;
        if (ativo) {
          timer = setTimeout(consultar, intervalo);
          intervalo = Math.min(intervalo * 1.5, INTERVALO_MAXIMO_MS);
        }
      }
    };

    timer = setTimeout(consultar, intervalo);
    const appState = AppState.addEventListener('change', (estado) => {
      if (estado !== 'active') return;
      intervalo = INTERVALO_INICIAL_MS;
      consultar();
    });
    return () => {
      ativo = false;
      clearTimeout(timer);
      appState.remove();
    };
  }, [encerrada, venda]);

  useEffect(() => {
    const tique = setInterval(() => setAgora(Date.now()), 1000);
    return () => clearInterval(tique);
  }, []);

  const restantes = Math.max(0, Math.ceil((prazo - agora) / 1000));
  const situacao = cobranca.situacao === 'aguardando' && restantes === 0 ? 'expirada' : cobranca.situacao;
  const { url } = cobranca;

  const abrirPix = useCallback(async () => {
    if (!url) return;
    try {
      await WebBrowser.openBrowserAsync(url);
    } catch {
      Alert.alert('Não foi possível abrir o Pix', 'Verifique se há um navegador instalado neste aparelho.');
    }
  }, [url]);

  // Abre sozinho uma vez; depois, só pelo botão.
  const abriu = useRef(false);
  useEffect(() => {
    if (abriu.current || !url) return;
    abriu.current = true;
    abrirPix();
  }, [abrirPix, url]);

  const confirmarCancelamento = () => {
    if (encerrada) {
      onDescartar();
      return;
    }
    Alert.alert(
      'Cancelar a venda?',
      'Se o apostador já pagou, o bilhete não será emitido e a banca precisará estornar.',
      [
        { text: 'Voltar', style: 'cancel' },
        { text: 'Cancelar venda', style: 'destructive', onPress: onDescartar },
      ],
    );
  };

  return (
    <Modal visible animationType="slide" onRequestClose={onFechar}>
      <SafeAreaProvider>
        <Screen contentStyle={styles.tela}>
          <Text style={styles.titulo} testID="pix-situacao">{TITULOS[situacao]}</Text>
          <Text style={styles.valor} testID="pix-valor">{`R$ ${cobranca.valor.toFixed(2).replace('.', ',')}`}</Text>

          {situacao === 'aguardando' && (
            <>
              <Text style={styles.relogio} testID="pix-relogio">{relogio(restantes)}</Text>
              <Text style={styles.texto}>
                Na página que abrir, escolha Pix e mostre o QR Code ao apostador. Não use cartão: a venda seria cancelada.
              </Text>
              <TouchableOpacity
                testID="abrir-pix"
                accessibilityRole="button"
                onPress={abrirPix}
                disabled={!url}
                style={[styles.botao, !url && styles.desabilitado]}
              >
                <Text style={styles.botaoTexto}>{url ? 'Abrir Pix' : 'Gerando Pix...'}</Text>
              </TouchableOpacity>
            </>
          )}
          {situacao === 'expirada' && (
            <Text style={styles.texto}>
              O prazo acabou. Se o apostador pagou, aguarde: o bilhete sai quando o pagamento for confirmado. Se não
              pagou, cancele a venda.
            </Text>
          )}
          {situacao === 'estorno' && (
            <Text style={styles.texto} testID="pix-motivo">
              {`O pagamento foi recebido, mas não há bilhete válido${cobranca.motivo ? ` (${cobranca.motivo})` : ''}. ` +
                'A banca fará o estorno ao apostador.'}
            </Text>
          )}
          {!encerrada && situacao !== 'aguardando' && <ActivityIndicator size="large" color={colors.blue[600]} />}
          {semResposta && !encerrada && (
            <Text style={styles.alerta} testID="pix-sem-resposta">Sem resposta do servidor. Tentando de novo...</Text>
          )}

          {situacao !== 'confirmando' && situacao !== 'paga' && (
            <TouchableOpacity
              testID="cancelar-pix"
              accessibilityRole="button"
              onPress={confirmarCancelamento}
              disabled={ocupado}
              style={[styles.botaoSecundario, ocupado && styles.desabilitado]}
            >
              <Text style={styles.botaoSecundarioTexto}>{encerrada ? 'Voltar ao carrinho' : 'Cancelar venda'}</Text>
            </TouchableOpacity>
          )}
        </Screen>
      </SafeAreaProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, justifyContent: 'center', padding: 20, gap: 16, backgroundColor: colors.white },
  titulo: { fontSize: 22, fontWeight: '700', color: colors.gray[800], textAlign: 'center' },
  valor: { fontSize: 32, fontWeight: '700', color: colors.green[700], textAlign: 'center' },
  relogio: { fontSize: 40, fontWeight: '700', color: colors.blue[600], textAlign: 'center' },
  texto: { fontSize: 16, color: colors.gray[700], textAlign: 'center' },
  alerta: { fontSize: 14, color: colors.danger.DEFAULT, textAlign: 'center' },
  botao: { minHeight: 64, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: colors.green[600] },
  botaoTexto: { fontSize: 20, fontWeight: '700', color: colors.white },
  botaoSecundario: {
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.gray[300],
  },
  botaoSecundarioTexto: { fontSize: 16, fontWeight: '600', color: colors.gray[700] },
  desabilitado: { opacity: 0.5 },
});
