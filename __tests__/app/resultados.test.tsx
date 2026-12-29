// @ts-nocheck
import React from 'react';
import { Alert, StyleSheet } from 'react-native';
import { act, fireEvent, render, waitFor, within } from '@testing-library/react-native';
import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';
import ResultadosScreen from '@/app/relatorios/resultados';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { ResultadoService } from '@/services/resultadoService';
import { ApostaService } from '@/services/apostaService';
import { PrinterService } from '@/services/PrinterService';

jest.mock('@/hooks/use-color-scheme', () => ({ useColorScheme: jest.fn(() => 'light') }));
jest.mock('@/services/resultadoService', () => ({
  ResultadoService: { consultar: jest.fn() },
}));
jest.mock('@/services/apostaService', () => ({
  ApostaService: { listarJogos: jest.fn() },
}));
jest.mock('@/services/PrinterService', () => ({
  PrinterService: { imprimir: jest.fn(), colunasDoBackend: jest.fn(() => Promise.resolve(32)) },
}));
jest.mock('react-native-view-shot', () => ({ captureRef: jest.fn() }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(), shareAsync: jest.fn() }));
jest.mock('@expo/vector-icons', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return { Ionicons: (props) => React.createElement(Text, null, props.name) };
});

const resposta = (over = {}) => ({
  data: '2026-12-03',
  hoje: '2026-12-03',
  data_minima: '2026-11-03',
  resultados: [
    {
      sorteio_id: 10,
      sorteio_numero: 123,
      data_sorteio: '2026-12-03',
      hora_sorteio: '10:40:00',
      extracao_id: 1,
      extracao_descricao: 'PB10:40',
      numeros: [
        { posicao: 1, numero: '5724', grupo: 6, grupo_descricao: 'Cabra' },
        { posicao: 2, numero: '4300', grupo: 25, grupo_descricao: 'Vaca' },
      ],
    },
  ],
  ...over,
});

const JOGOS = [
  { filtro_banca: 1, sigla: 'JB', nome: 'JB Zooloo' },
  { filtro_banca: 2, sigla: 'QUI', nome: 'Quininha' },
  { filtro_banca: 3, sigla: 'SEN', nome: 'Seninha' },
  { filtro_banca: 4, sigla: 'LOT', nome: 'Lotinha' },
  { filtro_banca: 5, sigla: 'INST', nome: 'Mod. Instantânea' },
];

/** O cupom só existe para virar imagem: fora da tela e do leitor de tela. */
const OCULTO = { includeHiddenElements: true };

const capture = captureRef as jest.Mock;
const disponivel = Sharing.isAvailableAsync as jest.Mock;
const compartilhar = Sharing.shareAsync as jest.Mock;

