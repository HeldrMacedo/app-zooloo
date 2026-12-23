// @ts-nocheck
import { fireEvent, render } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import PalpitesScreen from '../../app/aposta/palpites';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() },
  useLocalSearchParams: jest.fn(() => ({})),
}));

const setParams = (params: Record<string, unknown>) =>
  (useLocalSearchParams as jest.Mock).mockReturnValue(params);

describe('PalpitesScreen', () => {
  beforeEach(() => jest.clearAllMocks());

  it('repassa digitos para a tela de premios', () => {
    // Regressao: digitos nao era repassado e premios gravava 4 fixo no carrinho.
    setParams({
      modalidadeId: '6',
      modalidadeNome: 'GRUPO',
      modalidadeSigla: 'G',
      digitos: '2',
    });

    const { getByPlaceholderText, getByText } = render(<PalpitesScreen />);

    fireEvent.changeText(getByPlaceholderText('00'), '12');
    fireEvent.press(getByText('Próximo'));

    expect(router.push).toHaveBeenCalledWith({
      pathname: '/aposta/premios',
      params: expect.objectContaining({
        modalidadeId: '6',
        modalidadeNome: 'GRUPO',
        modalidadeSigla: 'G',
        digitos: '2',
        palpites: JSON.stringify(['12']),
      }),
    });
  });

  it('valida o palpite conforme os digitos da modalidade, nao 4 fixo', () => {
    setParams({
      modalidadeId: '6',
      modalidadeNome: 'GRUPO',
      modalidadeSigla: 'G',
      digitos: '2',
    });

    const { getByPlaceholderText, getByText, queryByText } = render(<PalpitesScreen />);

    // 2 digitos ja e um palpite completo para GRUPO
    fireEvent.changeText(getByPlaceholderText('00'), '12');
    expect(queryByText('O grupo deve ser de 01 a 25.')).toBeNull();
    fireEvent.press(getByText('Próximo'));
    expect(router.push).toHaveBeenCalled();
  });

  it('normaliza params repetidos na URL sem virar NaN', () => {
    setParams({
      modalidadeId: ['6', '9'],
      modalidadeNome: ['GRUPO'],
      modalidadeSigla: ['G'],
      digitos: ['2', '4'],
    });

    const { getByPlaceholderText } = render(<PalpitesScreen />);

    // digitos=2 vindo do primeiro item do array define o placeholder
    expect(getByPlaceholderText('00')).toBeTruthy();
  });

  it('grupo fora de 01 a 25 mostra erro e nao adiciona', () => {
    setParams({ modalidadeId: '7', modalidadeNome: 'Grupo', modalidadeSigla: 'G', digitos: '2' });

    const { getByTestId, getByText, queryByText } = render(<PalpitesScreen />);

    fireEvent.changeText(getByTestId('palpite-input'), '30');
    expect(getByText('O grupo deve ser de 01 a 25.')).toBeTruthy();
    expect(queryByText('Palpites Atuais:')).toBeNull();
  });

  it('nao aceita o mesmo palpite duas vezes', () => {
    setParams({ modalidadeId: '2', modalidadeNome: 'Milhar', modalidadeSigla: 'M', digitos: '4' });

    const { getByTestId, getByText } = render(<PalpitesScreen />);

    fireEvent.changeText(getByTestId('palpite-input'), '1234');
    fireEvent.changeText(getByTestId('palpite-input'), '1234');
    expect(getByText('Palpite já adicionado.')).toBeTruthy();
  });

  it('duque de grupo formata com x e repassa qtdColocacao', () => {
    setParams({
      modalidadeId: '8',
      modalidadeNome: 'Duque de Grupo',
      modalidadeSigla: 'DG1/5',
      digitos: '5',
      qtdColocacao: '2',
    });

    const { getByTestId, getByText, getByPlaceholderText } = render(<PalpitesScreen />);

    expect(getByPlaceholderText('00x00')).toBeTruthy();
    fireEvent.changeText(getByTestId('palpite-input'), '051');
    expect(getByTestId('palpite-input').props.value).toBe('05x1');

    fireEvent.changeText(getByTestId('palpite-input'), '0512');
    fireEvent.press(getByText('Próximo'));

    expect(router.push).toHaveBeenCalledWith({
      pathname: '/aposta/premios',
      params: expect.objectContaining({
        modalidadeSigla: 'DG1/5',
        qtdColocacao: '2',
        palpites: JSON.stringify(['05x12']),
      }),
    });
  });

  it('terno com grupo repetido mostra erro', () => {
    setParams({
      modalidadeId: '9',
      modalidadeNome: 'Terno de Grupo',
      modalidadeSigla: 'TG1/5',
      digitos: '8',
      qtdColocacao: '3',
    });

    const { getByTestId, getByText } = render(<PalpitesScreen />);

    fireEvent.changeText(getByTestId('palpite-input'), '051205');
    expect(getByText('O palpite não pode ter grupos repetidos.')).toBeTruthy();
  });

  it('invertida so adiciona pelo botao e aceita tamanho variavel', () => {
    setParams({
      modalidadeId: '11',
      modalidadeNome: 'Milhar Invertida',
      modalidadeSigla: 'MI',
      digitos: '10',
    });

    const { getByTestId, getByText, queryByText } = render(<PalpitesScreen />);

    fireEvent.changeText(getByTestId('palpite-input'), '12345');
    expect(queryByText('Palpites Atuais:')).toBeNull();

    fireEvent.press(getByTestId('adicionar-palpite'));
    expect(getByText('12345')).toBeTruthy();

    fireEvent.changeText(getByTestId('palpite-input'), '123');
    fireEvent.press(getByTestId('adicionar-palpite'));
    expect(getByText('O palpite deve ter de 4 a 10 dígitos.')).toBeTruthy();
  });

  it('proximo inclui o palpite digitado e ainda nao adicionado da invertida', () => {
    setParams({
      modalidadeId: '11',
      modalidadeNome: 'Milhar Invertida',
      modalidadeSigla: 'MI',
      digitos: '10',
    });

    const { getByTestId, getByText } = render(<PalpitesScreen />);

    fireEvent.changeText(getByTestId('palpite-input'), '1234');
    fireEvent.press(getByText('Próximo'));

    expect(router.push).toHaveBeenCalledWith(
      expect.objectContaining({
        params: expect.objectContaining({ palpites: JSON.stringify(['1234']) }),
      }),
    );
  });

  it('proximo sem palpite mostra erro', () => {
    setParams({ modalidadeId: '2', modalidadeNome: 'Milhar', modalidadeSigla: 'M', digitos: '4' });

    const { getByText } = render(<PalpitesScreen />);

    fireEvent.press(getByText('Próximo'));
    expect(getByText('Adicione pelo menos um palpite válido.')).toBeTruthy();
    expect(router.push).not.toHaveBeenCalled();
  });

  it('modalidade sem fluxo no app mostra aviso', () => {
    setParams({ modalidadeId: '22', modalidadeNome: 'Bilhetinho', modalidadeSigla: 'BIL', digitos: '4' });

    const { getByText } = render(<PalpitesScreen />);

    expect(getByText('Esta modalidade ainda não está disponível no app.')).toBeTruthy();
  });

  it.each([['M'], ['DG1/5']])('digitos absurdo no link (%s) mostra o aviso em vez de travar (A58)', (sigla) => {
    setParams({ modalidadeId: '2', modalidadeSigla: sigla, digitos: '999999998' });
    const { getByText } = render(<PalpitesScreen />);
    expect(getByText('Esta modalidade ainda não está disponível no app.')).toBeTruthy();
  });

  it('remove palpite ao tocar no chip', () => {
    setParams({ modalidadeId: '2', modalidadeNome: 'Milhar', modalidadeSigla: 'M', digitos: '4' });

    const { getByTestId, getByText, queryByText } = render(<PalpitesScreen />);

    fireEvent.changeText(getByTestId('palpite-input'), '1234');
    fireEvent.press(getByText('1234'));
    expect(queryByText('1234')).toBeNull();
  });

  it('surpresinha adiciona um palpite valido por toque', () => {
    setParams({ modalidadeId: '9', modalidadeNome: 'Duque de Grupo', modalidadeSigla: 'DG1/5', digitos: '5', qtdColocacao: '2' });
    const aleatorio = jest.spyOn(Math, 'random').mockReturnValueOnce(0).mockReturnValueOnce(0.5);

    const { getByTestId, getByText } = render(<PalpitesScreen />);
    fireEvent.press(getByTestId('botao-surpresinha'));
    aleatorio.mockRestore();
    fireEvent.press(getByText('Próximo'));

    expect(router.push).toHaveBeenCalledWith({
      pathname: '/aposta/premios',
      params: expect.objectContaining({ palpites: JSON.stringify(['01x13']) }),
    });
  });

  it('surpresinha avisa quando acabam os palpites possiveis', () => {
    setParams({ modalidadeId: '6', modalidadeNome: 'GRUPO', modalidadeSigla: 'G', digitos: '2' });

    const { getByTestId, getByText } = render(<PalpitesScreen />);
    for (let i = 0; i < 26; i++) fireEvent.press(getByTestId('botao-surpresinha'));

    expect(getByText('Não há mais palpites possíveis nesta modalidade.')).toBeTruthy();
  });

  it('exibe aviso para palpite cotado sem bloquear o avanco', () => {
    setParams({
      modalidadeId: '2',
      modalidadeNome: 'Milhar',
      modalidadeSigla: 'M',
      digitos: '4',
      palpitesCotados: JSON.stringify([{ palpite: '1234', cotacao: 50 }]),
    });

    const { getByTestId, getByText, queryByTestId } = render(<PalpitesScreen />);
    expect(queryByTestId('aviso-palpite-cotado')).toBeNull();

    fireEvent.changeText(getByTestId('palpite-input'), '1234');
    expect(getByTestId('aviso-palpite-cotado')).toBeTruthy();
    expect(getByText(/1234: prêmio pago a 50% do normal/)).toBeTruthy();

    fireEvent.press(getByText('Próximo'));
    expect(router.push).toHaveBeenCalledWith(
      expect.objectContaining({
        params: expect.objectContaining({ palpites: JSON.stringify(['1234']) }),
      }),
    );
  });

  it('invertida avisa cotado da milhar que a trigger gera por permutação', () => {
    setParams({
      modalidadeId: '11',
      modalidadeNome: 'Milhar Invertida',
      modalidadeSigla: 'MI',
      digitos: '10',
      palpitesCotados: JSON.stringify([
        { palpite: '4068', cotacao: 60, componente: 'M' },
        { palpite: '8604', cotacao: 10 },
      ]),
    });

    const { getByTestId, getByText, queryByTestId } = render(<PalpitesScreen />);
    fireEvent.changeText(getByTestId('palpite-input'), '860');
    // Incompleto: ainda não avisa.
    expect(queryByTestId('aviso-palpite-cotado')).toBeNull();

    fireEvent.changeText(getByTestId('palpite-input'), '8604');
    expect(getByText(/8604: milhar 4068 pago a 60% do normal/)).toBeTruthy();
    // Cotado sem componente (cadastrado na própria MI) é ignorado pela trigger.
    expect(queryByTestId('aviso-palpite-cotado')).toBeTruthy();
    expect(getByTestId('aviso-palpite-cotado')).not.toHaveTextContent(/10%/);
  });

  it('milhar e centena avisa cada componente uma vez', () => {
    setParams({
      modalidadeId: '9',
      modalidadeNome: 'Milhar e Centena',
      modalidadeSigla: 'MC',
      digitos: '4',
      palpitesCotados: JSON.stringify([
        { palpite: '8765', cotacao: 50, componente: 'M' },
        { palpite: '765', cotacao: 40, componente: 'C' },
      ]),
    });

    const { getByTestId } = render(<PalpitesScreen />);
    fireEvent.changeText(getByTestId('palpite-input'), '8765');
    fireEvent.changeText(getByTestId('palpite-input'), '8765');
    expect(getByTestId('aviso-palpite-cotado')).toHaveTextContent(
      'Palpite cotado (regra da banca): 8765: prêmio pago a 50% do normal; 8765: centena 765 pago a 40% do normal.',
    );
  });

  describe('cotação 0', () => {
    const milhar = (extra = {}) => ({
      modalidadeId: '2',
      modalidadeNome: 'Milhar',
      modalidadeSigla: 'M',
      digitos: '4',
      palpitesCotados: JSON.stringify([{ palpite: '1234', cotacao: 0, componente: 'M' }]),
      ...extra,
    });

    it('recusa o palpite e não deixa avançar com ele digitado', () => {
      setParams(milhar());
      const { getByTestId, getByText, queryByText, queryByTestId } = render(<PalpitesScreen />);

      fireEvent.changeText(getByTestId('palpite-input'), '1234');
      expect(getByText('Número 1234 indisponível')).toBeTruthy();
      expect(queryByText('Palpites Atuais:')).toBeNull();
      expect(queryByTestId('aviso-palpite-cotado')).toBeNull();

      fireEvent.press(getByText('Próximo'));
      expect(router.push).not.toHaveBeenCalled();
      expect(getByText('Número 1234 indisponível')).toBeTruthy();
    });

    it('surpresinha pula o número indisponível', () => {
      setParams({
        ...milhar(),
        modalidadeNome: 'GRUPO',
        modalidadeSigla: 'G',
        digitos: '2',
        palpitesCotados: JSON.stringify([{ palpite: '01', cotacao: 0, componente: 'G' }]),
      });
      const aleatorio = jest.spyOn(Math, 'random').mockReturnValueOnce(0).mockReturnValueOnce(0.5);
      const { getByTestId, getByText, queryByText } = render(<PalpitesScreen />);

      fireEvent.press(getByTestId('botao-surpresinha'));
      aleatorio.mockRestore();
      expect(getByText('13')).toBeTruthy();
      expect(queryByText('01')).toBeNull();
    });

    it('invertida avisa ao digitar, e Adicionar e Próximo recusam', () => {
      setParams(milhar({ modalidadeNome: 'Milhar Invertida', modalidadeSigla: 'MI', digitos: '10' }));
      const { getByTestId, getByText, queryByText } = render(<PalpitesScreen />);

      fireEvent.changeText(getByTestId('palpite-input'), '432');
      expect(queryByText(/indisponível/)).toBeNull();
      fireEvent.changeText(getByTestId('palpite-input'), '4321');
      expect(getByText('Número 1234 indisponível')).toBeTruthy();

      fireEvent.press(getByTestId('adicionar-palpite'));
      fireEvent.press(getByText('Próximo'));
      expect(queryByText('Palpites Atuais:')).toBeNull();
      expect(router.push).not.toHaveBeenCalled();

      fireEvent.changeText(getByTestId('palpite-input'), '4325');
      expect(queryByText(/indisponível/)).toBeNull();
    });

    it('instantâneo também recusa', () => {
      setParams(
        milhar({
          modalidadeSigla: 'MINST',
          filtroBanca: '5',
          palpitesCotados: JSON.stringify([{ palpite: '1234', cotacao: 0, componente: 'MINST' }]),
        }),
      );
      const { getByTestId, getByText } = render(<PalpitesScreen />);

      fireEvent.changeText(getByTestId('palpite-input'), '1234');
      expect(getByText('Número 1234 indisponível')).toBeTruthy();
      fireEvent.press(getByText('Próximo'));
      expect(router.push).not.toHaveBeenCalled();
    });
  });

  it('JB comum não passa de qtd_max_palpites', () => {
    setParams({ modalidadeId: '2', modalidadeNome: 'Milhar', modalidadeSigla: 'M', digitos: '4', maxPalpites: '1' });
    const { getByTestId, getByText } = render(<PalpitesScreen />);

    fireEvent.changeText(getByTestId('palpite-input'), '1234');
    fireEvent.changeText(getByTestId('palpite-input'), '5678');
    expect(getByText('Esta modalidade aceita no máximo 1 palpite por aposta.')).toBeTruthy();
    fireEvent.press(getByText('Próximo'));
    expect(router.push).not.toHaveBeenCalled();
  });

  it('sem qtd_max_palpites (parâmetro ausente) o app não inventa limite', () => {
    setParams({ modalidadeId: '2', modalidadeNome: 'Milhar', modalidadeSigla: 'M', digitos: '4' });
    const { getByTestId, getByText, queryByText } = render(<PalpitesScreen />);

    const palpites = Array.from({ length: 30 }, (_, n) => String(1000 + n));
    palpites.forEach((p) => fireEvent.changeText(getByTestId('palpite-input'), p));
    expect(queryByText(/aceita no máximo/)).toBeNull();
    fireEvent.press(getByText('Próximo'));
    expect(router.push).toHaveBeenCalledWith(
      expect.objectContaining({ params: expect.objectContaining({ palpites: JSON.stringify(palpites) }) }),
    );
  });

  describe('jogo instantâneo', () => {
    const paramsMilhar = {
      modalidadeId: '22',
      modalidadeNome: 'Milhar Instantânea',
      modalidadeSigla: 'MINST',
      digitos: '4',
      filtroBanca: '5',
      qtdPremios: '5',
      maxPalpites: '2',
    };

    it('aceita os palpites da pule e repassa os params do instantâneo', () => {
      setParams(paramsMilhar);
      const { getByTestId, getByText } = render(<PalpitesScreen />);

      fireEvent.changeText(getByTestId('palpite-input'), '2545');
      fireEvent.changeText(getByTestId('palpite-input'), '6545');
      fireEvent.press(getByText('Próximo'));

      expect(router.push).toHaveBeenCalledWith({
        pathname: '/aposta/premios',
        params: expect.objectContaining({
          modalidadeSigla: 'MINST',
          filtroBanca: '5',
          qtdPremios: '5',
          maxPalpites: '2',
          palpites: JSON.stringify(['2545', '6545']),
        }),
      });
    });

    it('não passa de qtd_max_palpites (digitar, surpresinha e avançar)', () => {
      setParams(paramsMilhar);
      const { getByTestId, getByText, queryByText } = render(<PalpitesScreen />);

      fireEvent.changeText(getByTestId('palpite-input'), '2545');
      fireEvent.changeText(getByTestId('palpite-input'), '6545');
      fireEvent.changeText(getByTestId('palpite-input'), '1111');
      expect(getByText('Esta modalidade aceita no máximo 2 palpites por aposta.')).toBeTruthy();
      expect(queryByText('1111')).toBeNull();

      fireEvent.press(getByTestId('botao-surpresinha'));
      expect(getByText('Esta modalidade aceita no máximo 2 palpites por aposta.')).toBeTruthy();

      // O palpite a mais segue digitado e trava o avanço até ser apagado.
      fireEvent.press(getByText('Próximo'));
      expect(router.push).not.toHaveBeenCalled();
      fireEvent.changeText(getByTestId('palpite-input'), '');
      fireEvent.press(getByText('Próximo'));
      expect(router.push).toHaveBeenCalledWith(
        expect.objectContaining({ params: expect.objectContaining({ palpites: JSON.stringify(['2545', '6545']) }) }),
      );
    });
  });
});
