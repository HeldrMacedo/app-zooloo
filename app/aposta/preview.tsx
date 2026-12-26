import { colors } from '@/assets/styles/colors';
import PuleTermica from '@/components/PuleTermica';
import AguardandoPix from '@/components/aposta/AguardandoPix';
import EscolherPagamento from '@/components/aposta/EscolherPagamento';
import SeletorDataSorteio from '@/components/aposta/SeletorDataSorteio';
import { confirmarRepeticao, confirmarVenda } from '@/components/aposta/confirmar';
import RevelacaoInstantanea from '@/components/revelacao/RevelacaoInstantanea';
import { Screen } from '@/components/ui/screen';
import { useAppVersao } from '@/context/AppVersaoContext';
import { useAuth } from '@/context/AuthContext';
import { LIMITE_ITENS_CARRINHO, jogoDoItem, useCarrinho } from '@/context/CarrinhoContext';
import { ApostaService, ResultadoVenda } from '@/services/apostaService';
import { MENSAGEM_VERSAO_DESATUALIZADA } from '@/services/appVersao';
import AuthService from '@/services/auth';
import { BilheteService } from '@/services/bilheteService';
import { PagamentoService } from '@/services/pagamentoService';
import { VendaPendente, carregarVendaPendente, codigosIlegiveis, limparVendaPendente } from '@/services/vendaPendente';
import { ApostaItem, BilheteRegistroResponse, Extracao } from '@/types/aposta';
import type { CobrancaPix, MeioDisponivel } from '@/types/pagamento';
import { extracaoAceitaItens, getHojeLocalDate, montarJogosPayload } from '@/utils/apostaHelpers';
import { ehJogoDezenas } from '@/utils/cartelaDezenas';
import { ehJogoInstantaneo, falhaResultado, montarJogosInstantaneos } from '@/utils/jogoInstantaneo';
import { repeticaoParaCarrinho } from '@/utils/repeticao';
import {
  deveRevelar,
  montarRoteiro,
  type ModoRevelacao,
  type RoteiroRevelacao,
} from '@/utils/revelacaoInstantanea';
import { errosPorItem } from '@/utils/validacaoBilhete';
import {
  escolherDataInicial,
  filtrarDatasFuturas,
  formatarDataBR,
  referenciaHoje,
} from '@/utils/datasSorteio';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

/** Sorteio marcado pelo vendedor. Guarda a data: a seleção vale para várias datas no mesmo bilhete. */
type SorteioSelecionado = Pick<Extracao, 'sorteio_id' | 'descricao' | 'premiacao_maxima'> & {
  data_sorteio: string;
};

// Fora do componente: voltar e reabrir o carrinho não pode mandar as mesmas apostas duas vezes.
let confirmacaoEmCurso: (() => boolean) | null = null;

