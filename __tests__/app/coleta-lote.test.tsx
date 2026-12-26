// @ts-nocheck
import React from 'react';
import { Alert } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import LoteScreen from '../../app/coleta/lote';
import { ColetaService } from '@/services/coletaService';
import { PrinterService } from '@/services/PrinterService';
import { limparChavesPendentes } from '@/services/coletaChaves';
import { ApiError } from '@/services/apiClient';

jest.mock('@/services/coletaService', () => ({ ColetaService: { saldos: jest.fn(), lancar: jest.fn() } }));
jest.mock('@/services/PrinterService', () => ({
  MSG_FALHA_IMPRESSAO: 'Falha ao imprimir.',
  PrinterService: { imprimir: jest.fn(), colunasDoBackend: jest.fn(() => Promise.resolve(32)) },
}));
jest.mock('expo-router', () => {
  const React = require('react');
  return {
    router: { push: jest.fn() },
    useFocusEffect: (cb) => {
      global.focarTela = cb;
      React.useEffect(cb, [cb]);
    },
  };
});
jest.mock('@expo/vector-icons', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return { Ionicons: (props) => React.createElement(Text, null, props.name) };
});

const ponto = (id, nome, saldo) => ({
  vendedor_id: id,
  nome,
  saldo_dia: 0,
  acertado_dia: 0,
  saldo_atual: saldo,
  tipo_sugerido: saldo > 0 ? 'coleta' : saldo < 0 ? 'pagamento' : null,
  ultima_venda: null,
});
const saldos = {
  data: '2026-11-29',
  pontos: [ponto(1, 'Maria', 100), ponto(2, 'José', -30), ponto(3, 'Ana', 0)],
  totais: { qtd_pontos: 3, saldo_dia: 0, acertado_dia: 0, saldo_atual: 70, a_coletar: 100, a_pagar: 30 },
};
const recibo = (id, vendedor, nome, tipo, valor) => ({
  lancamento_id: id,
  vendedor_id: vendedor,
  vendedor_nome: nome,
  tipo,
  valor,
  observacao: null,
  data_hora: '2026-11-29 18:00:00',
  coletor_id: 4,
  coletor_nome: 'João',
  saldo_atual: 0,
  repetido: false,
});

const apertar = (rotulo) =>
  act(() => {
    Alert.alert.mock.calls.at(-1)[2].find((b) => b.text === rotulo).onPress();
  });

