import { colors } from '@/assets/styles/colors';
import { Screen } from '@/components/ui/screen';
import { useAppVersao } from '@/context/AppVersaoContext';
import { baixarEInstalar } from '@/services/atualizacaoApk';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { ActivityIndicator, Alert, Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

const TITULOS = {
  obrigatoria: 'Atualização obrigatória',
  disponivel: 'Nova versão disponível',
  ok: 'O app está atualizado.',
} as const;

export default function AtualizarScreen() {
  const { situacao, instalada, info, verificar } = useAppVersao();
  const [progresso, setProgresso] = useState<number | null>(null);
  const url = info?.url_apk ?? null;
  const baixando = progresso !== null;

  const baixar = async () => {
    if (!url) return;
    setProgresso(0);
    try {
      await baixarEInstalar(url, setProgresso);
    } catch (e) {
      Alert.alert(
        'Não foi possível atualizar',
        e instanceof Error ? e.message : 'Erro ao baixar a atualização.',
        [
          { text: 'Fechar', style: 'cancel' },
          { text: 'Abrir no navegador', onPress: () => Linking.openURL(url) },
        ],
      );
    } finally {
      setProgresso(null);
    }
  };

  return (
    <Screen contentStyle={styles.container}>
      <View style={styles.card}>
        <Ionicons
          name={situacao === 'ok' ? 'checkmark-circle' : 'cloud-download-outline'}
          size={48}
          color={situacao === 'obrigatoria' ? colors.danger.DEFAULT : colors.blue[600]}
        />
        <Text style={styles.titulo}>{TITULOS[situacao]}</Text>
        {situacao === 'obrigatoria' && (
          <Text style={styles.texto}>
            Esta versão não pode mais vender. Consultas, 2ª via e caixa continuam funcionando.
          </Text>
        )}
        <Text style={styles.versao}>Instalada: {instalada ?? '—'}</Text>
        <Text style={styles.versao}>Disponível: {info?.versao_atual ?? '—'}</Text>
        {situacao !== 'ok' && !url && (
          <Text style={styles.texto}>Link do APK não configurado. Fale com o suporte da banca.</Text>
        )}
      </View>

      {situacao !== 'ok' && (
        <TouchableOpacity
          testID="btn-baixar"
          style={[styles.botao, (!url || baixando) && styles.botaoDesabilitado]}
          onPress={baixar}
          disabled={!url || baixando}
          accessibilityState={{ disabled: !url || baixando }}
        >
          {baixando ? <ActivityIndicator color={colors.white} /> : null}
          <Text style={styles.botaoTexto}>
            {baixando ? `Baixando... ${Math.round((progresso ?? 0) * 100)}%` : 'Baixar e instalar'}
          </Text>
        </TouchableOpacity>
      )}

      <TouchableOpacity testID="btn-verificar" style={styles.botaoSecundario} onPress={() => verificar(true)}>
        <Text style={styles.botaoSecundarioTexto}>Verificar de novo</Text>
      </TouchableOpacity>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 24,
    gap: 16,
    backgroundColor: colors.background.screen,
  },
  card: {
    alignItems: 'center',
    gap: 8,
    padding: 24,
    borderRadius: 16,
    backgroundColor: colors.background.card,
    borderWidth: 1,
    borderColor: colors.border.light,
  },
  titulo: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.gray[900],
    textAlign: 'center',
  },
  texto: {
    fontSize: 14,
    color: colors.text.secondary,
    textAlign: 'center',
  },
  versao: {
    fontSize: 15,
    color: colors.text.body,
  },
  botao: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    padding: 16,
    borderRadius: 12,
    backgroundColor: colors.green[600],
  },
  botaoDesabilitado: {
    opacity: 0.6,
  },
  botaoTexto: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '700',
  },
  botaoSecundario: {
    alignItems: 'center',
    padding: 12,
  },
  botaoSecundarioTexto: {
    color: colors.blue[600],
    fontSize: 15,
    fontWeight: '600',
  },
});
