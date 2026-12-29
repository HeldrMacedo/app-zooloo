import { fontFamily } from '@/assets/styles/fontFamily';
import { tipografia } from '@/assets/styles/tipografia';
import { Botao } from '@/components/ui/botao';
import { Icone } from '@/components/ui/icone';
import { Screen } from '@/components/ui/screen';
import { criarEstilos, useTema } from '@/hooks/use-tema';
import { getDeviceSerial } from '@/services/deviceSerial';
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, Text, TouchableOpacity, View } from 'react-native';

export default function TerminalScreen() {
  const styles = useStyles();
  const { cores } = useTema();
  const [serial, setSerial] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const value = await getDeviceSerial();
        if (mounted) setSerial(value);
      } catch {
        if (mounted) setSerial(null);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const handleCopy = async () => {
    if (!serial) return;
    try {
      await Clipboard.setStringAsync(serial);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      Alert.alert('Erro', 'Não foi possível copiar o serial.');
    }
  };

  // `terminal` e rota publica: em cold start / deep link nao ha historico.
  const handleVoltar = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace('/login');
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.cabecalho}>
          <TouchableOpacity
            onPress={handleVoltar}
            accessibilityRole="button"
            accessibilityLabel="Voltar"
            style={styles.voltar}
            testID="terminal-back-button"
          >
            <Icone nome="voltar" />
          </TouchableOpacity>
          <Text style={styles.titulo} accessibilityRole="header">
            Terminal / Dispositivo
          </Text>
        </View>

        <View style={styles.corpo}>
          <View style={styles.marca}>
            <View style={styles.casas}>
              <View style={styles.casa} />
              <View style={styles.casa} />
              <View style={styles.casa} />
              <View style={[styles.casa, styles.casaDestaque]} />
            </View>
          </View>

          <Text style={styles.ajuda}>
            Este número de serial identifica o aparelho de venda. Ele precisa estar cadastrado
            no sistema Zooloo (Cadastros → Terminal) para permitir login e emissão de apostas.
          </Text>

          <View style={styles.grupoSerial}>
            <Text style={styles.rotulo}>Serial do dispositivo</Text>
            <View style={styles.caixaSerial}>
              {loading ? (
                <ActivityIndicator color={cores.texto} />
              ) : (
                <Text style={styles.serial} selectable testID="terminal-serial-value">
                  {serial ?? 'Indisponível'}
                </Text>
              )}
            </View>
          </View>

          <View style={styles.acoes}>
            <Botao
              titulo={copied ? 'Copiado!' : 'Copiar serial'}
              icone={copied ? <Icone nome="sucesso" tamanho={20} cor={cores.botaoTexto} /> : null}
              onPress={handleCopy}
              disabled={!serial || loading}
              testID="terminal-copy-button"
            />
            <Botao titulo="Voltar ao login" variante="contorno" onPress={() => router.replace('/login')} />
          </View>
        </View>
      </ScrollView>
    </Screen>
  );
}

const useStyles = criarEstilos((cores) => ({
  scrollContent: { flexGrow: 1 },
  cabecalho: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 16 },
  voltar: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  titulo: { ...tipografia.secao, color: cores.texto, flex: 1 },
  corpo: {
    flex: 1,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    paddingHorizontal: 28,
    paddingTop: 12,
    paddingBottom: 32,
    gap: 24,
  },
  marca: { height: 200, borderRadius: 28, backgroundColor: cores.marca, alignItems: 'center', justifyContent: 'center' },
  casas: { width: 116, flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  casa: { width: 50, height: 50, borderRadius: 25, backgroundColor: cores.casa },
  casaDestaque: { backgroundColor: cores.destaque },
  ajuda: { ...tipografia.texto, color: cores.texto },
  grupoSerial: { gap: 8 },
  rotulo: { ...tipografia.rotulo, color: cores.texto },
  caixaSerial: {
    minHeight: 60,
    justifyContent: 'center',
    padding: 16,
    borderWidth: 1.5,
    borderColor: cores.bordaCampo,
    borderRadius: 14,
    backgroundColor: cores.superficie,
  },
  serial: { fontFamily: fontFamily.forte, fontSize: 20, letterSpacing: 0.8, fontVariant: ['tabular-nums'], color: cores.texto },
  // Embaixo da tela, como na prancha; em tela baixa vem logo após o serial.
  acoes: { gap: 12, marginTop: 'auto' },
}));
