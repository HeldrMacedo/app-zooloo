import { fireEvent, render } from '@testing-library/react-native';
import React from 'react';
import PuleTermica from '@/components/PuleTermica';

jest.mock('@/services/PrinterService', () => ({
  PrinterService: { ensureConnected: jest.fn(), printReceipt: jest.fn() },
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

  it('fechar chama onFechar', () => {
    const onFechar = jest.fn();
    const { getByText } = render(<PuleTermica data={data} onFechar={onFechar} />);
    fireEvent.press(getByText('close'));
    expect(onFechar).toHaveBeenCalled();
  });
});
