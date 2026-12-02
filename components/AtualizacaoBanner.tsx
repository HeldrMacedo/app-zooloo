import { colors } from '@/assets/styles/colors';
import { useAppVersao } from '@/context/AppVersaoContext';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StyleSheet, Text, TouchableOpacity } from 'react-native';

/** Aviso de versão nova; abaixo da mínima fica vermelho (o backend recusa a venda). */
export function AtualizacaoBanner() {
  const { situacao } = useAppVersao();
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
        name={obrigatoria ? 'alert-circle' : 'cloud-download-outline'}
        size={20}
        color={obrigatoria ? colors.white : colors.blue[700]}
      />
      <Text style={[styles.texto, obrigatoria && styles.textoObrigatoria]}>
        {obrigatoria
          ? 'Atualização obrigatória. Toque para atualizar e voltar a vender.'
          : 'Nova versão disponível. Toque para atualizar.'}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    marginBottom: 16,
    borderRadius: 12,
    backgroundColor: colors.blue[50],
    borderWidth: 1,
    borderColor: colors.blue[200],
  },
  bannerObrigatoria: {
    backgroundColor: colors.danger.DEFAULT,
    borderColor: colors.danger.DEFAULT,
  },
  texto: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: colors.blue[700],
  },
  textoObrigatoria: {
    color: colors.white,
  },
});
