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
  PrinterService: { imprimir: jest.fn(), colunasDoBackend: jest.fn(() => Promise.resolve(32)) },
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
    PrinterService.imprimir.mockResolvedValue({ ok: true });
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
    await waitFor(() => expect(PrinterService.imprimir).toHaveBeenCalledTimes(1));
    const texto = PrinterService.imprimir.mock.calls[0][0].join('\n');
    expect(texto).toContain('FECHAMENTO DO DIA');
    expect(texto).toContain('R$ 130,00');
    expect(PrinterService.imprimir.mock.calls[0][0]).toContain('-'.repeat(32));
  });

  it('falha de impressão não desfaz o fechamento e avisa; dá para reimprimir', async () => {
    PrinterService.imprimir.mockResolvedValueOnce({ ok: false, motivo: 'sem-impressora', mensagem: 'Nenhuma impressora disponível. Configure uma em Ajustes.' });
    const { findByText } = render(<FechamentoScreen />);
    fireEvent.press(await findByText('Fechar dia'));
    confirmar('Fechar dia');
    await findByText('Dia 29/11/2026 fechado às 18:05');
    await waitFor(() =>
      expect(Alert.alert).toHaveBeenCalledWith('Impressão', expect.stringContaining('impressora')),
    );
    RelatorioService.situacaoFechamento.mockResolvedValue({ ...fechado, ja_fechado: true, resumo });
    fireEvent.press(await findByText('Imprimir comprovante'));
    await waitFor(() => expect(PrinterService.imprimir).toHaveBeenCalledTimes(2));
    expect(RelatorioService.fecharDia).toHaveBeenCalledTimes(1);
  });

  it('fechar envia o dia mostrado na tela', async () => {
    const { findByText } = render(<FechamentoScreen />);
    fireEvent.press(await findByText('Fechar dia'));
    confirmar('Fechar dia');
    await waitFor(() => expect(RelatorioService.fecharDia).toHaveBeenCalledWith('2026-11-29'));
  });

  it('dia já fechado: reimprimir só lê a situação (nunca chama fechar) e marca 2ª via', async () => {
    RelatorioService.situacaoFechamento.mockResolvedValue({ ...fechado, ja_fechado: true, resumo });
    const { findByText, queryByText } = render(<FechamentoScreen />);
    await findByText('Dia 29/11/2026 fechado às 18:05');
    expect(queryByText('Fechar dia')).toBeNull();

    fireEvent.press(await findByText('Imprimir comprovante'));
    await waitFor(() => expect(PrinterService.imprimir).toHaveBeenCalledTimes(1));
    expect(RelatorioService.fecharDia).not.toHaveBeenCalled();
    const texto = PrinterService.imprimir.mock.calls[0][0].join('\n');
    expect(texto).toContain('*** 2ª VIA ***');
    expect(texto).toContain('Reimpresso em:');
    expect(texto).toContain('Fechado em: 29/11/2026 18:05');
  });

  it('2ª via segue a permissão de agora: comissão some quando retirada e volta quando devolvida', async () => {
    const semPermissao = { ...resumo, exibe_comissao: 'N', total_comissao: null };
    const situacao = (r) => ({ ...fechado, ja_fechado: true, resumo: r });
    // Abre com permissão; o servidor já responde sem ela na hora de reimprimir.
    RelatorioService.situacaoFechamento
      .mockResolvedValueOnce(situacao(resumo))
      .mockResolvedValueOnce(situacao(semPermissao))
      .mockResolvedValueOnce(situacao(resumo));
    const { findByText } = render(<FechamentoScreen />);

    fireEvent.press(await findByText('Imprimir comprovante'));
    await waitFor(() => expect(PrinterService.imprimir).toHaveBeenCalledTimes(1));
    const sem = PrinterService.imprimir.mock.calls[0][0].join('\n');
    expect(sem).not.toMatch(/comissão|30,50/i);
    expect(sem).toContain('R$ 130,00');

    fireEvent.press(await findByText('Imprimir comprovante'));
    await waitFor(() => expect(PrinterService.imprimir).toHaveBeenCalledTimes(2));
    expect(PrinterService.imprimir.mock.calls[1][0].join('\n')).toMatch(/Comissão +R\$ 30,50/);
  });

  it('tela aberta desde ontem: reimprimir não fecha o dia novo e avisa que o dia mudou', async () => {
    RelatorioService.situacaoFechamento.mockResolvedValueOnce({ ...fechado, data: '2026-11-28', resumo });
    const { findByText } = render(<FechamentoScreen />);
    await findByText('Dia 28/11/2026 fechado às 18:05');

    RelatorioService.situacaoFechamento.mockResolvedValueOnce(aberto);
    fireEvent.press(await findByText('Imprimir comprovante'));

    await findByText('Dia 29/11/2026 aberto');
    expect(Alert.alert).toHaveBeenCalledWith('Fechamento do dia', expect.stringContaining('O dia mudou'));
    expect(RelatorioService.fecharDia).not.toHaveBeenCalled();
    expect(PrinterService.imprimir).not.toHaveBeenCalled();
  });

  it('dia reaberto pela banca: reimprimir avisa a reabertura, não que o dia mudou', async () => {
    RelatorioService.situacaoFechamento.mockResolvedValueOnce({ ...fechado, data: aberto.data, resumo });
    const { findByText } = render(<FechamentoScreen />);
    RelatorioService.situacaoFechamento.mockResolvedValueOnce(aberto);
    fireEvent.press(await findByText('Imprimir comprovante'));

    await findByText('Dia 29/11/2026 aberto');
    expect(Alert.alert).toHaveBeenCalledWith('Fechamento do dia', expect.stringContaining('foi reaberto'));
    expect(PrinterService.imprimir).not.toHaveBeenCalled();
  });

  it('dia fechado por outro aparelho: avisa e imprime como 2ª via', async () => {
    RelatorioService.fecharDia.mockResolvedValueOnce({ ...fechado, ja_fechado: true, resumo });
    const { findByText } = render(<FechamentoScreen />);
    fireEvent.press(await findByText('Fechar dia'));
    confirmar('Fechar dia');
    await waitFor(() => expect(PrinterService.imprimir).toHaveBeenCalledTimes(1));
    expect(Alert.alert).toHaveBeenCalledWith('Fechamento do dia', expect.stringContaining('outro aparelho'));
    expect(PrinterService.imprimir.mock.calls[0][0].join('\n')).toContain('*** 2ª VIA ***');
  });

  it('resposta sem resumo avisa em vez de não imprimir em silêncio', async () => {
    RelatorioService.fecharDia.mockResolvedValueOnce(fechado);
    const { findByText } = render(<FechamentoScreen />);
    fireEvent.press(await findByText('Fechar dia'));
    confirmar('Fechar dia');
    await waitFor(() =>
      expect(Alert.alert).toHaveBeenCalledWith('Impressão', expect.stringContaining('resumo')),
    );
    expect(PrinterService.imprimir).not.toHaveBeenCalled();
  });

  it('dois toques rápidos em reimprimir imprimem uma vez só', async () => {
    RelatorioService.situacaoFechamento.mockResolvedValue({ ...fechado, ja_fechado: true, resumo });
    const { findByText, getByText } = render(<FechamentoScreen />);
    await findByText('Imprimir comprovante');
    fireEvent.press(getByText('Imprimir comprovante'));
    fireEvent.press(getByText('Imprimir comprovante'));
    await waitFor(() => expect(PrinterService.imprimir).toHaveBeenCalledTimes(1));
    // 1 na montagem + 1 da reimpressão
    expect(RelatorioService.situacaoFechamento).toHaveBeenCalledTimes(2);
  });

  it('erro ao consultar mostra mensagem e "Tentar novamente"', async () => {
    RelatorioService.situacaoFechamento.mockRejectedValueOnce(new Error('Falha de rede'));
    const { findByText } = render(<FechamentoScreen />);
    await findByText('Falha de rede');
    fireEvent.press(await findByText('Tentar novamente'));
    await findByText('Dia 29/11/2026 aberto');
  });

  it('erro ao fechar mostra o motivo do backend e relê a situação real', async () => {
    RelatorioService.fecharDia.mockRejectedValueOnce(new Error('Vendedor não encontrado'));
    const { findByText } = render(<FechamentoScreen />);
    fireEvent.press(await findByText('Fechar dia'));
    confirmar('Fechar dia');
    await waitFor(() =>
      expect(Alert.alert).toHaveBeenLastCalledWith('Fechamento do dia', 'Vendedor não encontrado'),
    );
    await waitFor(() => expect(RelatorioService.situacaoFechamento).toHaveBeenCalledTimes(2));
    expect(await findByText('Fechar dia')).toBeTruthy();
  });

  it('erro depois de gravar o fechamento: a releitura mostra o dia fechado', async () => {
    RelatorioService.fecharDia.mockRejectedValueOnce(new Error('Erro interno'));
    const { findByText } = render(<FechamentoScreen />);
    fireEvent.press(await findByText('Fechar dia'));
    RelatorioService.situacaoFechamento.mockResolvedValue({ ...fechado, ja_fechado: true, resumo });
    confirmar('Fechar dia');
    await findByText('Dia 29/11/2026 fechado às 18:05');
  });
});
