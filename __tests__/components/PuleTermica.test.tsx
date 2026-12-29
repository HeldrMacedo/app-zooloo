import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import * as Sharing from 'expo-sharing';
import React from 'react';
import { Alert, Linking, Platform, Share, StyleSheet } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { coresClaras, coresEscuras } from '@/assets/styles/cores';
import PuleTermica from '@/components/PuleTermica';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { PrinterService } from '@/services/PrinterService';
import * as ImprimirWeb from '@/utils/imprimirWeb';
import { matrizQr } from '@/utils/qrCode';

jest.mock('@/hooks/use-color-scheme', () => ({ useColorScheme: jest.fn(() => 'light') }));
jest.mock('react-native-view-shot', () => ({ captureRef: jest.fn() }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(), shareAsync: jest.fn() }));

jest.mock('@/services/PrinterService', () => ({
  PrinterService: { imprimir: jest.fn(), colunasDoBackend: jest.fn(() => Promise.resolve(32)) },
}));

jest.mock('@expo/vector-icons', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return { Ionicons: (props: { name: string }) => React.createElement(Text, null, props.name) };
});

const data = {
  jb_id: 5,
  bilhete_numero: 12,
  string_autorizacao: 'AB12CD34',
  data_hora: '2026-11-15 10:30:00',
  total_bilhete: 8,
  sorteios: [
    {
      jb_sorteio_id: 1, sorteio_id: 9, sorteio_numero: 2, data_sorteio: '2026-11-17',
      extracao_descricao: 'CM 17:00', modalidade_id: 2, modalidade_apresentacao: 'MILHAR',
      palpites: ['1234'], colocao_inicial: 1, colocao_final: 1, valor_palpites: 4, total_sorteio: 4,
    },
    {
      jb_sorteio_id: 2, sorteio_id: 10, sorteio_numero: 1, data_sorteio: '2026-11-18',
      extracao_descricao: 'PT 10:40', modalidade_id: 2, modalidade_apresentacao: 'MILHAR',
      palpites: ['1234'], colocao_inicial: 1, colocao_final: 1, valor_palpites: 4, total_sorteio: 4,
    },
  ],
} as any;

