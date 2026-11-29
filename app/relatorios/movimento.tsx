import { LinhaValor, RelatorioBase, relatorioStyles } from '@/components/relatorio/RelatorioBase';
import { Text } from 'react-native';

export default function MovimentoScreen() {
  return (
    <RelatorioBase tipo="movimento">
      {(r) => (
        <>
          <Text style={relatorioStyles.secao}>Por extração</Text>
          {r.por_extracao.length === 0 ? <Text>Sem vendas no período.</Text> : null}
          {r.por_extracao.map((e) => (
            <LinhaValor
              key={e.extracao_descricao}
              rotulo={e.extracao_descricao}
              valor={e.total_vendido}
            />
          ))}
          <Text style={relatorioStyles.secao}>Por modalidade</Text>
          {r.por_modalidade.length === 0 ? <Text>Sem vendas no período.</Text> : null}
          {r.por_modalidade.map((m) => (
            <LinhaValor key={m.sigla + m.modalidade} rotulo={m.modalidade} valor={m.total_vendido} />
          ))}
          <LinhaValor rotulo="Líquido" valor={r.total_liquido} destaque />
        </>
      )}
    </RelatorioBase>
  );
}
