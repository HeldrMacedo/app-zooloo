import { fontFamily } from '@/assets/styles/fontFamily';
import { tipografia } from '@/assets/styles/tipografia';
import { useAppVersao } from '@/context/AppVersaoContext';
import { criarEstilos, useTema } from '@/hooks/use-tema';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Text, TouchableOpacity } from 'react-native';

/** Aviso de versão nova; abaixo da mínima fica na cor de erro (o backend recusa a venda). */
export function AtualizacaoBanner() {
  const { situacao } = useAppVersao();
  const styles = useStyles();
  const { cores } = useTema();
  if (situacao === 'ok') return null;

  const obrigatoria = situacao === 'obrigatoria';
  return (
    <TouchableOpacity
      testID="banner-atualizacao"
      accessibilityRole="button"
      style={[styles.banner, obrigatoria && styles.bannerObrigatoria]}
      onPress={() => router.push('/atualizar')}
    >
      <Ionicons
        name={obrigatoria ? 'alert-circle' : 'cloud-download'}
        size={20}
        color={obrigatoria ? cores.erroTexto : cores.link}
      />
      <Text style={[styles.texto, obrigatoria && styles.textoObrigatoria]}>
        {obrigatoria
          ? 'Atualização obrigatória. Toque para atualizar e voltar a vender.'
          : 'Nova versão disponível. Toque para atualizar.'}
      </Text>
    </TouchableOpacity>
  );
}

const useStyles = criarEstilos((cores) => ({
  banner: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    marginBottom: 16,
    borderRadius: 14,
    backgroundColor: cores.superficieApoio,
    borderWidth: 1,
    borderColor: cores.borda,
  },
  bannerObrigatoria: { backgroundColor: cores.erro, borderColor: cores.erro },
  texto: { ...tipografia.apoio, fontFamily: fontFamily.forte, flex: 1, color: cores.link },
  textoObrigatoria: { color: cores.erroTexto },
}));
