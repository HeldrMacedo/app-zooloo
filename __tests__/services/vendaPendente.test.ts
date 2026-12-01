import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  VendaPendente,
  carregarVendaPendente,
  limparVendaPendente,
  salvarVendaPendente,
} from '../../services/vendaPendente';

const VENDA: VendaPendente = {
  chave: 'v-abc-123456',
  payload: { data: { terminal_id: 7, chave_idempotencia: 'v-abc-123456', jogos: [] } },
  itens: [],
  em: 1000,
};

describe('vendaPendente', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('sem pendência devolve null', async () => {
    expect(await carregarVendaPendente()).toBeNull();
  });

  it('salva, carrega e limpa', async () => {
    await salvarVendaPendente(VENDA);
    expect(await carregarVendaPendente()).toEqual(VENDA);

    await limparVendaPendente();
    expect(await carregarVendaPendente()).toBeNull();
  });

  it('conteúdo corrompido ou sem a chave no payload é ignorado', async () => {
    await AsyncStorage.setItem('zooloo.venda.pendente', '{nao é json');
    expect(await carregarVendaPendente()).toBeNull();

    const semChave = { ...VENDA, payload: { data: { ...VENDA.payload.data, chave_idempotencia: 'outra-chave' } } };
    await AsyncStorage.setItem('zooloo.venda.pendente', JSON.stringify(semChave));
    expect(await carregarVendaPendente()).toBeNull();
  });

  it('erro do storage ao limpar não propaga', async () => {
    (AsyncStorage.removeItem as jest.Mock).mockRejectedValueOnce(new Error('falhou'));
    await expect(limparVendaPendente()).resolves.toBeUndefined();
  });
});
