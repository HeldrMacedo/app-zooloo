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
import { useEffect, useRef, useState } from 'react';

/** Teto do desconto por fase: app que volta do segundo plano não atropela a animação. */
const ATRASO_MAX = 200;

/** Roda as fases da revelação com timers; a lógica de navegação é pura (utils). */
export function useRevelacao(roteiro: RoteiroRevelacao, modo: ModoRevelacao) {
  const [passo, setPasso] = useState(() => inicioRevelacao(modo));
  const fase = faseAtual(passo, roteiro);

  // Quando a fase atual deveria acabar. O render de cada fase atrasa um pouco; sem descontar, o
  // atraso soma e o item passa do tempo previsto.
  const prazo = useRef(0);

  useEffect(() => {
    if (fase === null) {
      prazo.current = 0;
      return;
    }
    const carta = roteiro.itens[passo.item].cartas[passo.carta];
    const { ms } = fasesDaCarta(carta.posicao)[passo.fase];
    const agora = Date.now();
    const atraso = prazo.current ? Math.min(Math.max(agora - prazo.current, 0), ATRASO_MAX) : 0;
    prazo.current = agora + ms - atraso;
    // Rolagem (um som por dígito) e carta premiada (selo e tranco) não encurtam: o desconto fica
    // para a fase seguinte.
    const inteira = fase === 'rolando' || (fase === 'aberta' && carta.premiada);
    const espera = inteira ? ms : ms - atraso;
    const t = setTimeout(() => setPasso((p) => avancarFase(p, roteiro)), espera);
    return () => clearTimeout(t);
  }, [passo, fase, roteiro]);

  return {
    passo,
    fase,
    acelerar: () => setPasso((p) => acelerarPasso(p, roteiro)),
    proximoItem: () => setPasso((p) => proximoItemPasso(p, roteiro, modo)),
  };
}
