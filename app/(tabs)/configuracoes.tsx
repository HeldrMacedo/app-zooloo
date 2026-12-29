import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { fontFamily } from '@/assets/styles/fontFamily';
import { tipografia } from '@/assets/styles/tipografia';
import { Botao } from '@/components/ui/botao';
import { Icone } from '@/components/ui/icone';
import { Opcao } from '@/components/ui/opcao';
import { Screen } from '@/components/ui/screen';
import { criarEstilos, useTema } from '@/hooks/use-tema';
import {
  aplicarPreferenciaTema,
  carregarPreferenciaTema,
  salvarPreferenciaTema,
  type PreferenciaTema,
} from '@/services/preferenciaTema';
import {
  PreferenciaImpressora,
  PreferredPrinter,
  PrinterService,
} from '@/services/PrinterService';
import { COLUNAS_MAX, COLUNAS_MIN, quebrarTexto } from '@/utils/comprovante';
import { BluetoothDevice } from '@/modules/zooloo-printer';

const TEMAS: { valor: PreferenciaTema; rotulo: string }[] = [
  { valor: 'automatico', rotulo: 'Automático' },
  { valor: 'claro', rotulo: 'Claro' },
  { valor: 'escuro', rotulo: 'Escuro' },
];

const ESCOLHAS: { valor: PreferenciaImpressora; rotulo: string }[] = [
  { valor: 'auto', rotulo: 'Automática' },
  { valor: 'internal', rotulo: 'Interna' },
  { valor: 'bluetooth', rotulo: 'Bluetooth' },
];

/** Atalhos das bobinas comuns; as demais larguras saem pelo − e +. */
const LARGURAS: { valor: number; rotulo: string }[] = [
  { valor: 32, rotulo: '58 mm (32 colunas)' },
  { valor: 48, rotulo: '80 mm (48 colunas)' },
];

