import { useOpcoesCabecalho } from '@/components/ui/cabecalho';
import { Stack } from 'expo-router';

export default function ContaLayout() {
  const opcoes = useOpcoesCabecalho();
  return (
    <Stack screenOptions={{ ...opcoes, headerBackTitle: 'Voltar' }}>
      <Stack.Screen name="perfil" options={{ title: 'Meu perfil' }} />
      <Stack.Screen name="senha" options={{ title: 'Trocar senha' }} />
      <Stack.Screen name="diagnostico" options={{ title: 'Diagnóstico' }} />
    </Stack>
  );
}
