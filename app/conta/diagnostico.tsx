import { tipografia } from '@/assets/styles/tipografia';
import { ROTULO_CONEXAO } from '@/components/IndicadorConexao';
import { Botao } from '@/components/ui/botao';
import { Screen } from '@/components/ui/screen';
import { useAppVersao } from '@/context/AppVersaoContext';
import { useAuth } from '@/context/AuthContext';
import { PreferenciaImpressora, PrinterBackend, PrinterService } from '@/services/PrinterService';
import { verificarConexao } from '@/services/appVersao';
import { ErroConexao, TipoErro, useConectividade, useUltimoErro } from '@/services/conectividade';
import { criarEstilos } from '@/hooks/use-tema';
import { getDeviceSerial } from '@/services/deviceSerial';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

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

const Linha = ({ rotulo, valor }: { rotulo: string; valor: string }) => {
  const styles = useStyles();
  return (
    <View style={styles.linha}>
      <Text style={styles.rotulo}>{rotulo}</Text>
      <Text style={styles.valor} selectable>
        {valor}
      </Text>
    </View>
  );
};

/** Só leitura: abrir a tela não conecta a impressora, não imprime e não chama o servidor. */
export default function DiagnosticoScreen() {
  const styles = useStyles();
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
    <Screen safe="withHeader">
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.cartao}>
          <Linha rotulo="Servidor" valor={situacao === 'desconhecida' ? 'Ainda sem resposta' : ROTULO_CONEXAO[situacao]} />
          <Linha rotulo="Última resposta" valor={dataHora(ultimaResposta)} />
          <Linha rotulo="Última verificação" valor={dataHora(ultimaVerificacao)} />
          <Linha rotulo="Último erro" valor={textoErro(erro)} />
        </View>

        <Botao
          testID="testar-conexao"
          titulo="Testar conexão"
          textoCarregando="Testando..."
          carregando={testando}
          onPress={testar}
        />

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

const useStyles = criarEstilos((cores) => ({
  scroll: { padding: 16, gap: 16 },
  cartao: {
    backgroundColor: cores.superficie,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: cores.borda,
    paddingHorizontal: 16,
  },
  linha: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: cores.borda,
  },
  rotulo: { ...tipografia.texto, fontSize: 15, lineHeight: 20, flexShrink: 1, color: cores.textoApoio },
  valor: { ...tipografia.rotulo, flexShrink: 1, color: cores.texto, textAlign: 'right' },
}));
