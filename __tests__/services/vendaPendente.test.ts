import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { apiCall } from '../../services/apiClient';
import { novaGeracao } from '../../services/secureStorage';
import {
  VendaPendente,
  aoMudarPendencia,
  carregarVendaAntiga,
  carregarVendaPendente,
  codigosIlegiveis,
  limparVendaPendente,
  salvarVendaPendente,
} from '../../services/vendaPendente';

jest.mock('../../services/apiClient', () => ({
  ...jest.requireActual('../../services/apiClient'),
  apiCall: jest.fn(),
}));

/** Vendedor A (3) no terminal 7. A banca vem do `apiBaseUrl` do app (vazio em dev). */
const VENDA: VendaPendente = {
  chave: 'v-abc-123456',
  dono: { banca: '', vendedor_id: 3, terminal_id: 7 },
  payload: { data: { terminal_id: 7, chave_idempotencia: 'v-abc-123456', jogos: [] } },
  itens: [],
  em: 1000,
};

const entrar = (vendedorId: number) => AsyncStorage.setItem('zooloo.auth.vendedor', String(vendedorId));
const extra = (Constants.expoConfig as { extra: { apiBaseUrl?: string } }).extra;

describe('vendaPendente', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    delete extra.apiBaseUrl;
    await AsyncStorage.clear();
    await entrar(3);
  });

  it('sem pendência devolve null', async () => {
    expect(await carregarVendaPendente()).toBeNull();
    expect(await carregarVendaAntiga()).toBeNull();
  });

  it('salva, carrega e limpa', async () => {
    await salvarVendaPendente(VENDA);
    expect(await carregarVendaPendente()).toEqual(VENDA);

    await limparVendaPendente(VENDA);
    expect(await carregarVendaPendente()).toBeNull();
  });

  it('outro vendedor no mesmo aparelho não vê a pendência; o dono recupera o mesmo payload', async () => {
    await salvarVendaPendente(VENDA);

    await entrar(4);
    expect(await carregarVendaPendente()).toBeNull();

    await entrar(3);
    expect(await carregarVendaPendente()).toEqual(VENDA);
  });

  it('pendência de um vendedor não sobrescreve a de outro', async () => {
    await salvarVendaPendente(VENDA);
    const deB = { ...VENDA, dono: { ...VENDA.dono, vendedor_id: 4 } };
    await entrar(4);
    await salvarVendaPendente(deB);

    expect(await carregarVendaPendente()).toEqual(deB);
    await entrar(3);
    expect(await carregarVendaPendente()).toEqual(VENDA);
  });

  it('terminal recadastrado não esconde a pendência do vendedor (evita vender de novo)', async () => {
    await salvarVendaPendente(VENDA);
    await AsyncStorage.setItem('zooloo.auth.terminal', JSON.stringify({ terminal_id: 8, serial: 's' }));

    expect((await carregarVendaPendente())?.dono.terminal_id).toBe(7);
  });

  it('a banca é o endereço do servidor, sem o protocolo', async () => {
    extra.apiBaseUrl = 'http://banca.example/api/';
    const daBanca = { ...VENDA, dono: { ...VENDA.dono, banca: 'banca.example/api' } };
    await salvarVendaPendente(daBanca);

    // Passar a usar HTTPS não pode esconder a pendência.
    extra.apiBaseUrl = 'https://banca.example/api';
    expect(await carregarVendaPendente()).toEqual(daBanca);

    extra.apiBaseUrl = 'https://outra.example/api';
    expect(await carregarVendaPendente()).toBeNull();
  });

  it('só apaga a tentativa da própria chave (resposta atrasada de uma venda antiga)', async () => {
    await salvarVendaPendente(VENDA);

    await limparVendaPendente({ ...VENDA, chave: 'v-outra-123456' });

    expect(await carregarVendaPendente()).toEqual(VENDA);
  });

  it('apaga no registro do dono mesmo com outro vendedor logado', async () => {
    await salvarVendaPendente(VENDA);
    await entrar(4);

    await limparVendaPendente(VENDA);

    await entrar(3);
    expect(await carregarVendaPendente()).toBeNull();
  });

  it('conteúdo corrompido ou sem a chave no payload é ignorado', async () => {
    const chaveStorage = 'zooloo.venda.pendente.v2:|3';
    await AsyncStorage.setItem(chaveStorage, '{nao é json');
    expect(await carregarVendaPendente()).toBeNull();

    const semChave = { ...VENDA, payload: { data: { ...VENDA.payload.data, chave_idempotencia: 'outra-chave' } } };
    await AsyncStorage.setItem(chaveStorage, JSON.stringify(semChave));
    expect(await carregarVendaPendente()).toBeNull();
  });

  it('falha ao ler o storage não vira "sem pendência"', async () => {
    (AsyncStorage.getItem as jest.Mock).mockRejectedValueOnce(new Error('disco'));

    await expect(carregarVendaPendente()).rejects.toThrow('disco');
  });

  it('não grava por cima de outra tentativa sem resposta', async () => {
    await salvarVendaPendente(VENDA);
    const outra = { ...VENDA, chave: 'v-outra-123456' };

    await expect(salvarVendaPendente(outra)).rejects.toThrow('sem confirmação');
    expect(await carregarVendaPendente()).toEqual(VENDA);
  });

  it('limpeza atrasada não se intercala com a gravação seguinte', async () => {
    await salvarVendaPendente(VENDA);
    const nova = { ...VENDA, chave: 'v-nova-123456', payload: { data: { ...VENDA.payload.data, chave_idempotencia: 'v-nova-123456' } } };

    // Duas limpezas da mesma venda (envio e reenvio) e uma venda nova no meio.
    await Promise.all([limparVendaPendente(VENDA), limparVendaPendente(VENDA), salvarVendaPendente(nova)]);

    expect(await carregarVendaPendente()).toEqual(nova);
  });

  it('registro ilegível é guardado à parte antes de uma venda nova usar o lugar', async () => {
    await AsyncStorage.setItem('zooloo.venda.pendente.v2:|3', '{nao é json');

    await salvarVendaPendente(VENDA);

    expect(await AsyncStorage.getItem('zooloo.venda.pendente.v2:|3:ilegivel:1000')).toBe('{nao é json');
  });

  it('avisa quem observa só depois de gravar e de apagar de fato', async () => {
    const vistos: unknown[] = [];
    let lendo: Promise<unknown> = Promise.resolve();
    const parar = aoMudarPendencia(() => {
      lendo = carregarVendaPendente().then((v) => vistos.push(v?.chave ?? null));
    });

    await salvarVendaPendente(VENDA);
    await lendo;
    await limparVendaPendente({ ...VENDA, chave: 'v-outra-123456' });
    await limparVendaPendente(VENDA);
    await lendo;
    parar();
    await salvarVendaPendente(VENDA);

    expect(vistos).toEqual([VENDA.chave, null]);
  });

  describe('registro ilegível', () => {
    const LUGAR = 'zooloo.venda.pendente.v2:|3';
    const CORTADO = '{"chave":"v-abc-123456","dono":{"banca":"","vendedor_id":3},"payload":{"da';

    it('sem registro ilegível não há código', async () => {
      await salvarVendaPendente(VENDA);
      expect(await codigosIlegiveis()).toEqual([]);
    });

    it('devolve a chave da venda; vale antes e depois de ir para a quarentena, sem repetir', async () => {
      await AsyncStorage.setItem(LUGAR, CORTADO);
      expect(await codigosIlegiveis()).toEqual(['v-abc-123456']);

      await salvarVendaPendente({ ...VENDA, em: 2000 });
      expect(await codigosIlegiveis()).toEqual(['v-abc-123456']);

      // Queda entre copiar para a quarentena e gravar a venda nova: o mesmo registro nos dois lugares.
      await AsyncStorage.setItem(LUGAR, CORTADO);
      expect(await codigosIlegiveis()).toEqual(['v-abc-123456']);
    });

    it('sem a chave legível devolve código vazio: o aviso continua', async () => {
      await AsyncStorage.setItem(LUGAR, '{nao é json');
      expect(await codigosIlegiveis()).toEqual(['']);
    });

    it('vale a chave enviada ao servidor quando as duas divergem', async () => {
      const payload = { data: { ...VENDA.payload.data, chave_idempotencia: 'v-enviada-1234' } };
      await AsyncStorage.setItem(LUGAR, JSON.stringify({ ...VENDA, payload }));
      expect(await codigosIlegiveis()).toEqual(['v-enviada-1234']);
    });

    it.each([
      ['sem dono', { dono: undefined }],
      ['de outro vendedor', { dono: { ...VENDA.dono, vendedor_id: 9 } }],
      ['de outra banca', { dono: { ...VENDA.dono, banca: 'outra' } }],
    ])('registro %s no lugar do vendedor não vira pendência (não daria para reenviar nem descartar)', async (_n, troca) => {
      await AsyncStorage.setItem(LUGAR, JSON.stringify({ ...VENDA, ...troca }));
      expect(await carregarVendaPendente()).toBeNull();
      expect(await codigosIlegiveis()).toEqual(['v-abc-123456']);
    });

    it('chave que o servidor recusaria (formato) é ilegível, no registro atual e no antigo', async () => {
      const payload = { data: { ...VENDA.payload.data, chave_idempotencia: 'abc' } };
      const raw = JSON.stringify({ ...VENDA, chave: 'abc', payload });
      await AsyncStorage.setItem(LUGAR, raw);
      await AsyncStorage.setItem('zooloo.venda.pendente', raw);
      expect(await carregarVendaPendente()).toBeNull();
      expect(await carregarVendaAntiga()).toBeNull();
      expect(await codigosIlegiveis()).toEqual(['']);
    });

    it('outro vendedor não recebe o aviso; o dono volta a receber', async () => {
      await AsyncStorage.setItem(LUGAR, CORTADO);
      await entrar(33);
      expect(await codigosIlegiveis()).toEqual([]);
      await entrar(3);
      expect(await codigosIlegiveis()).toEqual(['v-abc-123456']);
    });

    it('registro antigo sem dono e ilegível avisa qualquer vendedor', async () => {
      await AsyncStorage.setItem('zooloo.venda.pendente', CORTADO);
      await entrar(4);
      expect(await carregarVendaAntiga()).toBeNull();
      expect(await codigosIlegiveis()).toEqual(['v-abc-123456']);
    });
  });

  it('erro do storage ao limpar não propaga', async () => {
    await salvarVendaPendente(VENDA);
    (AsyncStorage.removeItem as jest.Mock).mockRejectedValueOnce(new Error('falhou'));

    await expect(limparVendaPendente(VENDA)).resolves.toBeUndefined();
  });

  describe('sessão aberta antes desta versão (sem vendedor gravado)', () => {
    beforeEach(async () => {
      await salvarVendaPendente(VENDA);
      await AsyncStorage.removeItem('zooloo.auth.vendedor');
    });

    it('pergunta o vendedor ao servidor e guarda a resposta', async () => {
      (apiCall as jest.Mock).mockResolvedValueOnce({ vendedor_id: 3 });

      expect(await carregarVendaPendente()).toEqual(VENDA);
      expect(apiCall).toHaveBeenCalledWith({ class: 'VendedorRestService', method: 'me' });
      expect(await AsyncStorage.getItem('zooloo.auth.vendedor')).toBe('3');
    });

    it('sem resposta do servidor não assume que não há pendência', async () => {
      (apiCall as jest.Mock).mockRejectedValueOnce(new Error('sem rede'));

      await expect(carregarVendaPendente()).rejects.toThrow('sem rede');
    });

    it('sessão trocada durante a consulta não grava o vendedor da anterior', async () => {
      await AsyncStorage.setItem('zooloo.auth.user', JSON.stringify({ id: '1' }));
      (apiCall as jest.Mock).mockImplementationOnce(async () => {
        await AsyncStorage.setItem('zooloo.auth.user', JSON.stringify({ id: '2' }));
        return { vendedor_id: 3 };
      });

      await expect(carregarVendaPendente()).rejects.toThrow();
      expect(await AsyncStorage.getItem('zooloo.auth.vendedor')).toBeNull();
    });

    it('vínculo trocado entre duas consultas da mesma sessão: vale o primeiro vendedor', async () => {
      (apiCall as jest.Mock).mockResolvedValueOnce({ vendedor_id: 3 }).mockResolvedValueOnce({ vendedor_id: 4 });

      const [primeira, segunda] = await Promise.allSettled([carregarVendaPendente(), carregarVendaPendente()]);

      expect(primeira).toEqual({ status: 'fulfilled', value: VENDA });
      expect(segunda.status).toBe('rejected');
      expect(await AsyncStorage.getItem('zooloo.auth.vendedor')).toBe('3');
    });

    it('mesmo usuário que entra de novo já ligado a outro vendedor: a resposta atrasada não troca o vendedor', async () => {
      await AsyncStorage.setItem('zooloo.auth.user', JSON.stringify({ id: '1' }));
      (apiCall as jest.Mock).mockImplementationOnce(async () => {
        novaGeracao();
        await entrar(4);
        return { vendedor_id: 3 };
      });

      await expect(carregarVendaPendente()).rejects.toThrow();
      expect(await AsyncStorage.getItem('zooloo.auth.vendedor')).toBe('4');
    });
  });
});