describe('PuleTermica', () => {
  it('mostra na tela a extração e a data de cada sorteio', () => {
    const { getByText } = render(<PuleTermica data={data} onFechar={jest.fn()} />);
    expect(getByText('000002 CM 17:00 17/11/2026')).toBeTruthy();
    expect(getByText('000001 PT 10:40 18/11/2026')).toBeTruthy();
  });

  it('mostra modalidade_sigla e palpites de combinadas devolvidos pelo backend', () => {
    const combinada = {
      ...data,
      sorteios: [
        {
          jb_sorteio_id: 3,
          sorteio_id: 11,
          sorteio_numero: 5,
          data_sorteio: '2026-11-19',
          extracao_descricao: 'PT 14:00',
          modalidade_id: 1,
          modalidade_apresentacao: 'Milhar e Centena',
          modalidade_sigla: 'MC',
          palpites: ['6688', '8866'],
          colocao_inicial: 1,
          colocao_final: 5,
          valor_palpites: 0.1,
          total_sorteio: 2,
        },
      ],
    } as any;
    const { getByText } = render(<PuleTermica data={combinada} onFechar={jest.fn()} />);
    expect(getByText('MILHAR E CENTENA')).toBeTruthy();
    expect(getByText('MC 1 ao 5')).toBeTruthy();
    expect(getByText(/6688, 8866/)).toBeTruthy();
  });

  it('mostra a cartela de dezenas em linhas e a quantidade de dezenas', () => {
    const cartela = {
      ...data,
      sorteios: [
        {
          jb_sorteio_id: 4, sorteio_id: 12, sorteio_numero: 6, data_sorteio: '2026-12-02',
          extracao_descricao: 'HQUININHA', modalidade_id: 5, modalidade_apresentacao: 'Quininha 13',
          modalidade_sigla: 'QUI',
          palpites: ['01', '05', '09', '13', '22', '31', '40', '44', '51', '60', '66', '71', '80'],
          colocao_inicial: 1, colocao_final: 3, valor_palpites: 2, total_sorteio: 2,
        },
      ],
    } as any;
    const { getByText, queryByText } = render(<PuleTermica data={cartela} onFechar={jest.fn()} />);
    expect(getByText('QUI 13 dezenas')).toBeTruthy();
    expect(getByText('01 05 09 13 22 31 40 44 51 60 66 71 80')).toBeTruthy();
    expect(queryByText('QUI 1 ao 3')).toBeNull();
  });

  it('no tema escuro só o entorno muda: o cupom e o QR ficam iguais', () => {
    const esquema = useColorScheme as jest.Mock;
    const ver = (tema: 'light' | 'dark') => {
      esquema.mockReturnValue(tema);
      const { getByTestId, getByText, toJSON, unmount } = render(<PuleTermica data={data} segundaVia onFechar={jest.fn()} />);
      const achar = (no: any): any =>
        no?.props?.testID === 'comprovante-ticket' ? no : no?.children?.map?.(achar).find(Boolean);
      const cupom = JSON.stringify(achar(toJSON()));
      const estilo = (id: string) => StyleSheet.flatten(getByTestId(id).props.style);
      const partes = {
        cupom,
        papel: estilo('comprovante-ticket').backgroundColor,
        qr: estilo('comprovante-qr').backgroundColor,
        titulo: StyleSheet.flatten(getByText('Comprovante de Aposta').props.style).color,
      };
      unmount();
      return partes;
    };
    const claro = ver('light');
    const escuro = ver('dark');
    esquema.mockReturnValue('light');
    expect(escuro.cupom).toBe(claro.cupom);
    expect(escuro).toMatchObject({ papel: '#FFFDF0', qr: '#FFFFFF', titulo: coresEscuras.texto });
    expect(claro.titulo).toBe(coresClaras.texto);
  });

  it('fechar chama onFechar', () => {
    const onFechar = jest.fn();
    const { getByLabelText } = render(<PuleTermica data={data} onFechar={onFechar} />);
    fireEvent.press(getByLabelText('Fechar comprovante'));
    expect(onFechar).toHaveBeenCalled();
  });
});

describe('PuleTermica — resposta incompleta do backend', () => {
  it('sem sorteios mostra os textos padrão e valor zero, sem inventar aposta', () => {
    const { getByText, getAllByText } = render(
      <PuleTermica data={{ jb_id: 7 } as any} onFechar={jest.fn()} />,
    );
    expect(getByText('APOSTA REGISTRADA')).toBeTruthy();
    expect(getAllByText('R$ 0,00').length).toBe(2);
    expect(getByText('Bilhete: 000007')).toBeTruthy();
    expect(getByText('Operador: OPERADOR')).toBeTruthy();
    expect(getByText('Terminal: POS-MOBILE')).toBeTruthy();
  });

  it('aceita palpites em texto e sorteio sem nome de modalidade', () => {
    const sorteio = { ...data.sorteios[0], palpites: '1234', modalidade_apresentacao: undefined };
    const { getByText } = render(
      <PuleTermica data={{ ...data, sorteios: [sorteio] }} onFechar={jest.fn()} />,
    );
    expect(getByText('APOSTA')).toBeTruthy();
    expect(getByText(/^1234/)).toBeTruthy();
  });
});

describe('PuleTermica — 2ª via', () => {
  beforeEach(() => jest.clearAllMocks());

  it('não mostra a marca de 2ª via na venda original', () => {
    const { queryByText } = render(<PuleTermica data={data} onFechar={jest.fn()} />);
    expect(queryByText('*** 2ª VIA ***')).toBeNull();
  });

  it('mostra a marca na tela e imprime as linhas com a marca', async () => {
    (PrinterService.imprimir as jest.Mock).mockResolvedValue({ ok: true });
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});

    const { getByText } = render(<PuleTermica data={data} segundaVia onFechar={jest.fn()} />);
    expect(getByText('*** 2ª VIA ***')).toBeTruthy();

    await act(async () => {
      fireEvent.press(getByText('Imprimir Comprovante'));
    });

    const linhas = (PrinterService.imprimir as jest.Mock).mock.calls[0][0] as string[];
    expect(linhas[1]).toBe('*** 2ª VIA ***');
  });
});

