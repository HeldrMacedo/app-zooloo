import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { apiCall } from '../../services/apiClient';
import {
  VendaPendente,
  carregarVendaAntiga,
  carregarVendaPendente,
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
  });
});
