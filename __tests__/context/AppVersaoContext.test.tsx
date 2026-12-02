// @ts-nocheck
import React from 'react';
import { AppState, Text } from 'react-native';
import { act, render, waitFor } from '@testing-library/react-native';
import { AppVersaoProvider, INTERVALO_VERIFICACAO_MS, useAppVersao } from '@/context/AppVersaoContext';
import { consultarVersao } from '@/services/appVersao';

jest.mock('@/services/appVersao', () => ({
  ...jest.requireActual('@/services/appVersao'),
  consultarVersao: jest.fn(),
  versionCodeInstalado: () => 5,
}));

let mudarEstado;
function Mostra() {
  const { situacao } = useAppVersao();
  return <Text testID="situacao">{situacao}</Text>;
}
const montar = () => render(<AppVersaoProvider><Mostra /></AppVersaoProvider>);

describe('AppVersaoProvider', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_, fn) => {
      mudarEstado = fn;
      return { remove: jest.fn() };
    });
  });

  afterEach(() => jest.restoreAllMocks());

  it('checa ao montar e expõe a situação', async () => {
    consultarVersao.mockResolvedValue({ versao_minima: 6, versao_atual: 6, url_apk: 'u' });
    const { getByTestId } = montar();
    await waitFor(() => expect(getByTestId('situacao').props.children).toBe('obrigatoria'));
  });

  it('sem rede fica ok e não quebra', async () => {
    consultarVersao.mockRejectedValue(new Error('offline'));
    const { getByTestId } = montar();
    await waitFor(() => expect(consultarVersao).toHaveBeenCalledTimes(1));
    expect(getByTestId('situacao').props.children).toBe('ok');
  });

  it('volta ao foreground checa no máximo uma vez a cada 30 min', async () => {
    const agora = jest.spyOn(Date, 'now').mockReturnValue(1_000_000);
    consultarVersao.mockResolvedValue({ versao_minima: null, versao_atual: null, url_apk: null });
    montar();
    await waitFor(() => expect(consultarVersao).toHaveBeenCalledTimes(1));

    await act(async () => mudarEstado('active'));
    expect(consultarVersao).toHaveBeenCalledTimes(1);

    agora.mockReturnValue(1_000_000 + INTERVALO_VERIFICACAO_MS);
    await act(async () => mudarEstado('active'));
    expect(consultarVersao).toHaveBeenCalledTimes(2);
  });

  it('falha de rede libera nova tentativa no próximo foreground', async () => {
    consultarVersao.mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({ versao_minima: 6, versao_atual: 6, url_apk: 'u' });
    const { getByTestId } = montar();
    await waitFor(() => expect(consultarVersao).toHaveBeenCalledTimes(1));
    await act(async () => mudarEstado('active'));
    await waitFor(() => expect(getByTestId('situacao').props.children).toBe('obrigatoria'));
  });
});
