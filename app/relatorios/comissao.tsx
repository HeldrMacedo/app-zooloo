import { AvisoRelatorio, LinhaValor, RelatorioBase } from '@/components/relatorio/RelatorioBase';

export default function ComissaoScreen() {
  return (
    <RelatorioBase tipo="comissao">
      {(r) =>
        r.exibe_comissao === 'S' ? (
          <>
            <LinhaValor rotulo="Vendido" valor={r.total_vendido} />
            <LinhaValor rotulo="Cancelado" valor={r.total_cancelado} />
            <LinhaValor rotulo="Comissão" valor={r.total_comissao} destaque />
          </>
        ) : (
          <AvisoRelatorio texto="Comissão não habilitada para este vendedor." />
        )
      }
    </RelatorioBase>
  );
}