describe('PuleTermica — textos da banca', () => {
  beforeEach(() => jest.clearAllMocks());
  const pule = {
    nome_banca: 'Banca X',
    dias_reclamacao: 3,
    milhar_brinde: { valor_minimo: '10.00', valor_premio: '450.00' },
  };

  it('mostra nome da banca, prazo e milhar brinde do backend', () => {
    const { getByText } = render(<PuleTermica data={{ ...data, pule }} onFechar={jest.fn()} />);
    expect(getByText('BANCA X - COMPROVANTE')).toBeTruthy();
    expect(getByText('Reclamações: 3 dia(s)')).toBeTruthy();
    expect(getByText(/A PARTIR DE 10,00 .* NO VALOR DE 450,00\./)).toBeTruthy();
  });

  it('sem milhar_brinde não mostra o rodapé do brinde', () => {
    const { getByText, queryByText } = render(
      <PuleTermica data={{ ...data, pule: { ...pule, milhar_brinde: null } }} onFechar={jest.fn()} />,
    );
    expect(queryByText(/BRINDE/)).toBeNull();
    expect(getByText('Reclamações: 3 dia(s)')).toBeTruthy();
  });

  it('sem o bloco pule mostra só COMPROVANTE', () => {
    const { getByText, queryByText } = render(<PuleTermica data={data} onFechar={jest.fn()} />);
    expect(getByText('COMPROVANTE')).toBeTruthy();
    expect(queryByText(/BRINDE|Reclamações|ZOOLOO/)).toBeNull();
  });

  it('imprime na largura da impressora', async () => {
    (PrinterService.imprimir as jest.Mock).mockResolvedValue({ ok: true });
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const { getByText } = render(<PuleTermica data={{ ...data, pule }} onFechar={jest.fn()} />);
    await act(async () => {
      fireEvent.press(getByText('Imprimir Comprovante'));
    });
    const linhas = (PrinterService.imprimir as jest.Mock).mock.calls[0][0] as string[];
    expect(linhas).toContain('-'.repeat(32));
  });
});

describe('PuleTermica — QR Code', () => {
  beforeEach(() => jest.clearAllMocks());

  it('mostra o QR dentro do cupom (vai junto na imagem compartilhada)', () => {
    const { getByTestId } = render(<PuleTermica data={data} onFechar={jest.fn()} />);
    const ticket = getByTestId('comprovante-ticket');
    expect(getByTestId('comprovante-qr')).toBeTruthy();
    expect(ticket.findByProps({ testID: 'comprovante-qr' })).toBeTruthy();
  });

  it('imprime o QR do código de autorização junto com as linhas', async () => {
    (PrinterService.imprimir as jest.Mock).mockResolvedValue({ ok: true });
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const { getByText } = render(<PuleTermica data={data} onFechar={jest.fn()} />);

    await act(async () => {
      fireEvent.press(getByText('Imprimir Comprovante'));
    });

    const opcoes = (PrinterService.imprimir as jest.Mock).mock.calls[0][1];
    expect(opcoes.qr).toEqual(matrizQr('AB12CD34'));
  });

  it('bilhete sem código de autorização não tem QR', async () => {
    (PrinterService.imprimir as jest.Mock).mockResolvedValue({ ok: true });
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const semCodigo = { ...data, string_autorizacao: '' };
    const { getByText, queryByTestId } = render(<PuleTermica data={semCodigo} onFechar={jest.fn()} />);
    expect(queryByTestId('comprovante-qr')).toBeNull();

    await act(async () => {
      fireEvent.press(getByText('Imprimir Comprovante'));
    });
    expect((PrinterService.imprimir as jest.Mock).mock.calls[0][1]).toEqual({ qr: null });
  });
});

