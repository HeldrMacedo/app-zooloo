import { fontFamily } from '@/assets/styles/fontFamily';
import { tipografia } from '@/assets/styles/tipografia';
import PuleTermica from '@/components/PuleTermica';
import { confirmarRepeticao } from '@/components/aposta/confirmar';
import { Botao } from '@/components/ui/botao';
import { Campo } from '@/components/ui/campo';
import { ErroComRepetir } from '@/components/ui/erro-com-repetir';
import { Icone } from '@/components/ui/icone';
import { Screen } from '@/components/ui/screen';
import { useAuth } from '@/context/AuthContext';
import { useCarrinho } from '@/context/CarrinhoContext';
import { criarEstilos, useTema } from '@/hooks/use-tema';
import { BilheteService } from '@/services/bilheteService';
import type { BilheteDetalheResponse } from '@/types/aposta';
import { formatarDataHora, formatarMoeda } from '@/utils/bilheteHelpers';
import { FALHA_RESULTADO, linhaSorteio, linhasResultadoJI, linhaValor } from '@/utils/comprovante';
import { bilheteInstantaneo, falhaResultado } from '@/utils/jogoInstantaneo';
import { temPremioAPagar } from '@/utils/premioHelpers';
import { repeticaoParaCarrinho } from '@/utils/repeticao';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  ScrollView,
  Text,
  View,
} from 'react-native';

const mensagem = (e: unknown, padrao: string) => (e instanceof Error ? e.message : padrao);

/** Tamanho de `mov_jb.cancelado_motivo` (varchar(200)). */
const MOTIVO_MAX = 200;

