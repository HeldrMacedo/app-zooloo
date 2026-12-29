import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native';
import * as NavigationBar from 'expo-navigation-bar';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import React, { createRef } from 'react';
import { Keyboard, Platform, StyleSheet, Text, TextInput } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { coresClaras, coresEscuras } from '@/assets/styles/cores';
import { Botao } from '@/components/ui/botao';
import { useOpcoesCabecalho } from '@/components/ui/cabecalho';
import { Campo } from '@/components/ui/campo';
import { Casas } from '@/components/ui/casas';
import { ErroComRepetir } from '@/components/ui/erro-com-repetir';
import { Icone } from '@/components/ui/icone';
import { Logotipo, Simbolo } from '@/components/ui/logotipo';
import { Opcao } from '@/components/ui/opcao';
import { Screen, type ScreenSafePreset } from '@/components/ui/screen';
import { TabBarBackground } from '@/components/ui/tab-bar-background';
import { useColorScheme } from '@/hooks/use-color-scheme';

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: jest.fn() }));
jest.mock('@/hooks/use-color-scheme', () => ({ useColorScheme: jest.fn() }));
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));

const TEMAS = [
  ['light', coresClaras, 'dark'],
  ['dark', coresEscuras, 'light'],
] as const;
const tema = (esquema: 'light' | 'dark') => (useColorScheme as jest.Mock).mockReturnValue(esquema);

const insets = (bottom: number) =>
  (useSafeAreaInsets as jest.Mock).mockReturnValue({ top: 30, bottom, left: 0, right: 0 });
const estilo = (no: { props: { style?: any } }) => StyleSheet.flatten(no.props.style) as Record<string, unknown>;

beforeEach(() => {
  jest.replaceProperty(Platform, 'OS', 'android');
  insets(20);
  tema('light');
});

afterEach(() => jest.restoreAllMocks());

describe('Screen', () => {
  const faixas = (safe?: ScreenSafePreset, extra = {}) => {
    const { toJSON } = render(
      <Screen safe={safe} {...extra}>
        <Text>Corpo</Text>
      </Screen>,
    );
    const filhos = (toJSON() as any).children as any[];
    return filhos.map(estilo).filter((e) => e?.height !== undefined);
  };

  it.each([
    [undefined, [30, 20]],
    ['withHeader', [20]],
    ['withTabBar', [30]],
    ['none', []],
  ] as [ScreenSafePreset | undefined, number[]][])('preset %s pinta as faixas esperadas', (safe, alturas) => {
    expect(faixas(safe).map((e) => e.height)).toEqual(alturas);
  });

  it.each(TEMAS)('tema %s: faixas na cor do fundo e ícones do sistema legíveis', (esquema, cores, icones) => {
    tema(esquema);
    expect(faixas().map((e) => e.backgroundColor)).toEqual([cores.fundo, cores.fundo]);
    expect(screen.UNSAFE_getByType(StatusBar).props.style).toBe(icones);
    expect(SystemUI.setBackgroundColorAsync).toHaveBeenLastCalledWith(cores.fundo);
    expect(NavigationBar.setButtonStyleAsync).toHaveBeenLastCalledWith(icones);
  });

  it('a tela troca só a faixa de cima: os botões do Android seguem a de baixo', () => {
    const cores = faixas('default', { systemBarColor: coresClaras.marcaTopo, systemBarStyle: 'light' });
    expect(cores.map((e) => e.backgroundColor)).toEqual([coresClaras.marcaTopo, coresClaras.fundo]);
    expect(screen.UNSAFE_getByType(StatusBar).props.style).toBe('light');
    expect(NavigationBar.setButtonStyleAsync).toHaveBeenLastCalledWith('dark');
  });

  it('com o teclado aberto o conteúdo encolhe: edge-to-edge anula o adjustResize', () => {
    const ouvintes: Record<string, (e: any) => void> = {};
    jest.spyOn(Keyboard, 'addListener').mockImplementation((evento, ouvinte) => {
      ouvintes[evento] = ouvinte;
      return { remove: () => delete ouvintes[evento] } as any;
    });
    const { toJSON, unmount } = render(<Screen safe="withHeader">{null}</Screen>);
    const faixa = () => estilo((toJSON() as any).children.at(-1)).height;
    expect(faixa()).toBe(20);
    act(() => ouvintes.keyboardDidShow({ endCoordinates: { height: 300 } }));
    expect(faixa()).toBe(320);
    act(() => ouvintes.keyboardDidHide({}));
    expect(faixa()).toBe(20);
    unmount();
    expect(ouvintes).toEqual({});
  });
});