describe('PuleTermica — compartilhar comprovante', () => {
  const capture = captureRef as jest.Mock;
  const disponivel = Sharing.isAvailableAsync as jest.Mock;
  const compartilhar = Sharing.shareAsync as jest.Mock;
  let shareTexto: jest.SpyInstance;
  let abrirUrl: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    capture.mockResolvedValue('file:///cache/comprovante.png');
    disponivel.mockResolvedValue(true);
    compartilhar.mockResolvedValue(undefined);
    shareTexto = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' } as any);
    abrirUrl = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  it('WhatsApp compartilha a imagem PNG do comprovante, nunca texto', async () => {
    const { getByText, getByTestId } = render(<PuleTermica data={data} onFechar={jest.fn()} />);
    await act(async () => {
      fireEvent.press(getByText('Compartilhar no WhatsApp'));
    });

    expect(capture).toHaveBeenCalledTimes(1);
    expect(capture.mock.calls[0][1]).toEqual({ format: 'png', quality: 1, result: 'tmpfile' });
    expect(getByTestId('comprovante-ticket')).toBeTruthy();
    expect(compartilhar).toHaveBeenCalledWith('file:///cache/comprovante.png', {
      mimeType: 'image/png',
      UTI: 'public.png',
      dialogTitle: 'Comprovante Zooloo',
    });
    expect(shareTexto).not.toHaveBeenCalled();
    expect(abrirUrl).not.toHaveBeenCalled();
  });

  it('sem compartilhamento no aparelho avisa e não envia texto', async () => {
    disponivel.mockResolvedValue(false);
    const { getByText } = render(<PuleTermica data={data} onFechar={jest.fn()} />);
    await act(async () => {
      fireEvent.press(getByText('Compartilhar no WhatsApp'));
    });
    expect(compartilhar).not.toHaveBeenCalled();
    expect(shareTexto).not.toHaveBeenCalled();
    expect(Alert.alert).toHaveBeenCalledWith('Erro', 'Compartilhamento não disponível neste aparelho.');
  });

  it('falha na folha de compartilhamento avisa', async () => {
    compartilhar.mockRejectedValue(new Error('cancelado pelo sistema'));
    const { getByText } = render(<PuleTermica data={data} onFechar={jest.fn()} />);
    await act(async () => {
      fireEvent.press(getByText('Compartilhar no WhatsApp'));
    });
    expect(Alert.alert).toHaveBeenCalledWith('Erro', 'Não foi possível compartilhar o comprovante.');
  });

  it('durante a impressão o botão fica travado e volta depois da falha', async () => {
    let responder: (r: unknown) => void = () => {};
    (PrinterService.imprimir as jest.Mock).mockReturnValue(new Promise((r) => { responder = r; }));
    const { getByText } = render(<PuleTermica data={data} onFechar={jest.fn()} />);
    await act(async () => {
      fireEvent.press(getByText('Imprimir Comprovante'));
    });
    await act(async () => {
      fireEvent.press(getByText('Imprimindo...'));
    });
    expect(PrinterService.imprimir).toHaveBeenCalledTimes(1);
    await act(async () => responder({ ok: false, motivo: 'falha', mensagem: 'Falhou.' }));
    await act(async () => {
      fireEvent.press(getByText('Imprimir Comprovante'));
    });
    expect(PrinterService.imprimir).toHaveBeenCalledTimes(2);
  });

  it('falha ao gerar a imagem avisa e não envia texto', async () => {
    capture.mockRejectedValue(new Error('view sem tamanho'));
    const { getByText } = render(<PuleTermica data={data} onFechar={jest.fn()} />);
    await act(async () => {
      fireEvent.press(getByText('Compartilhar no WhatsApp'));
    });
    expect(compartilhar).not.toHaveBeenCalled();
    expect(shareTexto).not.toHaveBeenCalled();
    expect(Alert.alert).toHaveBeenCalledWith('Erro', 'Não foi possível gerar a imagem do comprovante.');
  });

  it('impressora desconectada: "Compartilhar" envia a imagem, não texto', async () => {
    (PrinterService.imprimir as jest.Mock).mockResolvedValue({
      ok: false,
      motivo: 'sem-impressora',
      mensagem: 'Nenhuma impressora disponível. Configure uma em Ajustes.',
    });
    const { getByText } = render(<PuleTermica data={data} onFechar={jest.fn()} />);
    await act(async () => {
      fireEvent.press(getByText('Imprimir Comprovante'));
    });
    expect(Alert.alert).toHaveBeenCalledWith(
      'Impressora não conectada',
      'Configure uma impressora em Ajustes ou compartilhe o comprovante.',
      expect.any(Array),
    );
    const botoes = (Alert.alert as jest.Mock).mock.calls[0][2];
    await act(async () => {
      botoes.find((b: any) => b.text === 'Compartilhar').onPress();
    });
    await waitFor(() => expect(compartilhar).toHaveBeenCalled());
    expect(shareTexto).not.toHaveBeenCalled();
  });

  it('falha ao imprimir: "Compartilhar" envia a imagem, não texto', async () => {
    (PrinterService.imprimir as jest.Mock).mockResolvedValue({
      ok: false,
      motivo: 'sem-papel',
      mensagem: 'Impressora sem papel ou com a tampa aberta.',
    });
    const { getByText } = render(<PuleTermica data={data} onFechar={jest.fn()} />);
    await act(async () => {
      fireEvent.press(getByText('Imprimir Comprovante'));
    });
    // A mensagem da impressora (ex.: sem papel na maquineta) chega ao vendedor.
    expect(Alert.alert).toHaveBeenCalledWith(
      'Erro',
      'Impressora sem papel ou com a tampa aberta.',
      expect.any(Array),
    );
    const botoes = (Alert.alert as jest.Mock).mock.calls[0][2];
    await act(async () => {
      botoes.find((b: any) => b.text === 'Compartilhar').onPress();
    });
    await waitFor(() => expect(compartilhar).toHaveBeenCalled());
    expect(shareTexto).not.toHaveBeenCalled();
  });
});

