import { fontFamily } from '@/assets/styles/fontFamily';
import { tipografia } from '@/assets/styles/tipografia';
import { criarEstilos, useTema } from '@/hooks/use-tema';
import { formatarMoeda } from '@/utils/bilheteHelpers';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Text, TouchableOpacity, View } from 'react-native';

type Props = {
  quantidade: number;
  /** Mostra o valor do carrinho ao lado do ícone. */
  total?: number;
};

/** Carrinho no cabeçalho. Componente próprio para seguir o tema: o cabeçalho guarda o que recebeu em `setOptions`. */
export function BotaoCarrinho({ quantidade, total }: Props) {
  const styles = useStyles();
  const { cores } = useTema();
  return (
    <TouchableOpacity
      onPress={() => router.push('/aposta/preview')}
      style={styles.botao}
      testID="cart-button"
      accessibilityRole="button"
      accessibilityLabel={`Carrinho com ${quantidade} apostas`}
    >
      {total !== undefined && quantidade > 0 ? <Text style={styles.total}>{formatarMoeda(total)}</Text> : null}
      <View>
        <Ionicons name="cart" size={28} color={cores.texto} />
        {quantidade > 0 ? (
          <View style={styles.selo}>
            <Text style={styles.seloTexto}>{quantidade}</Text>
          </View>
        ) : null}
      </View>
    </TouchableOpacity>
  );
}

const useStyles = criarEstilos((cores) => ({
  botao: { flexDirection: 'row', alignItems: 'center', gap: 8, marginRight: 8, padding: 8 },
  total: { ...tipografia.rotulo, color: cores.texto, fontVariant: ['tabular-nums'] },
  selo: {
    position: 'absolute',
    top: -6,
    right: -8,
    // minWidth (não width) porque o carrinho chega a 150 itens.
    minWidth: 22,
    height: 22,
    paddingHorizontal: 4,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: cores.destaque,
  },
  seloTexto: { fontFamily: fontFamily.forte, fontSize: 14, lineHeight: 18, color: cores.destaqueTexto },
}));
