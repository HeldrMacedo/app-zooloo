import { criarEstilos } from '@/hooks/use-tema';
import type { ResultadosResponse } from '@/types/resultado';
import { formatarDataBR } from '@/utils/datasSorteio';
import { linhaPremio, rotuloExtracao } from '@/utils/resultadoHelpers';
import type { Ref } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';

const mono = Platform.OS === 'ios' ? 'Courier' : 'monospace';

type Props = { resposta: ResultadosResponse; nomeJogo?: string; ref?: Ref<View> };

/** Os resultados do dia em papel: é a imagem compartilhada, igual nos dois temas. */
export function CupomResultados({ resposta, nomeJogo, ref }: Props) {
  const styles = useStyles();
  return (
    // collapsable={false}: no Android a View precisa existir nativamente para virar imagem.
    <View ref={ref} collapsable={false} testID="resultados-cupom" style={styles.cupom}>
      <Text style={[styles.mono, styles.titulo]}>ZOOLOO - RESULTADOS</Text>
      {nomeJogo ? <Text style={[styles.mono, styles.titulo]}>{nomeJogo.toUpperCase()}</Text> : null}
      <Text style={[styles.mono, styles.subtitulo]}>{formatarDataBR(resposta.data)}</Text>
      {resposta.resultados.map((s) => (
        <View key={s.sorteio_id} style={styles.sorteio}>
          <Text style={[styles.mono, styles.extracao]}>{rotuloExtracao(s)}</Text>
          {s.numeros.map((n) => (
            <Text key={n.posicao} style={[styles.mono, n.posicao === 1 && styles.primeiro]}>
              {linhaPremio(n)}
            </Text>
          ))}
        </View>
      ))}
    </View>
  );
}

const useStyles = criarEstilos((cores) => ({
  cupom: {
    width: '100%',
    maxWidth: 360,
    padding: 16,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: cores.recibo.borda,
    backgroundColor: cores.recibo.papel,
  },
  mono: { fontFamily: mono, fontSize: 14, lineHeight: 20, color: cores.recibo.texto },
  titulo: { textAlign: 'center', fontWeight: '700', fontSize: 15 },
  subtitulo: { textAlign: 'center', marginBottom: 8 },
  sorteio: { paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: cores.recibo.divisor },
  extracao: { fontWeight: '700', marginBottom: 2 },
  primeiro: { fontWeight: '700' },
}));
