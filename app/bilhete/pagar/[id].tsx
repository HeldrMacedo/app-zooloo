import { colors } from '@/assets/styles/colors';
import { Screen } from '@/components/ui/screen';
import { useAuth } from '@/context/AuthContext';
import { podeTerSidoGravado } from '@/services/apiClient';
import { PremioService } from '@/services/premioService';
import { PrinterService } from '@/services/PrinterService';
import type { ComprovantePagamento, SituacaoPremio } from '@/types/premio';
import { formatarMoeda } from '@/utils/bilheteHelpers';
import { gerarChave } from '@/utils/coletaHelpers';
import { formatarDataBR } from '@/utils/datasSorteio';
import { gerarLinhasComprovantePremio } from '@/utils/premioHelpers';
import { Ionicons } from '@expo/vector-icons';
import * as Sharing from 'expo-sharing';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { captureRef } from 'react-native-view-shot';

const mono = Platform.OS === 'ios' ? 'Courier' : 'monospace';

/** Mesmo texto do backend (`PagamentoPremio`), para quando só as permissões do login dizem `N`. */
const SEM_PERMISSAO = 'Vendedor sem permissão para pagar prêmios';

const mensagem = (e: unknown, padrao: string) => (e instanceof Error ? e.message : padrao);

/** `A PAGAR`, `PAGO`, `AGUARDANDO ENCERRAMENTO` ou `EXPIRADO (prazo dd/mm/aaaa)`: tudo pronto do backend, nada calculado aqui. */
function situacaoItem(item: SituacaoPremio['itens'][number]): string {
  if (item.pago === 'S') return 'PAGO';
  if (item.expirado) return `EXPIRADO (prazo ${formatarDataBR(item.prazo_ate)})`;
  if (item.aguarda_encerramento) return 'AGUARDANDO ENCERRAMENTO';
  return 'A PAGAR';
}

/**
 * Tela de pagamento de bilhete premiado: consulta a situação (`PremioService.situacao`), confirma
 * e registra o pagamento (`PremioService.pagar`) e mostra/imprime o comprovante. Nenhum valor,
 * prazo ou prêmio é calculado aqui — tudo vem pronto do backend.
 */