export default function BilheteDetalheScreen() {
  const styles = useStyles();
  const { cores } = useTema();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const bruto = Array.isArray(params.id) ? params.id[0] : params.id;
  const bilheteId = Number(bruto);
  const idValido = Number.isInteger(bilheteId) && bilheteId > 0;

  const [bilhete, setBilhete] = useState<BilheteDetalheResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [acaoErro, setAcaoErro] = useState<string | null>(null);
  const [reimprimindo, setReimprimindo] = useState(false);
  const [segundaVia, setSegundaVia] = useState<BilheteDetalheResponse | null>(null);

  const { permissoes } = useAuth();
  const { itens, adicionarItens, capturarSessao } = useCarrinho();
  const [repetindo, setRepetindo] = useState(false);

  const [cancelando, setCancelando] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [enviandoCancelamento, setEnviandoCancelamento] = useState(false);
  const [cancelamentoErro, setCancelamentoErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    if (!idValido) {
      setError('Bilhete inválido.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      setBilhete(await BilheteService.detalhe(bilheteId));
    } catch (e) {
      setError(mensagem(e, 'Erro ao carregar o bilhete.'));
    } finally {
      setLoading(false);
    }
  }, [bilheteId, idValido]);

  // `useFocusEffect` (não `useEffect`) para reler a situação do prêmio ao voltar da tela de
  // pagamento e mostrar "PAGO" sem precisar fechar e abrir o detalhe de novo.
  useFocusEffect(
    useCallback(() => {
      carregar();
    }, [carregar]),
  );

  // Trava síncrona: o estado só desabilita o botão no próximo render, e um toque duplo
  // gastaria duas reimpressões no limite do vendedor.
  const reimpressaoEmCurso = useRef(false);

  const liberarReimpressao = () => {
    reimpressaoEmCurso.current = false;
    setReimprimindo(false);
  };

  // O backend conta e valida a reimpressão ao receber `reimprimir`: só chamamos após confirmar.
  const reimprimir = async () => {
    setAcaoErro(null);
    try {
      const r = await BilheteService.detalhe(bilheteId, { reimprimir: true });
      setBilhete(r);
      setSegundaVia(r);
    } catch (e) {
      setAcaoErro(mensagem(e, 'Não foi possível reimprimir o bilhete.'));
    } finally {
      liberarReimpressao();
    }
  };

  // O botão fica desativado do primeiro toque até a resposta (ou até o vendedor desistir).
  const confirmarReimpressao = () => {
    if (reimpressaoEmCurso.current) return;
    reimpressaoEmCurso.current = true;
    setReimprimindo(true);

    const titulo = 'Reimprimir bilhete';
    const texto = 'A reimpressão é registrada e conta no limite do vendedor.';
    // No react-native-web o Alert com botões não abre: usa o confirm do navegador.
    if (Platform.OS === 'web') {
      if (globalThis.confirm?.(`${titulo}\n\n${texto}`)) reimprimir();
      else liberarReimpressao();
      return;
    }
    Alert.alert(
      titulo,
      texto,
      [
        { text: 'Voltar', style: 'cancel', onPress: liberarReimpressao },
        { text: 'Reimprimir', onPress: reimprimir },
      ],
      { cancelable: true, onDismiss: liberarReimpressao },
    );
  };

  const repeticaoEmCurso = useRef(false);

  // Resposta que chega depois de o vendedor sair da tela.
  const montada = useRef(true);
  useEffect(() => {
    montada.current = true;
    return () => {
      montada.current = false;
    };
  }, []);

  // Os itens vêm do backend (não do detalhe em tela) e vão para o carrinho, onde o vendedor
  // escolhe data e extrações de novo. Vale também para bilhete cancelado.
  const repetir = async () => {
    // Trava síncrona: o botão só desabilita no próximo desenho.
    if (repeticaoEmCurso.current) return;
    repeticaoEmCurso.current = true;
    setAcaoErro(null);
    setRepetindo(true);
    const sessaoAtiva = capturarSessao();
    try {
      const repeticao = await BilheteService.itensParaRepetir(bilheteId);
      if (!sessaoAtiva() || !montada.current) return;
      const { itens: repetidos, ratear, avisos } = repeticaoParaCarrinho(repeticao, itens.length === 0);
      if (repetidos.length === 0) {
        setAcaoErro(avisos.join('\n') || 'O bilhete não tem apostas para repetir.');
        return;
      }
      if (avisos.length > 0 && !(await confirmarRepeticao(avisos))) return;
      if (!sessaoAtiva() || !montada.current) return;
      adicionarItens(repetidos, ratear);
      router.push('/aposta/preview');
    } catch (e) {
      setAcaoErro(mensagem(e, 'Não foi possível repetir o bilhete.'));
    } finally {
      repeticaoEmCurso.current = false;
      setRepetindo(false);
    }
  };

  const fecharCancelamento = () => {
    setCancelando(false);
    setMotivo('');
    setCancelamentoErro(null);
  };

  const confirmarCancelamento = async () => {
    const texto = motivo.trim();
    if (!texto) return;
    setCancelamentoErro(null);
    setEnviandoCancelamento(true);
    try {
      await BilheteService.cancelar(bilheteId, texto);
    } catch (e) {
      // Nada é alterado localmente: o bilhete só muda de situação relido do backend.
      setCancelamentoErro(mensagem(e, 'Não foi possível cancelar o bilhete.'));
      setEnviandoCancelamento(false);
      return;
    }
    setEnviandoCancelamento(false);
    fecharCancelamento();
    await carregar();
  };

  if (segundaVia) {
    return (
      <Screen safe="withHeader" contentStyle={styles.flex}>
        <PuleTermica data={segundaVia} segundaVia onFechar={() => setSegundaVia(null)} />
      </Screen>
    );
  }

  if (loading) {
    return (
      <Screen safe="withHeader" contentStyle={styles.center}>
        <ActivityIndicator size="large" color={cores.texto} testID="loading-indicator" />
      </Screen>
    );
  }

  if (error || !bilhete) {
    return (
      <Screen safe="withHeader" contentStyle={styles.center}>
        {/* Com id inválido, repetir a consulta não muda nada. */}
        <ErroComRepetir
          mensagem={error ?? 'Bilhete não encontrado.'}
          onRepetir={idValido ? carregar : undefined}
          textoBotao="Tentar Novamente"
        />
      </Screen>
    );
  }

  const cancelado = bilhete.cancelado === 'S';
  const falha = falhaResultado(bilhete);
  // Na falha, prêmio de item instantâneo não aparece nem por selo nem pelo atalho de pagar.
  const comSituacao = (bilhete.sorteios ?? []).filter((s) => !(falha && s.instantanea));
  // Só `N` esconde: sem permissões salvas a ação aparece e o backend decide.
  const podeReimprimir = permissoes?.pode_reimprimir !== 'N';
  const podePagar = permissoes?.pode_pagar !== 'N';
  // O backend recusa cancelar bilhete instantâneo: o sorteio já foi feito na venda.
  const podeCancelar = permissoes?.pode_cancelar !== 'N' && !bilheteInstantaneo(bilhete);

  return (
    <Screen safe="withHeader" contentStyle={styles.flex}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.cabecalho}>
          <Text style={styles.titulo}>Bilhete {String(bilhete.bilhete_numero).padStart(6, '0')}</Text>
          {cancelado ? <Text style={styles.badgeCancelado}>CANCELADO</Text> : null}
        </View>
        <Text style={styles.sub}>{formatarDataHora(bilhete.data_hora)}</Text>
        <Text style={styles.sub}>Aut: {bilhete.string_autorizacao}</Text>
        {bilhete.nome_cliente ? <Text style={styles.sub}>Cliente: {bilhete.nome_cliente}</Text> : null}
        {bilhete.reimpressao > 0 ? (
          <Text style={styles.sub}>Reimpressões: {bilhete.reimpressao}</Text>
        ) : null}

        {(bilhete.sorteios ?? []).map((s, i) => (
          <View key={s.jb_sorteio_id || i} style={styles.item}>
            <Text style={styles.itemTitulo}>{linhaSorteio(s)}</Text>
            <Text style={styles.itemMod}>{s.modalidade_apresentacao}</Text>
            <Text style={styles.itemPalpites}>{s.palpites.join(', ')}</Text>
            <Text style={styles.sub}>
              {s.colocao_inicial === s.colocao_final
                ? `${s.colocao_inicial}º prêmio`
                : `${s.colocao_inicial}º ao ${s.colocao_final}º prêmio`}
            </Text>
            <Text style={styles.itemValor}>{linhaValor(s)}</Text>
            {linhasResultadoJI(bilhete, s).map((linha, n) => (
              <Text key={linha} style={n === 0 ? styles.itemMod : styles.itemPalpites}>
                {linha}
              </Text>
            ))}
            {/* Situação e valor do prêmio vêm prontos do backend (`mov_jb_sorteio`). */}
            {s.sorteado === 'S' && comSituacao.includes(s) ? (
              <Text style={styles.premiado}>
                {s.sorteado_pago === 'S' ? 'PAGO' : 'PREMIADO'}: {formatarMoeda(s.sorteado_valor ?? 0)}
              </Text>
            ) : null}
          </View>
        ))}

        {falha ? (
          <View style={styles.acoes}>
            <Text style={styles.erroAcao}>{FALHA_RESULTADO}</Text>
            <Botao
              variante="contorno"
              titulo="Consultar resultado"
              onPress={carregar}
              icone={<Ionicons name="refresh" size={22} color={cores.texto} />}
              testID="consultar-resultado"
            />
          </View>
        ) : null}

        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Total</Text>
          <Text style={styles.totalValor}>{formatarMoeda(bilhete.total_bilhete)}</Text>
        </View>

        {acaoErro ? <Text style={styles.erroAcao}>{acaoErro}</Text> : null}

        {podePagar && temPremioAPagar({ ...bilhete, sorteios: comSituacao }) ? (
          <View style={styles.acoes}>
            <Botao
              titulo="Pagar prêmio"
              onPress={() =>
                router.push({ pathname: '/bilhete/pagar/[id]', params: { id: String(bilheteId) } })
              }
              icone={<Ionicons name="cash" size={22} color={cores.botaoTexto} />}
              testID="botao-pagar-premio"
            />
          </View>
        ) : null}

        <View style={styles.acoes}>
          <Botao
            variante="contorno"
            titulo="Repetir aposta"
            onPress={repetir}
            carregando={repetindo}
            icone={<Icone nome="repetir" tamanho={22} />}
            testID="botao-repetir"
          />
        </View>

        {!cancelado && (podeReimprimir || podeCancelar) ? (
          <View style={styles.acoes}>
            {podeReimprimir ? (
              <Botao
                titulo="Reimprimir"
                onPress={confirmarReimpressao}
                carregando={reimprimindo}
                icone={<Icone nome="imprimir" tamanho={22} cor={cores.botaoTexto} />}
              />
            ) : null}
            {podeCancelar ? (
              <Botao
                variante="contorno"
                titulo="Cancelar bilhete"
                onPress={() => setCancelando(true)}
                icone={<Ionicons name="close-circle" size={22} color={cores.erro} />}
              />
            ) : null}
          </View>
        ) : null}
      </ScrollView>

      <Modal visible={cancelando} transparent animationType="fade" onRequestClose={fecharCancelamento}>
        <View style={styles.overlay}>
          <View style={styles.modal}>
            <Text style={styles.modalTitulo}>Cancelar bilhete</Text>
            <Text style={styles.sub}>Informe o motivo. O cancelamento não pode ser desfeito.</Text>
            <Campo
              rotulo="Motivo"
              style={styles.motivo}
              value={motivo}
              onChangeText={setMotivo}
              placeholder="Motivo do cancelamento"
              multiline
              maxLength={MOTIVO_MAX}
              editable={!enviandoCancelamento}
            />
            <Text style={styles.contador}>
              {motivo.length}/{MOTIVO_MAX}
            </Text>
            {cancelamentoErro ? <Text style={styles.erroAcao}>{cancelamentoErro}</Text> : null}
            <View style={styles.modalAcoes}>
              <View style={styles.modalAcao}>
                <Botao variante="contorno" titulo="Voltar" onPress={fecharCancelamento} disabled={enviandoCancelamento} />
              </View>
              <View style={styles.modalAcao}>
                <Botao
                  variante="perigo"
                  titulo="Confirmar cancelamento"
                  onPress={confirmarCancelamento}
                  carregando={enviandoCancelamento}
                  disabled={!motivo.trim()}
                />
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

const useStyles = criarEstilos((cores) => ({
  flex: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scroll: { padding: 16, gap: 4 },
  cabecalho: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' },
  titulo: { ...tipografia.secao, color: cores.texto },
  badgeCancelado: { ...tipografia.rotulo, color: cores.erro },
  sub: { ...tipografia.apoio, color: cores.textoApoio },
  item: {
    marginTop: 12,
    padding: 16,
    borderRadius: 20,
    backgroundColor: cores.superficie,
    borderWidth: 1,
    borderColor: cores.borda,
    gap: 2,
  },
  itemTitulo: { ...tipografia.rotulo, color: cores.texto },
  itemMod: { ...tipografia.apoio, color: cores.texto },
  itemPalpites: { ...tipografia.rotulo, fontSize: 16, lineHeight: 24, color: cores.link },
  itemValor: { ...tipografia.rotulo, fontVariant: ['tabular-nums'], color: cores.texto, marginTop: 4 },
  premiado: { ...tipografia.rotulo, fontVariant: ['tabular-nums'], color: cores.sucesso, marginTop: 4 },
  contador: { ...tipografia.apoio, alignSelf: 'flex-end', color: cores.textoApoio },
  totalRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 16 },
  totalLabel: { ...tipografia.secao, color: cores.texto },
  totalValor: { ...tipografia.valor, marginLeft: 'auto', textAlign: 'right', color: cores.texto },
  erroAcao: { ...tipografia.apoio, fontFamily: fontFamily.medio, color: cores.erro, marginTop: 8 },
  acoes: { gap: 10, marginTop: 20 },
  overlay: { flex: 1, backgroundColor: cores.veu, justifyContent: 'center', padding: 20 },
  modal: { backgroundColor: cores.superficie, borderRadius: 20, padding: 20, gap: 8 },
  modalTitulo: { ...tipografia.secao, color: cores.texto },
  motivo: { minHeight: 88, paddingVertical: 12, textAlignVertical: 'top' },
  modalAcoes: { flexDirection: 'row', gap: 10, marginTop: 8 },
  modalAcao: { flex: 1 },
}));
