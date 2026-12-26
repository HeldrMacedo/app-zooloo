import { ApiError, apiCall, podeTerSidoGravado } from '@/services/apiClient';
import {
  VendaPendente,
  carregarVendaAntiga,
  donoAtual,
  limparVendaAntiga,
  limparVendaPendente,
  salvarVendaPendente,
} from '@/services/vendaPendente';
import { geracaoDaSessao } from '@/services/secureStorage';
import { vendedorAtual } from '@/services/vendedorAtual';
import {
  ApostaItem,
  BilheteRegistroPayload,
  BilheteRegistroResponse,
  BilheteValidacaoResponse,
  Extracao,
  JogoDisponivel,
  Modalidade,
  ModoResultadoInstantaneo,
  PalpiteCotado,
  RespostaPendencia,
} from '@/types/aposta';
import type { AguardandoPagamentoResponse, CobrancaPix } from '@/types/pagamento';
import { gerarChave } from '@/utils/coletaHelpers';
import { FILTRO_BANCA_INSTANTANEO } from '@/utils/jogoInstantaneo';

/** Resultado de um envio de venda (ADR-001). */
export type ResultadoVenda =
  | { status: 'confirmada'; bilhete: BilheteRegistroResponse }
  /** Pix: a cobrança existe e o bilhete sai quando for paga. A venda fica pendente até lá. */
  | { status: 'aguardando-pix'; venda: VendaPendente; cobranca: CobrancaPix }
  /** Sem resposta definitiva: a venda pode ter sido gravada. Fica pendente até reenviar ou checar. */
  | { status: 'pendente'; venda: VendaPendente; mensagem: string }
  /** O servidor recusou (4xx) e nada foi gravado. */
  | { status: 'recusada'; mensagem: string };

/** Resultado da checagem de uma venda pendente pelo servidor. */
export type ResultadoPendencia =
  | { status: 'confirmada'; bilhete: BilheteRegistroResponse }
  /** O servidor descartou a chave: ela não será mais gravada e os itens podem voltar ao carrinho. */
  | { status: 'nao-registrada'; venda: VendaPendente }
  | { status: 'sem-resposta'; mensagem: string };

/** Conciliação da venda gravada antes de a pendência ter dono. */
export type ResultadoVendaAntiga =
  | { status: 'sem-registro' }
  | { status: 'confirmada'; bilhete: BilheteRegistroResponse; itens: ApostaItem[] }
  /** Não é do vendedor logado ou não foi gravada: inconclusivo, o registro fica. `codigo` é a chave, para o suporte. */
  | { status: 'nao-consta'; codigo: string };

export const AVISO_VENDA_PENDENTE =
  'Sem resposta do servidor. A venda pode ter sido registrada. Reenviar não duplica o bilhete.';

const AVISO_SESSAO_EXPIRADA =
  'Sua sessão expirou. Entre novamente e reenvie: a venda continua pendente.';

const AVISO_OUTRO_VINCULO =
  'Seu usuário agora está ligado a outro vendedor. Saia, entre de novo e confira a venda com a banca.';

const AVISO_OUTRO_VENDEDOR = 'Esta venda é de outro vendedor. Entre com o usuário que a fez.';

const AVISO_SERVIDOR_SEM_DESCARTE = 'O servidor ainda não permite descartar vendas.';

/** O usuário está ligado a outro vendedor no servidor. Nada diz sobre a venda: a pendência fica. */
const ehConflitoDeVendedor = (e: unknown) => e instanceof ApiError && e.httpStatus === 409;

/** A sessão atual é a dona da venda? Em caso de dúvida, não. */
async function ehDaSessao(venda: VendaPendente): Promise<boolean> {
  try {
    const atual = await donoAtual(venda.dono.terminal_id);
    return atual.banca === venda.dono.banca && atual.vendedor_id === venda.dono.vendedor_id;
  } catch {
    return false;
  }
}

/**
 * Aviso antecipado: o usuário pode ter sido religado a outro vendedor com a sessão aberta. Quem
 * garante é o `vendedor_esperado` de cada chamada, porque o vínculo pode mudar depois desta consulta.
 * Devolve o motivo para não reenviar nem descartar, ou `null`.
 */