export default function PagarPremioScreen() {
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const bruto = Array.isArray(params.id) ? params.id[0] : params.id;
  const bilheteId = Number(bruto);
  const idValido = Number.isInteger(bilheteId) && bilheteId > 0;

  const { permissoes } = useAuth();
  const [situacao, setSituacao] = useState<SituacaoPremio | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pagando, setPagando] = useState(false);
  const [comprovante, setComprovante] = useState<ComprovantePagamento | null>(null);
  const [compartilhando, setCompartilhando] = useState(false);

  const cupomRef = useRef<View>(null);
  // A chave nasce uma vez por tela e não muda em retry: repetir não paga duas vezes.
  const chaveRef = useRef(gerarChave('p'));
  // Trava síncrona: o estado só desabilita o botão no próximo render, e um toque duplo
  // gastaria duas chamadas de pagamento antes do primeiro re-render.
  const pagandoRef = useRef(false);
  // Via original que não saiu da impressora: a próxima ainda sai sem a marca, como na coleta.
  const originalImpressaRef = useRef(false);
  // Trava síncrona: tocar em "Imprimir novamente" com a via original ainda saindo geraria outra original.
  const imprimindoRef = useRef(false);
  const [imprimindo, setImprimindo] = useState(false);

  const carregar = useCallback(async () => {
    if (!idValido) {
      setError('Bilhete inválido.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      setSituacao(await PremioService.situacao(bilheteId));
    } catch (e) {
      setError(mensagem(e, 'Não foi possível consultar a situação do prêmio.'));
    } finally {
      setLoading(false);
    }
  }, [bilheteId, idValido]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const imprimir = async (c: ComprovantePagamento) => {
    if (imprimindoRef.current) return;
    imprimindoRef.current = true;
    setImprimindo(true);
    try {
      const colunas = await PrinterService.colunasDoBackend();
      const r = await PrinterService.imprimir(
        gerarLinhasComprovantePremio(c, { segundaVia: originalImpressaRef.current, colunas }),
      );
      if (r.ok) originalImpressaRef.current = true;
      else Alert.alert('Impressão', r.mensagem);
    } finally {
      imprimindoRef.current = false;
      setImprimindo(false);
    }
  };

  const pagar = async (versao: string, chave: string) => {
    // Confirmação de uma tentativa que já foi recusada (a chave mudou): vale só o novo toque.
    if (pagandoRef.current || chave !== chaveRef.current) return;
    pagandoRef.current = true;
    setPagando(true);
    try {
      const c = await PremioService.pagar(bilheteId, chave, versao);
      setComprovante(c);
      await imprimir(c);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Não foi possível pagar.';
      if (podeTerSidoGravado(e)) {
        // Mantém a chave: repetir não paga duas vezes; o backend devolve o comprovante gravado.
        Alert.alert('Pagamento', `${msg}\n\nToque em Confirmar de novo: o pagamento não será duplicado.`);
      } else {
        // Recusa definitiva: nada foi pago. A próxima tentativa só sai após nova consulta e novo
        // toque do operador, com chave nova (a versão e o valor mostrados mudaram).
        chaveRef.current = gerarChave('p');
        Alert.alert('Pagamento', msg);
        carregar();
      }
    } finally {
      pagandoRef.current = false;
      setPagando(false);
    }
  };

  const confirmar = () => {
    if (!situacao) return;
    // A confirmação vale para esta consulta: sem versão não há o que confirmar.
    const versao = situacao.versao_pagamento;
    const chave = chaveRef.current;
    if (!versao) {
      Alert.alert('Pagamento', 'Não foi possível confirmar este pagamento. Consulte novamente.');
      carregar();
      return;
    }
    Alert.alert('Pagar prêmio', `Pagar ${formatarMoeda(situacao.total_a_pagar)} ao apostador?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Pagar', onPress: () => pagar(versao, chave) },
    ]);
  };

  const reimprimir = async () => {
    if (!comprovante) return;
    await imprimir(comprovante);
  };

  // Sai do aparelho só como imagem do comprovante, como os resultados.
  const compartilhar = async () => {
    if (compartilhando) return;
    setCompartilhando(true);
    try {
      let uri: string;
      try {
        uri = await captureRef(cupomRef, { format: 'png', quality: 1, result: 'tmpfile' });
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
          dialogTitle: 'Comprovante de pagamento Zooloo',
        });
      } catch {
        Alert.alert('Erro', 'Não foi possível compartilhar o comprovante.');
      }
    } finally {
      setCompartilhando(false);
    }
  };

  if (comprovante) {
    const linhas = gerarLinhasComprovantePremio(comprovante);
    return (
      <Screen safe="withHeader" contentStyle={styles.content}>
        <ScrollView contentContainerStyle={styles.corpo}>
          {comprovante.reenvio ? (
            <Text style={styles.avisoReenvio}>Pagamento já estava registrado.</Text>
          ) : null}
          {/* collapsable={false}: no Android a View precisa existir nativamente para virar imagem. */}
          <View ref={cupomRef} collapsable={false} testID="comprovante-cupom" style={styles.cupom}>
            {linhas.map((linha, i) => (
              <Text key={i} style={styles.mono}>
                {linha}
              </Text>
            ))}
          </View>
        </ScrollView>
        <View style={styles.acoes}>
          <TouchableOpacity
            style={[styles.botao, imprimindo && styles.desabilitado]}
            onPress={reimprimir}
            disabled={imprimindo}
            activeOpacity={0.85}
          >
            <Ionicons name="print-outline" size={20} color={colors.white} />
            <Text style={styles.botaoTexto}>Imprimir novamente</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.botao, styles.botaoCompartilhar, compartilhando && styles.desabilitado]}
            onPress={compartilhar}
            disabled={compartilhando}
            activeOpacity={0.85}
          >
            <Ionicons name="share-social-outline" size={20} color={colors.white} />
            <Text style={styles.botaoTexto}>Compartilhar</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.acoes}>
          <TouchableOpacity
            style={[styles.botao, styles.botaoSecundario]}
            onPress={() => router.back()}
            activeOpacity={0.85}
          >
            <Text style={styles.botaoSecundarioTexto}>Concluir</Text>
          </TouchableOpacity>
        </View>
      </Screen>
    );
  }

  if (loading) {
    return (
      <Screen safe="withHeader" contentStyle={styles.center}>
        <ActivityIndicator size="large" color={colors.blue[600]} testID="loading-indicator" />
      </Screen>
    );
  }

  if (error || !situacao) {
    return (
      <Screen safe="withHeader" contentStyle={styles.center}>
        <Ionicons name="alert-circle-outline" size={48} color={colors.red[500]} />
        <Text style={styles.errorText}>{error ?? 'Bilhete não encontrado.'}</Text>
        {idValido ? (
          <TouchableOpacity style={styles.retry} onPress={carregar} activeOpacity={0.8}>
            <Text style={styles.retryText}>Tentar novamente</Text>
          </TouchableOpacity>
        ) : null}
      </Screen>
    );
  }

  const podePagar = situacao.pode_pagar && permissoes?.pode_pagar !== 'N';

  return (
    <Screen safe="withHeader" contentStyle={styles.flex}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.titulo}>Bilhete {String(situacao.bilhete_numero).padStart(6, '0')}</Text>
        <Text style={styles.sub}>Aut: {situacao.string_autorizacao}</Text>

        {situacao.itens.map((item, i) => (
          <View key={item.jb_sorteio_id || i} style={styles.item}>
            <Text style={styles.itemTitulo}>
              {item.extracao_descricao} {formatarDataBR(item.data_sorteio)}
            </Text>
            <Text style={styles.itemMod}>{item.modalidade_apresentacao}</Text>
            <Text style={styles.itemPalpites}>{item.palpites.join(', ')}</Text>
            <Text style={styles.sub}>{item.sorteado_colocacao}º prêmio</Text>
            <Text style={styles.itemValor}>{formatarMoeda(item.sorteado_valor)}</Text>
            <Text style={styles.itemSituacao}>{situacaoItem(item)}</Text>
          </View>
        ))}

        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Total a pagar</Text>
          <Text style={styles.totalValor}>{formatarMoeda(situacao.total_a_pagar)}</Text>
        </View>

        {!podePagar ? (
          <Text style={styles.motivo}>{situacao.motivo ?? SEM_PERMISSAO}</Text>
        ) : (
          <View style={styles.acoes}>
            <TouchableOpacity
              style={[styles.botao, pagando && styles.desabilitado]}
              onPress={confirmar}
              disabled={pagando}
              activeOpacity={0.85}
            >
              {pagando ? (
                <ActivityIndicator color={colors.white} />
              ) : (
                <Ionicons name="cash-outline" size={20} color={colors.white} />
              )}
              <Text style={styles.botaoTexto}>Confirmar pagamento</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { flex: 1, padding: 16, backgroundColor: colors.gray[50] },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
  scroll: { padding: 16, gap: 4 },
  titulo: { fontSize: 22, fontWeight: '700', color: colors.gray[900] },
  sub: { color: colors.text.muted },
  item: {
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.gray[200],
    gap: 2,
  },
  itemTitulo: { fontWeight: '700', color: colors.gray[900] },
  itemMod: { color: colors.gray[700] },
  itemPalpites: { fontSize: 16, fontWeight: '600', color: colors.gray[900] },
  itemValor: { fontWeight: '700', color: colors.gray[900], marginTop: 4 },
  itemSituacao: { fontWeight: '700', color: colors.green[600], marginTop: 4 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 },
  totalLabel: { fontSize: 18, fontWeight: '700', color: colors.gray[900] },
  totalValor: { fontSize: 18, fontWeight: '700', color: colors.gray[900] },
  motivo: { color: colors.red[500], marginTop: 16, fontSize: 15 },
  acoes: { gap: 10, marginTop: 20 },
  botao: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 8,
    backgroundColor: colors.blue[600],
  },
  botaoCompartilhar: { backgroundColor: colors.green[600] },
  botaoSecundario: { backgroundColor: colors.gray[100] },
  botaoSecundarioTexto: { color: colors.gray[700], fontWeight: '600', fontSize: 15 },
  botaoTexto: { color: colors.white, fontWeight: '600', fontSize: 15 },
  desabilitado: { opacity: 0.5 },
  errorText: { color: colors.gray[700], textAlign: 'center', paddingHorizontal: 24 },
  retry: { backgroundColor: colors.blue[600], paddingVertical: 12, paddingHorizontal: 20, borderRadius: 8 },
  retryText: { color: colors.white, fontWeight: '600' },
  avisoReenvio: { color: colors.gray[700], fontStyle: 'italic', marginBottom: 8, textAlign: 'center' },
  corpo: { paddingBottom: 16, alignItems: 'center' },
  cupom: {
    width: '100%',
    maxWidth: 360,
    padding: 16,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: colors.border.light,
    backgroundColor: colors.white,
  },
  mono: { fontFamily: mono, fontSize: 13, lineHeight: 18, color: colors.gray[900] },
});
