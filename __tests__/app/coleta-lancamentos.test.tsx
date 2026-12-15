// @ts-nocheck
import React from 'react';
import { Alert } from 'react-native';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import LancamentosScreen from '../../app/coleta/lancamentos';
import { ColetaService } from '@/services/coletaService';
import { PrinterService } from '@/services/PrinterService';

jest.mock('@/services/coletaService', () => ({
  ColetaService: { lancamentos: jest.fn(), excluir: jest.fn() },
}));
jest.mock('@/services/PrinterService', () => ({ PrinterService: { printReceipt: jest.fn(), colunasDoBackend: jest.fn(() => Promise.resolve(32)) } }));
jest.mock('expo-router', () => {
  const React = require('react');
  return { router: { push: jest.fn() }, useFocusEffect: (cb) => React.useEffect(cb, [cb]) };
});
jest.mock('@expo/vector-icons', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return { Ionicons: (props) => React.createElement(Text, null, props.name) };
});

const lanc = (id, nome, tipo, valor, permite) => ({
  lancamento_id: id,
  vendedor_id: id,
  vendedor_nome: nome,
  tipo,
  valor,
  observacao: id === 1 ? 'troco' : null,
  data_hora: '2026-11-29 18:05:00',
  coletor_id: 4,
  coletor_nome: 'João',
  saldo_atual: null,
  repetido: false,
  permite_exclusao: permite,
});
const resposta = {
  data: '2026-11-29',
  lancamentos: [lanc(1, 'Maria', 'coleta', 50, true), lanc(2, 'José', 'pagamento', 10, false)],
  totais: { quantidade: 2, coleta: 50, pagamento: 10 },
};

const apertar = (rotulo) => Alert.alert.mock.calls.at(-1)[2].find((b) => b.text === rotulo).onPress();

describe('LancamentosScreen (coleta)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    ColetaService.lancamentos.mockResolvedValue(resposta);
    ColetaService.excluir.mockResolvedValue({ excluido: true, lancamento_id: 1 });
    PrinterService.printReceipt.mockResolvedValue(true);
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  it('lista os lançamentos do dia com totais do backend', async () => {
    const { findByText, getByText } = render(<LancamentosScreen />);
    await findByText('Maria');
    expect(getByText('José')).toBeTruthy();
    expect(getByText('Coleta · R$ 50,00')).toBeTruthy();
    expect(getByText('Pagamento · R$ 10,00')).toBeTruthy();
    expect(getByText('troco')).toBeTruthy();
    expect(getByText('Coletas: R$ 50,00')).toBeTruthy();
    expect(getByText('Pagamentos: R$ 10,00')).toBeTruthy();
  });

  it('só mostra Excluir quando o backend permite', async () => {
    const { findByText, queryByLabelText } = render(<LancamentosScreen />);
    await findByText('Maria');
    expect(queryByLabelText('Excluir Maria')).toBeTruthy();
    expect(queryByLabelText('Excluir José')).toBeNull();
  });

  it('exclui após confirmar e recarrega a lista', async () => {
    const { findByText, getByLabelText } = render(<LancamentosScreen />);
    await findByText('Maria');
    fireEvent.press(getByLabelText('Excluir Maria'));
    expect(ColetaService.excluir).not.toHaveBeenCalled();
    expect(Alert.alert.mock.calls.at(-1)[1]).toBe('Confirma a exclusão do item selecionado?');
    apertar('Excluir');

    await waitFor(() => expect(ColetaService.excluir).toHaveBeenCalledWith(1));
    await waitFor(() => expect(ColetaService.lancamentos).toHaveBeenCalledTimes(2));
  });

  it('erro ao excluir mostra a mensagem do backend', async () => {
    ColetaService.excluir.mockRejectedValueOnce(new Error('O lançamento só pode ser excluído no dia em que foi feito'));
    const { findByText, getByLabelText } = render(<LancamentosScreen />);
    await findByText('Maria');
    fireEvent.press(getByLabelText('Excluir Maria'));
    apertar('Excluir');
    await waitFor(() =>
      expect(Alert.alert).toHaveBeenLastCalledWith('Exclusão', 'O lançamento só pode ser excluído no dia em que foi feito'),
    );
  });

  it('reimprime o recibo como 2ª via', async () => {
    const { findByText, getByLabelText } = render(<LancamentosScreen />);
    await findByText('Maria');
    fireEvent.press(getByLabelText('Reimprimir Maria'));
    await waitFor(() => expect(PrinterService.printReceipt).toHaveBeenCalledTimes(1));
    const texto = PrinterService.printReceipt.mock.calls[0][0].join('\n');
    expect(texto).toContain('2ª VIA');
    expect(texto).toContain('RECIBO DE COLETA');
  });

  it('falha na impressão avisa', async () => {
    PrinterService.printReceipt.mockResolvedValue(false);
    const { findByText, getByLabelText } = render(<LancamentosScreen />);
    await findByText('Maria');
    fireEvent.press(getByLabelText('Reimprimir Maria'));
    await waitFor(() => expect(Alert.alert).toHaveBeenCalledWith('Impressão', expect.stringContaining('impressora')));
  });

  it('dia sem lançamentos e erro de carga', async () => {
    ColetaService.lancamentos.mockResolvedValueOnce({
      ...resposta,
      lancamentos: [],
      totais: { quantidade: 0, coleta: 0, pagamento: 0 },
    });
    const vazio = render(<LancamentosScreen />);
    expect(await vazio.findByText('Nenhum lançamento hoje.')).toBeTruthy();
    vazio.unmount();

    ColetaService.lancamentos.mockRejectedValueOnce(new Error('Acesso restrito ao coletor.'));
    const erro = render(<LancamentosScreen />);
    expect(await erro.findByText('Acesso restrito ao coletor.')).toBeTruthy();
  });
});
