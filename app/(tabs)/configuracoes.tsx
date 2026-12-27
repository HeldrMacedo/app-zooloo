import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { colors } from '@/assets/styles/colors';
import { Screen } from '@/components/ui/screen';
import {
  PreferenciaImpressora,
  PreferredPrinter,
  PrinterService,
} from '@/services/PrinterService';
import { COLUNAS_MAX, COLUNAS_MIN, quebrarTexto } from '@/utils/comprovante';
import { BluetoothDevice } from '@/modules/zooloo-printer';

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
  const [devices, setDevices] = useState<BluetoothDevice[]>([]);
  const [loading, setLoading] = useState(true);
  const [connectingTo, setConnectingTo] = useState<string | null>(null);
  const [connectedDevice, setConnectedDevice] = useState<string | null>(null);
  const [preferred, setPreferred] = useState<PreferredPrinter | null>(null);
  const [printing, setPrinting] = useState(false);
  const [internalAvailable, setInternalAvailable] = useState(false);
  const [preferencia, setPreferencia] = useState<PreferenciaImpressora>('auto');
  const [colunasBluetooth, setColunasBluetooth] = useState(32);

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
      >
        <View style={styles.deviceInfo}>
          <Ionicons
            name="print-outline"
            size={24}
            color={isConnected ? colors.white : colors.gray[700]}
          />
          <View style={styles.deviceTextContainer}>
            <Text
              style={[styles.deviceName, isConnected && styles.textWhite]}
              numberOfLines={2}
            >
              {item.name}
              {isPreferred && !isConnected ? ' (preferida)' : ''}
            </Text>
            <Text
              style={[styles.deviceMac, isConnected && styles.textWhite]}
              numberOfLines={1}
            >
              {item.macAddress}
            </Text>
          </View>
        </View>

        {isConnecting ? (
          <ActivityIndicator color={isConnected ? colors.white : colors.blue[500]} />
        ) : (
          <Ionicons
            name={isConnected ? 'checkmark-circle' : 'chevron-forward'}
            size={24}
            color={isConnected ? colors.white : colors.gray[400]}
          />
        )}
      </TouchableOpacity>
    );
  };

  return (
    <Screen safe="withTabBar" contentStyle={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Impressoras Bluetooth</Text>
        <TouchableOpacity onPress={loadDevices} style={styles.refreshButton}>
          <Ionicons name="refresh" size={20} color={colors.blue[600]} />
          <Text style={styles.refreshText}>Atualizar</Text>
        </TouchableOpacity>
      </View>

      {/* Os controles rolam com a lista: em maquineta de tela baixa, fixos, não sobraria espaço para ela. */}
      <FlatList
        data={loading ? [] : devices}
        keyExtractor={(item) => item.macAddress}
        renderItem={renderItem}
        contentContainerStyle={styles.listContainer}
        ListHeaderComponentStyle={styles.listHeader}
        ListHeaderComponent={
          <>
            {preferred && (
              <View style={styles.preferredBanner}>
                <Ionicons name="star" size={16} color={colors.blue[600]} />
                <Text style={styles.preferredText} numberOfLines={2}>
                  Preferida: {preferred.name} ({preferred.macAddress})
                </Text>
                <TouchableOpacity onPress={handleClearPreferred} hitSlop={8}>
                  <Text style={styles.clearPreferred}>Limpar</Text>
                </TouchableOpacity>
              </View>
            )}

            {internalAvailable ? (
              <View style={styles.internalBanner} testID="escolha-impressora">
                <Text style={styles.internalBannerText}>
                  Esta maquineta tem impressora interna. Onde imprimir:
                </Text>
                <View style={styles.escolhas}>
                  {ESCOLHAS.map((e) => (
                    <TouchableOpacity
                      key={e.valor}
                      testID={`impressora-${e.valor}`}
                      style={[styles.escolha, preferencia === e.valor && styles.escolhaAtiva]}
                      onPress={() => handleEscolherImpressora(e.valor)}
                    >
                      <Text style={[styles.escolhaTexto, preferencia === e.valor && styles.textWhite]}>
                        {e.rotulo}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            ) : (
              <View style={styles.internalBanner}>
                <Text style={styles.internalBannerText}>
                  Este aparelho não tem impressora interna. Use uma impressora Bluetooth.
                </Text>
              </View>
            )}

            <View style={styles.internalBanner}>
              <Text style={styles.internalBannerText}>Largura do papel da impressora Bluetooth:</Text>
              <View style={styles.escolhas}>
                {LARGURAS.map((l) => (
                  <TouchableOpacity
                    key={l.valor}
                    testID={`colunas-${l.valor}`}
                    style={[styles.escolha, colunasBluetooth === l.valor && styles.escolhaAtiva]}
                    onPress={() => handleEscolherLargura(l.valor)}
                  >
                    <Text style={[styles.escolhaTexto, colunasBluetooth === l.valor && styles.textWhite]}>
                      {l.rotulo}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={styles.ajusteLargura}>
                <TouchableOpacity
                  testID="colunas-menos"
                  accessibilityRole="button"
                  accessibilityLabel="Diminuir uma coluna"
                  style={[styles.botaoAjuste, colunasBluetooth <= COLUNAS_MIN && styles.testButtonDisabled]}
                  onPress={() => handleEscolherLargura(colunasBluetooth - 1)}
                  disabled={colunasBluetooth <= COLUNAS_MIN}
                >
                  <Ionicons name="remove" size={22} color={colors.gray[700]} />
                </TouchableOpacity>
                <Text style={styles.larguraAtual}>{`${colunasBluetooth} colunas`}</Text>
                <TouchableOpacity
                  testID="colunas-mais"
                  accessibilityRole="button"
                  accessibilityLabel="Aumentar uma coluna"
                  style={[styles.botaoAjuste, colunasBluetooth >= COLUNAS_MAX && styles.testButtonDisabled]}
                  onPress={() => handleEscolherLargura(colunasBluetooth + 1)}
                  disabled={colunasBluetooth >= COLUNAS_MAX}
                >
                  <Ionicons name="add" size={22} color={colors.gray[700]} />
                </TouchableOpacity>
              </View>
              <Text style={styles.internalBannerText}>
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
              <Ionicons name="pulse-outline" size={20} color={colors.blue[600]} />
              <Text style={styles.diagnosticoTexto}>Diagnóstico do app</Text>
              <Ionicons name="chevron-forward" size={20} color={colors.gray[400]} />
            </TouchableOpacity>
          </>
        }
        ListEmptyComponent={
          loading ? (
            <View style={styles.centerContainer}>
              <ActivityIndicator size="large" color={colors.blue[500]} />
              <Text style={styles.loadingText}>Buscando dispositivos...</Text>
            </View>
          ) : (
            <View style={styles.centerContainer}>
              <Ionicons name="bluetooth-outline" size={48} color={colors.gray[400]} />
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
            <TouchableOpacity style={styles.disconnectButton} onPress={handleDisconnect}>
              <Ionicons name="close-circle-outline" size={20} color={colors.gray[700]} />
              <Text style={styles.disconnectButtonText}>Desconectar</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={[styles.testButton, printing && styles.testButtonDisabled]}
            onPress={handleTestPrint}
            disabled={printing}
          >
            {printing ? (
              <ActivityIndicator color={colors.white} style={{ marginRight: 8 }} />
            ) : (
              <Ionicons
                name="receipt-outline"
                size={20}
                color={colors.white}
                style={{ marginRight: 8 }}
              />
            )}
            <Text style={styles.testButtonText}>
              {printing ? 'Imprimindo...' : 'Imprimir Cupom de Teste'}
            </Text>
          </TouchableOpacity>
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background.screen,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    backgroundColor: colors.background.card,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.light,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.gray[800],
  },
  refreshButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
    backgroundColor: colors.blue[50],
    borderRadius: 8,
  },
  refreshText: {
    marginLeft: 4,
    color: colors.blue[600],
    fontWeight: '600',
  },
  preferredBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: colors.blue[50],
    borderBottomWidth: 1,
    borderBottomColor: colors.border.light,
  },
  preferredText: {
    flex: 1,
    fontSize: 13,
    color: colors.gray[700],
  },
  clearPreferred: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.blue[600],
  },
  internalBanner: {
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: colors.gray[50],
    borderBottomWidth: 1,
    borderBottomColor: colors.border.light,
  },
  escolhas: {
    flexDirection: 'row',
    gap: 8,
  },
  escolha: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border.default,
    backgroundColor: colors.white,
  },
  ajusteLargura: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  botaoAjuste: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border.default,
    backgroundColor: colors.white,
  },
  larguraAtual: {
    minWidth: 96,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '700',
    color: colors.gray[800],
  },
  escolhaAtiva: {
    backgroundColor: colors.blue[600],
    borderColor: colors.blue[600],
  },
  escolhaTexto: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.gray[700],
  },
  internalBannerText: {
    fontSize: 12,
    lineHeight: 18,
    color: colors.gray[600],
  },
  centerContainer: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  loadingText: {
    marginTop: 12,
    color: colors.gray[600],
    fontSize: 16,
  },
  emptyText: {
    marginTop: 16,
    fontSize: 16,
    fontWeight: 'bold',
    color: colors.gray[700],
    textAlign: 'center',
  },
  emptySubText: {
    marginTop: 8,
    fontSize: 14,
    color: colors.gray[500],
    textAlign: 'center',
    lineHeight: 22,
  },
  listContainer: {
    flexGrow: 1,
    paddingBottom: 24,
  },
  listHeader: {
    marginBottom: 16,
  },
  deviceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.background.card,
    padding: 16,
    borderRadius: 12,
    marginHorizontal: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border.light,
    elevation: 2,
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  deviceCardConnected: {
    backgroundColor: colors.blue[500],
    borderColor: colors.blue[600],
  },
  deviceInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 12,
  },
  deviceTextContainer: {
    flex: 1,
    marginLeft: 12,
  },
  deviceName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: colors.gray[800],
  },
  deviceMac: {
    fontSize: 12,
    color: colors.gray[500],
    marginTop: 2,
  },
  textWhite: {
    color: colors.white,
  },
  footer: {
    padding: 16,
    backgroundColor: colors.background.card,
    borderTopWidth: 1,
    borderTopColor: colors.border.light,
    gap: 10,
  },
  disconnectButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border.light,
    backgroundColor: colors.gray[50],
  },
  disconnectButtonText: {
    color: colors.gray[700],
    fontSize: 15,
    fontWeight: '600',
  },
  diagnostico: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    margin: 16,
    padding: 14,
    borderRadius: 10,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border.light,
  },
  diagnosticoTexto: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.blue[600] },
  testButton: {
    flexDirection: 'row',
    backgroundColor: colors.green[600],
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  testButtonDisabled: {
    opacity: 0.7,
  },
  testButtonText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: 'bold',
  },
});
