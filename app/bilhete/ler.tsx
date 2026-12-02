import { colors } from '@/assets/styles/colors';
import { Screen } from '@/components/ui/screen';
import { BilheteService } from '@/services/bilheteService';
import { MSG_CODIGO_INVALIDO, codigoBilheteValido, normalizarCodigoBilhete } from '@/utils/qrCode';
import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

const mensagem = (e: unknown) => (e instanceof Error ? e.message : 'Não foi possível buscar o bilhete.');

/**
 * Leitura do QR Code do pule (ou digitação do código "Aut"). O QR traz só o código de
 * autorização; quem diz se o bilhete existe e é do vendedor é o backend
 * (`BilheteRestService::porAutorizacao`). Achou: abre o detalhe do bilhete.
 */
export default function LerBilheteScreen() {
  const [permissao, pedirPermissao] = useCameraPermissions();
  const [codigo, setCodigo] = useState('');
  const [buscando, setBuscando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  // A câmera dispara várias leituras por segundo: trava durante a busca e ignora o mesmo QR que
  // acabou de falhar até o vendedor pedir "Ler novamente".
  const ocupado = useRef(false);
  const ultimoLido = useRef<string | null>(null);

  // A permissão é pedida só aqui, ao abrir o leitor.
  useEffect(() => {
    if (permissao && !permissao.granted && permissao.canAskAgain) {
      pedirPermissao();
    }
  }, [permissao, pedirPermissao]);

  const buscar = async (bruto: string) => {
    if (ocupado.current) return;
    const texto = normalizarCodigoBilhete(bruto);
    if (!codigoBilheteValido(texto)) {
      setErro(MSG_CODIGO_INVALIDO);
      return;
    }
    ocupado.current = true;
    setBuscando(true);
    setErro(null);
    try {
      const bilhete = await BilheteService.porAutorizacao(texto);
      router.replace({ pathname: '/bilhete/[id]', params: { id: String(bilhete.jb_id) } });
    } catch (e) {
      setErro(mensagem(e));
    } finally {
      ocupado.current = false;
      setBuscando(false);
    }
  };

  const aoLer = ({ data }: BarcodeScanningResult) => {
    if (ocupado.current || data === ultimoLido.current) return;
    ultimoLido.current = data;
    buscar(data);
  };

  const lerNovamente = () => {
    ultimoLido.current = null;
    setErro(null);
  };

  const renderCamera = () => {
    if (!permissao) {
      return (
        <View style={styles.cameraAviso}>
          <ActivityIndicator color={colors.white} />
        </View>
      );
    }
    if (!permissao.granted) {
      return (
        <View style={styles.cameraAviso} testID="camera-sem-permissao">
          <Ionicons name="camera-outline" size={40} color={colors.white} />
          <Text style={styles.cameraAvisoTexto}>
            Sem acesso à câmera. Permita o acesso para ler o QR Code ou digite o código abaixo.
          </Text>
          <TouchableOpacity
            style={styles.botaoSecundario}
            onPress={() => (permissao.canAskAgain ? pedirPermissao() : Linking.openSettings())}
          >
            <Text style={styles.botaoSecundarioTexto}>
              {permissao.canAskAgain ? 'Permitir câmera' : 'Abrir ajustes'}
            </Text>
          </TouchableOpacity>
        </View>
      );
    }
    return (
      <View style={styles.cameraCaixa}>
        <CameraView
          testID="camera-leitor"
          style={StyleSheet.absoluteFill}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={buscando ? undefined : aoLer}
        />
        <View pointerEvents="none" style={styles.mira} />
      </View>
    );
  };

  return (
    <Screen safe="withHeader" contentStyle={styles.content}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {renderCamera()}
          <Text style={styles.dica}>Aponte para o QR Code do comprovante.</Text>

          {buscando ? (
            <View style={styles.status} testID="buscando-bilhete">
              <ActivityIndicator color={colors.blue[600]} />
              <Text style={styles.statusTexto}>Buscando bilhete...</Text>
            </View>
          ) : null}

          {erro ? (
            <View style={styles.erroCaixa} testID="erro-leitura">
              <Text style={styles.erroTexto}>{erro}</Text>
              <TouchableOpacity onPress={lerNovamente}>
                <Text style={styles.link}>Ler novamente</Text>
              </TouchableOpacity>
            </View>
          ) : null}

          <Text style={styles.label}>Ou digite o código (Aut)</Text>
          <View style={styles.linhaManual}>
            <TextInput
              testID="codigo-manual"
              style={styles.input}
              value={codigo}
              onChangeText={setCodigo}
              placeholder="Ex.: 261115D0EBBB"
              placeholderTextColor={colors.text.placeholder}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={60}
              returnKeyType="search"
              onSubmitEditing={() => buscar(codigo)}
              editable={!buscando}
            />
            <TouchableOpacity
              testID="buscar-codigo"
              style={[styles.botao, (buscando || !codigo.trim()) && styles.botaoDesabilitado]}
              onPress={() => buscar(codigo)}
              disabled={buscando || !codigo.trim()}
            >
              <Text style={styles.botaoTexto}>Buscar</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { flex: 1, backgroundColor: colors.background.screen },
  scroll: { padding: 16, gap: 12 },
  cameraCaixa: {
    height: 300,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: colors.black,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mira: {
    width: 200,
    height: 200,
    borderWidth: 3,
    borderColor: colors.white,
    borderRadius: 12,
  },
  cameraAviso: {
    height: 300,
    borderRadius: 12,
    backgroundColor: colors.gray[800],
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 24,
  },
  cameraAvisoTexto: { color: colors.white, textAlign: 'center' },
  dica: { color: colors.text.muted, textAlign: 'center' },
  status: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  statusTexto: { color: colors.text.body },
  erroCaixa: {
    backgroundColor: colors.red[50],
    borderColor: colors.red[400],
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    gap: 6,
  },
  erroTexto: { color: colors.text.body },
  link: { color: colors.blue[600], fontWeight: '600' },
  label: { color: colors.text.label, fontWeight: '600', marginTop: 8 },
  linhaManual: { flexDirection: 'row', gap: 8 },
  input: {
    flex: 1,
    backgroundColor: colors.background.input,
    borderWidth: 1,
    borderColor: colors.border.default,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: colors.text.body,
    letterSpacing: 1,
  },
  botao: {
    backgroundColor: colors.blue[600],
    borderRadius: 8,
    paddingHorizontal: 18,
    justifyContent: 'center',
  },
  botaoDesabilitado: { opacity: 0.5 },
  botaoTexto: { color: colors.white, fontWeight: '700' },
  botaoSecundario: {
    borderWidth: 1,
    borderColor: colors.white,
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  botaoSecundarioTexto: { color: colors.white, fontWeight: '600' },
});