async function vinculoMudou(venda: VendaPendente): Promise<string | null> {
  try {
    const me = await apiCall<{ vendedor_id?: number }>({ class: 'VendedorRestService', method: 'me' });
    return me?.vendedor_id === venda.dono.vendedor_id ? null : AVISO_OUTRO_VINCULO;
  } catch (e) {
    return (e as Error)?.message || AVISO_VENDA_PENDENTE;
  }
}

export class ApostaService {
  /** Último modo do resultado instantâneo lido em `listarJogos` (a Home recarrega ao focar). */
  private static modoInstantaneo: ModoResultadoInstantaneo = 'N';
  private static consultaJogos = 0;

  /** Modo da revelação em cartas; `N` enquanto a Home não carregou os jogos. */
  static modoResultadoInstantaneo(): ModoResultadoInstantaneo {
    return ApostaService.modoInstantaneo;
  }

  /**
   * Lista as modalidades cadastradas no backend.
   * Filtra por filtro_banca (1 = Jogo do Bicho, 2 = Quininha, 3 = Seninha, 4 = Lotinha,
   * 5 = jogos instantâneos).
   * Consulta a API `ModalidadeRestService::listar`.
   */
  static async listarModalidades(filtroBanca: number = 1): Promise<Modalidade[]> {
    const response = await apiCall<{ data: Record<string, unknown>[] } | Record<string, unknown>[]>(
      {
        class: 'ModalidadeRestService',
        method: 'listar',
        data: { filtro_banca: filtroBanca },
      }
    );

    const rawList: Record<string, unknown>[] = Array.isArray(response)
      ? response
      : ((response as { data: Record<string, unknown>[] }).data || []);

    return rawList.map((item) => {
      const id = Number(item.id ?? item.modalidade_id ?? 0);
      const nome = String(item.nome ?? item.apresentacao ?? item.descricao ?? '');
      const sigla = String(item.sigla ?? item.abreviacao ?? '');
      const digitos = Number(item.digitos ?? item.tamanho_max ?? 0);

      const isAtiva =
        item.ativa !== undefined
          ? Boolean(item.ativa)
          : item.ativo !== undefined
            ? item.ativo === 'S' || item.ativo === true || item.ativo === 1 || item.ativo === '1'
            : true;

      const palpitesCotados: PalpiteCotado[] | undefined = Array.isArray(item.palpites_cotados)
        ? item.palpites_cotados
            .map((c) => {
              const obj = (c ?? {}) as Record<string, unknown>;
              const componente = String(obj.componente ?? '').trim();
              return {
                palpite: String(obj.palpite ?? '').trim(),
                cotacao: Number(obj.cotacao ?? 0),
                ...(componente ? { componente } : {}),
              };
            })
            .filter((c) => c.palpite.length > 0 && Number.isFinite(c.cotacao))
        : undefined;

      return {
        id,
        nome,
        sigla,
        digitos,
        ativa: isAtiva,
        modalidade_id: item.modalidade_id !== undefined ? Number(item.modalidade_id) : id,
        jogo_id: item.jogo_id !== undefined ? Number(item.jogo_id) : undefined,
        filtro_banca: item.filtro_banca !== undefined ? Number(item.filtro_banca) : filtroBanca,
        apresentacao: item.apresentacao ? String(item.apresentacao) : nome,
        abreviacao: item.abreviacao ? String(item.abreviacao) : sigla,
        tamanho_max: item.tamanho_max !== undefined ? Number(item.tamanho_max) : digitos,
        qtd_colocacao_premio:
          item.qtd_colocacao_premio !== undefined ? Number(item.qtd_colocacao_premio) : undefined,
        multiplicador: item.multiplicador !== undefined ? Number(item.multiplicador) : undefined,
        ordem: item.ordem !== undefined ? Number(item.ordem) : undefined,
        ativo: item.ativo !== undefined ? (item.ativo as string | boolean) : isAtiva ? 'S' : 'N',
        ...(palpitesCotados !== undefined ? { palpites_cotados: palpitesCotados } : {}),
        ...(item.qtd_dezenas !== undefined ? { qtd_dezenas: Number(item.qtd_dezenas) } : {}),
        ...(item.qtd_dezenas_grade !== undefined
          ? { qtd_dezenas_grade: Number(item.qtd_dezenas_grade) }
          : {}),
        ...(item.multiplicador_colocacao_01 !== undefined
          ? { multiplicador_colocacao_01: Number(item.multiplicador_colocacao_01) }
          : {}),
        ...(item.qtd_premios !== undefined ? { qtd_premios: Number(item.qtd_premios) } : {}),
        ...(item.qtd_max_palpites !== undefined
          ? { qtd_max_palpites: item.qtd_max_palpites === null ? null : Number(item.qtd_max_palpites) }
          : {}),
      };
    });
  }

