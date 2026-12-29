import { useOpcoesCabecalho } from '@/components/ui/cabecalho';
import { Stack } from 'expo-router';

export default function RelatoriosLayout() {
  const opcoes = useOpcoesCabecalho();
  return (
    <Stack screenOptions={{ ...opcoes, headerBackTitle: 'Voltar' }}>
      <Stack.Screen name="caixa" options={{ title: 'Caixa' }} />
      <Stack.Screen name="movimento" options={{ title: 'Movimento' }} />
      <Stack.Screen name="comissao" options={{ title: 'Comissão' }} />
      <Stack.Screen name="fechamento" options={{ title: 'Fechamento do dia' }} />
      <Stack.Screen name="resultados" options={{ title: 'Resultados' }} />
    </Stack>
  );
}
