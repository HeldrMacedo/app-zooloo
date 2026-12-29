import { AppVersaoProvider } from '@/context/AppVersaoContext';
import { AuthProvider, useAuth } from '@/context/AuthContext'; // Importar AuthProvider e useAuth
import { CarrinhoProvider } from '@/context/CarrinhoContext';
import { useOpcoesCabecalho } from '@/components/ui/cabecalho';
import { useSystemBars } from '@/hooks/use-system-bars';
import { aplicarPreferenciaTema, carregarPreferenciaTema } from '@/services/preferenciaTema';
import { identificarTerminal, iniciarRelatorios } from '@/services/relatorioFalhas';
import { SplashScreen, Stack, router, useSegments } from 'expo-router';
import { ReactNode, useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import 'react-native-reanimated';

// Previne que o splash screen desapareça automaticamente
SplashScreen.preventAutoHideAsync();

/** Tema escolhido em Ajustes. Falha não bloqueia a abertura: fica o do aparelho. */
const temaAplicado = carregarPreferenciaTema().then(aplicarPreferenciaTema).catch(() => {});
const esconderSplash = () => temaAplicado.then(() => SplashScreen.hideAsync());

iniciarRelatorios();

/** Rotas acessíveis sem autenticação (login + serial do terminal). */
const PUBLIC_ROUTES = new Set(['login', 'terminal']);

/** Abertas logado ou não: sem redirecionamento. */
const ROTAS_LIVRES = new Set(['atualizar']);

export default function RootLayout() {
  // SafeAreaProvider no root garante insets corretos em todas as telas.
  return (
    <SafeAreaProvider>
      <AppVersaoProvider>
        <AuthProvider>
          <CarrinhoDaSessao>
            <RootLayoutNav />
          </CarrinhoDaSessao>
        </AuthProvider>
      </AppVersaoProvider>
    </SafeAreaProvider>
  );
}

function CarrinhoDaSessao({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  return <CarrinhoProvider sessao={user?.id ?? null}>{children}</CarrinhoProvider>;
}

function RootLayoutNav() {
  const { isAuthenticated, isLoading, terminal } = useAuth();
  const segments = useSegments();
  const opcoesCabecalho = useOpcoesCabecalho();

  // Vale também para telas sem `Screen`.
  useSystemBars();

  const terminalId = terminal?.terminal_id ?? null;
  useEffect(() => identificarTerminal(terminalId), [terminalId]);

  useEffect(() => {
    if (isLoading) return;

    const root = segments[0] as string | undefined;

    if (root != null && ROTAS_LIVRES.has(root)) {
      esconderSplash();
      return;
    }

    const onPublicRoute = root != null && PUBLIC_ROUTES.has(root);

    if (isAuthenticated) {
      // Já autenticado: se estiver em rota pública de auth, vai para home.
      if (onPublicRoute) {
        router.replace('/(tabs)');
      }
    } else if (!onPublicRoute) {
      // Não autenticado: não force /login se já estiver em rota pública (ex.: /terminal).
      router.replace('/login');
    }

    // Esconder o splash só depois de decidir a rota evita o flash da tela errada.
    esconderSplash();
  }, [isLoading, isAuthenticated, segments]);

  // Não renderizar nada até que o estado de carregamento inicial seja resolvido
  // e a navegação inicial ocorra. O SplashScreen cobre a tela.
  if (isLoading) {
    return null;
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      {/* Sessão encerrada tira estas rotas do histórico: nada do operador anterior volta nelas. */}
      <Stack.Protected guard={isAuthenticated}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="aposta" />
        <Stack.Screen name="bilhete" />
        <Stack.Screen name="coleta" />
        <Stack.Screen name="relatorios" />
        <Stack.Screen name="conta" />
      </Stack.Protected>
      <Stack.Protected guard={!isAuthenticated}>
        <Stack.Screen name="login" />
        <Stack.Screen name="terminal" />
      </Stack.Protected>
      <Stack.Screen name="atualizar" options={{ ...opcoesCabecalho, headerShown: true, title: 'Atualizar app' }} />
    </Stack>
  );
}
