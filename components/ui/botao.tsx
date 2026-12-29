import type { ReactNode } from 'react';
import { ActivityIndicator, Text, TouchableOpacity } from 'react-native';
import { tipografia } from '@/assets/styles/tipografia';
import { criarEstilos, useTema } from '@/hooks/use-tema';

type Props = {
  titulo: string;
  onPress: () => void;
  variante?: 'principal' | 'contorno' | 'suave' | 'perigo';
  icone?: ReactNode;
  /** Trava o toque e mostra o indicador. */
  carregando?: boolean;
  /** No lugar do título enquanto carrega. */
  textoCarregando?: string;
  disabled?: boolean;
  testID?: string;
  accessibilityLabel?: string;
};

export function Botao({
  titulo,
  onPress,
  variante = 'principal',
  icone,
  carregando = false,
  textoCarregando = titulo,
  disabled = false,
  testID,
  accessibilityLabel,
}: Props) {
  const styles = useStyles();
  const { cores } = useTema();
  const cor = disabled
    ? { fundo: cores.botaoDesativado, borda: cores.botaoDesativado, texto: cores.botaoDesativadoTexto }
    : {
        principal: { fundo: cores.botao, borda: cores.botao, texto: cores.botaoTexto },
        contorno: { fundo: 'transparent', borda: cores.texto, texto: cores.texto },
        suave: { fundo: cores.abaAtiva, borda: cores.abaAtiva, texto: cores.abaAtivaTexto },
        perigo: { fundo: cores.erro, borda: cores.erro, texto: cores.erroTexto },
      }[variante];

  return (
    <TouchableOpacity
      style={[styles.botao, { backgroundColor: cor.fundo, borderColor: cor.borda }]}
      onPress={onPress}
      disabled={disabled || carregando}
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || carregando, busy: carregando }}
      accessibilityLabel={accessibilityLabel}
      testID={testID}
    >
      {carregando ? <ActivityIndicator color={cor.texto} /> : icone}
      <Text style={[styles.texto, { color: cor.texto }]}>{carregando ? textoCarregando : titulo}</Text>
    </TouchableOpacity>
  );
}

const useStyles = criarEstilos(() => ({
  botao: {
    // Mínima, não fixa: com a fonte do aparelho ampliada o botão cresce.
    minHeight: 54,
    borderRadius: 27,
    borderWidth: 2,
    paddingHorizontal: 20,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  texto: { ...tipografia.rotulo, textAlign: 'center', flexShrink: 1 },
}));
