import { colors } from '@/assets/styles/colors';
import { Stack } from 'expo-router';

export default function ContaLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.brand.system },
        headerTintColor: colors.white,
        headerTitleStyle: { fontWeight: 'bold' },
        headerBackTitle: 'Voltar',
      }}
    >
      <Stack.Screen name="perfil" options={{ title: 'Meu perfil' }} />
      <Stack.Screen name="senha" options={{ title: 'Trocar senha' }} />
      <Stack.Screen name="diagnostico" options={{ title: 'Diagnóstico' }} />
    </Stack>
  );
}
