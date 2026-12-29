import { fontFamily } from '@/assets/styles/fontFamily';
import { criarEstilos } from '@/hooks/use-tema';
import { formatarDezena } from '@/utils/cartelaDezenas';
import { memo } from 'react';
import { Pressable, Text, View } from 'react-native';

type Props = {
  /** Cartela de 01 até `grade` (`qtd_dezenas_grade` da modalidade). */
  grade: number;
  marcadas: string[];
  /** Quantidade de dezenas da modalidade: com a cartela cheia, só dá para desmarcar. */
  limite: number;
  onAlternar: (dezena: string) => void;
};

const COLUNAS = 5;

type CelulaProps = {
  dezena: string;
  marcada: boolean;
  bloqueada: boolean;
  styles: ReturnType<typeof useStyles>;
  onAlternar: (dezena: string) => void;
};

/** Célula do volante: só a dezena marcada tem círculo, preenchido como a caneta no papel. */
const Celula = memo(function Celula({ dezena, marcada, bloqueada, styles, onAlternar }: CelulaProps) {
  return (
    <Pressable
      testID={`dezena-${dezena}`}
      accessibilityRole="checkbox"
      accessibilityLabel={`Dezena ${dezena}`}
      accessibilityState={{ checked: marcada, disabled: bloqueada }}
      disabled={bloqueada}
      onPress={() => onAlternar(dezena)}
      style={({ pressed }) => [styles.celula, pressed && styles.celulaPressionada]}
    >
      <View style={[styles.marca, marcada && styles.marcaCheia]}>
        <Text style={[styles.numero, marcada && styles.numeroMarcado, bloqueada && styles.numeroBloqueado]}>
          {dezena}
        </Text>
      </View>
    </Pressable>
  );
});

export default function GradeDezenas({ grade, marcadas, limite, onAlternar }: Props) {
  const styles = useStyles();
  const cheia = marcadas.length >= limite;
  const dezenas = Array.from({ length: grade }, (_, i) => formatarDezena(i + 1));

  return (
    <View style={styles.grade} testID="grade-dezenas">
      {dezenas.map((dezena) => {
        const marcada = marcadas.includes(dezena);
        return (
          <Celula
            key={dezena}
            dezena={dezena}
            marcada={marcada}
            bloqueada={cheia && !marcada}
            styles={styles}
            onAlternar={onAlternar}
          />
        );
      })}
    </View>
  );
}

const useStyles = criarEstilos((cores) => ({
  grade: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderColor: cores.borda,
    backgroundColor: cores.superficie,
  },
  celula: {
    width: `${100 / COLUNAS}%`,
    aspectRatio: 1,
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: cores.borda,
  },
  celulaPressionada: { backgroundColor: cores.superficieApoio },
  marca: {
    width: '74%',
    aspectRatio: 1,
    borderRadius: 999,
    // Borda invisível: sem ela o Android desenha um quadrado quando o fundo aparece no toque.
    borderWidth: 1.5,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  marcaCheia: { backgroundColor: cores.botao, borderColor: cores.botao },
  numero: {
    fontFamily: fontFamily.texto,
    fontSize: 22,
    lineHeight: 28,
    fontVariant: ['tabular-nums'],
    color: cores.texto,
  },
  numeroMarcado: { fontFamily: fontFamily.forte, color: cores.botaoTexto },
  numeroBloqueado: { color: cores.textoApoio },
}));
