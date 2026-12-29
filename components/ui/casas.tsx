import { Text, View } from 'react-native';
import { fontFamily } from '@/assets/styles/fontFamily';
import { criarEstilos, useTema } from '@/hooks/use-tema';

type Props = {
  valores: string[];
  tamanho?: number;
  /** Sobre bloco de marca, que é escuro nos dois temas. */
  sobreEscuro?: boolean;
  /** Lido no lugar dos dígitos soltos. */
  rotulo: string;
  /** Quantas das primeiras casas ficam só com contorno. */
  contorno?: number;
};

/** Dígitos em casas redondas, com a última em destaque. */
export function Casas({ valores, tamanho = 50, sobreEscuro = false, rotulo, contorno = 0 }: Props) {
  const styles = useStyles();
  const { cores } = useTema();
  const cheia = sobreEscuro
    ? { fundo: cores.casa, borda: cores.casa, texto: cores.branco }
    : { fundo: cores.botao, borda: cores.botao, texto: cores.botaoTexto };
  const vazada = sobreEscuro
    ? { fundo: 'transparent', borda: cores.branco, texto: cores.branco }
    : { fundo: 'transparent', borda: cores.texto, texto: cores.texto };
  const ultima = { fundo: cores.destaque, borda: cores.destaque, texto: cores.destaqueTexto };

  return (
    <View style={styles.linha} accessible accessibilityLabel={rotulo}>
      {valores.map((valor, i) => {
        const cor = i === valores.length - 1 ? ultima : i < contorno ? vazada : cheia;
        return (
          <View
            key={i}
            testID={`casa-${valor}`}
            style={[
              styles.casa,
              { width: tamanho, height: tamanho, borderRadius: tamanho / 2, backgroundColor: cor.fundo, borderColor: cor.borda },
            ]}
          >
            {/* A casa tem tamanho fixo: acima de 1,3 o dígito não caberia. */}
            <Text style={[styles.digito, { color: cor.texto, fontSize: tamanho * 0.44 }]} maxFontSizeMultiplier={1.3}>
              {valor}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const useStyles = criarEstilos(() => ({
  linha: { flexDirection: 'row', gap: 8 },
  casa: { alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
  digito: { fontFamily: fontFamily.titulo, includeFontPadding: false },
}));