  /** Jogos da Home, ligados para a banca toda. Chama `ModalidadeRestService::jogos`. */
  static async listarJogos(): Promise<JogoDisponivel[]> {
    const vez = ++ApostaService.consultaJogos;
    const response = await apiCall<Record<string, unknown>[] | { data?: Record<string, unknown>[] }>({
      class: 'ModalidadeRestService',
      method: 'jogos',
    });
    const lista = Array.isArray(response) ? response : (response.data ?? []);
    const jogos = lista.map((j): JogoDisponivel => {
      const jogo: JogoDisponivel = {
        filtro_banca: Number(j.filtro_banca),
        sigla: String(j.sigla ?? ''),
        nome: String(j.nome ?? ''),
      };
      if (jogo.filtro_banca === FILTRO_BANCA_INSTANTANEO) {
        const modo = String(j.modo_resultado ?? '');
        jogo.modo_resultado = modo === 'C' || modo === 'A' ? modo : 'N';
      }
      return jogo;
    });
    // Resposta antiga que chega depois não troca o modo da consulta mais nova.
    if (vez === ApostaService.consultaJogos) {
      ApostaService.modoInstantaneo =
        jogos.find((j) => j.filtro_banca === FILTRO_BANCA_INSTANTANEO)?.modo_resultado ?? 'N';
    }
    return jogos;
  }
  /**
   * Registra um bilhete JB no backend.
   * Chama a API `BilheteRestService::registrar`.
   */
  static async registrarBilhete(
    payload: BilheteRegistroPayload,
  ): Promise<BilheteRegistroResponse | AguardandoPagamentoResponse> {
    return apiCall<BilheteRegistroResponse | AguardandoPagamentoResponse>(
      {
        class: 'BilheteRestService',
        method: 'registrar',
        data: payload.data,
      }
    );
  }

  /**
   * Pré-validação do carrinho: as regras do `registrar` sem gravar nada.
   * Chama a API `BilheteRestService::validar`. Devolve `null` se a checagem falhar (rede,
   * versão...): quem chama segue para o `registrar`, que valida de novo e trata esses erros.
   */
  static async validarBilhete(payload: BilheteRegistroPayload): Promise<BilheteValidacaoResponse | null> {
    try {
      return await apiCall<BilheteValidacaoResponse>({
        class: 'BilheteRestService',
        method: 'validar',
        data: payload.data,
      });
    } catch {
      return null;
    }
  }

  /**
   * Bilhete do vendedor gravado com a chave de idempotência, ou `null`.
   * Chama a API `BilheteRestService::porChave`.
   */
  static async buscarBilhetePorChave(
    chave: string,
    vendedorEsperado: number,
  ): Promise<BilheteRegistroResponse | null> {
    return apiCall<BilheteRegistroResponse | null>({
      class: 'BilheteRestService',
      method: 'porChave',
      chave_idempotencia: chave,
      vendedor_esperado: vendedorEsperado,
    });
  }