describe('PuleTermica — jogo instantâneo', () => {
  const inst = {
    ...data,
    total_bilhete: 1,
    premio_total: 0,
    sorteios: [
      {
        jb_sorteio_id: 3, sorteio_id: 31, sorteio_numero: 31, data_sorteio: '2026-12-05',
        extracao_descricao: 'Instantânea', modalidade_id: 22, modalidade_apresentacao: 'Milhar Instantânea',
        modalidade_sigla: 'MINST', palpites: ['2545', '6545'], colocao_inicial: 1, colocao_final: 1,
        valor_palpites: 0.5, total_sorteio: 1, instantanea: true,
        numeros_sorteados: [
          { posicao: 1, numero: '8219', grupo: 5, grupo_descricao: 'CACHORRO' },
          { posicao: 2, numero: '4500', grupo: 25, grupo_descricao: 'VACA' },
        ],
      },
    ],
  } as any;

  it('mostra cabeçalho, resultado JI e a frase de não premiado', () => {
    const { getByText } = render(<PuleTermica data={inst} onFechar={jest.fn()} />);
    expect(getByText('000012 Instantâneo')).toBeTruthy();
    expect(getByText('Resultado JI:')).toBeTruthy();
    expect(getByText('1 - 8219 05')).toBeTruthy();
    expect(getByText('2 - 4500 25')).toBeTruthy();
    expect(getByText('Não foi desta vez! Tente a sorte novamente!')).toBeTruthy();
    expect(getByText('Prêmio: R$ 0,00')).toBeTruthy();
  });

  it('premiado mostra "parabéns !" e o prêmio do backend', () => {
    const { getByText } = render(<PuleTermica data={{ ...inst, premio_total: 4000 }} onFechar={jest.fn()} />);
    expect(getByText('parabéns !')).toBeTruthy();
    expect(getByText('Prêmio: R$ 4000,00')).toBeTruthy();
  });

  it('falha de resultado: avisa e consulta uma vez por toque, sem anunciar derrota', async () => {
    let responder: () => void = () => {};
    const onConsultar = jest.fn(() => new Promise<void>((r) => { responder = r; }));
    const falha = { ...inst, sorteios: [{ ...inst.sorteios[0], numeros_sorteados: [] }] };
    const { getByText, getByTestId, queryByText, queryByTestId, rerender } = render(
      <PuleTermica data={falha} onFechar={jest.fn()} onConsultarResultado={onConsultar} />,
    );
    expect(getByText('Falha ao receber o resultado. Consulte o bilhete.')).toBeTruthy();
    expect(queryByText(/Não foi desta vez|parabéns|^Prêmio:/)).toBeNull();
    fireEvent.press(getByTestId('pule-consultar-resultado'));
    fireEvent.press(getByTestId('pule-consultar-resultado'));
    expect(onConsultar).toHaveBeenCalledTimes(1);
    await act(async () => responder());
    fireEvent.press(getByTestId('pule-consultar-resultado'));
    expect(onConsultar).toHaveBeenCalledTimes(2);
    await act(async () => responder());

    rerender(<PuleTermica data={inst} onFechar={jest.fn()} onConsultarResultado={onConsultar} />);
    expect(queryByTestId('pule-consultar-resultado')).toBeNull();
  });

  it('bilhete comum não mostra resultado JI', () => {
    const { queryByText } = render(<PuleTermica data={data} onFechar={jest.fn()} />);
    expect(queryByText('Resultado JI:')).toBeNull();
    expect(queryByText(/^Prêmio:/)).toBeNull();
  });
});