describe('tela de resultados', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    ResultadoService.consultar.mockResolvedValue(resposta());
    ApostaService.listarJogos.mockResolvedValue(JOGOS);
    PrinterService.imprimir.mockResolvedValue({ ok: true });
    capture.mockResolvedValue('file:///cache/resultados.png');
    disponivel.mockResolvedValue(true);
    compartilhar.mockResolvedValue(undefined);
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  it('abre em "hoje" do servidor e mostra os prêmios vindos do backend', async () => {
    const { findByText, getByText, getByLabelText } = render(<ResultadosScreen />);
    await findByText(' 2º 4300  25 VACA');
    expect(ResultadoService.consultar).toHaveBeenCalledWith(undefined, 1);
    expect(getByLabelText('5724')).toBeTruthy();
    expect(getByText('06 · CABRA')).toBeTruthy();
    expect(getByText('PB10:40')).toBeTruthy();
    expect(getByText('Hoje')).toBeTruthy();
  });

  it('seletor tem os jogos ligados, sem o instantâneo (sai no JB)', async () => {
    const { findByText, getByText, queryByText } = render(<ResultadosScreen />);
    expect(await findByText('Quininha')).toBeTruthy();
    expect(getByText('JB Zooloo')).toBeTruthy();
    expect(getByText('Seninha')).toBeTruthy();
    expect(getByText('Lotinha')).toBeTruthy();
    expect(queryByText('Mod. Instantânea')).toBeNull();
  });

  const comPrimeiro = (primeiro) =>
    resposta({
      resultados: [
        { ...resposta().resultados[0], numeros: [{ posicao: 1, numero: '5724', ...primeiro }, resposta().resultados[0].numeros[1]] },
      ],
    });

  it('primeiro prêmio com grupo mostra o bicho', async () => {
    const { findByTestId, queryByText } = render(<ResultadosScreen />);
    expect(await findByTestId('bicho-6')).toBeTruthy();
    expect(queryByText(' 1º 5724  06 CABRA')).toBeNull();
  });

  it.each([
    ['sem grupo', { grupo: null, grupo_descricao: null }, ' 1º 5724'],
    ['de grupo sem imagem', { grupo: 77, grupo_descricao: 'Novo' }, ' 1º 5724  77 NOVO'],
  ])('primeiro prêmio %s fica no texto de antes', async (_caso, primeiro, linha) => {
    ResultadoService.consultar.mockResolvedValue(comPrimeiro(primeiro));
    const { findByText, queryByTestId } = render(<ResultadosScreen />);
    expect(await findByText(linha)).toBeTruthy();
    expect(queryByTestId(/^bicho-/)).toBeNull();
  });

  it('imagem do bicho que não carrega dá lugar ao texto', async () => {
    const { findByTestId, getByText } = render(<ResultadosScreen />);
    fireEvent(await findByTestId('bicho-6'), 'error');
    expect(getByText(' 1º 5724  06 CABRA')).toBeTruthy();
  });

  it('o cupom compartilhado tem o mesmo texto e as mesmas cores nos dois temas', async () => {
    const cupom = async (tema) => {
      useColorScheme.mockReturnValue(tema);
      const tela = render(<ResultadosScreen />);
      await tela.findByText(' 2º 4300  25 VACA');
      const no = tela.getByTestId('resultados-cupom', OCULTO);
      const textos = within(no).getAllByText(/./, OCULTO).map((t) => [t.props.children, StyleSheet.flatten(t.props.style)]);
      const papel = StyleSheet.flatten(no.props.style);
      tela.unmount();
      return { textos, papel };
    };
    const claro = await cupom('light');
    const escuro = await cupom('dark');
    useColorScheme.mockReturnValue('light');
    expect(escuro).toEqual(claro);
    expect(claro.papel.backgroundColor).toBe('#FFFFFF');
    expect(claro.textos.map(([t]) => t)).toEqual([
      'ZOOLOO - RESULTADOS',
      '03/12/2026',
      'PB10:40',
      ' 1º 5724  06 CABRA',
      ' 2º 4300  25 VACA',
    ]);
  });

  it('trocar de jogo consulta o filtro_banca no mesmo dia e identifica o jogo no cupom', async () => {
    const { findByText, getByText, getByLabelText, getByTestId } = render(<ResultadosScreen />);
    await findByText(' 2º 4300  25 VACA');
    ResultadoService.consultar.mockResolvedValue(resposta({ data: '2026-12-02' }));
    fireEvent.press(getByLabelText('Dia anterior'));
    await waitFor(() => expect(getByLabelText('Próximo dia')).not.toBeDisabled());

    const dezenas = [{ posicao: 1, numero: '05', grupo: null, grupo_descricao: null }];
    ResultadoService.consultar.mockResolvedValue(
      resposta({ data: '2026-12-02', resultados: [{ ...resposta().resultados[0], numeros: dezenas }] }),
    );
    fireEvent.press(getByText('Quininha'));
    expect(await findByText(' 1º 05')).toBeTruthy();
    expect(ResultadoService.consultar).toHaveBeenLastCalledWith('2026-12-02', 2);
    expect(within(getByTestId('resultados-cupom', OCULTO)).getByText('QUININHA', OCULTO)).toBeTruthy();

    await act(async () => {
      fireEvent.press(getByText('Imprimir'));
    });
    expect(PrinterService.imprimir.mock.calls[0][0].slice(0, 2)).toEqual(['ZOOLOO - RESULTADOS', 'QUININHA']);
  });

  it('com o Jogo do Bicho desligado abre no primeiro jogo da lista', async () => {
    ApostaService.listarJogos.mockResolvedValue(JOGOS.slice(1, 3));
    render(<ResultadosScreen />);
    await waitFor(() => expect(ResultadoService.consultar).toHaveBeenLastCalledWith(undefined, 2));
  });

  it('sem a lista de jogos continua no Jogo do Bicho', async () => {
    ApostaService.listarJogos.mockRejectedValue(new Error('Falha de rede'));
    const { findByText, queryByText } = render(<ResultadosScreen />);
    await findByText(' 2º 4300  25 VACA');
    expect(queryByText('Quininha')).toBeNull();
  });

  it('marca o sorteio instantâneo', async () => {
    const base = resposta().resultados[0];
    ResultadoService.consultar.mockResolvedValue(
      resposta({ resultados: [base, { ...base, sorteio_id: 31, extracao_descricao: 'Rapidinha', instantanea: true }] }),
    );
    const { findByText, getByText } = render(<ResultadosScreen />);
    expect(await findByText('RAPIDINHA - INSTANTÂNEA')).toBeTruthy();
    expect(getByText('PB10:40')).toBeTruthy();
  });

  it('em hoje não avança; voltar consulta o dia anterior pela data do servidor', async () => {
    const { findByText, getByLabelText, queryByText } = render(<ResultadosScreen />);
    await findByText(' 2º 4300  25 VACA');
    expect(getByLabelText('Próximo dia')).toBeDisabled();

    ResultadoService.consultar.mockResolvedValueOnce(resposta({ data: '2026-12-02', resultados: [] }));
    fireEvent.press(getByLabelText('Dia anterior'));
    await waitFor(() => expect(ResultadoService.consultar).toHaveBeenLastCalledWith('2026-12-02', 1));
    await findByText('02/12/2026');
    expect(queryByText('Hoje')).toBeNull();
    expect(getByLabelText('Próximo dia')).not.toBeDisabled();

    fireEvent.press(getByLabelText('Próximo dia'));
    await waitFor(() => expect(ResultadoService.consultar).toHaveBeenLastCalledWith('2026-12-03', 1));
  });

  it('no primeiro dia consultável não volta mais', async () => {
    ResultadoService.consultar.mockResolvedValue(resposta({ data: '2026-11-03' }));
    const { findByText, getByLabelText } = render(<ResultadosScreen />);
    await findByText('03/11/2026');
    expect(getByLabelText('Dia anterior')).toBeDisabled();
  });

  it('dia sem resultado avisa e não oferece imprimir', async () => {
    ResultadoService.consultar.mockResolvedValue(resposta({ resultados: [] }));
    const { findByText, queryByText } = render(<ResultadosScreen />);
    await findByText('Nenhum resultado lançado neste dia.');
    expect(queryByText('Imprimir')).toBeNull();
  });

  it('erro mostra a mensagem e "Tentar novamente" refaz a consulta', async () => {
    ResultadoService.consultar.mockRejectedValueOnce(new Error('Falha de rede'));
    const { findByText } = render(<ResultadosScreen />);
    await findByText('Falha de rede');
    fireEvent.press(await findByText('Tentar novamente'));
    await findByText(' 2º 4300  25 VACA');
    expect(ResultadoService.consultar).toHaveBeenCalledTimes(2);
  });

  it('erro sem mensagem usa o texto padrão', async () => {
    ResultadoService.consultar.mockRejectedValueOnce('x');
    const { findByText } = render(<ResultadosScreen />);
    await findByText('Erro ao consultar os resultados.');
  });

  it('imprimir manda as linhas do cupom para a impressora', async () => {
    const { findByText, getByText } = render(<ResultadosScreen />);
    await findByText(' 2º 4300  25 VACA');
    await act(async () => {
      fireEvent.press(getByText('Imprimir'));
    });
    const linhas = PrinterService.imprimir.mock.calls[0][0];
    expect(linhas[0]).toBe('ZOOLOO - RESULTADOS');
    expect(linhas).toContain('000123 PB10:40');
    expect(linhas).toContain(' 2º 4300  25 VACA');
    expect(linhas).toContain('-'.repeat(32));
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  it('falha na impressão mostra a mensagem da impressora', async () => {
    PrinterService.imprimir.mockResolvedValue({ ok: false, motivo: 'sem-papel', mensagem: 'Impressora sem papel.' });
    const { findByText, getByText } = render(<ResultadosScreen />);
    await findByText(' 2º 4300  25 VACA');
    await act(async () => {
      fireEvent.press(getByText('Imprimir'));
    });
    expect(Alert.alert).toHaveBeenCalledWith('Impressão', 'Impressora sem papel.');
  });

  it('dois toques seguidos imprimem uma vez só', async () => {
    let terminar;
    PrinterService.imprimir.mockReturnValue(new Promise((r) => (terminar = r)));
    const { findByText, getByText } = render(<ResultadosScreen />);
    await findByText(' 2º 4300  25 VACA');
    fireEvent.press(getByText('Imprimir'));
    fireEvent.press(getByText('Imprimir'));
    await act(async () => terminar({ ok: true }));
    expect(PrinterService.imprimir).toHaveBeenCalledTimes(1);
  });

  it('compartilhar envia a imagem do cupom, nunca texto', async () => {
    const { findByText, getByText } = render(<ResultadosScreen />);
    await findByText(' 2º 4300  25 VACA');
    await act(async () => {
      fireEvent.press(getByText('Compartilhar'));
    });
    expect(capture.mock.calls[0][1]).toEqual({ format: 'png', quality: 1, result: 'tmpfile' });
    expect(compartilhar).toHaveBeenCalledWith('file:///cache/resultados.png', {
      mimeType: 'image/png',
      UTI: 'public.png',
      dialogTitle: 'Resultados Zooloo',
    });
  });

  it('compartilhar avisa quando não gera a imagem, não há compartilhamento ou ele falha', async () => {
    const { findByText, getByText } = render(<ResultadosScreen />);
    await findByText(' 2º 4300  25 VACA');

    capture.mockRejectedValueOnce(new Error('view sem tamanho'));
    await act(async () => {
      fireEvent.press(getByText('Compartilhar'));
    });
    expect(Alert.alert).toHaveBeenLastCalledWith('Erro', 'Não foi possível gerar a imagem dos resultados.');

    disponivel.mockResolvedValueOnce(false);
    await act(async () => {
      fireEvent.press(getByText('Compartilhar'));
    });
    expect(Alert.alert).toHaveBeenLastCalledWith('Erro', 'Compartilhamento não disponível neste aparelho.');

    compartilhar.mockRejectedValueOnce(new Error('cancelado'));
    await act(async () => {
      fireEvent.press(getByText('Compartilhar'));
    });
    expect(Alert.alert).toHaveBeenLastCalledWith('Erro', 'Não foi possível compartilhar os resultados.');
  });
});
