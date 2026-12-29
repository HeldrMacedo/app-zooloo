import { useId, type ReactNode, type Ref } from 'react';
import { Text, TextInput, View, type TextInputProps } from 'react-native';
import { fontFamily } from '@/assets/styles/fontFamily';
import { tipografia } from '@/assets/styles/tipografia';
import { criarEstilos, useTema } from '@/hooks/use-tema';

type Props = TextInputProps & {
  rotulo: string;
  erro?: string;
  /** Ao lado do rótulo, à direita. */
  acao?: ReactNode;
  ref?: Ref<TextInput>;
};

export function Campo({ rotulo, erro, acao, style, ...props }: Props) {
  const styles = useStyles();
  const { cores } = useTema();
  const idRotulo = useId();

  return (
    <View style={styles.grupo}>
      <View style={styles.linhaRotulo}>
        <Text nativeID={idRotulo} style={styles.rotulo}>
          {rotulo}
        </Text>
        {acao}
      </View>
      <TextInput
        placeholderTextColor={cores.textoApoio}
        accessibilityLabelledBy={idRotulo}
        accessibilityHint={erro}
        {...props}
        style={[styles.campo, erro ? styles.campoComErro : null, style]}
      />
      {erro ? (
        <Text style={styles.erro} accessibilityRole="alert" accessibilityLiveRegion="polite">
          {erro}
        </Text>
      ) : null}
    </View>
  );
}

const useStyles = criarEstilos((cores) => ({
  grupo: { gap: 8 },
  linhaRotulo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 24 },
  rotulo: { ...tipografia.rotulo, color: cores.texto, flexShrink: 1 },
  campo: {
    minHeight: 54,
    borderWidth: 1.5,
    borderColor: cores.bordaCampo,
    borderRadius: 14,
    paddingHorizontal: 16,
    backgroundColor: cores.superficie,
    color: cores.texto,
    fontFamily: fontFamily.medio,
    fontSize: 16,
  },
  campoComErro: { borderColor: cores.erro },
  erro: { ...tipografia.apoio, color: cores.erro },
}));
