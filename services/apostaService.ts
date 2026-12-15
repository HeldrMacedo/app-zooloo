import { apiCall, podeTerSidoGravado } from '@/services/apiClient';
import {
  VendaPendente,
  limparVendaPendente,
  salvarVendaPendente,
} from '@/services/vendaPendente';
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
} from '@/types/aposta';
import { gerarChave } from '@/utils/coletaHelpers';
import { FILTRO_BANCA_INSTANTANEO } from '@/utils/jogoInstantaneo';

/** Resultado de um envio de venda (ADR-001). */
export type ResultadoVenda =
  | { status: 'confirmada'; bilhete: BilheteRegistroResponse }
  /** Sem resposta definitiva: a venda pode ter sido gravada. Fica pendente até reenviar ou checar. */
  | { status: 'pendente'; venda: VendaPendente; mensagem: string }
  /** O servidor recusou (4xx) e nada foi gravado. */
  | { status: 'recusada'; mensagem: string };

/** Resultado da checagem de uma venda pendente pelo servidor. */
export type ResultadoPendencia =
  | { status: 'confirmada'; bilhete: BilheteRegistroResponse }
  /** O servidor não tem o bilhete: a pendência foi descartada e os itens podem voltar ao carrinho. */
  | { status: 'nao-registrada'; venda: VendaPendente }
  | { status: 'sem-resposta'; mensagem: string };

export const AVISO_VENDA_PENDENTE =
  'Sem resposta do servidor. A venda pode ter sido registrada. Reenviar não duplica o bilhete.';

export class ApostaService {
  /** Último modo do resultado instantâneo lido em `listarJogos` (a Home recarrega ao focar). */
  private static modoInstantaneo: ModoResultadoInstantaneo = 'N';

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
    ApostaService.modoInstantaneo =
      jogos.find((j) => j.filtro_banca === FILTRO_BANCA_INSTANTANEO)?.modo_resultado ?? 'N';
    return jogos;
  }
  /**
   * Registra um bilhete JB no backend.
   * Chama a API `BilheteRestService::registrar`.
   */
  static async registrarBilhete(payload: BilheteRegistroPayload): Promise<BilheteRegistroResponse> {
    return apiCall<BilheteRegistroResponse>(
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
  static async buscarBilhetePorChave(chave: string): Promise<BilheteRegistroResponse | null> {
    const bilhete = await apiCall<BilheteRegistroResponse | null>({
      class: 'BilheteRestService',
      method: 'porChave',
      chave_idempotencia: chave,
    });
    return bilhete ?? null;
  }

  /**
   * Nova venda: gera a chave, grava a pendência e envia. Quem chama garante que não há outra
   * venda pendente (uma chave nova com a antiga sem resposta poderia duplicar o bilhete).
   */
  static async iniciarVenda(
    payload: BilheteRegistroPayload,
    itens: ApostaItem[],
    agora: number = Date.now(),
  ): Promise<ResultadoVenda> {
    const chave = gerarChave('v');
    const venda: VendaPendente = {
      chave,
      payload: { data: { ...payload.data, chave_idempotencia: chave } },
      itens,
      em: agora,
    };
    await salvarVendaPendente(venda);
    return ApostaService.enviarVenda(venda);
  }

  /** Envia (ou reenvia) a venda com a chave dela. A pendência só sai com resposta definitiva. */
  static async enviarVenda(venda: VendaPendente): Promise<ResultadoVenda> {
    try {
      const bilhete = await ApostaService.registrarBilhete(venda.payload);
      await limparVendaPendente();
      return { status: 'confirmada', bilhete };
    } catch (e) {
      if (podeTerSidoGravado(e)) {
        return { status: 'pendente', venda, mensagem: AVISO_VENDA_PENDENTE };
      }
      await limparVendaPendente();
      return { status: 'recusada', mensagem: (e as Error)?.message || 'Houve um erro.' };
    }
  }

  /** Pergunta ao servidor se a venda pendente foi gravada, para descartá-la com segurança. */
  static async resolverPendente(venda: VendaPendente): Promise<ResultadoPendencia> {
    let bilhete: BilheteRegistroResponse | null;
    try {
      bilhete = await ApostaService.buscarBilhetePorChave(venda.chave);
    } catch (e) {
      return {
        status: 'sem-resposta',
        mensagem: (e as Error)?.message || 'Não foi possível conectar ao servidor.',
      };
    }
    await limparVendaPendente();
    return bilhete ? { status: 'confirmada', bilhete } : { status: 'nao-registrada', venda };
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
