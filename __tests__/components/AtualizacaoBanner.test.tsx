// @ts-nocheck
import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { router } from 'expo-router';
import { AtualizacaoBanner } from '@/components/AtualizacaoBanner';
import { useAppVersao } from '@/context/AppVersaoContext';

jest.mock('@/context/AppVersaoContext', () => ({ useAppVersao: jest.fn() }));
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

describe('AtualizacaoBanner', () => {
  it('não aparece com a versão em dia', () => {
    useAppVersao.mockReturnValue({ situacao: 'ok' });
    expect(render(<AtualizacaoBanner />).queryByTestId('banner-atualizacao')).toBeNull();
  });

  it('avisa versão disponível e abre a tela de atualização', () => {
    useAppVersao.mockReturnValue({ situacao: 'disponivel' });
    const { getByTestId, getByText } = render(<AtualizacaoBanner />);
    getByText('Nova versão disponível. Toque para atualizar.');
    fireEvent.press(getByTestId('banner-atualizacao'));
    expect(router.push).toHaveBeenCalledWith('/atualizar');
  });

  it('avisa atualização obrigatória', () => {
    useAppVersao.mockReturnValue({ situacao: 'obrigatoria' });
    render(<AtualizacaoBanner />).getByText('Atualização obrigatória. Toque para atualizar e voltar a vender.');
  });
});
