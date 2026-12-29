import Svg, { Path } from 'react-native-svg';
import { useTema } from '@/hooks/use-tema';

// Traçados de `../zooloo/app/templates/zoo/img/logotipo-claro.svg` e `simbolo.svg`.
const LETRAS =
  'M26.909 2.000L121.091 2.000A26.909 26.909 0 0 1 140.119 47.937L91.873 96.182L121.091 96.182A26.909 26.909 0 0 1 121.091 150.000L26.909 150.000A26.909 26.909 0 0 1 7.881 104.063L56.127 55.818L26.909 55.818A26.909 26.909 0 0 1 26.909 2.000ZM13.455 28.909a13.455 13.455 0 1 0 26.909 0a13.455 13.455 0 1 0 -26.909 0ZM107.636 28.909a13.455 13.455 0 1 0 26.909 0a13.455 13.455 0 1 0 -26.909 0ZM13.455 123.091a13.455 13.455 0 1 0 26.909 0a13.455 13.455 0 1 0 -26.909 0ZM156 100a50 50 0 1 0 100 0a50 50 0 1 0 -100 0ZM184 100a22 22 0 1 0 44 0a22 22 0 1 0 -44 0ZM264 100a50 50 0 1 0 100 0a50 50 0 1 0 -100 0ZM292 100a22 22 0 1 0 44 0a22 22 0 1 0 -44 0ZM378 16a14 14 0 0 1 28 0V136a14 14 0 0 1 -28 0ZM420 100a50 50 0 1 0 100 0a50 50 0 1 0 -100 0ZM448 100a22 22 0 1 0 44 0a22 22 0 1 0 -44 0Z';
const LETRAS_DESTAQUE =
  'M107.636 123.091a13.455 13.455 0 1 0 26.909 0a13.455 13.455 0 1 0 -26.909 0ZM528 100a50 50 0 1 0 100 0a50 50 0 1 0 -100 0ZM556 100a22 22 0 1 0 44 0a22 22 0 1 0 -44 0Z';

const Z = 'M22 6H78A16 16 0 0 1 89.314 33.314L60.627 62H78A16 16 0 0 1 78 94H22A16 16 0 0 1 10.686 66.686L39.373 38H22A16 16 0 0 1 22 6Z';
const FUROS =
  'M14 22a8 8 0 1 0 16 0a8 8 0 1 0 -16 0ZM70 22a8 8 0 1 0 16 0a8 8 0 1 0 -16 0ZM14 78a8 8 0 1 0 16 0a8 8 0 1 0 -16 0Z';
const FURO_DESTAQUE = 'M70 78a8 8 0 1 0 16 0a8 8 0 1 0 -16 0Z';

/** Abaixo disto os furos fecham: usa-se o Z cheio. */
const MENOR_COM_FUROS = 32;

function useCorDaMarca(sobreEscuro: boolean) {
  const { cores, escuro } = useTema();
  return { cor: sobreEscuro || escuro ? cores.branco : cores.texto, destaque: cores.destaque };
}

type LogotipoProps = {
  /** Mínimo de 96. */
  largura: number;
  /** Sobre bloco de marca, que é escuro nos dois temas. */
  sobreEscuro?: boolean;
};

/** O Z já é a primeira letra: não repita o símbolo ao lado. */
export function Logotipo({ largura, sobreEscuro = false }: LogotipoProps) {
  const { cor, destaque } = useCorDaMarca(sobreEscuro);
  return (
    <Svg
      width={largura}
      height={(largura * 150) / 628}
      viewBox="0 1 628 150"
      accessible
      accessibilityRole="image"
      accessibilityLabel="Zooloo"
    >
      <Path d={LETRAS} fill={cor} fillRule="evenodd" />
      <Path d={LETRAS_DESTAQUE} fill={destaque} fillRule="evenodd" />
    </Svg>
  );
}

/** O Z da marca, decorativo. */
export function Simbolo({ tamanho, sobreEscuro = false }: { tamanho: number; sobreEscuro?: boolean }) {
  const { cor, destaque } = useCorDaMarca(sobreEscuro);
  const comFuros = tamanho >= MENOR_COM_FUROS;
  return (
    <Svg
      width={tamanho}
      height={tamanho}
      viewBox="6 6 88 88"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Path d={comFuros ? Z + FUROS : Z} fill={cor} fillRule="evenodd" />
      {comFuros ? <Path d={FURO_DESTAQUE} fill={destaque} /> : null}
    </Svg>
  );
}
