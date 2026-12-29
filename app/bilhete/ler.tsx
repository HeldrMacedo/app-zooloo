import { tipografia } from '@/assets/styles/tipografia';
import { Botao } from '@/components/ui/botao';
import { Campo } from '@/components/ui/campo';
import { Screen } from '@/components/ui/screen';
import { criarEstilos, useTema } from '@/hooks/use-tema';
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
  const styles = useStyles();
  const { cores } = useTema();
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
          <ActivityIndicator color={cores.branco} />
        </View>
      );
    }
    if (!permissao.granted) {
      return (
        <View style={styles.cameraAviso} testID="camera-sem-permissao">
          <Ionicons name="camera" size={40} color={cores.branco} />
          <Text style={styles.cameraAvisoTexto}>
            Sem acesso à câmera. Permita o acesso para ler o QR Code ou digite o código abaixo.
          </Text>
          <TouchableOpacity
            style={styles.botaoCamera}
            accessibilityRole="button"
            onPress={() => (permissao.canAskAgain ? pedirPermissao() : Linking.openSettings())}
          >
            <Text style={styles.botaoCameraTexto}>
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
              <ActivityIndicator color={cores.texto} />
              <Text style={styles.statusTexto}>Buscando bilhete...</Text>
            </View>
          ) : null}

          {erro ? (
            <View style={styles.erroCaixa} testID="erro-leitura">
              <Text style={styles.erroTexto}>{erro}</Text>
              <TouchableOpacity onPress={lerNovamente} style={styles.lerNovamente} accessibilityRole="button">
                <Text style={styles.link}>Ler novamente</Text>
              </TouchableOpacity>
            </View>
          ) : null}

          <View style={styles.linhaManual}>
            <View style={styles.flex}>
              <Campo
                rotulo="Ou digite o código (Aut)"
                testID="codigo-manual"
                style={styles.codigo}
                value={codigo}
                onChangeText={setCodigo}
                placeholder="Ex.: 261115D0EBBB"
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={60}
                returnKeyType="search"
                onSubmitEditing={() => buscar(codigo)}
                editable={!buscando}
              />
            </View>
            <Botao
              testID="buscar-codigo"
              titulo="Buscar"
              onPress={() => buscar(codigo)}
              disabled={buscando || !codigo.trim()}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const useStyles = criarEstilos((cores) => ({
  flex: { flex: 1 },
  content: { flex: 1 },
  scroll: { padding: 16, gap: 12 },
  // A área da câmera é escura nos dois temas.
  cameraCaixa: {
    height: 300,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: cores.preto,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mira: { width: 200, height: 200, borderWidth: 3, borderColor: cores.branco, borderRadius: 20 },
  cameraAviso: {
    height: 300,
    borderRadius: 20,
    backgroundColor: cores.marca,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 24,
  },
  cameraAvisoTexto: { ...tipografia.texto, color: cores.branco, textAlign: 'center' },
  botaoCamera: {
    minHeight: 44,
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: cores.branco,
    borderRadius: 22,
    paddingHorizontal: 20,
  },
  botaoCameraTexto: { ...tipografia.rotulo, color: cores.branco },
  dica: { ...tipografia.apoio, color: cores.textoApoio, textAlign: 'center' },
  status: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  statusTexto: { ...tipografia.texto, color: cores.texto },
  erroCaixa: {
    backgroundColor: cores.erroFundo,
    borderColor: cores.erro,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  erroTexto: { ...tipografia.apoio, color: cores.texto },
  lerNovamente: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  link: { ...tipografia.rotulo, color: cores.link },
  linhaManual: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginTop: 8 },
  codigo: { letterSpacing: 1 },
}));
