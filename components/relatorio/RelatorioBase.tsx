import { tipografia } from '@/assets/styles/tipografia';
import { SeletorFaixaDatas } from '@/components/SeletorFaixaDatas';
import { Botao } from '@/components/ui/botao';
import { ErroComRepetir } from '@/components/ui/erro-com-repetir';
import { Icone } from '@/components/ui/icone';
import { Opcao } from '@/components/ui/opcao';
import { Screen } from '@/components/ui/screen';
import { criarEstilos, useTema } from '@/hooks/use-tema';
import { PrinterService } from '@/services/PrinterService';
import { RelatorioService, type FaixaRelatorio } from '@/services/relatorioService';
import type { ResumoCaixaResponse } from '@/types/relatorio';
import { formatarMoeda, intervaloDoPeriodo, type PeriodoBilhetes } from '@/utils/bilheteHelpers';
import { gerarLinhasRelatorio, rotuloPeriodo, type TipoRelatorio } from '@/utils/relatorioHelpers';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  Text,
  View,
} from 'react-native';

const PERIODOS: { valor: PeriodoBilhetes; rotulo: string }[] = [
  { valor: 'hoje', rotulo: 'Hoje' },
  { valor: '7dias', rotulo: '7 dias' },
  { valor: '30dias', rotulo: '30 dias' },
];

type Props = {
  tipo: TipoRelatorio;
  children: (resumo: ResumoCaixaResponse) => ReactNode;
};

/** Filtro de período (padrão "hoje"), consulta, estados de carga/erro e impressão. */
export function RelatorioBase({ tipo, children }: Props) {
  const styles = useStyles();
  const { cores } = useTema();
  const [periodo, setPeriodo] = useState<PeriodoBilhetes | FaixaRelatorio>('hoje');
  const [escolhendoFaixa, setEscolhendoFaixa] = useState(false);
  const faixa = typeof periodo === 'string' ? null : periodo;
  const [resumo, setResumo] = useState<ResumoCaixaResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [imprimindo, setImprimindo] = useState(false);
  // Descarta respostas de um período já superado.
  const requisicao = useRef(0);
  // Trava síncrona: dois toques antes do re-render não imprimem duas vezes.
  const imprimindoRef = useRef(false);

  const carregar = useCallback(async () => {
    const id = ++requisicao.current;
    setLoading(true);
    setError(null);
    try {
      const r = await RelatorioService.resumo(periodo);
      if (id === requisicao.current) setResumo(r);
    } catch (e) {
      if (id === requisicao.current) {
        setResumo(null);
        setError(e instanceof Error ? e.message : 'Erro ao carregar o relatório.');
      }
    } finally {
      if (id === requisicao.current) setLoading(false);
    }
  }, [periodo]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const imprimir = async () => {
    if (!resumo || imprimindoRef.current) return;
    imprimindoRef.current = true;
    setImprimindo(true);
    try {
      const colunas = await PrinterService.colunasDoBackend();
      const r = await PrinterService.imprimir(gerarLinhasRelatorio(tipo, resumo, { colunas }));
      if (!r.ok) {
        Alert.alert('Impressão', r.mensagem);
      }
    } finally {
      imprimindoRef.current = false;
      setImprimindo(false);
    }
  };

  return (
    <Screen safe="withHeader" contentStyle={styles.content}>
      <View style={styles.chips}>
        {PERIODOS.map((p) => (
          <Opcao key={p.valor} titulo={p.rotulo} selecionada={periodo === p.valor} onPress={() => setPeriodo(p.valor)} />
        ))}
        <Opcao titulo="Período..." selecionada={!!faixa} onPress={() => setEscolhendoFaixa(true)} />
      </View>
      {escolhendoFaixa ? (
        <SeletorFaixaDatas
          hoje={intervaloDoPeriodo('hoje').dataFim}
          inicio={faixa?.data_inicio}
          fim={faixa?.data_fim}
          onAplicar={(data_inicio, data_fim) => {
            setPeriodo({ data_inicio, data_fim });
            setEscolhendoFaixa(false);
          }}
          onFechar={() => setEscolhendoFaixa(false)}
        />
      ) : null}

      {loading ? (
        <View style={styles.center} testID="loading-indicator">
          <ActivityIndicator size="large" color={cores.texto} />
        </View>
      ) : error ? (
        <View style={styles.center}>
          <ErroComRepetir mensagem={error} onRepetir={carregar} />
        </View>
      ) : resumo ? (
        <>
          <ScrollView contentContainerStyle={styles.corpo}>
            <Text style={styles.periodo}>{rotuloPeriodo(resumo.data_inicio, resumo.data_fim)}</Text>
            {children(resumo)}
          </ScrollView>
          <Botao
            titulo="Imprimir"
            onPress={imprimir}
            carregando={imprimindo}
            icone={<Icone nome="imprimir" tamanho={22} cor={cores.botaoTexto} />}
          />
        </>
      ) : null}
    </Screen>
  );
}

/** Linha "rótulo ... valor" das telas de relatório. */
export function LinhaValor({
  rotulo,
  valor,
  destaque,
}: {
  rotulo: string;
  /** `null` = o backend não devolveu o valor: mostra "—". */
  valor: number | null;
  destaque?: boolean;
}) {
  const styles = useStyles();
  return (
    <View style={styles.linha}>
      <Text style={[styles.linhaRotulo, destaque && styles.rotuloDestaque]}>{rotulo}</Text>
      <Text style={[styles.linhaValor, destaque && styles.valorDestaque]}>{valor === null ? '—' : formatarMoeda(valor)}</Text>
    </View>
  );
}

export function SecaoRelatorio({ titulo }: { titulo: string }) {
  const styles = useStyles();
  return <Text style={styles.secao}>{titulo}</Text>;
}

export function AvisoRelatorio({ texto }: { texto: string }) {
  const styles = useStyles();
  return <Text style={styles.aviso}>{texto}</Text>;
}

const useStyles = criarEstilos((cores) => ({
  content: { padding: 16 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  corpo: { paddingBottom: 16 },
  periodo: { ...tipografia.apoio, color: cores.textoApoio, marginBottom: 8 },
  secao: { ...tipografia.secao, color: cores.texto, marginTop: 20 },
  aviso: { ...tipografia.texto, color: cores.textoApoio, paddingVertical: 8 },
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: cores.borda,
  },
  linhaRotulo: { ...tipografia.texto, flex: 1, color: cores.texto },
  linhaValor: { ...tipografia.valor, fontSize: 18, lineHeight: 24, textAlign: 'right', color: cores.texto },
  rotuloDestaque: { ...tipografia.rotulo, fontSize: 17, lineHeight: 24 },
  valorDestaque: { fontSize: 24, lineHeight: 30 },
}));
