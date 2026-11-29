// @ts-nocheck
import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import SaldosScreen from '../../app/coleta/index';
import { ColetaService } from '@/services/coletaService';
import { router } from 'expo-router';

jest.mock('@/services/coletaService', () => ({ ColetaService: { saldos: jest.fn() } }));
jest.mock('expo-router', () => {
  const React = require('react');
  return {
    router: { push: jest.fn() },
    useFocusEffect: (cb) => React.useEffect(cb, [cb]),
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
  saldo_dia: 20,
  acertado_dia: 5,
  saldo_atual: saldo,
  tipo_sugerido: saldo > 0 ? 'coleta' : saldo < 0 ? 'pagamento' : null,
  ultima_venda: '2026-11-29 17:00:00',
});

const resposta = {
  data: '2026-11-29',
  saldo_desde: null,
  pontos: [ponto(1, 'Maria', 100), ponto(2, 'José', -30), ponto(3, 'Ana', 0)],
  totais: { qtd_pontos: 3, saldo_dia: 60, acertado_dia: 15, saldo_atual: 70, a_coletar: 100, a_pagar: 30 },
};

describe('SaldosScreen (coleta)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    ColetaService.saldos.mockResolvedValue(resposta);
  });

  it('lista os pontos com o saldo e os totais vindos do backend', async () => {
    const { findByText, getByText } = render(<SaldosScreen />);
    await findByText('Maria');
    expect(getByText('Deve R$ 100,00')).toBeTruthy();
    expect(getByText('A receber R$ 30,00')).toBeTruthy();
    expect(getByText('Quitado')).toBeTruthy();
    expect(getByText('3 pontos')).toBeTruthy();
    expect(getByText('A coletar: R$ 100,00')).toBeTruthy();
    expect(getByText('A pagar: R$ 30,00')).toBeTruthy();
  });

  it('mostra desde quando o saldo é somado (início da coleta)', async () => {
    ColetaService.saldos.mockResolvedValue({ ...resposta, saldo_desde: '2026-12-01' });
    const { findByText } = render(<SaldosScreen />);
    expect(await findByText('Saldo desde 01/12/2026')).toBeTruthy();
  });

  it('sem início configurado não mostra a linha', async () => {
    const { findByText, queryByText } = render(<SaldosScreen />);
    await findByText('Maria');
    expect(queryByText(/Saldo desde/)).toBeNull();
  });

  it('filtros Deve / A receber / Todos', async () => {
    const { findByText, queryByText, getByText } = render(<SaldosScreen />);
    await findByText('Maria');

    fireEvent.press(getByText('Deve'));
    expect(queryByText('José')).toBeNull();
    expect(queryByText('Maria')).toBeTruthy();

    fireEvent.press(getByText('A receber'));
    expect(queryByText('Maria')).toBeNull();
    expect(queryByText('José')).toBeTruthy();

    fireEvent.press(getByText('Todos'));
    expect(queryByText('Ana')).toBeTruthy();
  });

  it('tocar num ponto abre o lançamento com o ponto e o tipo sugerido', async () => {
    const { findByText } = render(<SaldosScreen />);
    fireEvent.press(await findByText('José'));
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/coleta/lancamento',
      params: { vendedor_id: '2', nome: 'José', tipo_sugerido: 'pagamento' },
    });
  });

  it('mostra o erro do backend e tenta de novo', async () => {
    ColetaService.saldos.mockRejectedValueOnce(new Error('Acesso restrito ao coletor.'));
    const { findByText, getByText } = render(<SaldosScreen />);
    await findByText('Acesso restrito ao coletor.');
    fireEvent.press(getByText('Tentar novamente'));
    await waitFor(() => expect(getByText('Maria')).toBeTruthy());
  });

  it('carteira vazia avisa', async () => {
    ColetaService.saldos.mockResolvedValueOnce({ ...resposta, pontos: [], totais: { ...resposta.totais, qtd_pontos: 0 } });
    const { findByText } = render(<SaldosScreen />);
    expect(await findByText('Nenhum ponto na sua carteira.')).toBeTruthy();
  });
});