export default function PreviewScreen() {
  const {
    itens,
    adicionarItens,
    removerItem,
    restaurarItens,
    getTotalEstimado,
    ratearExtracoes,
    setRatearExtracoes,
    capturarSessao,
  } = useCarrinho();
  // Um jogo por carrinho: datas e extrações são só as desse jogo. Vazio (`null`) não tem jogo nem sorteios.
  const jogo = itens.length > 0 ? jogoDoItem(itens[0]) : null;
  // A cartela de dezenas é cobrada inteira em cada extração.
  const podeRatear = jogo !== null && !ehJogoDezenas(jogo);
  // Instantâneo: sem data nem extração; o backend sorteia cada item na venda.
  const instantaneo = jogo !== null && ehJogoInstantaneo(jogo);
  const comSorteios = jogo !== null && !instantaneo;
  const { terminal } = useAuth();
  const { verificar: verificarVersao } = useAppVersao();

  // O calendário (só dias com sorteio aberto, >= hoje) troca a lista de extrações exibida; as
  // marcadas em outras datas continuam no bilhete.
  const [hojeAparelho] = useState(getHojeLocalDate());
  const [hoje, setHoje] = useState(hojeAparelho);
  const [datasDisponiveis, setDatasDisponiveis] = useState<string[]>([]);
  const [dataSorteio, setDataSorteio] = useState<string | null>(null);
  // Muda para reler datas e extrações do mesmo jogo.
  const [recarga, setRecarga] = useState(0);
  const [seletorAberto, setSeletorAberto] = useState(false);
  const [extracoes, setExtracoes] = useState<Extracao[]>([]);
  const [selecionados, setSelecionados] = useState<SorteioSelecionado[]>([]);
  // A primeira extração só é marcada sozinha na primeira carga da tela; trocar de data não marca nada.
  const marcouInicial = useRef(false);
  // Carrinho atual para a carga das extrações, sem recarregá-las a cada mudança de item.
  const itensRef = useRef(itens);
  useEffect(() => {
    itensRef.current = itens;
  }, [itens]);
  const ratear = podeRatear && ratearExtracoes;
  // Venda em curso (envio, reenvio ou verificação). A carga dos sorteios é outra coisa.
  const [registrando, setRegistrando] = useState(false);
  // Última carga concluída, com sucesso ou erro. Diferente da atual = carregando. Cada carga nova a zera.
  const chaveDatas = `${jogo}:${recarga}`;
  const [datasConcluidas, setDatasConcluidas] = useState('');
  const carregandoDatas = comSorteios && datasConcluidas !== chaveDatas;
  const chaveExtracoes = `${chaveDatas}:${dataSorteio}`;
  const [extracoesConcluidas, setExtracoesConcluidas] = useState('');
  const carregandoSorteios =
    carregandoDatas || (comSorteios && dataSorteio !== null && extracoesConcluidas !== chaveExtracoes);

  const [reciboData, setReciboData] = useState<any>(null);
  // Revelação em cartas do instantâneo (modo da banca), mostrada antes do pule.
  const [revelacao, setRevelacao] = useState<{ roteiro: RoteiroRevelacao; modo: ModoRevelacao } | null>(null);
  // Erros da pré-validação por item (`id_interno`). Somem quando o carrinho ou as extrações mudam.
  const [errosItens, setErrosItens] = useState<Record<string, string[]>>({});
  // Venda enviada sem resposta definitiva (ADR-001). Enquanto existir, não se começa outra.
  const [pendente, setPendente] = useState<VendaPendente | null>(null);
  // Cobrança Pix em tela. Fechada, a venda segue em `pendente` e volta por "Continuar".
  const [pix, setPix] = useState<{ venda: VendaPendente; cobranca: CobrancaPix } | null>(null);
  const [escolha, setEscolha] = useState<{
    meios: MeioDisponivel[];
    total: number;
    resolver: (meio: MeioDisponivel | null) => void;
  } | null>(null);

  // Nova venda só depois de saber que não há pendência: falha na leitura não libera.
  const [cargaPendencia, setCargaPendencia] = useState<'carregando' | 'ok' | 'erro'>('carregando');
  const [motivoErroPendencia, setMotivoErroPendencia] = useState('');

  // Código da venda de antes da atualização que não consta para este usuário (só o aviso, sem a aposta).
  const [vendaAntiga, setVendaAntiga] = useState<string | null>(null);
  // Códigos dos registros ilegíveis (`''` = sem código). Não dá para reenviar nem descartar.
  const [ilegiveis, setIlegiveis] = useState<string[]>([]);

  // Ref: a carga não pode refazer a cada render do carrinho.
  const capturarRef = useRef(capturarSessao);
  useEffect(() => {
    capturarRef.current = capturarSessao;
  });

  const carregarPendencia = useCallback(async () => {
    const sessaoAtiva = capturarRef.current();
    setCargaPendencia('carregando');
    try {
      const salva = await carregarVendaPendente();
      const codigos = await codigosIlegiveis();
      if (!sessaoAtiva()) return;
      setPendente(salva);
      setIlegiveis(codigos);
      const antiga = await ApostaService.conciliarVendaAntiga();
      if (!sessaoAtiva()) return;
      setVendaAntiga(antiga.status === 'nao-consta' ? antiga.codigo : null);
      if (antiga.status === 'confirmada') {
        setReciboData(antiga.bilhete);
        Alert.alert('Venda anterior confirmada', 'A venda que ficou sem confirmação foi registrada. Este é o comprovante dela.');
      }
      setCargaPendencia('ok');
    } catch (e) {
      setMotivoErroPendencia((e as Error)?.message ?? '');
      setCargaPendencia('erro');
    }
  }, []);

  useEffect(() => {
    carregarPendencia();
  }, [carregarPendencia]);

  // Jogo a que pertencem as datas e a seleção em tela. Esvaziar o carrinho não troca o jogo.
  const jogoDosSorteios = useRef(jogo);
  useEffect(() => {
    if (jogo === null || jogoDosSorteios.current === jogo) return;
    if (jogoDosSorteios.current !== null) {
      setDatasDisponiveis([]);
      setDataSorteio(null);
      setSelecionados([]);
      marcouInicial.current = false;
    }
    jogoDosSorteios.current = jogo;
  }, [jogo]);

  // Mantém a data escolhida se ela ainda tiver sorteio aberto; senão vai para a primeira disponível.
  // Resposta de um jogo anterior que chegue atrasada é descartada.
  useEffect(() => {
    if (!comSorteios) return;
    let atual = true;
    (async () => {
      try {
        const recebidas = await ApostaService.listarDatasSorteio(jogo);
        if (!atual) return;
        const referencia = referenciaHoje(recebidas, hojeAparelho);
        const datas = filtrarDatasFuturas(recebidas, referencia);
        setHoje(referencia);
        setDatasDisponiveis(datas);
        // Datas que sumiram não têm mais sorteio vendável: tira da seleção.
        setSelecionados((sel) => sel.filter((s) => datas.includes(s.data_sorteio)));
        setDataSorteio((escolhida) =>
          escolhida && datas.includes(escolhida) ? escolhida : escolherDataInicial(datas, referencia),
        );
      } catch (e: any) {
        if (atual) Alert.alert('Erro', e?.message || 'Falha ao buscar datas de sorteio');
      } finally {
        if (atual) setDatasConcluidas(chaveDatas);
      }
    })();
    return () => {
      atual = false;
      setDatasConcluidas('');
    };
  }, [chaveDatas, comSorteios, hojeAparelho, jogo]);

  // Limpa ao trocar de data (trocar de jogo zera a data): se a busca falhar, as de outra não podem ficar.
  // Releitura da mesma data que falhe mantém a lista.
  useEffect(() => {
    setExtracoes([]);
  }, [dataSorteio]);

  // Recarrega as extrações quando a data muda. Resposta de uma data anterior que chegue
  // atrasada é descartada: senão a lista de outro dia apareceria sob a data escolhida.
  useEffect(() => {
    if (!comSorteios || carregandoDatas || !dataSorteio) return;
    let atual = true;
    (async () => {
      try {
        const data = await ApostaService.listarExtracoes(dataSorteio, jogo);
        if (!atual) return;
        const lista = data || [];
        setExtracoes(lista);
        const inicial = lista.find((e) => !extracaoAceitaItens(e, itensRef.current));
        // Lido aqui: o updater abaixo roda depois, quando a ref já foi marcada.
        const primeiraCarga = !marcouInicial.current;
        marcouInicial.current = true;
        setSelecionados((sel) => {
          // Sorteio desta data que não veio mais na lista encerrou (hora limite): sai da seleção.
          // As que vieram são refeitas: a `premiacao_maxima` pode ter mudado.
          const validos = sel.flatMap((s) => {
            if (s.data_sorteio !== dataSorteio) return [s];
            const ext = lista.find((e) => e.sorteio_id === s.sorteio_id);
            return ext ? [paraSelecionado(ext, dataSorteio)] : [];
          });
          if (primeiraCarga && validos.length === 0 && inicial) {
            return [paraSelecionado(inicial, dataSorteio)];
          }
          return validos;
        });
      } catch (e: any) {
        if (atual) Alert.alert('Erro', e?.message || 'Falha ao buscar extrações');
      } finally {
        if (atual) setExtracoesConcluidas(chaveExtracoes);
      }
    })();
    return () => {
      atual = false;
      setExtracoesConcluidas('');
    };
  }, [carregandoDatas, chaveExtracoes, comSorteios, dataSorteio, jogo]);

  // Item adicionado depois da seleção (ex.: "Repetir") pode passar da colocação que a extração paga.
  useEffect(() => {
    const recusadas = selecionados.flatMap((s) => {
      const motivo = extracaoAceitaItens(s, itens);
      return motivo ? [{ ...s, motivo }] : [];
    });
    if (recusadas.length === 0) return;
    const ids = recusadas.map((s) => s.sorteio_id);
    setSelecionados((sel) => sel.filter((s) => !ids.includes(s.sorteio_id)));
    Alert.alert(
      recusadas.length > 1 ? 'Extrações desmarcadas' : 'Extração desmarcada',
      recusadas.map((s) => `${formatarDataBR(s.data_sorteio)} · ${s.descricao}: ${s.motivo}.`).join('\n'),
    );
  }, [itens, selecionados]);

  const handleSelecionarData = (data: string) => {
    setSeletorAberto(false);
    setDataSorteio(data);
  };

  const handleToggleExtracao = (ext: Extracao) => {
    if (!dataSorteio) return;
    setSelecionados((sel) =>
      sel.some((s) => s.sorteio_id === ext.sorteio_id)
        ? sel.filter((s) => s.sorteio_id !== ext.sorteio_id)
        : [...sel, paraSelecionado(ext, dataSorteio)],
    );
  };

  const handleRemoverSelecionado = (sorteioId: number) => {
    setSelecionados((sel) => sel.filter((s) => s.sorteio_id !== sorteioId));
  };

  // Ordem por data (estável dentro do dia): é a ordem do resumo e do payload.
  const selecionadosOrdenados = [...selecionados].sort((a, b) =>
    a.data_sorteio < b.data_sorteio ? -1 : a.data_sorteio > b.data_sorteio ? 1 : 0,
  );
  const extracoesSelecionadas = selecionadosOrdenados.map((s) => s.sorteio_id);
  const chaveSelecao = extracoesSelecionadas.join(',');

  useEffect(() => {
    setErrosItens({});
  }, [itens, chaveSelecao, ratear]);

  const calcularTotalFinal = () => {
    if (instantaneo) return getTotalEstimado();
    const qtde = Math.max(1, extracoesSelecionadas.length);
    const subTotal = getTotalEstimado();
    return ratear ? subTotal : subTotal * qtde;
  };

  const desistirDaEscolha = useRef<(() => void) | null>(null);

  /** Confirma a venda e devolve o meio de pagamento, ou `null` se o vendedor voltou ou não há meio. */
  const escolherPagamento = async (
    total: number,
    totalOficial: number,
    sessaoAtiva: () => boolean,
  ): Promise<MeioDisponivel | null> => {
    const liberados = await PagamentoService.listarMeios();
    if (!sessaoAtiva()) return null;
    const meios = liberados.filter((m) => m.valor_minimo === null || totalOficial >= m.valor_minimo);
    if (meios.length === 0) {
      Alert.alert(
        'Venda bloqueada',
        liberados.length === 0
          ? 'Nenhum meio de pagamento está liberado para você. Fale com a banca.'
          : `O total está abaixo do mínimo para pagar com ${liberados[0].descricao}.`,
      );
      return null;
    }
    if (meios.length === 1) return (await confirmarVenda(total, meios[0].descricao)) ? meios[0] : null;
    // Tela fechada durante a consulta: o modal nunca apareceria e a trava da venda ficaria presa.
    if (!montada.current) return null;
    return new Promise((resolver) => {
      const concluir = (meio: MeioDisponivel | null) => {
        desistirDaEscolha.current = null;
        setEscolha(null);
        resolver(meio);
      };
      desistirDaEscolha.current = () => concluir(null);
      setEscolha({ meios, total, resolver: concluir });
    });
  };

  const handleConfirmar = async () => {
    if (itens.length === 0) {
      Alert.alert('Erro', 'O carrinho está vazio.');
      return;
    }
    if (!instantaneo && extracoesSelecionadas.length === 0) {
      Alert.alert('Erro', 'Selecione pelo menos uma extração.');
      return;
    }

    if (confirmacaoEmCurso?.()) {
      Alert.alert('Aguarde', 'Há uma venda sendo enviada.');
      return;
    }

    setRegistrando(true);
    const sessaoAtiva = capturarSessao();
    confirmacaoEmCurso = sessaoAtiva;
    try {
      const terminalId =
        terminal?.terminal_id ?? (await AuthService.getStoredTerminal())?.terminal_id ?? null;

      if (!terminalId) {
        Alert.alert(
          'Terminal não vinculado',
          'Faça login novamente neste aparelho. O terminal precisa estar cadastrado no sistema.',
        );
        return;
      }

      const jogosPayload = instantaneo
        ? montarJogosInstantaneos(itens)
        : montarJogosPayload(itens, extracoesSelecionadas, ratear);

      const payload = {
        data: {
          terminal_id: terminalId,
          jogos: jogosPayload,
        },
      };

      // Pré-validação: aponta o item com problema antes de gerar a venda. Falha na checagem
      // (rede, versão) não bloqueia; o `registrar` valida de novo.
      const validacao = await ApostaService.validarBilhete(payload);
      // Outro operador entrou no meio: as apostas em mãos são do anterior.
      if (!sessaoAtiva()) return;
      if (validacao && !validacao.valido) {
        setErrosItens(
          errosPorItem(
            validacao.erros,
            itens,
            (instantaneo ? [] : selecionadosOrdenados).map((s) => ({
              sorteio_id: s.sorteio_id,
              descricao: `${formatarDataBR(s.data_sorteio)} · ${s.descricao}`,
            })),
          ),
        );
        Alert.alert(
          'Revise a aposta',
          validacao.erro_geral ?? 'Há apostas com problema. Corrija os itens marcados no carrinho.',
        );
        return;
      }

      // Dentro da trava da confirmação: um segundo toque não abre outra venda. Cancelar não gera chave.
      const totalEstimado = calcularTotalFinal();
      const meio = await escolherPagamento(totalEstimado, validacao?.total_bilhete ?? totalEstimado, sessaoAtiva);
      if (!meio || !sessaoAtiva()) return;

      const resultado = await ApostaService.iniciarVenda(
        { data: { ...payload.data, meio_pagamento: meio.codigo } },
        itens,
        totalEstimado,
      );
      if (!sessaoAtiva()) return;
      await tratarResultado(resultado, itens);
    } catch (e: any) {
      if (!sessaoAtiva()) return;
      Alert.alert('Erro ao Registrar', e?.message || 'Houve um erro.');
    } finally {
      if (confirmacaoEmCurso === sessaoAtiva) confirmacaoEmCurso = null;
      setRegistrando(false);
    }
  };

  // Resposta que chega depois de o vendedor sair da tela.
  const montada = useRef(true);
  useEffect(() => {
    montada.current = true;
    return () => {
      montada.current = false;
      desistirDaEscolha.current?.();
    };
  }, []);

  // Trava síncrona: um toque duplo poria as apostas duas vezes no carrinho.
  const repeticaoEmCurso = useRef(false);

  /** "Repetir" no comprovante: as apostas do bilhete voltam ao carrinho para outra extração. */
  const repetirVenda = async () => {
    if (repeticaoEmCurso.current || !reciboData?.jb_id) return;
    repeticaoEmCurso.current = true;
    const sessaoAtiva = capturarSessao();
    try {
      const repeticao = await BilheteService.itensParaRepetir(reciboData.jb_id);
      if (!sessaoAtiva() || !montada.current) return;
      const { itens: repetidos, ratear: dividir, avisos } = repeticaoParaCarrinho(repeticao, itens.length === 0);
      if (repetidos.length === 0) {
        Alert.alert('Repetir bilhete', avisos.join('\n') || 'O bilhete não tem apostas para repetir.');
        return;
      }
      if (avisos.length > 0 && !(await confirmarRepeticao(avisos))) return;
      if (!sessaoAtiva() || !montada.current) return;
      adicionarItens(repetidos, dividir);
      setReciboData(null);
    } catch (e: any) {
      Alert.alert('Não foi possível repetir', e?.message || 'Houve um erro.');
    } finally {
      repeticaoEmCurso.current = false;
    }
  };

  const avisarCancelado = () =>
    Alert.alert('Bilhete cancelado', 'Esta venda foi registrada e depois cancelada pela banca. Não há comprovante para entregar.');

  /** Falha de resultado no pule: relê o bilhete já registrado. Nunca reenvia a venda. */
  const consultarResultado = async () => {
    const id = reciboData?.jb_id;
    if (!id) return;
    const sessaoAtiva = capturarSessao();
    try {
      const relido = await BilheteService.detalhe(id);
      if (!sessaoAtiva() || !montada.current) return;
      // O pule pode ter sido fechado com a consulta em voo.
      const trocar = (novo: unknown) => setReciboData((atual: any) => (atual?.jb_id === id ? novo : atual));
      if (relido.cancelado === 'S') {
        trocar(null);
        avisarCancelado();
        return;
      }
      trocar(relido);
      if (falhaResultado(relido)) {
        Alert.alert('Resultado indisponível', 'A venda já está registrada. Não refaça a aposta: consulte de novo ou fale com a banca.');
      }
    } catch (e: any) {
      if (!sessaoAtiva() || !montada.current) return;
      Alert.alert('Não foi possível consultar', e?.message || 'Houve um erro.');
    }
  };

  const mostrarRecibo = (bilhete: unknown, daVenda: ApostaItem[]) => {
    // A venda já foi registrada no backend: o pule tem que aparecer e o carrinho tem que esvaziar
    // mesmo que o roteiro da revelação não dê pra montar (resposta malformada). Por isso isso vem
    // antes do try/catch, que só protege o calculo da revelação (cosmético).
    setPendente(null);
    setPix(null);
    // Sai só o que foi vendido: o carrinho pode ter mudado com o envio em voo.
    daVenda.forEach((i) => removerItem(i.id_interno));
    // A resposta se perdeu e o painel cancelou nesse meio-tempo: o pule não vale mais.
    if ((bilhete as BilheteRegistroResponse).cancelado === 'S') {
      avisarCancelado();
      return;
    }
    setReciboData(bilhete);
    // Sem tela para o comprovante: avisa, senão o vendedor refaria a venda.
    if (!montada.current) {
      Alert.alert('Venda registrada', 'O bilhete foi registrado. O comprovante está em Bilhetes.');
      return;
    }
    try {
      const modo = ApostaService.modoResultadoInstantaneo();
      const b = bilhete as BilheteRegistroResponse;
      setRevelacao(
        deveRevelar(b, modo) && (modo === 'C' || modo === 'A')
          ? { roteiro: montarRoteiro(b), modo }
          : null,
      );
    } catch {
      setRevelacao(null);
    }
  };

  const tratarResultado = async (r: ResultadoVenda, daVenda: ApostaItem[]) => {
    if (r.status === 'confirmada') {
      mostrarRecibo(r.bilhete, daVenda);
    } else if (r.status === 'aguardando-pix') {
      setPendente(r.venda);
      setPix({ venda: r.venda, cobranca: r.cobranca });
    } else if (r.status === 'pendente') {
      setPendente(r.venda);
      Alert.alert('Venda não confirmada', r.mensagem);
    } else {
      setPendente(null);
      const naoCoube = restaurarItens(daVenda) === false;
      Alert.alert(
        'Erro ao Registrar',
        naoCoube
          ? `${r.mensagem} As apostas dela não cabem no carrinho atual ` +
              `(outro jogo ou limite de ${LIMITE_ITENS_CARRINHO}). Refaça as apostas.`
          : r.mensagem,
      );
      if (r.mensagem === MENSAGEM_VERSAO_DESATUALIZADA) {
        // Cache de até 30 min: o mínimo pode ter subido desde a última checagem. Força
        // reverificar e manda o vendedor para a tela de atualização.
        verificarVersao(true);
        router.push('/atualizar');
        return;
      }
      // O sorteio pode ter encerrado enquanto o vendedor revisava: relê datas e extrações.
      setRecarga((n) => n + 1);
    }
  };

  /** Reenvio e descarte usam a trava da confirmação: um por vez, mesmo reabrindo a tela. */
  const comVendaTravada = async (operacao: (sessaoAtiva: () => boolean) => Promise<void>) => {
    if (confirmacaoEmCurso?.()) {
      Alert.alert('Aguarde', 'Há uma venda sendo enviada.');
      return;
    }
    setRegistrando(true);
    const sessaoAtiva = capturarSessao();
    confirmacaoEmCurso = sessaoAtiva;
    try {
      // Outra instância da tela pode ter resolvido esta venda: vale o que está gravado.
      const gravada = await carregarVendaPendente();
      if (!sessaoAtiva()) return;
      if (gravada?.chave !== pendente?.chave) {
        setPendente(gravada);
        return;
      }
      await operacao(sessaoAtiva);
    } finally {
      if (confirmacaoEmCurso === sessaoAtiva) confirmacaoEmCurso = null;
      setRegistrando(false);
    }
  };

  const handleReenviar = async () => {
    if (!pendente) return;
    await comVendaTravada(async (sessaoAtiva) => {
      const resultado = await ApostaService.enviarVenda(pendente);
      if (!sessaoAtiva()) return;
      await tratarResultado(resultado, pendente.itens);
    });
  };

  const handleVerificarPendente = async () => {
    if (!pendente) return;
    await comVendaTravada(async (sessaoAtiva) => {
      const r = await ApostaService.resolverPendente(pendente);
      if (!sessaoAtiva()) return;
      if (r.status === 'confirmada') {
        mostrarRecibo(r.bilhete, pendente.itens);
      } else if (r.status === 'nao-registrada') {
        setPendente(null);
        setPix(null);
        const motivo = pendentePix ? 'Esta venda no Pix foi encerrada' : 'O servidor não recebeu esta venda';
        Alert.alert(
          'Venda não registrada',
          restaurarItens(r.venda.itens)
            ? `${motivo}. As apostas continuam no carrinho.`
            : `${motivo}, e as apostas dela não cabem no carrinho atual ` +
                `(outro jogo ou limite de ${LIMITE_ITENS_CARRINHO}). Refaça as apostas.`,
        );
      } else {
        Alert.alert('Não foi possível verificar', `${r.mensagem} A venda continua pendente.`);
      }
    });
  };

  const pendentePix = pendente?.payload.data.meio_pagamento === 'PIX';

  const confirmDisabled =
    registrando ||
    carregandoSorteios ||
    cargaPendencia !== 'ok' ||
    !!pendente ||
    itens.length === 0 ||
    (comSorteios && extracoesSelecionadas.length === 0);

  if (reciboData) {
    return (
      <Modal
        visible
        animationType="slide"
        onRequestClose={() => {
          // Android: o Dialog da Modal consome a tecla voltar antes do BackHandler. Durante a
          // revelação, volta pro pule; sobre o pule, mantém o comportamento de hoje (nada).
          if (revelacao) setRevelacao(null);
        }}
      >
        {/* Modal e outra janela no Android: os insets da raiz nao propagam. */}
        <SafeAreaProvider>
          {/* A revelação ocupa a tela toda: a margem branca é só do pule. */}
          <Screen contentStyle={revelacao ? undefined : styles.reciboScreen}>
            {revelacao ? (
              <RevelacaoInstantanea
                roteiro={revelacao.roteiro}
                modo={revelacao.modo}
                onConcluir={() => setRevelacao(null)}
              />
            ) : (
              <PuleTermica
                data={reciboData}
                onFechar={() => {
                  setReciboData(null);
                  router.dismissAll();
                }}
                onRepetir={repetirVenda}
                onConsultarResultado={consultarResultado}
              />
            )}
          </Screen>
        </SafeAreaProvider>
      </Modal>
    );
  }

  return (
    <Screen safe="withHeader" contentStyle={styles.screenContent}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={styles.pageTitle}>Revisar Apostas</Text>

        {cargaPendencia === 'erro' && (
          <View style={styles.pendenteCard} testID="erro-pendencia">
            <Text style={styles.pendenteTexto}>
              Não foi possível verificar se há venda sem confirmação. Sem isso não dá para vender.
            </Text>
            {!!motivoErroPendencia && <Text style={styles.pendenteTexto}>{motivoErroPendencia}</Text>}
            <View style={styles.pendenteBotoes}>
              <TouchableOpacity
                testID="recarregar-pendencia"
                onPress={carregarPendencia}
                style={[styles.pendenteBotao, styles.buttonGreen]}
              >
                <Text style={styles.pendenteBotaoTexto}>Tentar novamente</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {vendaAntiga && (
          <View style={styles.pendenteCard} testID="venda-antiga">
            <Text style={styles.pendenteTexto}>
              Há neste aparelho uma venda sem confirmação, anterior à atualização, que não consta para o seu
              usuário. Se foi outro vendedor, ele precisa entrar com o próprio usuário e abrir esta tela. Se foi
              você, confira em Bilhetes antes de vender de novo. Se ninguém reconhecer a venda, informe o código ao
              suporte da banca.
            </Text>
            <Text style={styles.pendenteTexto} selectable>{`Código: ${vendaAntiga}`}</Text>
          </View>
        )}

        {ilegiveis.length > 0 && (
          <View style={styles.pendenteCard} testID="venda-ilegivel">
            <Text style={styles.pendenteTexto}>
              Há neste aparelho o registro de uma venda sem confirmação que não pode ser lido. Ela pode ter sido
              registrada: confira em Bilhetes e fale com o suporte da banca antes de refazê-la.
            </Text>
            {ilegiveis.map((codigo) => (
              <Text key={codigo} style={styles.pendenteTexto} selectable>
                {codigo ? `Código: ${codigo}` : 'Sem código: informe seu usuário e o horário da venda.'}
              </Text>
            ))}
          </View>
        )}

        {pendente && (
          <View style={styles.pendenteCard} testID="venda-pendente">
            <View style={styles.pendenteTituloRow}>
              <Ionicons name="cloud-offline-outline" size={22} color={colors.danger.DEFAULT} />
              <Text style={styles.pendenteTitulo}>{pendentePix ? 'Pix em aberto' : 'Venda não confirmada'}</Text>
            </View>
            <Text style={styles.pendenteTexto}>
              {pendentePix
                ? `A última venda${textoEstimativa(pendente)} é no Pix e ainda não terminou. Continue para ver o ` +
                  'pagamento ou cancele. Nova venda só depois de resolver esta.'
                : `A última venda${textoEstimativa(pendente)} ficou sem ` +
                  'resposta do servidor e pode ter sido registrada. Reenviar não duplica o bilhete. ' +
                  'Nova venda só depois de resolver esta.'}
            </Text>
            <View style={styles.pendenteBotoes}>
              <TouchableOpacity
                testID="reenviar-venda"
                onPress={handleReenviar}
                disabled={registrando}
                style={[styles.pendenteBotao, styles.buttonGreen]}
              >
                <Text style={styles.pendenteBotaoTexto}>{pendentePix ? 'Continuar' : 'Reenviar'}</Text>
              </TouchableOpacity>
              {!pendentePix && (
                <TouchableOpacity
                  testID="verificar-venda"
                  onPress={handleVerificarPendente}
                  disabled={registrando}
                  style={[styles.pendenteBotao, styles.pendenteBotaoSecundario]}
                >
                  <Text style={styles.pendenteBotaoSecundarioTexto}>Verificar e descartar</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}

        {itens.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>Nenhuma aposta no carrinho.</Text>
          </View>
        ) : (
          itens.map((item) => (
            <View
              key={item.id_interno}
              style={[styles.itemCard, errosItens[item.id_interno] && styles.itemCardErro]}
            >
              {ehJogoDezenas(item.filtro_banca ?? 1) ? (
                <View style={styles.itemInfo}>
                  <Text style={styles.itemTitle}>{item.modalidade.nome}</Text>
                  <Text style={styles.itemMeta}>{item.palpites.length} dezenas</Text>
                  <Text style={styles.itemPalpites}>{item.palpites.join(' ')}</Text>
                  <ErrosDoItem mensagens={errosItens[item.id_interno]} id={item.id_interno} />
                </View>
              ) : (
                <View style={styles.itemInfo}>
                  <Text style={styles.itemTitle}>
                    {item.modalidade.nome}{' '}
                    <Text style={styles.itemMeta}>
                      ({item.colocacao_inicial}º ao {item.colocacao_final}º)
                    </Text>
                  </Text>
                  <Text style={styles.itemPalpites}>{item.palpites.join(', ')}</Text>
                  <Text style={styles.itemDetail}>
                    {item.bitT_rateado ? 'Rateado' : 'Por Cada'} • R${' '}
                    {item.valor_palpite.toFixed(2).replace('.', ',')}
                  </Text>
                  <ErrosDoItem mensagens={errosItens[item.id_interno]} id={item.id_interno} />
                </View>
              )}
              <View style={styles.itemRight}>
                <TouchableOpacity
                  onPress={() => removerItem(item.id_interno)}
                  style={styles.trashButton}
                >
                  <Ionicons name="trash-outline" size={24} color={colors.danger.DEFAULT} />
                </TouchableOpacity>
                <Text style={styles.itemTotal}>
                  R$ {item.total_item.toFixed(2).replace('.', ',')}
                </Text>
              </View>
            </View>
          ))
        )}

        {instantaneo ? (
          <View style={styles.sorteiosCard} testID="aviso-instantaneo">
            <View style={styles.instantaneoRow}>
              <Ionicons name="flash-outline" size={20} color={colors.blue[600]} />
              <Text style={styles.instantaneoTexto}>
                O sorteio é feito na hora da venda. O resultado sai no comprovante.
              </Text>
            </View>
          </View>
        ) : comSorteios ? (
          <>
            <Text style={styles.sectionTitle}>Sorteios Disponíveis</Text>
            <View style={styles.sorteiosCard}>
              <TouchableOpacity
                testID="botao-data-sorteio"
                style={styles.dataRow}
                onPress={() => setSeletorAberto(true)}
                disabled={datasDisponiveis.length === 0}
              >
                <Text style={styles.dataLabel}>Data do Sorteio</Text>
                <View style={styles.dataValueRow}>
                  <Text style={styles.dataValue}>{dataSorteio ? formatarDataBR(dataSorteio) : '—'}</Text>
                  <Ionicons name="calendar-outline" size={20} color={colors.blue[600]} />
                </View>
              </TouchableOpacity>

              {registrando || carregandoSorteios ? (
                <ActivityIndicator color={colors.blue[500]} />
              ) : !dataSorteio ? (
                <Text style={styles.emptyExtracoes}>Nenhuma extração aberta.</Text>
              ) : extracoes.length === 0 ? (
                <Text style={styles.emptyExtracoes}>Nenhuma extração aberta para esta data.</Text>
              ) : (
                <View>
                  {extracoes.map((ext) => {
                    const isSelected = extracoesSelecionadas.includes(ext.sorteio_id);
                    const motivo = extracaoAceitaItens(ext, itens);
                    return (
                      <TouchableOpacity
                        key={ext.sorteio_id}
                        testID={`extracao-${ext.sorteio_id}`}
                        onPress={() => handleToggleExtracao(ext)}
                        disabled={!!motivo}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: isSelected, disabled: !!motivo }}
                        style={[styles.extracaoRow, motivo && styles.extracaoRowDesabilitada]}
                      >
                        <View style={styles.extracaoInfo}>
                          <Text
                            style={[
                              styles.extracaoTitle,
                              isSelected ? styles.extracaoSelected : styles.extracaoUnselected,
                            ]}
                            numberOfLines={2}
                          >
                            {`Extração ${ext.descricao || ext.descricao_mobile}`}
                          </Text>
                          <Text style={styles.extracaoHora}>{motivo ?? `Até ${ext.hora_limite}`}</Text>
                        </View>
                        <View
                          testID={isSelected ? `extracao-${ext.sorteio_id}-check` : undefined}
                          style={[
                            styles.checkbox,
                            isSelected ? styles.checkboxSelected : styles.checkboxUnselected,
                          ]}
                        >
                          {isSelected && (
                            <Ionicons name="checkmark" size={16} color={colors.white} />
                          )}
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}

              {selecionadosOrdenados.length > 0 && (
                <View style={styles.selecionadosBox}>
                  <Text style={styles.selecionadosTitulo}>
                    Selecionadas ({selecionadosOrdenados.length})
                  </Text>
                  {selecionadosOrdenados.map((s) => (
                    <View key={s.sorteio_id} style={styles.selecionadoRow}>
                      <Text testID={`selecionado-${s.sorteio_id}`} style={styles.selecionadoTexto}>
                        {`${formatarDataBR(s.data_sorteio)} · ${s.descricao}`}
                      </Text>
                      <TouchableOpacity
                        testID={`remover-selecionado-${s.sorteio_id}`}
                        onPress={() => handleRemoverSelecionado(s.sorteio_id)}
                        accessibilityLabel="Remover extração"
                      >
                        <Ionicons name="close-circle-outline" size={20} color={colors.danger.DEFAULT} />
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              )}

              {podeRatear && extracoesSelecionadas.length > 1 && (
                <View style={styles.ratearRow}>
                  <Text style={styles.ratearLabel}>
                    Ratear Valor (Dividir entre as extrações?)
                  </Text>
                  <Switch
                    testID="ratear-switch"
                    value={ratearExtracoes}
                    onValueChange={setRatearExtracoes}
                  />
                </View>
              )}
            </View>
          </>
        ) : null}

        <View style={styles.totalsBox}>
          <View style={styles.totalRow}>
            <Text style={styles.totalMuted}>Subtotal</Text>
            <Text style={styles.totalMutedBold}>
              R$ {getTotalEstimado().toFixed(2).replace('.', ',')}
            </Text>
          </View>
          {comSorteios && (
            <View style={[styles.totalRow, styles.totalRowSpaced]}>
              <Text style={styles.totalMuted}>Multiplicador</Text>
              <Text style={styles.totalMutedBold}>
                x {ratear ? 1 : Math.max(1, extracoesSelecionadas.length)} extração(ões)
              </Text>
            </View>
          )}
          <View style={styles.totalFinalRow}>
            <Text style={styles.totalFinalLabel}>Total do Bilhete</Text>
            <Text style={styles.totalFinalValue} testID="total-bilhete">
              R$ {calcularTotalFinal().toFixed(2).replace('.', ',')}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          testID="confirmar-aposta"
          onPress={handleConfirmar}
          disabled={confirmDisabled}
          style={[
            styles.confirmButton,
            confirmDisabled ? styles.buttonDisabled : styles.buttonGreen,
          ]}
          activeOpacity={0.85}
        >
          {registrando ? (
            <ActivityIndicator color={colors.white} style={styles.confirmIcon} />
          ) : (
            <Ionicons
              name="checkmark-circle-outline"
              size={24}
              color={colors.white}
              style={styles.confirmIcon}
            />
          )}
          <Text style={styles.confirmText}>
            {registrando ? (instantaneo ? 'Aguarde o sorteio...' : 'Registrando...') : 'Confirmar e Enviar'}
          </Text>
        </TouchableOpacity>
      </ScrollView>

      <SeletorDataSorteio
        visible={seletorAberto && comSorteios}
        datasDisponiveis={datasDisponiveis}
        dataSelecionada={dataSorteio}
        hoje={hoje}
        onSelecionar={handleSelecionarData}
        onFechar={() => setSeletorAberto(false)}
      />
      {escolha && <EscolherPagamento meios={escolha.meios} total={escolha.total} onEscolher={escolha.resolver} />}
      {pix && (
        <AguardandoPix
          venda={pix.venda}
          inicial={pix.cobranca}
          ocupado={registrando}
          onPaga={(bilhete) => {
            mostrarRecibo(bilhete, pix.venda.itens);
            // Só com o comprovante em tela. Se falhar, reenviar a chave devolve o mesmo bilhete.
            limparVendaPendente(pix.venda).catch(() => {});
          }}
          onDescartar={handleVerificarPendente}
          onFechar={() => setPix(null)}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  screenContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  scrollContent: {
    paddingBottom: 24,
  },
  reciboScreen: {
    backgroundColor: colors.white,
    padding: 16,
  },
  pageTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.gray[800],
    marginBottom: 16,
  },
  pendenteCard: {
    backgroundColor: colors.yellow[50],
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.danger.DEFAULT,
    marginBottom: 16,
  },
  pendenteTituloRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  pendenteTitulo: {
    fontWeight: '700',
    fontSize: 16,
    color: colors.gray[800],
  },
  pendenteTexto: {
    color: colors.gray[700],
    marginBottom: 12,
  },
  pendenteBotoes: {
    flexDirection: 'row',
    gap: 12,
  },
  pendenteBotao: {
    flex: 1,
    minHeight: 44,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  pendenteBotaoTexto: {
    color: colors.white,
    fontWeight: '700',
  },
  pendenteBotaoSecundario: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border.default,
  },
  pendenteBotaoSecundarioTexto: {
    color: colors.gray[700],
    fontWeight: '700',
    textAlign: 'center',
  },
  emptyCard: {
    backgroundColor: colors.white,
    padding: 24,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border.light,
    alignItems: 'center',
  },
  emptyText: {
    color: colors.gray[500],
  },
  itemCard: {
    backgroundColor: colors.white,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border.light,
    marginBottom: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 2,
    elevation: 1,
  },
  itemCardErro: {
    borderColor: colors.danger.DEFAULT,
  },
  itemInfo: {
    flex: 1,
  },
  itemErros: {
    marginTop: 8,
  },
  itemErroTexto: {
    color: colors.danger.DEFAULT,
    fontSize: 12,
  },
  itemTitle: {
    fontWeight: '700',
    color: colors.gray[800],
    fontSize: 18,
  },
  itemMeta: {
    fontWeight: '400',
    color: colors.gray[500],
  },
  itemPalpites: {
    color: colors.blue[600],
    fontWeight: '700',
    letterSpacing: 4,
    marginTop: 4,
  },
  itemDetail: {
    color: colors.gray[500],
    marginTop: 8,
    fontSize: 12,
  },
  itemRight: {
    alignItems: 'flex-end',
  },
  trashButton: {
    padding: 8,
  },
  itemTotal: {
    fontWeight: '700',
    fontSize: 18,
    color: colors.gray[800],
    marginTop: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.gray[800],
    marginTop: 24,
    marginBottom: 16,
  },
  instantaneoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  instantaneoTexto: {
    flex: 1,
    color: colors.gray[700],
  },
  sorteiosCard: {
    backgroundColor: colors.white,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border.light,
    marginBottom: 24,
  },
  dataRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: colors.gray[100],
    paddingBottom: 16,
    marginBottom: 16,
  },
  dataLabel: {
    color: colors.gray[600],
  },
  dataValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dataValue: {
    fontWeight: '700',
    color: colors.blue[600],
  },
  emptyExtracoes: {
    color: colors.gray[500],
    textAlign: 'center',
  },
  extracaoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  extracaoRowDesabilitada: {
    opacity: 0.5,
  },
  extracaoInfo: {
    flex: 1,
    marginRight: 12,
  },
  extracaoTitle: {
    fontWeight: '700',
  },
  extracaoSelected: {
    color: colors.blue[800],
  },
  extracaoUnselected: {
    color: colors.gray[700],
  },
  extracaoHora: {
    fontSize: 12,
    color: colors.gray[500],
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxSelected: {
    backgroundColor: colors.blue[600],
    borderColor: colors.blue[600],
  },
  checkboxUnselected: {
    backgroundColor: colors.white,
    borderColor: colors.border.default,
  },
  selecionadosBox: {
    borderTopWidth: 1,
    borderTopColor: colors.gray[100],
    paddingTop: 12,
    marginTop: 8,
  },
  selecionadosTitulo: {
    fontWeight: '700',
    color: colors.gray[700],
    marginBottom: 4,
  },
  selecionadoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  selecionadoTexto: {
    flex: 1,
    color: colors.blue[800],
    marginRight: 12,
  },
  ratearRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: colors.gray[100],
    paddingTop: 16,
    marginTop: 8,
  },
  ratearLabel: {
    color: colors.gray[700],
    flex: 1,
    marginRight: 8,
  },
  totalsBox: {
    backgroundColor: colors.blue[50],
    padding: 24,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.blue[100],
    marginBottom: 32,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  totalRowSpaced: {
    marginBottom: 16,
    marginTop: 8,
  },
  totalMuted: {
    color: colors.blue[800],
  },
  totalMutedBold: {
    color: colors.blue[800],
    fontWeight: '700',
  },
  totalFinalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: colors.blue[200],
    paddingTop: 16,
  },
  totalFinalLabel: {
    flexShrink: 1,
    marginRight: 8,
    color: colors.blue[900],
    fontWeight: '700',
    fontSize: 18,
  },
  totalFinalValue: {
    color: colors.blue[900],
    fontWeight: '900',
    fontSize: 24,
    flexShrink: 1,
    textAlign: 'right',
  },
  confirmButton: {
    minHeight: 56,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    marginBottom: 48,
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 2,
    elevation: 1,
  },
  buttonGreen: {
    backgroundColor: colors.green[600],
  },
  buttonDisabled: {
    backgroundColor: colors.gray[300],
  },
  confirmIcon: {
    marginRight: 8,
  },
  confirmText: {
    color: colors.white,
    fontSize: 18,
    fontWeight: '700',
  },
});

/** Estimativa gravada no envio (não é valor oficial). Vazio em tentativa antiga, sem ela. */
function textoEstimativa({ totalEstimado }: VendaPendente): string {
  if (typeof totalEstimado !== 'number') return '';
  return ` (total estimado de R$ ${totalEstimado.toFixed(2).replace('.', ',')})`;
}

/** Erros da pré-validação embaixo do item do carrinho. */
function ErrosDoItem({ mensagens, id }: { mensagens?: string[]; id: string }) {
  if (!mensagens?.length) return null;
  return (
    <View testID={`erro-item-${id}`} style={styles.itemErros}>
      {mensagens.map((m) => (
        <Text key={m} style={styles.itemErroTexto}>
          {m}
        </Text>
      ))}
    </View>
  );
}

function paraSelecionado(ext: Extracao, data: string): SorteioSelecionado {
  return {
    sorteio_id: ext.sorteio_id,
    data_sorteio: data,
    descricao: ext.descricao || ext.descricao_mobile,
    premiacao_maxima: ext.premiacao_maxima,
  };
}