describe('PuleTermica — impressão na web', () => {
  const osOriginal = Platform.OS;
  const g = globalThis as any;
  const { print, alert } = g;

  beforeEach(() => {
    jest.restoreAllMocks();
    Object.defineProperty(Platform, 'OS', { configurable: true, value: 'web' });
    g.alert = jest.fn();
  });
  afterEach(() => {
    Object.defineProperty(Platform, 'OS', { configurable: true, value: osOriginal });
    g.print = print;
    g.alert = alert;
  });

  const imprimir = async () => {
    const { getByText } = render(<PuleTermica data={data} onFechar={jest.fn()} />);
    await act(async () => {
      fireEvent.press(getByText('Imprimir Comprovante'));
    });
  };

  it('sem window.print compartilha o texto', async () => {
    g.print = undefined;
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' } as any);
    await imprimir();
    expect(share.mock.calls[0][0]).toMatchObject({ message: expect.stringContaining('AB12CD34') });
    expect(g.alert).not.toHaveBeenCalled();
  });

  it('com window.print imprime a folha sem compartilhar', async () => {
    g.print = jest.fn();
    const folha = jest.spyOn(ImprimirWeb, 'imprimirElemento').mockImplementation(() => {});
    const share = jest.spyOn(Share, 'share');
    await imprimir();
    expect(folha).toHaveBeenCalledTimes(1);
    expect(share).not.toHaveBeenCalled();
    expect(g.alert).not.toHaveBeenCalled();
  });

  it('fechar a folha de compartilhamento não é falha', async () => {
    g.print = undefined;
    jest.spyOn(Share, 'share').mockRejectedValue(Object.assign(new Error('x'), { name: 'AbortError' }));
    await imprimir();
    expect(g.alert).not.toHaveBeenCalled();
  });

  it('sem window.print nem compartilhamento avisa pelo navegador', async () => {
    g.print = undefined;
    jest.spyOn(Share, 'share').mockRejectedValue(new Error('sem suporte'));
    await imprimir();
    expect(g.alert).toHaveBeenCalledWith('Não foi possível imprimir nem compartilhar o comprovante.');
  });

  it('impressão que lança avisa em vez de falhar calada', async () => {
    // Sem DOM neste ambiente, a montagem da folha lança como um print bloqueado.
    g.print = jest.fn();
    await imprimir();
    expect(g.alert).toHaveBeenCalledWith('Não foi possível imprimir nem compartilhar o comprovante.');
  });
});
