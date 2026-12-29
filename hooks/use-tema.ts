import { StyleSheet } from 'react-native';
import { coresClaras, coresEscuras, type Cores } from '@/assets/styles/cores';
import { useColorScheme } from '@/hooks/use-color-scheme';

type Tema = { cores: Cores; escuro: boolean };

const CLARO: Tema = { cores: coresClaras, escuro: false };
const ESCURO: Tema = { cores: coresEscuras, escuro: true };

/** Tema ativo: a escolha de Ajustes ou, no Automático, o tema do aparelho. */
export function useTema(): Tema {
  return useColorScheme() === 'dark' ? ESCURO : CLARO;
}

/**
 * Estilos que seguem o tema. No módulo: `const useStyles = criarEstilos((cores) => ({ … }))`; no componente:
 * `const styles = useStyles()`. A fábrica roda no máximo uma vez por tema.
 */
export function criarEstilos<T extends StyleSheet.NamedStyles<T>>(fabrica: (cores: Cores) => T): () => T {
  const prontos = new Map<Tema, T>();
  return function useEstilos() {
    const tema = useTema();
    let estilos = prontos.get(tema);
    if (!estilos) {
      estilos = StyleSheet.create(fabrica(tema.cores));
      prontos.set(tema, estilos);
    }
    return estilos;
  };
}
