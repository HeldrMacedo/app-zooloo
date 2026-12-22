// @ts-nocheck
import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { router } from 'expo-router';
import PerfilScreen from '../../app/conta/perfil';
import { ContaService } from '@/services/contaService';
import { useAuth } from '@/context/AuthContext';

jest.mock('@/services/contaService', () => ({ ContaService: { perfil: jest.fn() } }));
jest.mock('@/context/AuthContext', () => ({ useAuth: jest.fn() }));
jest.mock('@expo/vector-icons', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return { Ionicons: (props) => React.createElement(Text, null, props.name) };
});

const perfil = {
  vendedor_id: 7,
  nome: 'Maria',
  area_id: 1,
  area_descricao: 'Centro',
  coletor_id: 2,
  comissao: 12.5,
  limite_venda: 1500,
  tipo_limite: 'D',
  exibe_comissao: 'S',
  exibe_premiacao: 'S',
  pode_cancelar: 'S',
  pode_cancelar_tempo: '10',
  pode_cancelar_qtde: 3,
  pode_pagar: 'N',
  pode_pagar_outro: 'N',
  pode_reimprimir: 'S',
  pode_reimprimir_qtde: 2,
  pode_reimprimir_tempo: '5',
  treinamento: 'N',
};

describe('PerfilScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAuth.mockReturnValue({ user: { login: 'maria' }, terminal: { terminal_id: 1, serial: 'POS-01' } });
  });

  it('mostra usuário, terminal e dados do vendedor', async () => {
    ContaService.perfil.mockResolvedValueOnce(perfil);
    const { findByText, getByText } = render(<PerfilScreen />);
    expect(await findByText('Maria')).toBeTruthy();
    expect(getByText('maria')).toBeTruthy();
    expect(getByText('POS-01')).toBeTruthy();
    expect(getByText('Centro')).toBeTruthy();
    expect(getByText('12.5%')).toBeTruthy();
    expect(getByText('R$ 1.500,00')).toBeTruthy();
  });

  it('esconde a comissão quando o cadastro não exibe', async () => {
    ContaService.perfil.mockResolvedValueOnce({ ...perfil, exibe_comissao: 'N', comissao: null, limite_venda: 0 });
    const { findByText, queryByText } = render(<PerfilScreen />);
    await findByText('Maria');
    expect(queryByText('Comissão')).toBeNull();
    expect(queryByText('Limite de venda')).toBeNull();
  });

  it('payload antigo (valor junto com exibe_comissao = N) também esconde a comissão', async () => {
    ContaService.perfil.mockResolvedValueOnce({ ...perfil, exibe_comissao: 'N' });
    const { findByText, queryByText } = render(<PerfilScreen />);
    await findByText('Maria');
    expect(queryByText('Comissão')).toBeNull();
    expect(queryByText('12.5%')).toBeNull();
  });

  it('comissão zero autorizada continua visível', async () => {
    ContaService.perfil.mockResolvedValueOnce({ ...perfil, comissao: 0 });
    const { findByText } = render(<PerfilScreen />);
    expect(await findByText('0%')).toBeTruthy();
  });

  it('comissão nula com exibe_comissao = S mostra "—", nunca "null%"', async () => {
    ContaService.perfil.mockResolvedValueOnce({ ...perfil, comissao: null });
    const { findByText, queryByText } = render(<PerfilScreen />);
    await findByText('Comissão');
    expect(queryByText('null%')).toBeNull();
    expect(queryByText('—')).toBeTruthy();
  });

  it('erro mostra a mensagem e tenta de novo', async () => {
    ContaService.perfil
      .mockRejectedValueOnce(new Error('Este usuário não tem cadastro de vendedor ativo.'))
      .mockResolvedValueOnce(perfil);
    const { findByText } = render(<PerfilScreen />);
    fireEvent.press(await findByText('Tentar novamente'));
    expect(await findByText('Maria')).toBeTruthy();
    expect(ContaService.perfil).toHaveBeenCalledTimes(2);
  });

  it('botão leva para a troca de senha', async () => {
    ContaService.perfil.mockResolvedValueOnce(perfil);
    const { findByText } = render(<PerfilScreen />);
    fireEvent.press(await findByText('Trocar senha'));
    expect(router.push).toHaveBeenCalledWith('/conta/senha');
  });
});
