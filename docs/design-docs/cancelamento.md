---
created: 2026-12-24
status: aceito
tags: [design, pos-venda, cancelamento]
---

# Cancelamento de bilhete

Responsável: dono do produto. Decisão de 2026-12-24 (A09 e A10), no plano `2026-12-22-dt-produto-operacao`.

## Decisão

- **Direto, sem solicitação nem aprovação.** O vendedor cancela o próprio bilhete dentro da
  permissão, do prazo e da cota diária do cadastro. Fora disso é recusado, sem fila de análise.
- **Motivo em texto livre**, de 3 a 200 caracteres. A lista fixa do legado não entra.
- **Sem senha gerencial.** No legado o próprio aparelho comparava a senha, que ficava exposta nele.
  Quem autoriza é o servidor, pelo perfil do usuário.

A regra mora no backend (`PosVenda`, `BilheteRestService::cancelar`, `CancelamentoPainel`) e está em
`../zooloo/docs/product-specs/dominio.md`. Nada mudou nela com esta decisão.

## Transições

```mermaid
stateDiagram-v2
    [*] --> Ativo: venda
    Ativo --> Cancelado: pedido aceito
    Ativo --> Ativo: pedido recusado (422, com motivo)
    Cancelado --> Cancelado: repetição recusada
```

| Situação | Resultado | Caixa |
|---|---|---|
| Vendedor, dentro das regras | cancelado na hora | sai do `total_liquido` e a comissão deixa de contar |
| Sem permissão, prazo esgotado ou cota atingida | recusado | não muda |
| Sorteio encerrado, prêmio pago ou dia fechado | recusado | não muda |
| Repetição depois de cancelado | recusado: `Bilhete já está cancelado` | não muda de novo |
| Instantâneo, pelo app | recusado: o sorteio já foi feito | não muda |
| Instantâneo, pelo painel, Master ou Administrador | cancelado, se não premiado e com o dia aberto | igual ao cancelamento do vendedor |
| Gerente, pelo painel | recusado: `Só Master e Administrador cancelam bilhetes.` | não muda |

Se a resposta de um cancelamento se perder, a repetição é recusada e a venda não é abatida duas vezes.
A mensagem é `Bilhete já está cancelado`, salvo se o vendedor perdeu a permissão nesse intervalo: ela é
conferida antes.

O coletor não confirma cancelamento de pule (A10, 2026-12-24): o cancelamento é direto e não tem etapa
pendente. No caixa e na coleta vale o bilhete já cancelado.
