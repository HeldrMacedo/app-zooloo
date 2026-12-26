import { LinhaValor, RelatorioBase } from '@/components/relatorio/RelatorioBase';

export default function CaixaScreen() {
  return (
    <RelatorioBase tipo="caixa">
      {(r) => (
        <>
          <LinhaValor rotulo={`Vendas (${r.qtde_bilhetes} bilhetes)`} valor={r.total_vendido} />
          <LinhaValor rotulo={`Cancelamentos (${r.qtde_cancelados})`} valor={r.total_cancelado} />
          <LinhaValor rotulo="Líquido" valor={r.total_liquido} />
          {r.total_pix ? <LinhaValor rotulo="Pix (na conta da banca)" valor={r.total_pix} /> : null}
          <LinhaValor rotulo="Prêmios pagos" valor={r.total_premios_pagos} />
          {r.exibe_comissao === 'S' ? <LinhaValor rotulo="Comissão" valor={r.total_comissao} /> : null}
          <LinhaValor rotulo="Saldo" valor={r.saldo_liquido} destaque />
        </>
      )}
    </RelatorioBase>
  );
}
