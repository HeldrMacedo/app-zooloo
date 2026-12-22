// @ts-nocheck
import React from 'react';
import { Alert } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import CaixaScreen from '../../app/relatorios/caixa';
import MovimentoScreen from '../../app/relatorios/movimento';
import ComissaoScreen from '../../app/relatorios/comissao';
import { RelatorioService } from '@/services/relatorioService';
import { PrinterService } from '@/services/PrinterService';

jest.mock('@/services/relatorioService', () => ({
  RelatorioService: { resumo: jest.fn() },
}));
jest.mock('@/services/PrinterService', () => ({
  PrinterService: { imprimir: jest.fn(), colunasDoBackend: jest.fn(() => Promise.resolve(32)) },
}));
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@expo/vector-icons', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return { Ionicons: (props) => React.createElement(Text, null, props.name) };
});

const resumo = (over = {}) => ({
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
  por_extracao: [
    { extracao_id: 7, extracao_descricao: 'PTM', qtde_bilhetes: 4, total_vendido: 80 },
    // Mesma descrição, outra extração: a chave da lista é o id.
    { extracao_id: 8, extracao_descricao: 'PTM', qtde_bilhetes: 1, total_vendido: 5 },
  ],
  por_modalidade: [
    { modalidade_id: 3, modalidade: 'Milhar Brinde', sigla: 'MB', qtde_bilhetes: 3, total_vendido: 60 },
  ],
  ...over,
});

