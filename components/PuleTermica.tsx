import { colors } from '@/assets/styles/colors';
import QrCodeView from '@/components/QrCodeView';
import { PrinterService } from '@/services/PrinterService';
import { BilheteRegistroResponse } from '@/types/aposta';
import {
  MARCA_SEGUNDA_VIA,
  cabecalhoPule,
  divisor,
  divisorApostas,
  ehCartelaDezenas,
  gerarLinhasComprovante,
  getSiglaModalidade,
  linhaColocacao,
  linhaSorteio,
  linhasPremioJI,
  linhasResultadoJI,
  quebrarDezenas,
  linhaValor,
  nomePagamento,
  textoMilharBrinde,
  tituloPule,
} from '@/utils/comprovante';
import { falhaResultado } from '@/utils/jogoInstantaneo';
import { imprimirElemento } from '@/utils/imprimirWeb';
import { conteudoQrPule, matrizQr } from '@/utils/qrCode';
import { Ionicons } from '@expo/vector-icons';
import * as Sharing from 'expo-sharing';
import { useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { captureRef } from 'react-native-view-shot';

const PONTILHADO = '.'.repeat(38);


interface PuleTermicaProps {
  data: BilheteRegistroResponse;
  onFechar: () => void;
  /** Reimpressão: marca o cupom como 2ª via (tela e impressão). */
  segundaVia?: boolean;
  /** Logo após a venda: devolve as apostas do bilhete ao carrinho ("Repetir"). */
  onRepetir?: () => void;
  /** Instantâneo com falha de resultado: relê o bilhete já registrado (nunca reenvia a venda). */
  onConsultarResultado?: () => Promise<void>;
}

const mono = Platform.OS === 'ios' ? 'Courier' : 'monospace';

export default function PuleTermica({ data, onFechar, segundaVia = false, onRepetir, onConsultarResultado }: PuleTermicaProps) {
  const [printing, setPrinting] = useState(false);
  const [consultando, setConsultando] = useState(false);
  const ticketRef = useRef<View>(null);
  // QR só com o código de autorização: quem lê consulta o backend (utils/qrCode.ts).
  const qrConteudo = conteudoQrPule(data.string_autorizacao);
  const qr = useMemo(() => (qrConteudo ? matrizQr(qrConteudo) : null), [qrConteudo]);

  // O comprovante sai do aparelho só como imagem do cupom: texto é fácil de editar e repassar
  // como bilhete falso. Sem imagem, não compartilha nada.
  const compartilharImagem = async () => {
    let uri: string;
    try {
      uri = await captureRef(ticketRef, { format: 'png', quality: 1, result: 'tmpfile' });
    } catch {
      Alert.alert('Erro', 'Não foi possível gerar a imagem do comprovante.');
      return;
    }
    try {
      if (!(await Sharing.isAvailableAsync())) {
        Alert.alert('Erro', 'Compartilhamento não disponível neste aparelho.');
        return;
      }
      await Sharing.shareAsync(uri, {
        mimeType: 'image/png',
        UTI: 'public.png',
        dialogTitle: 'Comprovante Zooloo',
      });
    } catch {
      Alert.alert('Erro', 'Não foi possível compartilhar o comprovante.');
    }
  };

  const handleImprimir = async () => {
    if (Platform.OS === 'web') {
      try {
        if (typeof window !== 'undefined' && (window as { print?: () => void }).print) {
          imprimirElemento(ticketRef.current as unknown as HTMLElement);
          return;
        }
        await Share.share({ title: 'Comprovante Zooloo', message: gerarLinhasComprovante(data, { segundaVia }).join('\n') });
      } catch (e) {
        // Fechar a folha de compartilhamento não é falha. O Alert do react-native-web não abre.
        if ((e as Error)?.name !== 'AbortError') {
          globalThis.alert?.('Não foi possível imprimir nem compartilhar o comprovante.');
        }
      }
      return;
    }

    setPrinting(true);
    try {
      const colunas = await PrinterService.colunasDoBackend();
      const r = await PrinterService.imprimir(gerarLinhasComprovante(data, { segundaVia, colunas }), { qr });
      if (!r.ok) {
        const semImpressora = r.motivo === 'sem-impressora';
        Alert.alert(
          semImpressora ? 'Impressora não conectada' : 'Erro',
          semImpressora ? 'Configure uma impressora em Ajustes ou compartilhe o comprovante.' : r.mensagem,
          [
            {
              text: 'Compartilhar',
              onPress: () => {
                compartilharImagem();
              },
            },
            { text: 'OK', style: 'cancel' },
          ],
        );
        return;
      }

      Alert.alert('Sucesso', 'Comprovante enviado para a impressora.');
    } finally {
      setPrinting(false);
    }
  };

  const consultarResultado = async () => {
    setConsultando(true);
    try {
      await onConsultarResultado?.();
    } finally {
      setConsultando(false);
    }
  };

  // O vendedor escolhe o WhatsApp na folha de compartilhamento do sistema.
  const handleWhatsApp = () => compartilharImagem();

  const dataHora = data.data_hora || new Date().toLocaleString('pt-BR');
  const vendedor = (data.vendedor_nome || 'OPERADOR').toUpperCase();
  const ponto = (data.area_descricao || 'PRJ').toUpperCase();
  const autorizacao = data.string_autorizacao || '00000000';
  const bilheteNo = String(data.bilhete_numero || data.jb_id || 0).padStart(6, '0');
  const terminal = data.terminal_id || 'POS-MOBILE';

  // Jogo instantâneo: frase e prêmio do bilhete (vazio nos demais).
  const premioJI = linhasPremioJI(data);
  const brinde = textoMilharBrinde(data);

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Comprovante de Aposta</Text>
        <TouchableOpacity onPress={onFechar} style={styles.closeButton}>
          <Ionicons name="close" size={24} color={colors.gray[700]} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* collapsable={false}: no Android a View precisa existir nativamente para virar imagem. */}
        <View ref={ticketRef} collapsable={false} testID="comprovante-ticket" style={styles.ticket}>
          <Text style={[styles.mono, styles.ticketTitle, segundaVia && styles.ticketTitleSegundaVia]}>
            {tituloPule(data)}
          </Text>
          {segundaVia && (
            <Text style={[styles.mono, styles.marcaSegundaVia]}>{MARCA_SEGUNDA_VIA}</Text>
          )}

          <Text style={[styles.mono, styles.line]}>Aut: {autorizacao}</Text>
          <Text style={[styles.mono, styles.line]}>Data: {dataHora.split(' ')[0] || dataHora}</Text>
          <Text style={[styles.mono, styles.line]}>Pule - Sorteio</Text>
          <Text style={[styles.mono, styles.lineBold]}>{cabecalhoPule(data)}</Text>
          <Text style={[styles.mono, styles.line]}>Ponto: {ponto}</Text>
          <Text style={[styles.mono, styles.line]}>Data: {dataHora}</Text>
          <Text style={[styles.mono, styles.line]}>Terminal: {terminal}</Text>
          <Text style={[styles.mono, styles.line]}>Operador: {vendedor}</Text>

          <Text style={[styles.mono, styles.divider]} numberOfLines={1}>
            {divisorApostas()}
          </Text>

          {data.sorteios && data.sorteios.length > 0 ? (
            data.sorteios.map((s, index) => {
              const palpitesStr = Array.isArray(s.palpites) ? s.palpites.join(', ') : String(s.palpites);
              const sigla = getSiglaModalidade(s.modalidade_apresentacao, s.modalidade_sigla);
              const coloc = linhaColocacao(s, sigla);
              const cartela = ehCartelaDezenas(sigla) && Array.isArray(s.palpites);

              return (
                <View key={s.jb_sorteio_id || index} style={styles.apostaGroup}>
                  <Text style={[styles.mono, styles.lineBold]}>{linhaSorteio(s)}</Text>
                  <Text style={[styles.mono, styles.modTitle]}>{(s.modalidade_apresentacao || 'APOSTA').toUpperCase()}</Text>
                  {cartela ? (
                    quebrarDezenas(s.palpites).map((linha) => (
                      <Text key={linha} style={[styles.mono, styles.palpiteText]}>
                        {linha}
                      </Text>
                    ))
                  ) : (
                    <Text style={[styles.mono, styles.palpiteText]}>
                      {palpitesStr}
                      <Text style={styles.dotsText} numberOfLines={1}>
                        {PONTILHADO}
                      </Text>
                    </Text>
                  )}
                  <Text style={[styles.mono, styles.line]}>{coloc}</Text>
                  <Text style={[styles.mono, styles.valorText]}>{linhaValor(s)}</Text>
                  {linhasResultadoJI(data, s).map((linha, i) => (
                    <Text key={linha} style={[styles.mono, i === 0 ? styles.lineBold : styles.line]}>
                      {linha}
                    </Text>
                  ))}
                </View>
              );
            })
          ) : (
            <View style={styles.apostaGroup}>
              <Text style={[styles.mono, styles.modTitle]}>APOSTA REGISTRADA</Text>
              <Text style={[styles.mono, styles.valorText]}>R$ {(data.total_bilhete || 0).toFixed(2).replace('.', ',')}</Text>
            </View>
          )}

          <Text style={[styles.mono, styles.divider]} numberOfLines={1}>
            {divisor()}
          </Text>

          <View style={styles.totalRow}>
            <Text style={[styles.mono, styles.totalLabel]}>Total:</Text>
            <Text style={[styles.mono, styles.totalValue]}>
              R$ {(data.total_bilhete || 0).toFixed(2).replace('.', ',')}
            </Text>
          </View>

          <Text style={[styles.mono, styles.divider]} numberOfLines={1}>
            {divisor()}
          </Text>

          {premioJI.length > 0 && (
            <View testID="premio-ji">
              {premioJI.map((linha) => (
                <Text key={linha} style={[styles.mono, styles.lineBold]}>
                  {linha}
                </Text>
              ))}
              <Text style={[styles.mono, styles.divider]} numberOfLines={1}>
                {divisor()}
              </Text>
            </View>
          )}

          {brinde && <Text style={[styles.mono, styles.disclaimer]}>{brinde}</Text>}
          <Text style={[styles.mono, styles.disclaimerCenter]}>-- BILHETE VÁLIDO PARA RECLAMAÇÃO --</Text>

          <Text style={[styles.mono, styles.divider]} numberOfLines={1}>
            {divisor()}
          </Text>
          {data.pule && (
            <>
              <Text style={[styles.mono, styles.line]}>Reclamações: {data.pule.dias_reclamacao} dia(s)</Text>
              <Text style={[styles.mono, styles.divider]} numberOfLines={1}>
                {divisor()}
              </Text>
            </>
          )}

          <Text style={[styles.mono, styles.hashValue]}>{autorizacao}</Text>
          <Text style={[styles.mono, styles.hashValue]}>Bilhete: {bilheteNo}</Text>
          {qr && (
            <View style={styles.qr}>
              <QrCodeView matriz={qr} testID="comprovante-qr" />
            </View>
          )}

          <Text style={[styles.mono, styles.divider]} numberOfLines={1}>
            {divisor()}
          </Text>
          <Text style={[styles.mono, styles.line]}>Pagamento:</Text>
          <Text style={[styles.mono, styles.lineBold]}>{nomePagamento(data)}</Text>
        </View>

        <View style={styles.actionsContainer}>
          {onConsultarResultado && falhaResultado(data) && (
            <TouchableOpacity
              onPress={consultarResultado}
              style={[styles.repetirButton, consultando && styles.printButtonDisabled]}
              activeOpacity={0.85}
              disabled={consultando}
              testID="pule-consultar-resultado"
            >
              <Ionicons name="refresh-outline" size={22} color={colors.gray[700]} />
              <Text style={styles.repetirButtonText}>{consultando ? 'Consultando...' : 'Consultar resultado'}</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            onPress={handleImprimir}
            style={[styles.printButton, printing && styles.printButtonDisabled]}
            activeOpacity={0.85}
            disabled={printing}
          >
            {printing ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <Ionicons name="print-outline" size={22} color={colors.white} />
            )}
            <Text style={styles.printButtonText}>
              {printing ? 'Imprimindo...' : 'Imprimir Comprovante'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={handleWhatsApp} style={styles.whatsappButton} activeOpacity={0.85}>
            <Ionicons name="logo-whatsapp" size={22} color={colors.white} />
            <Text style={styles.whatsappButtonText}>Compartilhar no WhatsApp</Text>
          </TouchableOpacity>

          {onRepetir && (
            <TouchableOpacity onPress={onRepetir} style={styles.repetirButton} activeOpacity={0.85} testID="pule-repetir">
              <Ionicons name="repeat-outline" size={22} color={colors.gray[700]} />
              <Text style={styles.repetirButtonText}>Repetir aposta</Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.gray[100],
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.light,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.gray[900],
  },
  closeButton: {
    padding: 6,
  },
  scrollContent: {
    padding: 16,
    alignItems: 'center',
  },
  ticket: {
    backgroundColor: colors.cupom.papel,
    padding: 16,
    width: '100%',
    maxWidth: 360,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: colors.cupom.borda,
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 2,
    marginBottom: 16,
  },
  mono: {
    fontFamily: mono,
    color: colors.cupom.texto,
    fontSize: 13,
    lineHeight: 18,
  },
  ticketTitle: {
    textAlign: 'center',
    fontWeight: '700',
    fontSize: 15,
    marginBottom: 12,
  },
  ticketTitleSegundaVia: {
    marginBottom: 4,
  },
  marcaSegundaVia: {
    textAlign: 'center',
    fontWeight: '700',
    fontSize: 14,
    marginBottom: 12,
  },
  line: {
    fontSize: 13,
  },
  lineBold: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 2,
  },
  divider: {
    textAlign: 'center',
    fontWeight: '700',
    fontSize: 12,
    color: colors.cupom.divisor,
    marginVertical: 6,
  },
  apostaGroup: {
    marginVertical: 4,
  },
  modTitle: {
    fontWeight: '700',
    fontSize: 14,
    marginTop: 4,
    marginBottom: 2,
  },
  palpiteText: {
    fontSize: 13,
  },
  dotsText: {
    color: colors.cupom.pontilhado,
  },
  valorText: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 6,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 4,
  },
  totalLabel: {
    fontWeight: '700',
    fontSize: 15,
  },
  totalValue: {
    fontWeight: '700',
    fontSize: 16,
  },
  disclaimer: {
    fontSize: 11,
    lineHeight: 15,
    color: colors.cupom.aviso,
    marginVertical: 4,
  },
  disclaimerCenter: {
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 4,
  },
  qr: {
    marginTop: 8,
  },
  hashValue: {
    textAlign: 'center',
    fontSize: 12,
    letterSpacing: 0.5,
  },
  actionsContainer: {
    width: '100%',
    maxWidth: 360,
    gap: 10,
  },
  printButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.blue[600],
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 8,
    width: '100%',
  },
  printButtonDisabled: {
    opacity: 0.75,
  },
  printButtonText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: '600',
  },
  whatsappButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.whatsapp,
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 8,
    width: '100%',
  },
  whatsappButtonText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: '600',
  },
  repetirButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.gray[100],
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 8,
    width: '100%',
  },
  repetirButtonText: {
    color: colors.gray[700],
    fontSize: 15,
    fontWeight: '600',
  },
});
