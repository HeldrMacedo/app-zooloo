import { colors } from '@/assets/styles/colors';
import { confirmar as perguntar } from '@/components/aposta/confirmar';
import { Screen } from '@/components/ui/screen';
import { ColetaService } from '@/services/coletaService';
import {
  assinaturaLancamento,
  AVISO_TALVEZ_GRAVADO,
  chaveDaTentativa,
  liberarChaves,
  liberarRecusadas,
  podeTerSidoGravado,
} from '@/services/coletaChaves';
import { imprimirPrimeirasVias, registrarPendentes } from '@/services/coletaRecibos';
import type { NovoLancamento, SaldoPonto, TipoLancamento } from '@/types/coleta';
import { formatarMoeda } from '@/utils/bilheteHelpers';
import { parseValor, rotuloSaldo, rotuloTipo } from '@/utils/coletaHelpers';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

/** Tipo inicial da linha: o que o saldo do ponto indica (zerado = coleta). */
const tipoPadrao = (p: SaldoPonto): TipoLancamento => p.tipo_sugerido ?? 'coleta';

/** Teto do backend (`Coleta::MAX_LOTE`). */
const MAX_LOTE = 100;

type ItemLote = Omit<NovoLancamento, 'chave'> & { nome: string; assinatura: string };

/** O backend cita a posição no lote ("lançamento 3"); acrescenta o nome do ponto, que é o que a tela mostra. */
function mensagemComPonto(msg: string, itens: ItemLote[]): string {
  const m = /lançamento (\d+)/i.exec(msg);
  const item = m ? itens[Number(m[1]) - 1] : undefined;
  return item ? `${msg} (${item.nome})` : msg;
}

