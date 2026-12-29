import { View } from 'react-native';
import { criarEstilos } from '@/hooks/use-tema';

/** Fundo da barra de abas, até o fim da tela (atrás dos botões do Android). */
export function TabBarBackground() {
  const styles = useStyles();
  return <View style={styles.fundo} />;
}

const useStyles = criarEstilos((cores) => ({
  fundo: { flex: 1, backgroundColor: cores.superficie },
}));
