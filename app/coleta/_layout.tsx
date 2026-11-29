import { colors } from '@/assets/styles/colors';
import { useAuth } from '@/context/AuthContext';
import { Redirect, Stack } from 'expo-router';

export default function ColetaLayout() {
  const { coletor, isLoading } = useAuth();

  // Só o coletor entra (menu escondido não basta: deep link e router.push chegam aqui).
  // O backend recusa os demais de qualquer forma; aqui é para não abrir um formulário inútil.
  if (isLoading) return null;
  if (!coletor) return <Redirect href="/(tabs)" />;

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.brand.system },
        headerTintColor: colors.white,
        headerTitleStyle: { fontWeight: 'bold' },
        headerBackTitle: 'Voltar',
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Saldos dos pontos' }} />
      <Stack.Screen name="lancamento" options={{ title: 'Lançamento' }} />
      <Stack.Screen name="lote" options={{ title: 'Lançamento em lote' }} />
      <Stack.Screen name="lancamentos" options={{ title: 'Lançamentos do dia' }} />
    </Stack>
  );
}