describe('TabBarBackground', () => {
  it.each(TEMAS)('tema %s: a cor das abas vai até o fim da tela', (esquema, cores) => {
    tema(esquema);
    const { toJSON } = render(<TabBarBackground />);
    expect(estilo(toJSON() as any)).toMatchObject({ flex: 1, backgroundColor: cores.superficie });
  });
});

describe('Botao', () => {
  it('dispara ao toque', () => {
    const onPress = jest.fn();
    render(<Botao titulo="Entrar" onPress={onPress} />);
    fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('desativado não dispara e avisa o leitor de tela', () => {
    const onPress = jest.fn();
    render(<Botao titulo="Entrar" onPress={onPress} disabled testID="b" />);
    fireEvent.press(screen.getByTestId('b'));
    expect(onPress).not.toHaveBeenCalled();
    expect(screen.getByTestId('b')).toBeDisabled();
    expect(screen.getByTestId('b')).not.toBeBusy();
  });

  it('carregando não dispara, informa busy e troca o texto', () => {
    const onPress = jest.fn();
    render(<Botao titulo="Entrar" onPress={onPress} carregando textoCarregando="Entrando..." testID="b" />);
    fireEvent.press(screen.getByTestId('b'));
    expect(onPress).not.toHaveBeenCalled();
    expect(screen.getByTestId('b')).toBeBusy();
    expect(screen.getByText('Entrando...')).toBeTruthy();
    expect(screen.queryByText('Entrar')).toBeNull();
  });

  it('carregando sem texto próprio mantém o título', () => {
    render(<Botao titulo="Entrar" onPress={jest.fn()} carregando />);
    expect(screen.getByText('Entrar')).toBeTruthy();
  });

  it.each([
    [undefined, 'botao', 'botaoTexto'],
    ['suave', 'abaAtiva', 'abaAtivaTexto'],
    ['perigo', 'erro', 'erroTexto'],
  ] as const)('variante %s', (variante, fundo, texto) => {
    render(<Botao titulo="Ok" onPress={jest.fn()} variante={variante} testID="b" />);
    expect(estilo(screen.getByTestId('b'))).toMatchObject({ backgroundColor: coresClaras[fundo], minHeight: 54 });
    expect(estilo(screen.getByText('Ok')).color).toBe(coresClaras[texto]);
  });

  it('contorno não tem fundo e mostra o ícone', () => {
    render(<Botao titulo="Voltar" onPress={jest.fn()} variante="contorno" icone={<Icone nome="voltar" />} testID="b" />);
    expect(estilo(screen.getByTestId('b'))).toMatchObject({ backgroundColor: 'transparent', borderColor: coresClaras.texto });
    expect(screen.getByTestId('icone-voltar', { includeHiddenElements: true })).toBeTruthy();
  });
});

describe('Campo', () => {
  it('liga rótulo e erro ao campo e repassa ref e propriedades', () => {
    const ref = createRef<TextInput>();
    const onChangeText = jest.fn();
    render(<Campo ref={ref} rotulo="Login" erro="Informe o login" onChangeText={onChangeText} testID="login-input" />);
    const campo = screen.getByLabelText('Login');
    expect(campo.props.testID).toBe('login-input');
    expect(campo.props.accessibilityHint).toBe('Informe o login');
    expect(estilo(campo)).toMatchObject({ minHeight: 54, borderColor: coresClaras.erro });
    expect(screen.getByRole('alert')).toHaveTextContent('Informe o login');
    fireEvent.changeText(campo, 'ana');
    expect(onChangeText).toHaveBeenCalledWith('ana');
    expect(ref.current).not.toBeNull();
  });

  it('sem erro usa a borda de campo; a ação fica ao lado do rótulo', () => {
    render(<Campo rotulo="Senha" acao={<Text>Mostrar</Text>} style={{ textAlign: 'right' }} />);
    expect(estilo(screen.getByLabelText('Senha'))).toMatchObject({ borderColor: coresClaras.bordaCampo, textAlign: 'right' });
    expect(screen.getByText('Mostrar')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('Opcao', () => {
  it.each(TEMAS)('no tema %s a escolhida se distingue pela cor e pelo estado', (esquema, cores) => {
    tema(esquema);
    const onPress = jest.fn();
    render(
      <>
        <Opcao testID="a" titulo="Hoje" selecionada onPress={onPress} />
        <Opcao testID="b" titulo="7 dias" selecionada={false} esticada onPress={onPress} />
      </>,
    );
    expect(estilo(screen.getByTestId('a'))).toMatchObject({ backgroundColor: cores.botao, minHeight: 44 });
    expect(estilo(screen.getByTestId('b'))).toMatchObject({ backgroundColor: cores.superficie, flexGrow: 1 });
    expect(screen.getByTestId('a')).toBeSelected();
    expect(screen.getByTestId('b')).not.toBeSelected();
    fireEvent.press(screen.getByText('7 dias'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe('ErroComRepetir', () => {
  it('mostra a mensagem e repete; sem ação, não oferece o botão', () => {
    const onRepetir = jest.fn();
    const { rerender } = render(<ErroComRepetir mensagem="Falha de rede" onRepetir={onRepetir} />);
    fireEvent.press(screen.getByText('Tentar novamente'));
    expect(onRepetir).toHaveBeenCalledTimes(1);
    rerender(<ErroComRepetir mensagem="Bilhete inválido." />);
    expect(screen.getByText('Bilhete inválido.')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });
});

describe('Casas', () => {
  const casa = (valor: string) => estilo(screen.getByTestId(`casa-${valor}`, { includeHiddenElements: true }));

  it.each([
    [undefined, coresClaras.botao],
    [true, coresClaras.casa],
  ])('quatro casas: só a última em destaque, e o rótulo é lido (sobreEscuro %s)', (sobreEscuro, fundo) => {
    render(<Casas valores={['2', '8', '1', '7']} rotulo="28 de dezembro" sobreEscuro={sobreEscuro} />);
    expect(['2', '8', '1'].map((v) => casa(v).backgroundColor)).toEqual([fundo, fundo, fundo]);
    expect(casa('7')).toMatchObject({ backgroundColor: coresClaras.destaque, width: 50, height: 50 });
    expect(screen.getByLabelText('28 de dezembro')).toBeTruthy();
  });

  it.each([
    [undefined, coresClaras.texto],
    [true, coresClaras.branco],
  ])('as primeiras ficam só com contorno (sobreEscuro %s)', (sobreEscuro, cor) => {
    render(<Casas valores={['4', '8', '2', '7']} contorno={2} tamanho={40} rotulo="Dezena 27" sobreEscuro={sobreEscuro} />);
    expect(casa('4')).toMatchObject({ backgroundColor: 'transparent', borderColor: cor, width: 40 });
    expect(casa('8').backgroundColor).toBe('transparent');
    expect(casa('2').backgroundColor).not.toBe('transparent');
    expect(casa('7').backgroundColor).toBe(coresClaras.destaque);
  });
});

describe('Icone, Logotipo e Simbolo', () => {
  const caminhos = () => screen.UNSAFE_getAllByType(Path).map((p) => p.props.fill);

  it('ícone segue o tema, aceita cor e tamanho e fica fora do leitor de tela', () => {
    tema('dark');
    const { rerender } = render(<Icone nome="inicio" />);
    expect(caminhos()).toEqual([coresEscuras.texto]);
    expect(screen.queryByTestId('icone-inicio')).toBeNull();
    rerender(<Icone nome="inicio" cor={coresEscuras.link} tamanho={34} />);
    expect(caminhos()).toEqual([coresEscuras.link]);
    expect(screen.UNSAFE_getByType(Svg).props).toMatchObject({ width: 34, height: 34 });
  });

  it.each([
    ['light', undefined, coresClaras.texto],
    ['light', true, coresClaras.branco],
    ['dark', undefined, coresEscuras.branco],
  ] as const)('marca no tema %s (sobreEscuro %s)', (esquema, sobreEscuro, cor) => {
    tema(esquema);
    const { unmount } = render(<Logotipo largura={314} sobreEscuro={sobreEscuro} />);
    expect(new Set(caminhos())).toEqual(new Set([cor, coresClaras.destaque]));
    expect(screen.getByLabelText('Zooloo')).toBeTruthy();
    expect(screen.UNSAFE_getByType(Svg).props).toMatchObject({ width: 314, height: 75 });
    unmount();
    render(<Simbolo tamanho={128} sobreEscuro={sobreEscuro} />);
    expect(caminhos()).toEqual([cor, coresClaras.destaque]);
  });

  it('símbolo pequeno é o Z cheio: os furos somem abaixo de 32 px', () => {
    render(<Simbolo tamanho={24} />);
    expect(caminhos()).toEqual([coresClaras.texto]);
  });
});

describe('useOpcoesCabecalho', () => {
  it.each(TEMAS)('tema %s', (esquema, cores) => {
    tema(esquema);
    expect(renderHook(() => useOpcoesCabecalho()).result.current).toMatchObject({
      headerStyle: { backgroundColor: cores.fundo },
      headerTintColor: cores.texto,
      headerTitleStyle: { fontFamily: 'Lexend_600SemiBold' },
      headerShadowVisible: false,
    });
  });
});
