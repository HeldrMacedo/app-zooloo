import { colors } from '@/assets/styles/colors';
import { Stack } from 'expo-router';

export default function RelatoriosLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.brand.system },
        headerTintColor: colors.white,
        headerTitleStyle: { fontWeight: 'bold' },
        headerBackTitle: 'Voltar',
      }}
    >
      <Stack.Screen name="caixa" options={{ title: 'Caixa' }} />
      <Stack.Screen name="movimento" options={{ title: 'Movimento' }} />
      <Stack.Screen name="comissao" options={{ title: 'Comissão' }} />
      <Stack.Screen name="fechamento" options={{ title: 'Fechamento do dia' }} />
      <Stack.Screen name="resultados" options={{ title: 'Resultados' }} />
    </Stack>
  );
}
