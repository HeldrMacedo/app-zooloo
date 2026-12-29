import { tipografia } from '@/assets/styles/tipografia';
import { Botao } from '@/components/ui/botao';
import { Screen } from '@/components/ui/screen';
import { useAppVersao } from '@/context/AppVersaoContext';
import { criarEstilos, useTema } from '@/hooks/use-tema';
import { baixarEInstalar } from '@/services/atualizacaoApk';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Alert, Linking, Text, View } from 'react-native';

const TITULOS = {
  obrigatoria: 'Atualização obrigatória',
  disponivel: 'Nova versão disponível',
  ok: 'O app está atualizado.',
} as const;

export default function AtualizarScreen() {
  const styles = useStyles();
  const { cores } = useTema();
  const { situacao, instalada, info, verificar } = useAppVersao();
  const [progresso, setProgresso] = useState<number | null>(null);
  const url = info?.url_apk ?? null;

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
    <Screen safe="withHeader" contentStyle={styles.container}>
      <View style={styles.card}>
        <Ionicons
          name={situacao === 'ok' ? 'checkmark-circle' : 'cloud-download'}
          size={48}
          color={situacao === 'obrigatoria' ? cores.erro : cores.link}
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
        <Botao
          testID="btn-baixar"
          titulo="Baixar e instalar"
          textoCarregando={`Baixando... ${Math.round((progresso ?? 0) * 100)}%`}
          carregando={progresso !== null}
          onPress={baixar}
          disabled={!url}
        />
      )}

      <Botao variante="contorno" testID="btn-verificar" titulo="Verificar de novo" onPress={() => verificar(true)} />
    </Screen>
  );
}

const useStyles = criarEstilos((cores) => ({
  container: { flex: 1, padding: 24, gap: 16 },
  card: {
    alignItems: 'center',
    gap: 8,
    padding: 24,
    borderRadius: 24,
    backgroundColor: cores.superficie,
    borderWidth: 1,
    borderColor: cores.borda,
  },
  titulo: { ...tipografia.secao, color: cores.texto, textAlign: 'center' },
  texto: { ...tipografia.apoio, color: cores.textoApoio, textAlign: 'center' },
  versao: { ...tipografia.texto, color: cores.texto },
}));