describe('relatórios do vendedor', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    RelatorioService.resumo.mockResolvedValue(resumo());
    PrinterService.imprimir.mockResolvedValue({ ok: true });
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  it('caixa abre em "Hoje" e mostra os valores do backend', async () => {
    const { findByText, getByText } = render(<CaixaScreen />);
    await findByText('R$ 130,00');
    expect(RelatorioService.resumo).toHaveBeenCalledWith('hoje');
    expect(getByText('R$ 200,00')).toBeTruthy();
    expect(getByText('R$ 50,00')).toBeTruthy();
    expect(getByText('R$ 30,50')).toBeTruthy();
  });

  it('trocar o período consulta de novo', async () => {
    const { findByText, getByText } = render(<CaixaScreen />);
    await findByText('R$ 130,00');
    fireEvent.press(getByText('7 dias'));
    await waitFor(() =>
      expect(RelatorioService.resumo).toHaveBeenLastCalledWith('7dias'),
    );
  });

  it('faixa de datas livre consulta as datas escolhidas', async () => {
    jest.useFakeTimers({ now: new Date(2026, 11, 15, 12), doNotFake: ['setTimeout', 'setInterval', 'setImmediate', 'nextTick', 'queueMicrotask'] });
    try {
      const { findByText, getByText, getByTestId } = render(<CaixaScreen />);
      await findByText('R$ 130,00');
      fireEvent.press(getByText('Período...'));
      fireEvent.press(getByTestId('calendario-faixa.day_2026-12-03'));
      fireEvent.press(getByTestId('calendario-faixa.day_2026-12-10'));
      fireEvent.press(getByText('Aplicar'));
      await waitFor(() =>
        expect(RelatorioService.resumo).toHaveBeenLastCalledWith({ data_inicio: '2026-12-03', data_fim: '2026-12-10' }),
      );
      await findByText('R$ 130,00');
    } finally {
      jest.useRealTimers();
    }
  });

  it('comissão nula mostra "—" e imprime sem quebrar', async () => {
    RelatorioService.resumo.mockResolvedValue(resumo({ total_comissao: null }));
    const comissao = render(<ComissaoScreen />);
    expect(await comissao.findByText('—')).toBeTruthy();
    fireEvent.press(comissao.getByText('Imprimir'));
    await waitFor(() => expect(PrinterService.imprimir).toHaveBeenCalledTimes(1));
    expect(PrinterService.imprimir.mock.calls[0][0].some((l) => /^COMISSÃO +-$/.test(l))).toBe(true);

    const caixa = render(<CaixaScreen />);
    expect(await caixa.findByText('—')).toBeTruthy();
  });

  it('erro mostra mensagem e "Tentar novamente" refaz a consulta', async () => {
    RelatorioService.resumo.mockRejectedValueOnce(new Error('Falha de rede'));
    const { findByText } = render(<CaixaScreen />);
    await findByText('Falha de rede');
    fireEvent.press(await findByText('Tentar novamente'));
    await findByText('R$ 130,00');
  });

  // Payload novo (valor nulo) e antigo (valor junto com N).
  it.each([null, 30.5])('comissão escondida na tela e na impressão com exibe_comissao = N (total %p)', async (total_comissao) => {
    RelatorioService.resumo.mockResolvedValue(resumo({ exibe_comissao: 'N', total_comissao }));
    for (const Tela of [CaixaScreen, ComissaoScreen]) {
      PrinterService.imprimir.mockClear();
      const { findByText, queryByText, unmount } = render(<Tela />);
      fireEvent.press(await findByText('Imprimir'));
      await waitFor(() => expect(PrinterService.imprimir).toHaveBeenCalledTimes(1));
      expect(queryByText('Comissão')).toBeNull();
      expect(queryByText('R$ 30,50')).toBeNull();
      const texto = PrinterService.imprimir.mock.calls[0][0].join('\n');
      expect(texto).not.toContain('30,50');
      expect(texto).not.toMatch(/^comissão +(R\$|-)/im);
      unmount();
    }
  });

  it('comissão zero autorizada aparece na tela e na impressão', async () => {
    RelatorioService.resumo.mockResolvedValue(resumo({ total_comissao: 0 }));
    const { findByText, getByText } = render(<ComissaoScreen />);
    expect(await findByText('R$ 0,00')).toBeTruthy();
    fireEvent.press(getByText('Imprimir'));
    await waitFor(() => expect(PrinterService.imprimir).toHaveBeenCalledTimes(1));
    expect(PrinterService.imprimir.mock.calls[0][0].some((l) => /^COMISSÃO +R\$ 0,00$/.test(l))).toBe(true);
  });

  it('imprime as linhas do relatório na térmica', async () => {
    const { findByText } = render(<CaixaScreen />);
    fireEvent.press(await findByText('Imprimir'));
    await waitFor(() => expect(PrinterService.imprimir).toHaveBeenCalledTimes(1));
    const linhas = PrinterService.imprimir.mock.calls[0][0];
    expect(linhas.join('\n')).toContain('ZOOLOO - CAIXA');
    expect(linhas).toContain('-'.repeat(32));
  });

  it('falha ao imprimir mostra o motivo que a impressora deu', async () => {
    PrinterService.imprimir.mockResolvedValue({ ok: false, motivo: 'sem-papel', mensagem: 'Impressora sem papel ou com a tampa aberta.' });
    const { findByText } = render(<CaixaScreen />);
    fireEvent.press(await findByText('Imprimir'));
    await waitFor(() =>
      expect(Alert.alert).toHaveBeenCalledWith('Impressão', 'Impressora sem papel ou com a tampa aberta.'),
    );
  });

  it('movimento lista extrações e modalidades com quantidade e sigla, como na impressão', async () => {
    const { findByText, getByText } = render(<MovimentoScreen />);
    await findByText('PTM (4)');
    expect(getByText('PTM (1)')).toBeTruthy();
    expect(getByText('R$ 80,00')).toBeTruthy();
    expect(getByText('MB Milhar Brinde (3)')).toBeTruthy();
    expect(getByText('R$ 60,00')).toBeTruthy();
  });

  it('chips de período expõem papel de botão e o selecionado', async () => {
    const { findByText, getByText } = render(<CaixaScreen />);
    await findByText('R$ 130,00');
    const hoje = getByText('Hoje').parent;
    // TouchableOpacity -> View acessível com o estado
    const acessivel = (n) => (n.props.accessibilityRole ? n : acessivel(n.parent));
    expect(acessivel(hoje).props.accessibilityRole).toBe('button');
    expect(acessivel(hoje).props.accessibilityState).toEqual({ selected: true });
  });

  it('dois toques rápidos em Imprimir imprimem uma vez só', async () => {
    let soltar;
    PrinterService.imprimir.mockImplementationOnce(() => new Promise((r) => (soltar = r)));
    const { findByText, getByText } = render(<CaixaScreen />);
    await findByText('R$ 130,00');
    fireEvent.press(getByText('Imprimir'));
    fireEvent.press(getByText('Imprimir'));
    await waitFor(() => expect(PrinterService.imprimir).toHaveBeenCalled());
    await act(async () => soltar({ ok: true }));
    expect(PrinterService.imprimir).toHaveBeenCalledTimes(1);
  });

  it('comissão mostra total e aviso quando não habilitada', async () => {
    const { findByText } = render(<ComissaoScreen />);
    await findByText('R$ 30,50');

    RelatorioService.resumo.mockResolvedValue(resumo({ exibe_comissao: 'N' }));
    const outra = render(<ComissaoScreen />);
    await outra.findByText('Comissão não habilitada para este vendedor.');
  });
});
