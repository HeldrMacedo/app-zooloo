import { colors } from '@/assets/styles/colors';
import { Stack } from 'expo-router';

export default function BilheteLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.brand.system },
        headerTintColor: colors.white,
        headerTitleStyle: { fontWeight: 'bold' },
      }}
    >
      <Stack.Screen name="[id]" options={{ title: 'Bilhete', headerBackTitle: 'Voltar' }} />
      <Stack.Screen name="ler" options={{ title: 'Ler bilhete', headerBackTitle: 'Voltar' }} />
      <Stack.Screen name="pagar/[id]" options={{ title: 'Pagar prêmio', headerBackTitle: 'Voltar' }} />
    </Stack>
  );
}