export default function LoteScreen() {
  const [pontos, setPontos] = useState<SaldoPonto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [valores, setValores] = useState<Record<number, string>>({});
  const [tipos, setTipos] = useState<Record<number, TipoLancamento>>({});
  const [ocupado, setOcupado] = useState(false);
  // Trava síncrona, do primeiro toque até o fim (ou até desistir): um diálogo e um envio só.
  const ocupadoRef = useRef(false);
  const requisicao = useRef(0);

  const carregar = useCallback(async () => {
    const id = ++requisicao.current;
    setLoading(true);
    setError(null);
    try {
      const r = await ColetaService.saldos();
      if (id === requisicao.current) setPontos(r.pontos);
    } catch (e) {
      if (id === requisicao.current) setError(e instanceof Error ? e.message : 'Erro ao carregar os pontos.');
    } finally {
      if (id === requisicao.current) setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      carregar();
    }, [carregar]),
  );

  const tipoDe = (p: SaldoPonto) => tipos[p.vendedor_id] ?? tipoPadrao(p);
  /** Tipo que o saldo indica, quando a linha está com o outro. */
  const divergencia = (p: SaldoPonto) => (p.tipo_sugerido && p.tipo_sugerido !== tipoDe(p) ? rotuloTipo(p.tipo_sugerido) : null);
  // Digitar o valor fixa o tipo que está na tela: um saldo novo não troca coleta por pagamento.
  const digitarValor = (p: SaldoPonto, texto: string) => {
    setValores((v) => ({ ...v, [p.vendedor_id]: texto }));
    setTipos((t) => ({ ...t, [p.vendedor_id]: t[p.vendedor_id] ?? tipoPadrao(p) }));
  };
  const preenchidos = pontos.filter((p) => (valores[p.vendedor_id] ?? '').trim() !== '');

  const enviar = async (itens: ItemLote[]) => {
    setOcupado(true);
    const chaves: string[] = [];
    try {
      let recibos;
      try {
        const lote: NovoLancamento[] = [];
        // Uma chave por item, persistida antes do envio; reenviar o mesmo lote reaproveita todas.
        for (const { nome: _nome, assinatura, ...item } of itens) {
          const chave = await chaveDaTentativa(assinatura);
          chaves.push(chave);
          lote.push({ ...item, chave });
        }
        recibos = (await ColetaService.lancar(lote))?.lancamentos ?? [];
      } catch (e) {
        const msg = mensagemComPonto(e instanceof Error ? e.message : 'Não foi possível lançar o lote.', itens);
        if (podeTerSidoGravado(e)) {
          Alert.alert('Lote', `${msg}\n\n${AVISO_TALVEZ_GRAVADO}`);
        } else {
          // Lote é tudo ou nada: recusado = nada gravado neste envio.
          await liberarRecusadas(chaves, msg);
          Alert.alert('Lote', msg);
        }
        return;
      }
      await registrarPendentes(recibos); // antes de soltar as chaves: o app pode morrer aqui
      await liberarChaves(chaves);

      const falhas = (await imprimirPrimeirasVias(recibos)).flatMap((r) => (r.ok ? [] : [r.mensagem]));
      const repetidos = recibos.filter((r) => r.repetido).length;
      setValores({});
      setTipos({});
      Alert.alert(
        'Lote registrado',
        [
          `${recibos.length} lançamento${recibos.length === 1 ? '' : 's'} gravado${recibos.length === 1 ? '' : 's'}.`,
          ...(repetidos > 0
            ? [`${repetidos} já estava${repetidos > 1 ? 'm' : ''} registrado${repetidos > 1 ? 's' : ''}; nada foi gravado de novo.`]
            : []),
          ...(recibos.length < itens.length ? ['O servidor não devolveu todos os recibos: confira em Lançamentos do dia.'] : []),
          ...(falhas.length > 0
            ? [
                `${falhas.length} recibo${falhas.length > 1 ? 's' : ''} sem impressão: reimprima em Lançamentos do dia.`,
                ...new Set(falhas),
              ]
            : []),
        ].join('\n'),
      );
      carregar();
    } finally {
      setOcupado(false);
    }
  };

  const enviarSeConfirmar = async () => {
    if (preenchidos.length === 0) {
      Alert.alert('Lote', 'Informe o valor de ao menos um ponto.');
      return;
    }
    if (preenchidos.length > MAX_LOTE) {
      Alert.alert('Lote', `Máximo de ${MAX_LOTE} lançamentos por lote. Preenchidos: ${preenchidos.length}.`);
      return;
    }
    const itens: ItemLote[] = [];
    const linhas: string[] = [];
    for (const p of preenchidos) {
      const valor = parseValor(valores[p.vendedor_id]);
      if (valor === null) {
        Alert.alert('Valor inválido', `Confira o valor de ${p.nome}: use um número maior que zero (ex.: 10,50).`);
        return;
      }
      const tipo = tipoDe(p);
      itens.push({ vendedor_id: p.vendedor_id, tipo, valor, nome: p.nome, assinatura: assinaturaLancamento(p.vendedor_id, tipo, valor) });
      // Lista tipo e valor de cada ponto: é a última chance de ver um valor digitado errado.
      const indicado = divergencia(p);
      linhas.push(
        `${itens.length}. ${p.nome}: ${rotuloTipo(tipo)} ${formatarMoeda(valor)}${indicado ? ` (o saldo indica ${indicado})` : ''}`,
      );
    }
    const texto = [`Lançar ${itens.length} lançamento${itens.length > 1 ? 's' : ''}?`, ...linhas].join('\n');
    if (await perguntar('Confirmação', texto, 'Lançar', 'Cancelar')) await enviar(itens);
  };

  const confirmar = async () => {
    if (ocupadoRef.current) return;
    ocupadoRef.current = true;
    try {
      await enviarSeConfirmar();
    } finally {
      ocupadoRef.current = false;
    }
  };

  return (
    <Screen safe="withHeader" contentStyle={styles.content}>
      {loading && pontos.length === 0 ? (
        <View style={styles.center} testID="loading-indicator">
          <ActivityIndicator size="large" color={colors.blue[600]} />
        </View>
      ) : error && pontos.length === 0 ? (
        <View style={styles.center}>
          <Ionicons name="alert-circle-outline" size={40} color={colors.red[500]} />
          <Text style={styles.texto}>{error}</Text>
          <TouchableOpacity style={styles.botao} onPress={carregar} accessibilityRole="button">
            <Text style={styles.botaoTexto}>Tentar novamente</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          <FlatList
            data={pontos}
            keyExtractor={(p) => String(p.vendedor_id)}
            keyboardShouldPersistTaps="handled"
            extraData={[valores, tipos]}
            ListEmptyComponent={<Text style={styles.vazio}>Nenhum ponto na sua carteira.</Text>}
            renderItem={({ item }) => (
              <View style={styles.linha}>
                <View style={styles.linhaInfo}>
                  <Text style={styles.nome}>{item.nome}</Text>
                  <Text style={styles.detalhe}>{rotuloSaldo(item.saldo_atual)}</Text>
                  {divergencia(item) ? <Text style={styles.divergencia}>{`O saldo indica ${divergencia(item)}`}</Text> : null}
                </View>
                <TouchableOpacity
                  style={[styles.tipo, tipoDe(item) === 'pagamento' && styles.tipoPagamento]}
                  onPress={() =>
                    setTipos((t) => ({ ...t, [item.vendedor_id]: tipoDe(item) === 'coleta' ? 'pagamento' : 'coleta' }))
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`Tipo ${item.nome}: ${rotuloTipo(tipoDe(item))}${divergencia(item) ? `. O saldo indica ${divergencia(item)}` : ''}`}
                >
                  <Text style={styles.tipoTexto}>{rotuloTipo(tipoDe(item))}</Text>
                </TouchableOpacity>
                <TextInput
                  style={styles.input}
                  value={valores[item.vendedor_id] ?? ''}
                  onChangeText={(t) => digitarValor(item, t)}
                  placeholder="0,00"
                  keyboardType="decimal-pad"
                  accessibilityLabel={`Valor ${item.nome}`}
                />
              </View>
            )}
          />
          <TouchableOpacity
            style={[styles.botao, styles.botaoLancar, ocupado && styles.desabilitado]}
            onPress={confirmar}
            disabled={ocupado}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityState={{ disabled: ocupado, busy: ocupado }}
          >
            {ocupado ? <ActivityIndicator color={colors.white} /> : null}
            <Text style={styles.botaoTexto}>
              {preenchidos.length > 0 ? `Lançar ${preenchidos.length}` : 'Lançar'}
            </Text>
          </TouchableOpacity>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flex: 1, padding: 12, backgroundColor: colors.gray[50] },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  texto: { fontSize: 15, color: colors.gray[600], textAlign: 'center' },
  vazio: { textAlign: 'center', marginTop: 32, color: colors.gray[500], fontSize: 15 },
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    marginBottom: 8,
    borderRadius: 10,
    backgroundColor: colors.white,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.gray[200],
  },
  linhaInfo: { flex: 1, gap: 2 },
  nome: { fontSize: 15, fontWeight: '600', color: colors.gray[900] },
  detalhe: { fontSize: 12, color: colors.gray[500] },
  divergencia: { fontSize: 12, fontWeight: '600', color: colors.red[500] },
  tipo: { paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8, backgroundColor: colors.blue[600] },
  tipoPagamento: { backgroundColor: colors.green[700] },
  tipoTexto: { color: colors.white, fontSize: 12, fontWeight: '600' },
  input: {
    color: colors.text.body,
    width: 96,
    borderWidth: 1,
    borderColor: colors.gray[300],
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 8,
    fontSize: 16,
    textAlign: 'right',
    backgroundColor: colors.white,
  },
  botao: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 10,
    backgroundColor: colors.blue[600],
  },
  botaoLancar: { marginTop: 8 },
  botaoTexto: { color: colors.white, fontSize: 16, fontWeight: '600' },
  desabilitado: { opacity: 0.6 },
});
