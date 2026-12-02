import {
  InfoVersao,
  SituacaoVersao,
  consultarVersao,
  situacao as calcularSituacao,
  versionCodeInstalado,
} from '@/services/appVersao';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

export const INTERVALO_VERIFICACAO_MS = 30 * 60 * 1000;

interface AppVersaoValor {
  info: InfoVersao | null;
  instalada: number | null;
  situacao: SituacaoVersao;
  /** `forcar` ignora o intervalo mínimo (botão "Verificar de novo"). */
  verificar: (forcar?: boolean) => Promise<void>;
}

const AppVersaoContext = createContext<AppVersaoValor | null>(null);

/** Checa a versão ao abrir o app e ao voltar ao foreground (no máximo a cada 30 min). */
export function AppVersaoProvider({ children }: { children: ReactNode }) {
  const [info, setInfo] = useState<InfoVersao | null>(null);
  const ultimaVerificacao = useRef(0);

  const verificar = useCallback(async (forcar = false) => {
    if (!forcar && Date.now() - ultimaVerificacao.current < INTERVALO_VERIFICACAO_MS) return;
    ultimaVerificacao.current = Date.now();
    try {
      setInfo(await consultarVersao());
    } catch {
      // Sem rede: mantém o último resultado e tenta de novo no próximo foreground.
      ultimaVerificacao.current = 0;
    }
  }, []);

  useEffect(() => {
    verificar(true);
    const sub = AppState.addEventListener('change', (estado) => {
      if (estado === 'active') verificar();
    });
    return () => sub.remove();
  }, [verificar]);

  const instalada = versionCodeInstalado();
  const valor = useMemo(
    () => ({ info, instalada, situacao: calcularSituacao(instalada, info), verificar }),
    [info, instalada, verificar],
  );

  return <AppVersaoContext.Provider value={valor}>{children}</AppVersaoContext.Provider>;
}

export function useAppVersao(): AppVersaoValor {
  const valor = useContext(AppVersaoContext);
  if (!valor) throw new Error('useAppVersao precisa estar dentro de AppVersaoProvider');
  return valor;
}
