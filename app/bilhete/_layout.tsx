import { useOpcoesCabecalho } from '@/components/ui/cabecalho';
import { Stack } from 'expo-router';

export default function BilheteLayout() {
  const opcoes = useOpcoesCabecalho();
  return (
    <Stack screenOptions={opcoes}>
      <Stack.Screen name="[id]" options={{ title: 'Bilhete', headerBackTitle: 'Voltar' }} />
      <Stack.Screen name="ler" options={{ title: 'Ler bilhete', headerBackTitle: 'Voltar' }} />
      <Stack.Screen name="pagar/[id]" options={{ title: 'Pagar prêmio', headerBackTitle: 'Voltar' }} />
    </Stack>
  );
}
