import {
  acelerar as acelerarPasso,
  avancarFase,
  faseAtual,
  fasesDaCarta,
  inicioRevelacao,
  proximoItem as proximoItemPasso,
  type ModoRevelacao,
  type RoteiroRevelacao,
} from '@/utils/revelacaoInstantanea';
import { useEffect, useState } from 'react';

/** Roda as fases da revelação com timers; a lógica de navegação é pura (utils). */
export function useRevelacao(roteiro: RoteiroRevelacao, modo: ModoRevelacao) {
  const [passo, setPasso] = useState(() => inicioRevelacao(modo));
  const fase = faseAtual(passo, roteiro);

  useEffect(() => {
    if (fase === null) return;
    const carta = roteiro.itens[passo.item].cartas[passo.carta];
    const t = setTimeout(() => setPasso((p) => avancarFase(p, roteiro)), fasesDaCarta(carta.posicao)[passo.fase].ms);
    return () => clearTimeout(t);
  }, [passo, fase, roteiro]);

  return {
    passo,
    fase,
    acelerar: () => setPasso((p) => acelerarPasso(p, roteiro)),
    proximoItem: () => setPasso((p) => proximoItemPasso(p, roteiro, modo)),
  };
}