describe('LoteScreen (coleta)', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await limparChavesPendentes();
    ColetaService.saldos.mockResolvedValue(saldos);
    ColetaService.lancar.mockResolvedValue({
      lancamentos: [recibo(1, 1, 'Maria', 'coleta', 50), recibo(2, 2, 'José', 'pagamento', 10)],
    });
    PrinterService.imprimir.mockResolvedValue({ ok: true });
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  // O envio termina num `finally` (libera o botão) depois do Alert que os testes esperam.
  afterEach(async () => {
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
  });

  const preencher = async (api) => {
    await api.findByText('Maria');
    fireEvent.changeText(api.getByLabelText('Valor Maria'), '50');
    fireEvent.changeText(api.getByLabelText('Valor José'), '10');
  };

  it('envia só as linhas preenchidas, com o tipo sugerido de cada ponto, após confirmar', async () => {
    const api = render(<LoteScreen />);
    await preencher(api);
    fireEvent.press(api.getByText('Lançar 2'));

    expect(ColetaService.lancar).not.toHaveBeenCalled();
    expect(Alert.alert.mock.calls.at(-1)[1]).toBe(
      'Lançar 2 lançamentos?\n1. Maria: Coleta R$ 50,00\n2. José: Pagamento R$ 10,00',
    );
    apertar('Lançar');

    await waitFor(() => expect(ColetaService.lancar).toHaveBeenCalledTimes(1));
    expect(ColetaService.lancar.mock.calls[0][0]).toEqual([
      { chave: expect.stringMatching(/^c-/), vendedor_id: 1, tipo: 'coleta', valor: 50 },
      { chave: expect.stringMatching(/^c-/), vendedor_id: 2, tipo: 'pagamento', valor: 10 },
    ]);
  });

  it('imprime um recibo por lançamento, limpa os campos e recarrega os saldos', async () => {
    const api = render(<LoteScreen />);
    await preencher(api);
    fireEvent.press(api.getByText('Lançar 2'));
    apertar('Lançar');

    await waitFor(() => expect(PrinterService.imprimir).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(ColetaService.saldos).toHaveBeenCalledTimes(2));
    expect(api.getByLabelText('Valor Maria').props.value).toBe('');
    expect(Alert.alert.mock.calls.at(-1)[0]).toBe('Lote registrado');
  });

  it('tocar no tipo da linha alterna coleta/pagamento', async () => {
    const api = render(<LoteScreen />);
    await api.findByText('Maria');
    fireEvent.press(api.getByLabelText('Tipo Maria: Coleta'));
    fireEvent.changeText(api.getByLabelText('Valor Maria'), '5');
    fireEvent.press(api.getByText('Lançar 1'));
    apertar('Lançar');
    await waitFor(() => expect(ColetaService.lancar).toHaveBeenCalled());
    expect(ColetaService.lancar.mock.calls[0][0][0].tipo).toBe('pagamento');
  });

  it('valor inválido em uma linha cita o ponto e não envia nada', async () => {
    const api = render(<LoteScreen />);
    await api.findByText('Maria');
    fireEvent.changeText(api.getByLabelText('Valor Maria'), '50');
    fireEvent.changeText(api.getByLabelText('Valor José'), 'abc');
    fireEvent.press(api.getByText('Lançar 2'));
    expect(Alert.alert).toHaveBeenCalledWith('Valor inválido', expect.stringContaining('José'));
    expect(ColetaService.lancar).not.toHaveBeenCalled();
  });

  it('sem nenhum valor informado avisa', async () => {
    const api = render(<LoteScreen />);
    await api.findByText('Maria');
    fireEvent.press(api.getByText('Lançar'));
    expect(Alert.alert).toHaveBeenCalledWith('Lote', 'Informe o valor de ao menos um ponto.');
    expect(ColetaService.lancar).not.toHaveBeenCalled();
  });

  it('falha no envio mantém os valores e o reenvio reusa as chaves', async () => {
    ColetaService.lancar.mockRejectedValueOnce(new Error('Sem conexão'));
    const api = render(<LoteScreen />);
    await preencher(api);
    fireEvent.press(api.getByText('Lançar 2'));
    apertar('Lançar');
    await waitFor(() => expect(Alert.alert).toHaveBeenLastCalledWith('Lote', expect.stringContaining('Sem conexão')));
    expect(Alert.alert.mock.calls.at(-1)[1]).toContain('pode ter sido gravado');
    expect(api.getByLabelText('Valor Maria').props.value).toBe('50');

    fireEvent.press(api.getByText('Lançar 2'));
    apertar('Lançar');
    await waitFor(() => expect(ColetaService.lancar).toHaveBeenCalledTimes(2));
    const chaves = (n) => ColetaService.lancar.mock.calls[n][0].map((i) => i.chave);
    expect(chaves(0)).toEqual(chaves(1));
  });

  it('falha em alguma impressão avisa quantos recibos faltam reimprimir', async () => {
    PrinterService.imprimir.mockResolvedValueOnce({ ok: true }).mockResolvedValueOnce({ ok: false, motivo: 'sem-papel', mensagem: 'Impressora sem papel.' });
    const api = render(<LoteScreen />);
    await preencher(api);
    fireEvent.press(api.getByText('Lançar 2'));
    apertar('Lançar');
    await waitFor(() => expect(Alert.alert.mock.calls.at(-1)[0]).toBe('Lote registrado'));
    expect(Alert.alert.mock.calls.at(-1)[1]).toContain('1 recibo');
    expect(Alert.alert.mock.calls.at(-1)[1]).toContain('reimprima');
    expect(Alert.alert.mock.calls.at(-1)[1]).toContain('Impressora sem papel.');
  });

  it('recusa do servidor cita o ponto da posição e libera as chaves', async () => {
    ColetaService.lancar.mockRejectedValueOnce(new ApiError(422, 'Ponto do lançamento 2 não encontrado na sua carteira'));
    const api = render(<LoteScreen />);
    await preencher(api);
    fireEvent.press(api.getByText('Lançar 2'));
    apertar('Lançar');
    await waitFor(() =>
      expect(Alert.alert).toHaveBeenLastCalledWith('Lote', 'Ponto do lançamento 2 não encontrado na sua carteira (José)'),
    );

    fireEvent.press(api.getByText('Lançar 2'));
    apertar('Lançar');
    await waitFor(() => expect(ColetaService.lancar).toHaveBeenCalledTimes(2));
    const chaves = (n) => ColetaService.lancar.mock.calls[n][0].map((i) => i.chave);
    expect(chaves(1)[0]).not.toBe(chaves(0)[0]);
  });

  it('avisa quantos itens já estavam registrados (repetido)', async () => {
    ColetaService.lancar.mockResolvedValue({
      lancamentos: [{ ...recibo(1, 1, 'Maria', 'coleta', 50), repetido: true }, recibo(2, 2, 'José', 'pagamento', 10)],
    });
    const api = render(<LoteScreen />);
    await preencher(api);
    fireEvent.press(api.getByText('Lançar 2'));
    apertar('Lançar');
    await waitFor(() => expect(Alert.alert.mock.calls.at(-1)[0]).toBe('Lote registrado'));
    expect(Alert.alert.mock.calls.at(-1)[1]).toContain('1 já estava registrado');
  });

  it('dois toques abrem um diálogo só; cancelar e dispensar liberam (A50)', async () => {
    const api = render(<LoteScreen />);
    await preencher(api);
    fireEvent.press(api.getByText('Lançar 2'));
    fireEvent.press(api.getByText('Lançar 2'));
    expect(Alert.alert).toHaveBeenCalledTimes(1);
    await act(async () => Alert.alert.mock.calls.at(-1)[2][0].onPress());

    fireEvent.press(api.getByText('Lançar 2'));
    expect(Alert.alert).toHaveBeenCalledTimes(2);
    await act(async () => Alert.alert.mock.calls.at(-1)[3].onDismiss());

    fireEvent.press(api.getByText('Lançar 2'));
    expect(Alert.alert).toHaveBeenCalledTimes(3);
    expect(ColetaService.lancar).not.toHaveBeenCalled();
  });

  describe('saldo e ordem mudam ao voltar para a tela (A51, A53)', () => {
    const voltarComSaldosNovos = async (api) => {
      ColetaService.saldos.mockResolvedValue({
        ...saldos,
        pontos: [ponto(3, 'Ana', -5), ponto(2, 'José', 40), ponto(1, 'Maria', -20)],
      });
      await act(async () => global.focarTela());
      await api.findByText('Deve R$ 40,00');
    };

    it('linha com valor mantém o tipo: rótulo, aviso, confirmação e envio concordam', async () => {
      const api = render(<LoteScreen />);
      await preencher(api);
      await voltarComSaldosNovos(api);

      expect(api.getByLabelText('Tipo Maria: Coleta. O saldo indica Pagamento')).toBeTruthy();
      expect(api.getByLabelText('Tipo José: Pagamento. O saldo indica Coleta')).toBeTruthy();
      expect(api.getAllByText(/^O saldo indica/)).toHaveLength(2);

      fireEvent.press(api.getByText('Lançar 2'));
      expect(Alert.alert.mock.calls.at(-1)[1]).toBe(
        'Lançar 2 lançamentos?\n1. José: Pagamento R$ 10,00 (o saldo indica Coleta)\n' +
          '2. Maria: Coleta R$ 50,00 (o saldo indica Pagamento)',
      );
      apertar('Lançar');
      await waitFor(() => expect(ColetaService.lancar).toHaveBeenCalled());
      expect(ColetaService.lancar.mock.calls[0][0]).toEqual([
        expect.objectContaining({ vendedor_id: 2, tipo: 'pagamento', valor: 10 }),
        expect.objectContaining({ vendedor_id: 1, tipo: 'coleta', valor: 50 }),
      ]);
    });

    it('linha sem valor e sem escolha segue a sugestão nova, sem aviso', async () => {
      const api = render(<LoteScreen />);
      await api.findByText('Maria');
      await voltarComSaldosNovos(api);
      expect(api.getByLabelText('Tipo Maria: Pagamento')).toBeTruthy();
      expect(api.queryByText(/^O saldo indica/)).toBeNull();
    });

    it('trocar o tipo depois do aviso atualiza o rótulo e some com a divergência', async () => {
      const api = render(<LoteScreen />);
      await preencher(api);
      await voltarComSaldosNovos(api);
      fireEvent.press(api.getByLabelText(/^Tipo Maria/));
      expect(api.getByLabelText('Tipo Maria: Pagamento')).toBeTruthy();
    });
  });

  it('item que pode já estar gravado mantém a chave quando o reenvio é recusado por causa de outro (A55)', async () => {
    const api = render(<LoteScreen />);
    await api.findByText('Maria');
    const enviarLote = async (botao) => {
      fireEvent.press(api.getByText(botao));
      await act(async () => apertar('Lançar'));
    };
    const chaves = (n) => ColetaService.lancar.mock.calls[n][0].map((i) => i.chave);

    // Maria: gravada no servidor, resposta perdida.
    ColetaService.lancar.mockRejectedValueOnce(new ApiError(0, 'Tempo de conexão esgotado.'));
    fireEvent.changeText(api.getByLabelText('Valor Maria'), '50');
    await enviarLote('Lançar 1');

    // Reenvio com o José junto: o servidor recusa o lote por causa dele.
    ColetaService.lancar.mockRejectedValueOnce(new ApiError(422, 'Ponto do lançamento 2 não encontrado na sua carteira'));
    fireEvent.changeText(api.getByLabelText('Valor José'), '10');
    await enviarLote('Lançar 2');

    await enviarLote('Lançar 2');
    expect(chaves(1)[0]).toBe(chaves(0)[0]);
    expect(chaves(2)[0]).toBe(chaves(0)[0]);
    expect(chaves(2)[1]).not.toBe(chaves(1)[1]);
  });
});
