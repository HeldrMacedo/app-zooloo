// @ts-nocheck
import React from 'react';
import { Alert } from 'react-native';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import FechamentoScreen from '../../app/relatorios/fechamento';
import { RelatorioService } from '@/services/relatorioService';
import { PrinterService } from '@/services/PrinterService';

jest.mock('@/services/relatorioService', () => ({
  RelatorioService: { situacaoFechamento: jest.fn(), fecharDia: jest.fn() },
}));
jest.mock('@/services/PrinterService', () => ({
  PrinterService: { printReceipt: jest.fn() },
}));
jest.mock('@expo/vector-icons', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return { Ionicons: (props) => React.createElement(Text, null, props.name) };
});

const resumo = {
  data: '2026-11-29',
  data_inicio: '2026-11-29',
  data_fim: '2026-11-29',
  vendedor_id: 1,
  vendedor_nome: 'Maria',
  exibe_comissao: 'S',
  qtde_bilhetes: 10,
  qtde_cancelados: 1,
  total_vendido: 200,
  total_cancelado: 20,
  total_liquido: 180,
  total_comissao: 30.5,
  total_premios_pagos: 50,
  saldo_liquido: 130,
  por_extracao: [],
  por_modalidade: [],
};
const aberto = { data: '2026-11-29', fechado: false, fechado_em: null, ja_fechado: false };
const fechado = { ...aberto, fechado: true, fechado_em: '2026-11-29 18:05:33' };

/** Aperta o botão de confirmação do Alert mais recente. */
const confirmar = (rotulo: string) => {
  const botoes = Alert.alert.mock.calls.at(-1)[2];
  botoes.find((b) => b.text === rotulo).onPress();
};

describe('FechamentoScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    RelatorioService.situacaoFechamento.mockResolvedValue(aberto);
    RelatorioService.fecharDia.mockResolvedValue({ ...fechado, resumo });
    PrinterService.printReceipt.mockResolvedValue(true);
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  it('dia aberto mostra a data e o botão "Fechar dia"', async () => {
    const { findByText } = render(<FechamentoScreen />);
    await findByText('Dia 29/11/2026 aberto');
    expect(await findByText('Fechar dia')).toBeTruthy();
  });

  it('pede confirmação e só fecha ao confirmar', async () => {
    const { findByText } = render(<FechamentoScreen />);
    fireEvent.press(await findByText('Fechar dia'));
    expect(Alert.alert).toHaveBeenCalled();
    expect(RelatorioService.fecharDia).not.toHaveBeenCalled();

    confirmar('Fechar dia');
    await findByText('Dia 29/11/2026 fechado às 18:05');
    expect(RelatorioService.fecharDia).toHaveBeenCalledTimes(1);
  });

  it('cancelar a confirmação não fecha o dia', async () => {
    const { findByText } = render(<FechamentoScreen />);
    fireEvent.press(await findByText('Fechar dia'));
    const botoes = Alert.alert.mock.calls.at(-1)[2];
    expect(botoes.find((b) => b.text === 'Cancelar')).toBeTruthy();
    expect(RelatorioService.fecharDia).not.toHaveBeenCalled();
  });

  it('ao fechar, imprime o comprovante com o resumo do backend', async () => {
    const { findByText } = render(<FechamentoScreen />);
    fireEvent.press(await findByText('Fechar dia'));
    confirmar('Fechar dia');
    await waitFor(() => expect(PrinterService.printReceipt).toHaveBeenCalledTimes(1));
    const texto = PrinterService.printReceipt.mock.calls[0][0].join('\n');
    expect(texto).toContain('FECHAMENTO DO DIA');
    expect(texto).toContain('R$ 130,00');
  });

  it('falha de impressão não desfaz o fechamento e avisa; dá para reimprimir', async () => {
    PrinterService.printReceipt.mockResolvedValueOnce(false);
    const { findByText } = render(<FechamentoScreen />);
    fireEvent.press(await findByText('Fechar dia'));
    confirmar('Fechar dia');
    await findByText('Dia 29/11/2026 fechado às 18:05');
    await waitFor(() =>
      expect(Alert.alert).toHaveBeenCalledWith('Impressão', expect.stringContaining('impressora')),
    );
    fireEvent.press(await findByText('Imprimir comprovante'));
    await waitFor(() => expect(PrinterService.printReceipt).toHaveBeenCalledTimes(2));
  });

  it('dia já fechado: sem botão de fechar; imprimir busca o resumo (fechar é idempotente)', async () => {
    RelatorioService.situacaoFechamento.mockResolvedValue(fechado);
    const { findByText, queryByText } = render(<FechamentoScreen />);
    await findByText('Dia 29/11/2026 fechado às 18:05');
    expect(queryByText('Fechar dia')).toBeNull();

    fireEvent.press(await findByText('Imprimir comprovante'));
    await waitFor(() => expect(PrinterService.printReceipt).toHaveBeenCalledTimes(1));
    expect(RelatorioService.fecharDia).toHaveBeenCalledTimes(1);
  });

  it('erro ao consultar mostra mensagem e "Tentar novamente"', async () => {
    RelatorioService.situacaoFechamento.mockRejectedValueOnce(new Error('Falha de rede'));
    const { findByText } = render(<FechamentoScreen />);
    await findByText('Falha de rede');
    fireEvent.press(await findByText('Tentar novamente'));
    await findByText('Dia 29/11/2026 aberto');
  });

  it('erro ao fechar mostra o motivo do backend e mantém o dia aberto', async () => {
    RelatorioService.fecharDia.mockRejectedValueOnce(new Error('Vendedor não encontrado'));
    const { findByText } = render(<FechamentoScreen />);
    fireEvent.press(await findByText('Fechar dia'));
    confirmar('Fechar dia');
    await waitFor(() =>
      expect(Alert.alert).toHaveBeenLastCalledWith('Fechamento do dia', 'Vendedor não encontrado'),
    );
    expect(await findByText('Fechar dia')).toBeTruthy();
  });
});
