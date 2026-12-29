import { AvisoRelatorio, LinhaValor, RelatorioBase, SecaoRelatorio } from '@/components/relatorio/RelatorioBase';

export default function MovimentoScreen() {
  return (
    <RelatorioBase tipo="movimento">
      {(r) => (
        <>
          <SecaoRelatorio titulo="Por extração" />
          {r.por_extracao.length === 0 ? <AvisoRelatorio texto="Sem vendas no período." /> : null}
          {r.por_extracao.map((e) => (
            <LinhaValor
              key={e.extracao_id}
              rotulo={`${e.extracao_descricao} (${e.qtde_bilhetes})`}
              valor={e.total_vendido}
            />
          ))}
          <SecaoRelatorio titulo="Por modalidade" />
          {r.por_modalidade.length === 0 ? <AvisoRelatorio texto="Sem vendas no período." /> : null}
          {r.por_modalidade.map((m) => (
            <LinhaValor
              key={m.modalidade_id}
              rotulo={`${m.sigla} ${m.modalidade} (${m.qtde_bilhetes})`}
              valor={m.total_vendido}
            />
          ))}
          <LinhaValor rotulo="Líquido" valor={r.total_liquido} destaque />
        </>
      )}
    </RelatorioBase>
  );
}