  /**
   * Nova venda: gera a chave, grava a pendência e envia. Quem chama garante que não há outra
   * venda pendente (uma chave nova com a antiga sem resposta poderia duplicar o bilhete).
   */
  static async iniciarVenda(
    payload: BilheteRegistroPayload,
    itens: ApostaItem[],
    totalEstimado?: number,
    agora: number = Date.now(),
  ): Promise<ResultadoVenda> {
    const chave = gerarChave('v');
    const venda: VendaPendente = {
      chave,
      dono: await donoAtual(payload.data.terminal_id),
      payload: { data: { ...payload.data, chave_idempotencia: chave } },
      itens,
      em: agora,
      totalEstimado,
    };
    await salvarVendaPendente(venda);
    return ApostaService.despacharVenda(venda);
  }

  /** Reenvia a venda pendente com a chave dela. */
  static async enviarVenda(venda: VendaPendente): Promise<ResultadoVenda> {
    if (!(await ehDaSessao(venda))) return { status: 'pendente', venda, mensagem: AVISO_OUTRO_VENDEDOR };
    const motivo = await vinculoMudou(venda);
    if (motivo) return { status: 'pendente', venda, mensagem: motivo };
    return ApostaService.despacharVenda(venda, true);
  }

  /** Envia a venda já gravada. A pendência só sai com resposta definitiva. */
  private static async despacharVenda(venda: VendaPendente, reenvio = false): Promise<ResultadoVenda> {
    // O token é o da sessão atual: enviar a venda de outro a gravaria no vendedor errado.
    if (!(await ehDaSessao(venda))) return { status: 'pendente', venda, mensagem: AVISO_OUTRO_VENDEDOR };
    try {
      // Fora do payload guardado: a pendência gravada por versão anterior também vai com o dono.
      const bilhete = await ApostaService.registrarBilhete({
        data: { ...venda.payload.data, vendedor_esperado: venda.dono.vendedor_id },
      });
      if (bilhete && 'aguardando_pagamento' in bilhete) {
        return { status: 'aguardando-pix', venda, cobranca: bilhete.cobranca };
      }
      // Sucesso sem comprovante não prova nada: a chave fica para reenviar.
      if (!bilhete?.jb_id) return { status: 'pendente', venda, mensagem: AVISO_VENDA_PENDENTE };
      await limparVendaPendente(venda);
      return { status: 'confirmada', bilhete };
    } catch (e) {
      // 401 não é recusa da venda: a sessão caiu, e uma tentativa anterior pode ter gravado.
      if (e instanceof ApiError && e.httpStatus === 401) {
        return { status: 'pendente', venda, mensagem: AVISO_SESSAO_EXPIRADA };
      }
      if (ehConflitoDeVendedor(e)) {
        return { status: 'pendente', venda, mensagem: AVISO_OUTRO_VINCULO };
      }
      if (podeTerSidoGravado(e)) {
        return { status: 'pendente', venda, mensagem: AVISO_VENDA_PENDENTE };
      }
      const mensagem = (e as Error)?.message || 'Houve um erro.';
      // Recusa no reenvio não encerra a chave (a 1ª tentativa ainda pode chegar): o servidor decide.
      if (reenvio) {
        const r = await ApostaService.resolverPendente(venda);
        if (r.status === 'confirmada') return r;
        if (r.status === 'sem-resposta') {
          return { status: 'pendente', venda, mensagem: `${mensagem} ${r.mensagem}` };
        }
        return { status: 'recusada', mensagem };
      }
      await limparVendaPendente(venda);
      return { status: 'recusada', mensagem };
    }
  }

