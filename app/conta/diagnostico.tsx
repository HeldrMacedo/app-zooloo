import { colors } from '@/assets/styles/colors';
import { ROTULO_CONEXAO } from '@/components/IndicadorConexao';
import { Screen } from '@/components/ui/screen';
import { useAppVersao } from '@/context/AppVersaoContext';
import { useAuth } from '@/context/AuthContext';
import { PreferenciaImpressora, PrinterBackend, PrinterService } from '@/services/PrinterService';
import { verificarConexao } from '@/services/appVersao';
import { ErroConexao, TipoErro, useConectividade, useUltimoErro } from '@/services/conectividade';
import { getDeviceSerial } from '@/services/deviceSerial';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

const SITUACAO_VERSAO = { ok: 'Em dia', disponivel: 'Atualização disponível', obrigatoria: 'Atualização obrigatória' };

const TIPO_ERRO: Record<TipoErro, string> = {
  transporte: 'Falha de conexão',
  servidor: 'Erro do servidor',
  'resposta-invalida': 'Resposta inválida',
  recusa: 'Pedido recusado',
};

const BACKEND: Record<PrinterBackend, string> = { internal: 'Interna', bluetooth: 'Bluetooth' };

interface Impressora {
  preferencia: PreferenciaImpressora;
  backend: PrinterBackend;
  bluetooth: string | null;
  conectada: boolean;
}

const dataHora = (ms: number | null) => (ms === null ? '—' : new Date(ms).toLocaleString('pt-BR'));

const textoErro = (e: ErroConexao | null) =>
  e ? `${TIPO_ERRO[e.tipo]}${e.httpStatus ? ` (HTTP ${e.httpStatus})` : ''} · ${dataHora(e.em)}` : 'Nenhum';

const Linha = ({ rotulo, valor }: { rotulo: string; valor: string }) => (
  <View style={styles.linha}>
    <Text style={styles.rotulo}>{rotulo}</Text>
    <Text style={styles.valor} selectable>
      {valor}
    </Text>
  </View>
);

/** Só leitura: abrir a tela não conecta a impressora, não imprime e não chama o servidor. */
export default function DiagnosticoScreen() {
  const { instalada, info, situacao: versao } = useAppVersao();
  const { terminal } = useAuth();
  const { situacao, ultimaResposta, ultimaVerificacao } = useConectividade();
  const erro = useUltimoErro();
  const [serial, setSerial] = useState<string | null>(null);
  const [impressora, setImpressora] = useState<Impressora | null>(null);
  const [testando, setTestando] = useState(false);
  const emTeste = useRef(false);

  useFocusEffect(
    useCallback(() => {
      let ativo = true;
      getDeviceSerial()
        .then((s) => ativo && setSerial(s))
        .catch(() => {});
      Promise.all([
        PrinterService.getPreferenciaImpressora(),
        PrinterService.resolverBackend(),
        PrinterService.getPreferredPrinter(),
        PrinterService.isConnected(),
      ])
        .then(([preferencia, backend, preferida, conectada]) => {
          if (ativo) setImpressora({ preferencia, backend, bluetooth: preferida?.name ?? null, conectada });
        })
        .catch(() => {});
      return () => {
        ativo = false;
      };
    }, []),
  );

  const testar = async () => {
    if (emTeste.current) return;
    emTeste.current = true;
    setTestando(true);
    await verificarConexao();
    emTeste.current = false;
    setTestando(false);
  };

  return (
    <Screen safe="withHeader" contentStyle={styles.content}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.cartao}>
          <Linha rotulo="Servidor" valor={situacao === 'desconhecida' ? 'Ainda sem resposta' : ROTULO_CONEXAO[situacao]} />
          <Linha rotulo="Última resposta" valor={dataHora(ultimaResposta)} />
          <Linha rotulo="Última verificação" valor={dataHora(ultimaVerificacao)} />
          <Linha rotulo="Último erro" valor={textoErro(erro)} />
        </View>

        <TouchableOpacity
          testID="testar-conexao"
          accessibilityRole="button"
          style={[styles.botao, testando && styles.botaoInativo]}
          onPress={testar}
          disabled={testando}
        >
          {testando && <ActivityIndicator color={colors.white} />}
          <Text style={styles.botaoTexto}>{testando ? 'Testando...' : 'Testar conexão'}</Text>
        </TouchableOpacity>

        <View style={styles.cartao}>
          <Linha rotulo="Versão instalada" valor={instalada === null ? '—' : String(instalada)} />
          <Linha rotulo="Situação da versão" valor={info && instalada !== null ? SITUACAO_VERSAO[versao] : 'Não verificada'} />
          <Linha rotulo="Serial do aparelho" valor={serial ?? '—'} />
          {terminal && serial && terminal.serial !== serial ? (
            <Linha rotulo="Serial da sessão" valor={terminal.serial} />
          ) : null}
        </View>

        {impressora && (
          <View style={styles.cartao}>
            <Linha
              rotulo="Impressora escolhida"
              valor={
                impressora.preferencia === 'auto'
                  ? `Automática (${BACKEND[impressora.backend]})`
                  : BACKEND[impressora.backend]
              }
            />
            {impressora.backend === 'bluetooth' && (
              <>
                <Linha rotulo="Bluetooth preferida" valor={impressora.bluetooth ?? 'Nenhuma'} />
                <Linha rotulo="Conexão Bluetooth" valor={impressora.conectada ? 'Conectada' : 'Não conectada'} />
              </>
            )}
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { backgroundColor: colors.gray[50] },
  scroll: { padding: 16, gap: 16 },
  cartao: {
    backgroundColor: colors.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border.light,
    paddingHorizontal: 16,
  },
  linha: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border.light,
  },
  rotulo: { fontSize: 15, color: colors.gray[600] },
  valor: { flexShrink: 1, fontSize: 15, fontWeight: '600', color: colors.gray[900], textAlign: 'right' },
  botao: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 10,
    backgroundColor: colors.blue[600],
  },
  botaoInativo: { opacity: 0.7 },
  botaoTexto: { color: colors.white, fontSize: 16, fontWeight: '600' },
});
