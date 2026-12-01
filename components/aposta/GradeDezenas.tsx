import { colors } from '@/assets/styles/colors';
import { formatarDezena } from '@/utils/cartelaDezenas';
import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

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
  onAlternar: (dezena: string) => void;
};

/** Célula do volante: a dezena marcada vira um círculo preenchido, como a caneta no papel. */
const Celula = memo(function Celula({ dezena, marcada, bloqueada, onAlternar }: CelulaProps) {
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
      <View style={[styles.marca, marcada && styles.marcaCheia, bloqueada && styles.marcaBloqueada]}>
        <Text style={[styles.numero, marcada && styles.numeroMarcado, bloqueada && styles.numeroBloqueado]}>
          {dezena}
        </Text>
      </View>
    </Pressable>
  );
});

export default function GradeDezenas({ grade, marcadas, limite, onAlternar }: Props) {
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
            onAlternar={onAlternar}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grade: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border.default,
    backgroundColor: colors.background.card,
  },
  celula: {
    width: `${100 / COLUNAS}%`,
    aspectRatio: 1,
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderRightWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border.default,
  },
  celulaPressionada: {
    backgroundColor: colors.blue[50],
  },
  marca: {
    width: '74%',
    aspectRatio: 1,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.blue[200],
  },
  marcaCheia: {
    backgroundColor: colors.brand.primary,
    borderColor: colors.brand.primary,
  },
  marcaBloqueada: {
    borderColor: colors.gray[200],
  },
  numero: {
    fontSize: 22,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    color: colors.brand.primary,
  },
  numeroMarcado: {
    color: colors.white,
  },
  numeroBloqueado: {
    color: colors.gray[300],
  },
});