  /** Pede ao servidor o desfecho da chave: bilhete gravado ou descarte definitivo. */
  static async resolverPendente(venda: VendaPendente): Promise<ResultadoPendencia> {
    if (!(await ehDaSessao(venda))) return { status: 'sem-resposta', mensagem: AVISO_OUTRO_VENDEDOR };
    const motivo = await vinculoMudou(venda);
    if (motivo) return { status: 'sem-resposta', mensagem: motivo };
    let r: RespostaPendencia | null;
    try {
      r = await apiCall<RespostaPendencia | null>({
        class: 'BilheteRestService',
        method: 'resolverPendencia',
        chave_idempotencia: venda.chave,
        vendedor_esperado: venda.dono.vendedor_id,
      });
    } catch (e) {
      if (ehConflitoDeVendedor(e)) return { status: 'sem-resposta', mensagem: AVISO_OUTRO_VINCULO };
      // 404 = backend anterior, sem o método.
      const mensagem =
        e instanceof ApiError && e.httpStatus === 404
          ? AVISO_SERVIDOR_SEM_DESCARTE
          : (e as Error)?.message || 'Não foi possível conectar ao servidor.';
      return { status: 'sem-resposta', mensagem };
    }
    // Operador trocado com a consulta em voo: a resposta pode ter saído com o token de outro.
    if (!(await ehDaSessao(venda))) return { status: 'sem-resposta', mensagem: AVISO_OUTRO_VENDEDOR };
    // Só um desfecho reconhecido apaga a pendência.
    if (r?.estado === 'confirmada' && r.bilhete?.jb_id) {
      await limparVendaPendente(venda);
      return { status: 'confirmada', bilhete: r.bilhete };
    }
    if (r?.estado === 'descartada') {
      await limparVendaPendente(venda);
      return { status: 'nao-registrada', venda };
    }
    return { status: 'sem-resposta', mensagem: 'Resposta inesperada do servidor.' };
  }

  /**
   * O `porChave` só devolve bilhete do vendedor logado: achar é a prova de que a venda antiga é
   * dele. Sem resposta do servidor, lança e nada é apagado.
   */
  static async conciliarVendaAntiga(): Promise<ResultadoVendaAntiga> {
    const geracao = geracaoDaSessao();
    const antiga = await carregarVendaAntiga();
    if (!antiga) return { status: 'sem-registro' };
    let bilhete: BilheteRegistroResponse | null;
    try {
      bilhete = await ApostaService.buscarBilhetePorChave(antiga.chave, await vendedorAtual());
    } catch (e) {
      // No conflito o servidor nem procura a chave: não é o mesmo que não constar.
      throw ehConflitoDeVendedor(e) ? new Error(AVISO_OUTRO_VINCULO) : e;
    }
    if (bilhete === null) return { status: 'nao-consta', codigo: antiga.chave };
    if (!bilhete?.jb_id) throw new Error('Resposta inesperada do servidor.');
    // Sessão trocada com a consulta em voo: a tela descarta a resposta e o comprovante se perderia.
    if (geracao !== geracaoDaSessao()) throw new Error(AVISO_OUTRO_VENDEDOR);
    await limparVendaAntiga();
    return { status: 'confirmada', bilhete, itens: antiga.itens };
  }

  /**
   * Lista extrações ativas e abertas para a data informada.
   * Utiliza a SorteioRestService do backend, consultando a vw_sorteio.
   */
  static async listarExtracoes(dataSorteio: string, filtroBanca: number = 1): Promise<Extracao[]> {
    // Retorna as extrações abertas baseadas na data informada. 
    // Assumimos que existe um endpoint SorteioRestService::abertos ou similar.
    // Vamos usar a estrutura padrão do projeto (conforme CLAUDE.md).
    const response = await apiCall<{ data: Extracao[] }>(
      {
        class: 'SorteioRestService',
        method: 'abertos',
        data: { data_sorteio: dataSorteio, filtro_banca: filtroBanca },
      }
    );
    // Adianti costuma retornar arrays dentro da propriedade data dependendo de como o método foi implementado,
    // mas o apiClient já extrai envelope.data. Se a API em si retornar { data: [...] }, extraímos aqui.
    const lista = Array.isArray(response) ? response : (response.data || []);
    return lista.map(({ premiacao_maxima, ...ext }) =>
      premiacao_maxima == null ? ext : { ...ext, premiacao_maxima: Number(premiacao_maxima) },
    );
  }

  /**
   * Datas (AAAA-MM-DD) com sorteio vendável do jogo (`filtroBanca`) na área do vendedor — dias
   * habilitados no calendário.
   */
  static async listarDatasSorteio(filtroBanca: number = 1): Promise<string[]> {
    const response = await apiCall<string[] | { data?: string[] }>({
      class: 'SorteioRestService',
      method: 'datas',
      data: { filtro_banca: filtroBanca },
    });
    return Array.isArray(response) ? response : (response.data ?? []);
  }
}