export default function ConfiguracoesScreen() {
  const styles = useStyles();
  const { cores } = useTema();
  const { fontScale } = useWindowDimensions();
  const [tema, setTema] = useState<PreferenciaTema | null>(null);
  const [devices, setDevices] = useState<BluetoothDevice[]>([]);
  const [loading, setLoading] = useState(true);
  const [connectingTo, setConnectingTo] = useState<string | null>(null);
  const [connectedDevice, setConnectedDevice] = useState<string | null>(null);
  const [preferred, setPreferred] = useState<PreferredPrinter | null>(null);
  const [printing, setPrinting] = useState(false);
  const [internalAvailable, setInternalAvailable] = useState(false);
  const [preferencia, setPreferencia] = useState<PreferenciaImpressora>('auto');
  const [colunasBluetooth, setColunasBluetooth] = useState(32);

  // Separado das impressoras: não espera a permissão de Bluetooth. Toque antes da leitura prevalece.
  useEffect(() => {
    carregarPreferenciaTema().then((salva) => setTema((atual) => atual ?? salva));
  }, []);

  const loadDevices = useCallback(async () => {
    setLoading(true);
    try {
      const internal = await PrinterService.isInternalPrinterAvailable();
      setInternalAvailable(internal);
      setPreferencia(await PrinterService.getPreferenciaImpressora());
      setColunasBluetooth(await PrinterService.getColunasBluetooth());

      const ok = await PrinterService.ensureBluetoothPermissions();
      if (!ok) {
        Alert.alert(
          'Permissão necessária',
          'Ative a permissão de Bluetooth para listar e conectar impressoras.',
        );
        setDevices([]);
        return;
      }

      const preferredPrinter = await PrinterService.getPreferredPrinter();
      setPreferred(preferredPrinter);

      const pairedDevices = await PrinterService.getPairedDevices();
      setDevices(pairedDevices);

      const conectada = preferredPrinter && (await PrinterService.ensureConnected());
      setConnectedDevice(conectada ? preferredPrinter.macAddress : null);
    } catch (error) {
      console.error(error);
      Alert.alert('Erro', 'Não foi possível buscar as impressoras pareadas.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDevices();
  }, [loadDevices]);

  // Imprimir em outra tela pode derrubar ou refazer a conexão; a aba continua montada.
  useFocusEffect(
    useCallback(() => {
      (async () => {
        const conectada = (await PrinterService.isConnected()) ? await PrinterService.getPreferredPrinter() : null;
        setConnectedDevice(conectada?.macAddress ?? null);
      })();
    }, []),
  );

  const handleConnect = async (device: BluetoothDevice) => {
    setConnectingTo(device.macAddress);
    try {
      if (connectedDevice) {
        await PrinterService.disconnect();
        setConnectedDevice(null);
      }

      const success = await PrinterService.connect(device.macAddress, device.name);

      if (success) {
        setConnectedDevice(device.macAddress);
        setPreferred({ name: device.name, macAddress: device.macAddress });
        Alert.alert('Sucesso', `Conectado à impressora: ${device.name}`);
      } else {
        Alert.alert(
          'Erro',
          'Falha ao conectar na impressora. Verifique se ela está ligada e pareada corretamente.',
        );
      }
    } catch (error) {
      console.error(error);
      Alert.alert('Erro', 'Ocorreu um erro ao tentar conectar.');
    } finally {
      setConnectingTo(null);
    }
  };

  const handleDisconnect = async () => {
    await PrinterService.disconnect();
    setConnectedDevice(null);
    Alert.alert('Desconectado', 'Impressora desconectada.');
  };

  const handleClearPreferred = async () => {
    await PrinterService.disconnect();
    await PrinterService.clearPreferredPrinter();
    setConnectedDevice(null);
    setPreferred(null);
  };

  const handleEscolherTema = async (escolha: PreferenciaTema) => {
    setTema(escolha);
    aplicarPreferenciaTema(escolha);
    try {
      await salvarPreferenciaTema(escolha);
    } catch {
      Alert.alert('Aparência', 'Não foi possível salvar a escolha. Ela vale até fechar o app.');
    }
  };

  const handleEscolherImpressora = async (escolha: PreferenciaImpressora) => {
    setPreferencia(escolha);
    await PrinterService.setPreferenciaImpressora(escolha);
  };

  const handleEscolherLargura = async (colunas: number) => {
    setColunasBluetooth(colunas);
    await PrinterService.setColunasBluetooth(colunas);
  };

  const handleTestPrint = async () => {
    setPrinting(true);
    try {
      const colunas = await PrinterService.colunasDoBackend();
      const linhas = [
        'ZOOLOO BET - TESTE DE IMPRESSÃO',
        '='.repeat(colunas),
        'Data: ' + new Date().toLocaleString(),
        'Acentuação: ÁÉÍÓÚ ÂÊÔ ÃÕ Ç',
        // Régua: se quebrar em duas linhas, a largura escolhida é maior que a da impressora.
        '0123456789'.repeat(8).slice(0, colunas),
        '='.repeat(colunas),
        'Obrigado por utilizar o Zooloo',
      ];
      const r = await PrinterService.imprimir(linhas.flatMap((l) => quebrarTexto(l, colunas)));

      if (r.ok) {
        Alert.alert('Sucesso', 'Cupom de teste enviado para a impressora.');
      } else {
        Alert.alert('Erro', r.mensagem);
      }
      setConnectedDevice(preferred && (await PrinterService.isConnected()) ? preferred.macAddress : null);
    } finally {
      setPrinting(false);
    }
  };

  const renderItem = ({ item }: { item: BluetoothDevice }) => {
    const isConnected = connectedDevice === item.macAddress;
    const isConnecting = connectingTo === item.macAddress;
    const isPreferred = preferred?.macAddress === item.macAddress;

    return (
      <TouchableOpacity
        style={[styles.deviceCard, isConnected && styles.deviceCardConnected]}
        onPress={() => handleConnect(item)}
        disabled={isConnecting}
        accessibilityRole="button"
        accessibilityState={{ selected: isConnected, busy: isConnecting }}
      >
        <View style={styles.deviceInfo}>
          <Icone nome="imprimir" cor={isConnected ? cores.botaoTexto : cores.texto} />
          <View style={styles.deviceTextContainer}>
            <Text
              style={[styles.deviceName, isConnected && styles.textoConectada]}
              numberOfLines={2}
            >
              {item.name}
              {isPreferred && !isConnected ? ' (preferida)' : ''}
            </Text>
            <Text
              style={[styles.deviceMac, isConnected && styles.textoConectada]}
              numberOfLines={1}
            >
              {item.macAddress}
            </Text>
          </View>
        </View>

        {isConnecting ? (
          <ActivityIndicator color={isConnected ? cores.botaoTexto : cores.texto} />
        ) : (
          <Ionicons
            name={isConnected ? 'checkmark-circle' : 'chevron-forward'}
            size={24}
            color={isConnected ? cores.botaoTexto : cores.textoApoio}
          />
        )}
      </TouchableOpacity>
    );
  };

  return (
    <Screen safe="withTabBar" contentStyle={styles.container}>
      {/* Os controles rolam com a lista: em maquineta de tela baixa, fixos, não sobraria espaço para ela. */}
      <FlatList
        data={loading ? [] : devices}
        keyExtractor={(item) => item.macAddress}
        renderItem={renderItem}
        contentContainerStyle={styles.listContainer}
        ListHeaderComponentStyle={styles.listHeader}
        ListHeaderComponent={
          <>
            <Text style={styles.title}>Ajustes</Text>

            <View style={styles.card}>
              <Text style={styles.cardTitulo}>Aparência</Text>
              <View style={styles.escolhas}>
                {TEMAS.map((t) => (
                  <Opcao
                    key={t.valor}
                    esticada
                    testID={`tema-${t.valor}`}
                    titulo={t.rotulo}
                    selecionada={tema === t.valor}
                    onPress={() => handleEscolherTema(t.valor)}
                  />
                ))}
              </View>
              <Text style={styles.cardTexto}>Automático segue o tema do aparelho.</Text>
            </View>

            <View style={styles.secao}>
              <Text style={styles.secaoTitulo}>Impressoras Bluetooth</Text>
              <TouchableOpacity onPress={loadDevices} style={styles.refreshButton} accessibilityRole="button">
                <Ionicons name="refresh" size={20} color={cores.link} />
                <Text style={styles.refreshText}>Atualizar</Text>
              </TouchableOpacity>
            </View>

            {preferred && (
              <View style={styles.preferredBanner}>
                <Ionicons name="star" size={18} color={cores.link} />
                <Text style={styles.preferredText} numberOfLines={2}>
                  Preferida: {preferred.name} ({preferred.macAddress})
                </Text>
                <TouchableOpacity onPress={handleClearPreferred} style={styles.limpar} accessibilityRole="button">
                  <Text style={styles.clearPreferred}>Limpar</Text>
                </TouchableOpacity>
              </View>
            )}

            {internalAvailable ? (
              <View style={styles.card} testID="escolha-impressora">
                <Text style={styles.cardTexto}>
                  Esta maquineta tem impressora interna. Onde imprimir:
                </Text>
                <View style={styles.escolhas}>
                  {ESCOLHAS.map((e) => (
                    <Opcao
                      key={e.valor}
                      esticada
                      testID={`impressora-${e.valor}`}
                      titulo={e.rotulo}
                      selecionada={preferencia === e.valor}
                      onPress={() => handleEscolherImpressora(e.valor)}
                    />
                  ))}
                </View>
              </View>
            ) : (
              <View style={styles.card}>
                <Text style={styles.cardTexto}>
                  Este aparelho não tem impressora interna. Use uma impressora Bluetooth.
                </Text>
              </View>
            )}

            <View style={styles.card}>
              <Text style={styles.cardTexto}>Largura do papel da impressora Bluetooth:</Text>
              <View style={styles.escolhas}>
                {LARGURAS.map((l) => (
                  <Opcao
                    key={l.valor}
                    esticada
                    testID={`colunas-${l.valor}`}
                    titulo={l.rotulo}
                    selecionada={colunasBluetooth === l.valor}
                    onPress={() => handleEscolherLargura(l.valor)}
                  />
                ))}
              </View>
              <View style={styles.ajusteLargura}>
                <TouchableOpacity
                  testID="colunas-menos"
                  accessibilityRole="button"
                  accessibilityLabel="Diminuir uma coluna"
                  style={[styles.botaoAjuste, colunasBluetooth <= COLUNAS_MIN && styles.botaoAjusteInativo]}
                  onPress={() => handleEscolherLargura(colunasBluetooth - 1)}
                  disabled={colunasBluetooth <= COLUNAS_MIN}
                >
                  <Ionicons name="remove" size={22} color={cores.texto} />
                </TouchableOpacity>
                <Text style={styles.larguraAtual}>{`${colunasBluetooth} colunas`}</Text>
                <TouchableOpacity
                  testID="colunas-mais"
                  accessibilityRole="button"
                  accessibilityLabel="Aumentar uma coluna"
                  style={[styles.botaoAjuste, colunasBluetooth >= COLUNAS_MAX && styles.botaoAjusteInativo]}
                  onPress={() => handleEscolherLargura(colunasBluetooth + 1)}
                  disabled={colunasBluetooth >= COLUNAS_MAX}
                >
                  <Ionicons name="add" size={22} color={cores.texto} />
                </TouchableOpacity>
              </View>
              <Text style={styles.cardTexto}>
                Outra largura: ajuste com − e + e imprima o cupom de teste. A linha de números deve ocupar a largura
                do papel sem quebrar.
              </Text>
            </View>

            <TouchableOpacity
              testID="abrir-diagnostico"
              accessibilityRole="button"
              style={styles.diagnostico}
              onPress={() => router.push('/conta/diagnostico')}
            >
              <Ionicons name="pulse" size={20} color={cores.link} />
              <Text style={styles.diagnosticoTexto}>Diagnóstico do app</Text>
              <Ionicons name="chevron-forward" size={20} color={cores.textoApoio} />
            </TouchableOpacity>
          </>
        }
        ListEmptyComponent={
          loading ? (
            <View style={styles.centerContainer}>
              <ActivityIndicator size="large" color={cores.texto} />
              <Text style={styles.loadingText}>Buscando dispositivos...</Text>
            </View>
          ) : (
            <View style={styles.centerContainer}>
              <Ionicons name="bluetooth" size={48} color={cores.textoApoio} />
              <Text style={styles.emptyText}>Nenhuma impressora pareada encontrada.</Text>
              <Text style={styles.emptySubText}>
                1. Conceda permissão de Bluetooth ao app.{'\n'}
                2. Pareie a impressora nas configurações do Android.{'\n'}
                3. Toque em Atualizar.
              </Text>
            </View>
          )
        }
      />

      {(connectedDevice || preferred || internalAvailable) && (
        <View style={styles.footer}>
          {connectedDevice && (
            <View style={[styles.footerDesconectar, { flexBasis: 138 * fontScale }]}>
              <Botao variante="contorno" titulo="Desconectar" onPress={handleDisconnect} />
            </View>
          )}
          <View style={[styles.footerImprimir, { flexBasis: 176 * fontScale }]}>
            <Botao
              titulo="Imprimir Cupom de Teste"
              textoCarregando="Imprimindo..."
              carregando={printing}
              onPress={handleTestPrint}
            />
          </View>
        </View>
      )}
    </Screen>
  );
}

const useStyles = criarEstilos((cores) => ({
  container: { flex: 1 },
  title: { ...tipografia.titulo, color: cores.texto },
  card: {
    gap: 10,
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: cores.borda,
    backgroundColor: cores.superficie,
  },
  cardTitulo: { ...tipografia.rotulo, fontSize: 16, lineHeight: 22, color: cores.texto },
  cardTexto: { ...tipografia.apoio, color: cores.textoApoio },
  secao: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
  secaoTitulo: { ...tipografia.secao, flexShrink: 1, color: cores.texto },
  refreshButton: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 8 },
  refreshText: { ...tipografia.rotulo, color: cores.link },
  preferredBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 16,
    paddingRight: 8,
    borderRadius: 14,
    backgroundColor: cores.superficieApoio,
  },
  preferredText: { ...tipografia.apoio, flex: 1, color: cores.texto },
  limpar: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  clearPreferred: { ...tipografia.rotulo, color: cores.link },
  escolhas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  ajusteLargura: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16 },
  botaoAjuste: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: cores.bordaCampo,
  },
  botaoAjusteInativo: { opacity: 0.4 },
  larguraAtual: { ...tipografia.rotulo, fontSize: 16, minWidth: 96, textAlign: 'center', color: cores.texto },
  centerContainer: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 20, gap: 12 },
  loadingText: { ...tipografia.texto, color: cores.textoApoio },
  emptyText: { ...tipografia.texto, fontFamily: fontFamily.forte, color: cores.texto, textAlign: 'center' },
  emptySubText: { ...tipografia.apoio, color: cores.textoApoio, textAlign: 'center' },
  listContainer: { flexGrow: 1, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 24 },
  listHeader: { gap: 12, marginBottom: 16 },
  deviceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 20,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: cores.borda,
    backgroundColor: cores.superficie,
  },
  deviceCardConnected: { backgroundColor: cores.botao, borderColor: cores.botao },
  deviceInfo: { flex: 1, flexDirection: 'row', alignItems: 'center', marginRight: 12 },
  deviceTextContainer: { flex: 1, marginLeft: 12 },
  deviceName: { ...tipografia.rotulo, fontSize: 16, lineHeight: 22, color: cores.texto },
  deviceMac: { ...tipografia.apoio, color: cores.textoApoio },
  textoConectada: { color: cores.botaoTexto },
  // Lado a lado: empilhados, tomariam metade da área útil da maquineta. Só empilham com fonte grande.
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: cores.borda,
  },
  footerDesconectar: { flexGrow: 2 },
  footerImprimir: { flexGrow: 3 },
  diagnostico: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 54,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: cores.superficie,
    borderWidth: 1,
    borderColor: cores.borda,
  },
  diagnosticoTexto: { ...tipografia.rotulo, flex: 1, color: cores.link },
}));
