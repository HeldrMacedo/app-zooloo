import AsyncStorage from '@react-native-async-storage/async-storage';
import { AVISO_VENDA_PENDENTE, ApostaService } from '../../services/apostaService';
import { ApiError, apiCall } from '../../services/apiClient';
import { novaGeracao } from '../../services/secureStorage';
import { carregarVendaPendente } from '../../services/vendaPendente';

jest.mock('../../services/apiClient', () => ({
  ...jest.requireActual('../../services/apiClient'),
  apiCall: jest.fn(),
}));

describe('ApostaService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('listarModalidades', () => {
    it('deve chamar apiCall com os parametros corretos para filtro_banca = 1 por padrao', async () => {
      const mockBackendData = [
        {
          modalidade_id: 2,
          jogo_id: 2,
          apresentacao: 'MILHAR',
          abreviacao: 'M',
          tamanho_max: 4,
          ativo: 'S',
        },
        {
          modalidade_id: 4,
          jogo_id: 4,
          apresentacao: 'CENTENA',
          abreviacao: 'C',
          tamanho_max: 3,
          ativo: 'N',
        },
      ];

      (apiCall as jest.Mock).mockResolvedValueOnce(mockBackendData);

      const result = await ApostaService.listarModalidades(1);

      expect(apiCall).toHaveBeenCalledWith({
        class: 'ModalidadeRestService',
        method: 'listar',
        data: { filtro_banca: 1 },
      });

      expect(result).toHaveLength(2);
      expect(result[0]).toEqual(
        expect.objectContaining({
          id: 2,
          nome: 'MILHAR',
          sigla: 'M',
          digitos: 4,
          ativa: true,
          modalidade_id: 2,
          jogo_id: 2,
          filtro_banca: 1,
        }),
      );
      expect(result[1]).toEqual(
        expect.objectContaining({
          id: 4,
          nome: 'CENTENA',
          sigla: 'C',
          digitos: 3,
          ativa: false,
          modalidade_id: 4,
          jogo_id: 4,
          filtro_banca: 1,
        }),
      );
    });

    it('deve extrair data caso a api retorne dentro do envelope data', async () => {
      const mockBackendEnvelope = {
        data: [
          {
            id: 6,
            nome: 'GRUPO',
            sigla: 'G',
            digitos: 2,
            ativa: true,
          },
        ],
      };

      (apiCall as jest.Mock).mockResolvedValueOnce(mockBackendEnvelope);

      const result = await ApostaService.listarModalidades(1);

      expect(result).toHaveLength(1);
      expect(result[0].id).toBe(6);
      expect(result[0].nome).toBe('GRUPO');
      expect(result[0].sigla).toBe('G');
      expect(result[0].digitos).toBe(2);
      expect(result[0].ativa).toBe(true);
    });

    it('deve lidar com resposta vazia graciosamente', async () => {
      (apiCall as jest.Mock).mockResolvedValueOnce({ data: null });

      const result = await ApostaService.listarModalidades(1);

      expect(result).toEqual([]);
    });
  });

  describe('registrarBilhete', () => {
    it('deve chamar apiCall com os parametros corretos', async () => {
      const mockPayload = {
        data: {
          terminal_id: 1,
          jogos: [
            {
              sorteio_id: 10,
              modalidade_id: 2,
              palpites: ['1234'],
              colocacao_inicial: 1,
              colocacao_final: 5,
              valor_palpite: 5.0,
              rateado: true,
            }
          ]
        }
      };

      const mockResponse = {
        jb_id: 100,
        bilhete_numero: 123456,
        string_autorizacao: 'hash123',
        total_bilhete: 25.0,
        data_hora: '2023-10-10 10:00:00',
        vendedor_nome: 'Vendedor Teste'
      };

      (apiCall as jest.Mock).mockResolvedValueOnce(mockResponse);

      const result = await ApostaService.registrarBilhete(mockPayload);

      expect(apiCall).toHaveBeenCalledWith({
        class: 'BilheteRestService',
        method: 'registrar',
        data: mockPayload.data,
      });
      expect(result).toEqual(mockResponse);
    });
  });

  describe('validarBilhete', () => {
    const payload = { data: { terminal_id: 1, jogos: [] } };

    it('chama validar com o mesmo payload do registrar', async () => {
      const resposta = { valido: true, total_bilhete: 5, erro_geral: null, erros: [] };
      (apiCall as jest.Mock).mockResolvedValueOnce(resposta);

      await expect(ApostaService.validarBilhete(payload)).resolves.toEqual(resposta);
      expect(apiCall).toHaveBeenCalledWith({ class: 'BilheteRestService', method: 'validar', data: payload.data });
    });

    it('falha na checagem devolve null para a venda seguir', async () => {
      (apiCall as jest.Mock).mockRejectedValueOnce(new Error('Network request failed'));
      await expect(ApostaService.validarBilhete(payload)).resolves.toBeNull();
    });
  });

  describe('listarModalidades — mapeamento de formatos', () => {
    it('usa filtro_banca 1 por padrão e aceita envelope { data }', async () => {
      (apiCall as jest.Mock).mockResolvedValueOnce({ data: [{ modalidade_id: 3, apresentacao: 'GRUPO' }] });

      const [m] = await ApostaService.listarModalidades();

      expect(apiCall).toHaveBeenCalledWith(expect.objectContaining({ data: { filtro_banca: 1 } }));
      expect(m).toEqual(expect.objectContaining({ id: 3, nome: 'GRUPO', filtro_banca: 1 }));
    });

    it('envelope sem data devolve lista vazia', async () => {
      (apiCall as jest.Mock).mockResolvedValueOnce({});
      await expect(ApostaService.listarModalidades(2)).resolves.toEqual([]);
    });

    it('aceita campos já no formato do app (id, nome, sigla, digitos, ativa)', async () => {
      (apiCall as jest.Mock).mockResolvedValueOnce([
        { id: 9, nome: 'DUQUE', sigla: 'DG', digitos: 2, ativa: false },
      ]);

      const [m] = await ApostaService.listarModalidades(1);

      expect(m).toEqual(
        expect.objectContaining({
          id: 9,
          nome: 'DUQUE',
          sigla: 'DG',
          digitos: 2,
          ativa: false,
          modalidade_id: 9,
          apresentacao: 'DUQUE',
          abreviacao: 'DG',
          tamanho_max: 2,
          ativo: 'N',
        }),
      );
    });

    it('item vazio usa padrões e descricao como nome quando não há apresentacao', async () => {
      (apiCall as jest.Mock).mockResolvedValueOnce([{}, { descricao: 'TERNO' }]);

      const [vazio, porDescricao] = await ApostaService.listarModalidades(4);

      expect(vazio).toEqual(
        expect.objectContaining({ id: 0, nome: '', sigla: '', digitos: 0, ativa: true, ativo: 'S', filtro_banca: 4 }),
      );
      expect(vazio.jogo_id).toBeUndefined();
      expect(porDescricao.nome).toBe('TERNO');
    });

    it.each([
      [true, true],
      [1, true],
      ['1', true],
      ['N', false],
    ])('ativo=%p vira ativa=%p', async (ativo, esperado) => {
      (apiCall as jest.Mock).mockResolvedValueOnce([{ modalidade_id: 1, ativo }]);
      const [m] = await ApostaService.listarModalidades(1);
      expect(m.ativa).toBe(esperado);
      expect(m.ativo).toBe(ativo);
    });

    it('converte campos numéricos opcionais', async () => {
      (apiCall as jest.Mock).mockResolvedValueOnce([
        { modalidade_id: '5', jogo_id: '2', filtro_banca: '3', qtd_colocacao_premio: '1', multiplicador: '4000', ordem: '2' },
      ]);

      const [m] = await ApostaService.listarModalidades(1);

      expect(m).toEqual(
        expect.objectContaining({
          modalidade_id: 5,
          jogo_id: 2,
          filtro_banca: 3,
          qtd_colocacao_premio: 1,
          multiplicador: 4000,
          ordem: 2,
        }),
      );
    });

    it('mapeia palpites_cotados quando o backend devolve a lista', async () => {
      (apiCall as jest.Mock).mockResolvedValueOnce([
        {
          modalidade_id: 2,
          apresentacao: 'MILHAR',
          abreviacao: 'M',
          tamanho_max: 4,
          palpites_cotados: [
            { palpite: ' 1234 ', cotacao: '50' },
            { palpite: '234', cotacao: 40, componente: ' C ' },
            null,
            { palpite: '', cotacao: 10 },
            { palpite: '9999', cotacao: 'invalido' },
          ],
        },
      ]);

      const [m] = await ApostaService.listarModalidades(1);

      expect(m.palpites_cotados).toEqual([
        { palpite: '1234', cotacao: 50 },
        { palpite: '234', cotacao: 40, componente: 'C' },
      ]);
    });
  });

  describe('listarJogos', () => {
    it('chama ModalidadeRestService::jogos e normaliza os campos', async () => {
      (apiCall as jest.Mock).mockResolvedValueOnce([
        { filtro_banca: 1, sigla: 'JB', nome: 'Jogo do Bicho' },
        { filtro_banca: '2', sigla: 'QUI', nome: 'Quininha' },
      ]);

      const jogos = await ApostaService.listarJogos();

      expect(apiCall).toHaveBeenCalledWith({ class: 'ModalidadeRestService', method: 'jogos' });
      expect(jogos).toEqual([
        { filtro_banca: 1, sigla: 'JB', nome: 'Jogo do Bicho' },
        { filtro_banca: 2, sigla: 'QUI', nome: 'Quininha' },
      ]);
    });

    it('aceita envelope { data } e envelope vazio', async () => {
      (apiCall as jest.Mock).mockResolvedValueOnce({ data: [{ filtro_banca: 4, sigla: 'LOT', nome: 'Lotinha' }] });
      await expect(ApostaService.listarJogos()).resolves.toEqual([{ filtro_banca: 4, sigla: 'LOT', nome: 'Lotinha' }]);

      (apiCall as jest.Mock).mockResolvedValueOnce({});
      await expect(ApostaService.listarJogos()).resolves.toEqual([]);
    });

    it('guarda o modo do resultado instantâneo do item 5', async () => {
      (apiCall as jest.Mock).mockResolvedValueOnce([
        { filtro_banca: 1, sigla: 'JB', nome: 'Jogo do Bicho' },
        { filtro_banca: 5, sigla: 'INST', nome: 'Mod. Instantânea', modo_resultado: 'A' },
      ]);

      const jogos = await ApostaService.listarJogos();

      expect(jogos[1]).toEqual({ filtro_banca: 5, sigla: 'INST', nome: 'Mod. Instantânea', modo_resultado: 'A' });
      expect(jogos[0]).not.toHaveProperty('modo_resultado');
      expect(ApostaService.modoResultadoInstantaneo()).toBe('A');
    });

    it('resposta antiga que chega depois não troca o modo da consulta mais nova', async () => {
      const inst = (modo_resultado: string) => [{ filtro_banca: 5, sigla: 'INST', nome: 'Mod. Instantânea', modo_resultado }];
      let responderAntiga: (v: unknown) => void = () => {};
      (apiCall as jest.Mock).mockReturnValueOnce(new Promise((r) => (responderAntiga = r))).mockResolvedValueOnce(inst('N'));
      const antiga = ApostaService.listarJogos();
      await ApostaService.listarJogos();
      responderAntiga(inst('A'));
      await antiga;
      expect(ApostaService.modoResultadoInstantaneo()).toBe('N');
    });

    it('modo ausente, desconhecido ou sem item 5 vale N', async () => {
      (apiCall as jest.Mock).mockResolvedValueOnce([{ filtro_banca: 5, sigla: 'INST', nome: 'Mod. Instantânea', modo_resultado: 'X' }]);
      await ApostaService.listarJogos();
      expect(ApostaService.modoResultadoInstantaneo()).toBe('N');

      (apiCall as jest.Mock).mockResolvedValueOnce([{ filtro_banca: 5, sigla: 'INST', nome: 'Mod. Instantânea', modo_resultado: 'C' }]);
      await ApostaService.listarJogos();
      expect(ApostaService.modoResultadoInstantaneo()).toBe('C');

      (apiCall as jest.Mock).mockResolvedValueOnce([{ filtro_banca: 1, sigla: 'JB', nome: 'Jogo do Bicho' }]);
      await ApostaService.listarJogos();
      expect(ApostaService.modoResultadoInstantaneo()).toBe('N');

      (apiCall as jest.Mock).mockResolvedValueOnce([{ filtro_banca: 5, sigla: 'INST', nome: 'Mod. Instantânea' }]);
      const [inst] = await ApostaService.listarJogos();
      expect(inst.modo_resultado).toBe('N');
    });
  });

  describe('listarModalidades — cartela de dezenas', () => {
    it('mapeia qtd_dezenas, qtd_dezenas_grade e o prêmio máximo', async () => {
      (apiCall as jest.Mock).mockResolvedValueOnce([
        {
          modalidade_id: 5, apresentacao: 'Quininha 13', abreviacao: 'QUI', tamanho_max: 2, ativo: 'S',
          qtd_dezenas: 13, qtd_dezenas_grade: 80, multiplicador_colocacao_01: 4000,
        },
        { modalidade_id: 6, apresentacao: 'Sem campos', abreviacao: 'QUI', ativo: 'S' },
      ]);

      const [quininha, semCampos] = await ApostaService.listarModalidades(2);

      expect(quininha.qtd_dezenas).toBe(13);
      expect(quininha.qtd_dezenas_grade).toBe(80);
      expect(quininha.multiplicador_colocacao_01).toBe(4000);
      expect(quininha.filtro_banca).toBe(2);
      expect(semCampos.qtd_dezenas).toBeUndefined();
      expect(semCampos.qtd_dezenas_grade).toBeUndefined();
      expect(semCampos.multiplicador_colocacao_01).toBeUndefined();
    });
  });

  describe('listarModalidades — jogos instantâneos', () => {
    it('mapeia qtd_premios e qtd_max_palpites (null = sem limite)', async () => {
      (apiCall as jest.Mock).mockResolvedValueOnce([
        { modalidade_id: 22, apresentacao: 'Milhar Instantânea', abreviacao: 'MINST', tamanho_max: 4, ativo: 'S', filtro_banca: 5, qtd_premios: 5, qtd_max_palpites: 10 },
        { modalidade_id: 40, apresentacao: 'Grupo Instantâneo', abreviacao: 'GINST', tamanho_max: 2, ativo: 'S', filtro_banca: 5, qtd_premios: 3, qtd_max_palpites: null },
        { modalidade_id: 2, apresentacao: 'Milhar', abreviacao: 'M', tamanho_max: 4, ativo: 'S' },
      ]);

      const [milhar, grupo, comum] = await ApostaService.listarModalidades(5);

      expect(apiCall).toHaveBeenCalledWith(
        expect.objectContaining({ class: 'ModalidadeRestService', method: 'listar', data: { filtro_banca: 5 } }),
      );
      expect(milhar).toMatchObject({ sigla: 'MINST', filtro_banca: 5, qtd_premios: 5, qtd_max_palpites: 10 });
      expect(grupo.qtd_premios).toBe(3);
      expect(grupo.qtd_max_palpites).toBeNull();
      expect(comum.qtd_premios).toBeUndefined();
      expect(comum.qtd_max_palpites).toBeUndefined();
    });
  });

  describe('listarExtracoes — envelope vazio', () => {
    it('envelope sem data devolve lista vazia', async () => {
      (apiCall as jest.Mock).mockResolvedValueOnce({});
      await expect(ApostaService.listarExtracoes('2026-11-15')).resolves.toEqual([]);
    });
  });

  describe('listarDatasSorteio', () => {
    it('chama SorteioRestService::datas e devolve o array', async () => {
      (apiCall as jest.Mock).mockResolvedValueOnce(['2026-11-15', '2026-11-16']);

      const result = await ApostaService.listarDatasSorteio();

      expect(apiCall).toHaveBeenCalledWith({
        class: 'SorteioRestService',
        method: 'datas',
        data: { filtro_banca: 1 },
      });
      expect(result).toEqual(['2026-11-15', '2026-11-16']);
    });

    it('manda o jogo do carrinho', async () => {
      (apiCall as jest.Mock).mockResolvedValueOnce([]);

      await ApostaService.listarDatasSorteio(3);

      expect(apiCall).toHaveBeenCalledWith({
        class: 'SorteioRestService',
        method: 'datas',
        data: { filtro_banca: 3 },
      });
    });

    it('extrai as datas quando a api devolve envelope { data }', async () => {
      (apiCall as jest.Mock).mockResolvedValueOnce({ data: ['2026-11-20'] });

      await expect(ApostaService.listarDatasSorteio()).resolves.toEqual(['2026-11-20']);
    });

    it('devolve lista vazia quando o envelope vem sem data', async () => {
      (apiCall as jest.Mock).mockResolvedValueOnce({});

      await expect(ApostaService.listarDatasSorteio()).resolves.toEqual([]);
    });

    it('propaga erro da api', async () => {
      (apiCall as jest.Mock).mockRejectedValueOnce(new Error('Usuário não autenticado'));

      await expect(ApostaService.listarDatasSorteio()).rejects.toThrow('Usuário não autenticado');
    });
  });

  describe('listarExtracoes', () => {
    it('deve chamar apiCall e retornar as extracoes', async () => {
      const mockDataSorteio = '2023-10-10';
      const mockResponse = [
        { sorteio_id: 8, extracao_id: 6, descricao: 'CM 17:00', descricao_mobile: 'CM 17:00', hora_limite: '17:00:00' }
      ];

      // O service simula o retorno envelopado ou array direto
      (apiCall as jest.Mock).mockResolvedValueOnce(mockResponse);

      const result = await ApostaService.listarExtracoes(mockDataSorteio);

      expect(apiCall).toHaveBeenCalledWith({
        class: 'SorteioRestService',
        method: 'abertos',
        data: { data_sorteio: mockDataSorteio, filtro_banca: 1 },
      });
      expect(result).toEqual(mockResponse);
    });

    it('manda o jogo do carrinho', async () => {
      (apiCall as jest.Mock).mockResolvedValueOnce([]);

      await ApostaService.listarExtracoes('2026-12-02', 2);

      expect(apiCall).toHaveBeenCalledWith({
        class: 'SorteioRestService',
        method: 'abertos',
        data: { data_sorteio: '2026-12-02', filtro_banca: 2 },
      });
    });

    it('converte premiacao_maxima; ausente ou nula = sem restrição', async () => {
      const base = { extracao_id: 6, descricao: 'CM', descricao_mobile: 'CM', hora_limite: '17:00:00' };
      (apiCall as jest.Mock).mockResolvedValueOnce([
        { ...base, sorteio_id: 1, premiacao_maxima: '5' },
        { ...base, sorteio_id: 2 },
        { ...base, sorteio_id: 3, premiacao_maxima: null },
      ]);

      const [texto, ausente, nula] = await ApostaService.listarExtracoes('2026-12-15');

      expect(texto.premiacao_maxima).toBe(5);
      expect(ausente.premiacao_maxima).toBeUndefined();
      expect(nula.premiacao_maxima).toBeUndefined();
    });

    it('deve extrair data caso a api retorne num envelope', async () => {
      const mockDataSorteio = '2023-10-10';
      const mockResponseData = [
        { sorteio_id: 8, extracao_id: 6, descricao: 'CM 17:00', descricao_mobile: 'CM 17:00', hora_limite: '17:00:00' }
      ];

      (apiCall as jest.Mock).mockResolvedValueOnce({ data: mockResponseData });

      const result = await ApostaService.listarExtracoes(mockDataSorteio);

      expect(result).toEqual(mockResponseData);
    });
  });
  describe('venda idempotente (ADR-001)', () => {
    const payload = {
      data: {
        terminal_id: 7,
        jogos: [
          { sorteio_id: 10, modalidade_id: 2, palpites: ['1234'], colocacao_inicial: 1, colocacao_final: 1, valor_palpite: 2, rateado: true },
        ],
      },
    };
    const itens = [{ id_interno: 'a1', total_item: 2 }] as any;
    const bilhete = { jb_id: 50, bilhete_numero: 3, reenvio: false } as any;
    const timeout = () => new ApiError(0, 'Tempo de conexão esgotado.');

    beforeEach(async () => {
      await AsyncStorage.clear();
      await AsyncStorage.setItem('zooloo.auth.vendedor', '3');
    });

    describe('venda gravada antes da atualização (sem dono)', () => {
      const CHAVE_ANTIGA = 'zooloo.venda.pendente';
      const antiga = {
        chave: 'v-antiga-123456',
        payload: { data: { ...payload.data, chave_idempotencia: 'v-antiga-123456' } },
        itens,
        em: 1,
      };
      const salva = () => AsyncStorage.getItem(CHAVE_ANTIGA);

      beforeEach(async () => {
        await AsyncStorage.setItem(CHAVE_ANTIGA, JSON.stringify(antiga));
      });

      it('não vira pendência de quem entrar primeiro, mesmo no mesmo terminal', async () => {
        expect(await carregarVendaPendente()).toBeNull();
      });

      it('consta para o vendedor logado: é dele, devolve o bilhete e apaga o registro', async () => {
        (apiCall as jest.Mock).mockResolvedValueOnce(bilhete);

        expect(await ApostaService.conciliarVendaAntiga()).toEqual({ status: 'confirmada', bilhete, itens });
        expect(apiCall).toHaveBeenCalledWith(
          expect.objectContaining({
            method: 'porChave',
            chave_idempotencia: 'v-antiga-123456',
            vendedor_esperado: 3,
          }),
        );
        expect(await salva()).toBeNull();
      });

      it('não consta para o vendedor logado: inconclusivo, fica guardado', async () => {
        (apiCall as jest.Mock).mockResolvedValueOnce(null);

        expect(await ApostaService.conciliarVendaAntiga()).toEqual({ status: 'nao-consta', codigo: 'v-antiga-123456' });
        expect(await salva()).toBe(JSON.stringify(antiga));
      });

      it('usuário religado a outro vendedor (409): o servidor não consultou, então não é "não consta"', async () => {
        (apiCall as jest.Mock).mockRejectedValueOnce(new ApiError(409, 'conflito'));

        await expect(ApostaService.conciliarVendaAntiga()).rejects.toThrow('Saia, entre de novo');
        expect(await salva()).toBe(JSON.stringify(antiga));
      });

      it.each([{}, undefined, ''])('resposta de sucesso sem bilhete nem null (%p) não prova nada: não apaga', async (r) => {
        (apiCall as jest.Mock).mockResolvedValueOnce(r);

        await expect(ApostaService.conciliarVendaAntiga()).rejects.toThrow('Resposta inesperada');
        expect(await salva()).toBe(JSON.stringify(antiga));
      });

      it('sessão trocada durante a consulta, mesmo pelo dono: a resposta não apaga o registro', async () => {
        (apiCall as jest.Mock).mockImplementationOnce(async () => {
          novaGeracao();
          return bilhete;
        });

        await expect(ApostaService.conciliarVendaAntiga()).rejects.toThrow();
        expect(await salva()).toBe(JSON.stringify(antiga));
      });

      it('recuperação interrompida (sem resposta) não apaga e tenta de novo depois', async () => {
        (apiCall as jest.Mock).mockRejectedValueOnce(timeout()).mockResolvedValueOnce(bilhete);

        await expect(ApostaService.conciliarVendaAntiga()).rejects.toThrow('Tempo de conexão');
        expect(await salva()).not.toBeNull();
        expect((await ApostaService.conciliarVendaAntiga()).status).toBe('confirmada');
      });

      it('venda nova não toca no registro antigo', async () => {
        (apiCall as jest.Mock).mockResolvedValueOnce(bilhete);
        await ApostaService.iniciarVenda(payload, itens);

        expect(await salva()).toBe(JSON.stringify(antiga));
      });

      it('sem registro antigo não consulta o servidor', async () => {
        await AsyncStorage.removeItem(CHAVE_ANTIGA);

        expect(await ApostaService.conciliarVendaAntiga()).toEqual({ status: 'sem-registro' });
        expect(apiCall).not.toHaveBeenCalled();
      });
    });

    it('Pix: a cobrança mantém a venda pendente com a mesma chave', async () => {
      const cobranca = { situacao: 'aguardando', valor: 1, url: null, segundos_restantes: 300, motivo: null };
      (apiCall as jest.Mock).mockResolvedValueOnce({ aguardando_pagamento: true, cobranca });

      const r = await ApostaService.iniciarVenda(payload, itens);

      expect(r).toEqual({ status: 'aguardando-pix', venda: await carregarVendaPendente(), cobranca });
    });

    it('401 (sessão caiu) mantém a pendência: nada prova que a tentativa anterior não gravou', async () => {
      (apiCall as jest.Mock).mockRejectedValueOnce(new ApiError(401, 'Token revogado'));

      const r = await ApostaService.iniciarVenda(payload, itens);

      expect(r).toEqual(expect.objectContaining({ status: 'pendente', mensagem: expect.stringContaining('Entre') }));
      expect(await carregarVendaPendente()).not.toBeNull();
    });

    /** Reenvio e checagem confirmam no servidor, antes, de quem é a sessão. */
    const souEu = (vendedorId = 3) => (apiCall as jest.Mock).mockResolvedValueOnce({ vendedor_id: vendedorId });

    it('usuário religado a outro vendedor no servidor: não reenvia nem descarta', async () => {
      (apiCall as jest.Mock).mockRejectedValueOnce(timeout());
      const r = await ApostaService.iniciarVenda(payload, itens);
      if (r.status !== 'pendente') throw new Error('esperava pendente');
      (apiCall as jest.Mock).mockClear();

      souEu(9);
      expect((await ApostaService.enviarVenda(r.venda)).status).toBe('pendente');
      souEu(9);
      expect((await ApostaService.resolverPendente(r.venda)).status).toBe('sem-resposta');

      expect((apiCall as jest.Mock).mock.calls.map((c) => c[0].method)).toEqual(['me', 'me']);
      expect(await carregarVendaPendente()).not.toBeNull();
    });

    describe('vendedor_esperado: vínculo trocado no servidor depois do `me`', () => {
      const conflito = () => new ApiError(409, 'Seu usuário está ligado a outro vendedor.');
      const enviados = (metodo: string) =>
        (apiCall as jest.Mock).mock.calls.map((c) => c[0]).filter((c) => c.method === metodo);

      it('409 no primeiro envio não é recusa: mantém a pendência', async () => {
        (apiCall as jest.Mock).mockRejectedValueOnce(conflito());

        const r = await ApostaService.iniciarVenda(payload, itens);

        expect(r).toEqual(
          expect.objectContaining({ status: 'pendente', mensagem: expect.stringContaining('outro vendedor') }),
        );
        expect(await carregarVendaPendente()).not.toBeNull();
      });

      it('A vira B entre o `me` e a resposta: nada em B; de volta a A, o bilhete único', async () => {
        const gravados: Record<string, number> = {};
        let vinculo = 3;
        let perderResposta = true;
        let trocarDepoisDoMe = false;
        (apiCall as jest.Mock).mockImplementation(async (c) => {
          if (c.method === 'me') {
            const vendedor_id = vinculo;
            if (trocarDepoisDoMe) vinculo = 9;
            return { vendedor_id };
          }
          const { chave_idempotencia: chave, vendedor_esperado: esperado } = c.data ?? c;
          if (esperado !== vinculo) throw conflito();
          if (c.method === 'resolverPendencia') return { estado: 'descartada' };
          gravados[`${vinculo}:${chave}`] ??= 50;
          if (perderResposta) throw timeout();
          return { ...bilhete, reenvio: true };
        });
        const r = await ApostaService.iniciarVenda(payload, itens);
        if (r.status !== 'pendente') throw new Error('esperava pendente');
        perderResposta = false;
        trocarDepoisDoMe = true;

        expect((await ApostaService.enviarVenda(r.venda)).status).toBe('pendente');
        expect(enviados('resolverPendencia')).toHaveLength(0);
        vinculo = 3;
        expect((await ApostaService.resolverPendente(r.venda)).status).toBe('sem-resposta');

        // B entra no aparelho: não vê a venda de A.
        await AsyncStorage.setItem('zooloo.auth.vendedor', '9');
        expect(await carregarVendaPendente()).toBeNull();

        await AsyncStorage.setItem('zooloo.auth.vendedor', '3');
        vinculo = 3;
        trocarDepoisDoMe = false;
        const deA = await carregarVendaPendente();
        expect((await ApostaService.enviarVenda(deA!)).status).toBe('confirmada');
        expect(gravados).toEqual({ [`3:${r.venda.chave}`]: 50 });
        expect(await carregarVendaPendente()).toBeNull();
      });

      it('pendência gravada por versão anterior (payload sem o campo) é reenviada com ele', async () => {
        (apiCall as jest.Mock).mockRejectedValueOnce(timeout());
        await ApostaService.iniciarVenda(payload, itens);
        const salva = await carregarVendaPendente();
        // O campo sai do dono, não do payload guardado: o registro antigo já serve.
        expect(salva?.payload.data).not.toHaveProperty('vendedor_esperado');
        souEu();
        (apiCall as jest.Mock).mockResolvedValueOnce(bilhete);

        await ApostaService.enviarVenda(salva!);

        const [, reenvio] = enviados('registrar');
        expect(reenvio.data).toEqual({ ...salva?.payload.data, vendedor_esperado: 3 });
      });
    });

    it('não reenvia nem consulta a venda de outro vendedor', async () => {
      (apiCall as jest.Mock).mockRejectedValueOnce(timeout());
      const r = await ApostaService.iniciarVenda(payload, itens);
      if (r.status !== 'pendente') throw new Error('esperava pendente');
      await AsyncStorage.setItem('zooloo.auth.vendedor', '4');
      (apiCall as jest.Mock).mockClear();

      expect((await ApostaService.enviarVenda(r.venda)).status).toBe('pendente');
      expect((await ApostaService.resolverPendente(r.venda)).status).toBe('sem-resposta');
      expect(apiCall).not.toHaveBeenCalled();
    });

    it('resposta atrasada de A não apaga a tentativa de B', async () => {
      let responder: (v: unknown) => void = () => {};
      (apiCall as jest.Mock).mockImplementationOnce(() => new Promise((ok) => (responder = ok)));
      const deA = ApostaService.iniciarVenda(payload, itens);
      await new Promise((ok) => setTimeout(ok, 0));

      await AsyncStorage.setItem('zooloo.auth.vendedor', '4');
      (apiCall as jest.Mock).mockRejectedValueOnce(timeout());
      const deB = await ApostaService.iniciarVenda(payload, itens);
      if (deB.status !== 'pendente') throw new Error('esperava pendente');

      responder(bilhete);
      expect((await deA).status).toBe('confirmada');
      expect((await carregarVendaPendente())?.chave).toBe(deB.venda.chave);
      await AsyncStorage.setItem('zooloo.auth.vendedor', '3');
      expect(await carregarVendaPendente()).toBeNull();
    });

    it('iniciarVenda manda chave_idempotencia, confirma e apaga a pendência', async () => {
      (apiCall as jest.Mock).mockResolvedValueOnce(bilhete);

      const r = await ApostaService.iniciarVenda(payload, itens, 2, 1000);

      expect(r).toEqual({ status: 'confirmada', bilhete });
      const enviado = (apiCall as jest.Mock).mock.calls[0][0];
      expect(enviado).toEqual(expect.objectContaining({ class: 'BilheteRestService', method: 'registrar' }));
      expect(enviado.data.chave_idempotencia).toMatch(/^v-[A-Za-z0-9-]{6,62}$/);
      expect(enviado.data.jogos).toEqual(payload.data.jogos);
      expect(enviado.data.vendedor_esperado).toBe(3);
      expect(await carregarVendaPendente()).toBeNull();
    });

    it.each([null, {}])('registrar com sucesso sem bilhete (%p) mantém a pendência', async (resposta) => {
      (apiCall as jest.Mock).mockResolvedValueOnce(resposta);

      expect((await ApostaService.iniciarVenda(payload, itens)).status).toBe('pendente');
      expect(await carregarVendaPendente()).not.toBeNull();
    });

    it('cada venda nova usa uma chave diferente', async () => {
      (apiCall as jest.Mock).mockResolvedValue(bilhete);
      await ApostaService.iniciarVenda(payload, itens);
      await ApostaService.iniciarVenda(payload, itens);
      const [a, b] = (apiCall as jest.Mock).mock.calls.map((c) => c[0].data.chave_idempotencia);
      expect(a).not.toBe(b);
    });

    it('timeout deixa a venda pendente no storage, com chave, payload e itens', async () => {
      (apiCall as jest.Mock).mockRejectedValueOnce(timeout());

      const r = await ApostaService.iniciarVenda(payload, itens, 30, 1000);

      expect(r.status).toBe('pendente');
      if (r.status !== 'pendente') return;
      expect(r.mensagem).toBe(AVISO_VENDA_PENDENTE);
      const salva = await carregarVendaPendente();
      expect(salva).toEqual(r.venda);
      expect(salva?.itens).toEqual(itens);
      expect(salva?.em).toBe(1000);
      expect(salva?.totalEstimado).toBe(30);
      expect(salva?.payload.data.chave_idempotencia).toBe(salva?.chave);
    });

    it('erro 5xx também deixa pendente (o servidor pode ter gravado antes de falhar)', async () => {
      (apiCall as jest.Mock).mockRejectedValueOnce(new ApiError(502, 'Bad Gateway'));
      const r = await ApostaService.iniciarVenda(payload, itens);
      expect(r.status).toBe('pendente');
    });

    it('reenvio após timeout manda o mesmo payload e a mesma chave (o servidor não duplica)', async () => {
      (apiCall as jest.Mock)
        .mockRejectedValueOnce(timeout())
        .mockResolvedValueOnce({ vendedor_id: 3 })
        .mockResolvedValueOnce({ ...bilhete, reenvio: true });

      const r1 = await ApostaService.iniciarVenda(payload, itens);
      if (r1.status !== 'pendente') throw new Error('esperava pendente');
      const r2 = await ApostaService.enviarVenda(r1.venda);

      expect(r2).toEqual({ status: 'confirmada', bilhete: { ...bilhete, reenvio: true } });
      const [primeiro, segundo] = (apiCall as jest.Mock).mock.calls
        .map((c) => c[0])
        .filter((c) => c.method === 'registrar');
      expect(segundo).toEqual(primeiro);
      expect(await carregarVendaPendente()).toBeNull();
    });

    it('reenvio que continua sem rede mantém a pendência', async () => {
      (apiCall as jest.Mock).mockRejectedValue(timeout());
      const r1 = await ApostaService.iniciarVenda(payload, itens);
      if (r1.status !== 'pendente') throw new Error('esperava pendente');
      souEu();

      const r2 = await ApostaService.enviarVenda(r1.venda);

      expect(r2.status).toBe('pendente');
      expect((await carregarVendaPendente())?.chave).toBe(r1.venda.chave);
    });

    it('recusa do servidor (4xx) descarta a pendência e devolve a mensagem', async () => {
      (apiCall as jest.Mock).mockRejectedValueOnce(
        new ApiError(422, 'Dia fechado. Novas vendas só a partir do próximo dia.'),
      );

      const r = await ApostaService.iniciarVenda(payload, itens);

      expect(r).toEqual({ status: 'recusada', mensagem: 'Dia fechado. Novas vendas só a partir do próximo dia.' });
      expect(await carregarVendaPendente()).toBeNull();
    });

    it('sem storage não envia (a chave se perderia num reinício)', async () => {
      // O mock do AsyncStorage já é jest.fn: `spyOn(...).mockRestore()` apagaria a implementação dele.
      (AsyncStorage.setItem as jest.Mock).mockRejectedValueOnce(new Error('disco cheio'));
      await expect(ApostaService.iniciarVenda(payload, itens)).rejects.toThrow('disco cheio');
      expect(apiCall).not.toHaveBeenCalled();
    });

    describe('reenvio recusado (422): a 1ª tentativa ainda pode chegar', () => {
      const RECUSA = 'Sorteio 10 já encerrado';
      const reenviar = async (decisao: () => Promise<unknown>) => {
        (apiCall as jest.Mock).mockRejectedValueOnce(timeout());
        const r = await ApostaService.iniciarVenda(payload, itens);
        if (r.status !== 'pendente') throw new Error('esperava pendente');
        (apiCall as jest.Mock).mockReset().mockImplementation(async ({ method }) => {
          if (method === 'me') return { vendedor_id: 3 };
          if (method === 'registrar') throw new ApiError(422, RECUSA);
          return decisao();
        });
        return { venda: r.venda, resultado: await ApostaService.enviarVenda(r.venda) };
      };
      const metodos = () => (apiCall as jest.Mock).mock.calls.map((c) => c[0].method);

      it('descartada: recusa com a mensagem do servidor e apaga a pendência', async () => {
        const { resultado } = await reenviar(async () => ({ estado: 'descartada' }));
        expect(resultado).toEqual({ status: 'recusada', mensagem: RECUSA });
        expect(metodos()).toContain('resolverPendencia');
        expect(await carregarVendaPendente()).toBeNull();
      });

      it('confirmada tardiamente: mostra o bilhete, sem duplicar', async () => {
        const { resultado } = await reenviar(async () => ({ estado: 'confirmada', bilhete }));
        expect(resultado).toEqual({ status: 'confirmada', bilhete });
        expect(metodos().filter((m) => m === 'registrar')).toHaveLength(1);
        expect(await carregarVendaPendente()).toBeNull();
      });

      it('sem decisão do servidor: continua pendente', async () => {
        const { venda, resultado } = await reenviar(async () => {
          throw timeout();
        });
        expect(resultado).toEqual({ status: 'pendente', venda, mensagem: expect.stringContaining(RECUSA) });
        expect((await carregarVendaPendente())?.chave).toBe(venda.chave);
      });
    });

    describe('resolverPendente', () => {
      const pendente = async () => {
        (apiCall as jest.Mock).mockRejectedValueOnce(timeout());
        const r = await ApostaService.iniciarVenda(payload, itens);
        if (r.status !== 'pendente') throw new Error('esperava pendente');
        (apiCall as jest.Mock).mockReset();
        souEu();
        return r.venda;
      };

      it('confirmada: devolve o bilhete e apaga a pendência', async () => {
        const venda = await pendente();
        (apiCall as jest.Mock).mockResolvedValueOnce({ estado: 'confirmada', bilhete });

        const r = await ApostaService.resolverPendente(venda);

        expect(apiCall).toHaveBeenCalledWith({
          class: 'BilheteRestService',
          method: 'resolverPendencia',
          chave_idempotencia: venda.chave,
          vendedor_esperado: 3,
        });
        expect(r).toEqual({ status: 'confirmada', bilhete });
        expect(await carregarVendaPendente()).toBeNull();
      });

      it('descartada: devolve a venda (itens voltam ao carrinho)', async () => {
        const venda = await pendente();
        (apiCall as jest.Mock).mockResolvedValueOnce({ estado: 'descartada' });

        const r = await ApostaService.resolverPendente(venda);

        expect(r).toEqual({ status: 'nao-registrada', venda });
        expect(await carregarVendaPendente()).toBeNull();
      });

      it('operador trocado durante a consulta: a resposta não apaga a pendência', async () => {
        const venda = await pendente();
        (apiCall as jest.Mock).mockImplementationOnce(async () => {
          await AsyncStorage.setItem('zooloo.auth.vendedor', '4');
          return { estado: 'descartada' };
        });

        expect((await ApostaService.resolverPendente(venda)).status).toBe('sem-resposta');

        await AsyncStorage.setItem('zooloo.auth.vendedor', '3');
        expect((await carregarVendaPendente())?.chave).toBe(venda.chave);
      });

      it.each([{ estado: 'confirmada', bilhete: {} }])('comprovante sem jb_id (%p) não descarta', async (resposta) => {
        const venda = await pendente();
        (apiCall as jest.Mock).mockResolvedValueOnce(resposta);

        expect((await ApostaService.resolverPendente(venda)).status).toBe('sem-resposta');
        expect((await carregarVendaPendente())?.chave).toBe(venda.chave);
      });

      it.each([null, {}, { estado: 'confirmada' }])('resposta inesperada (%p) não descarta', async (resposta) => {
        const venda = await pendente();
        (apiCall as jest.Mock).mockResolvedValueOnce(resposta);

        expect((await ApostaService.resolverPendente(venda)).status).toBe('sem-resposta');
        expect((await carregarVendaPendente())?.chave).toBe(venda.chave);
      });

      it('servidor anterior (404) mantém a pendência e explica', async () => {
        const venda = await pendente();
        (apiCall as jest.Mock).mockRejectedValueOnce(new ApiError(404, 'Endpoint not found'));

        const r = await ApostaService.resolverPendente(venda);

        expect(r).toEqual({ status: 'sem-resposta', mensagem: expect.stringContaining('servidor ainda não') });
        expect((await carregarVendaPendente())?.chave).toBe(venda.chave);
      });

      it('sem rede: não descarta nada', async () => {
        const venda = await pendente();
        (apiCall as jest.Mock).mockRejectedValueOnce(new ApiError(0, 'Não foi possível conectar ao servidor.'));

        const r = await ApostaService.resolverPendente(venda);

        expect(r).toEqual({ status: 'sem-resposta', mensagem: 'Não foi possível conectar ao servidor.' });
        expect((await carregarVendaPendente())?.chave).toBe(venda.chave);
      });
    });
  });
});
