---
id: ADR-004
data: 2026-12-23
status: aceita
tags: [adr, venda, valores]
---

# ADR-004: A tela estima e orienta; o servidor decide

Responsável: dono do produto (escopo definido no plano `2026-12-22-dt-arquitetura`).

## Contexto

O vendedor precisa ver quanto vai cobrar antes de enviar, e o app precisa evitar erro de digitação.
As regras de dinheiro, porém, moram no backend. Os documentos divergiam: a skill
`zooloo_regras_negocio` mandava validar valor mínimo e máximo no app, e o `plano.md` dizia que o
servidor valida. Faltava registrar o que acontece quando a estimativa e a resposta não batem.

Isso ocorria de verdade: R$ 10,00 rateados em três extrações apareciam como R$ 10,00 no Preview e o
servidor gravava R$ 9,99 (3 × R$ 3,33). Desde 2026-12-24 ele distribui os centavos (A05).

## Decisão

| | O app faz | Só o servidor faz |
|---|---|---|
| **Valores** | soma os valores digitados e mostra o total como estimativa | total, prêmio, comissão e acerto |
| **Entrada** | orienta o formato (dígitos, grupo 01–25, repetidos, valor maior que zero) | valida de novo tudo o que recebe |
| **Restrições** | exibe e antecipa as que o servidor **informou** (`premiacao_maxima`, `qtd_premios`, `qtd_max_palpites`, cotação 0) | limite por palpite, limite de venda, hora limite, dia fechado |

- **Divergência:** vale a resposta. Pule na tela, impressão e detalhe do bilhete usam só os campos
  devolvidos (`total_bilhete`, `total_sorteio`, `premio_total`). O app não corrige, não compensa
  centavos e não mostra a estimativa junto.
- **Recusa:** é final, mesmo depois de uma pré-validação positiva. O app mostra o motivo recebido,
  não emite comprovante e mantém as apostas no carrinho. No reenvio de uma venda pendente, elas
  voltam ao carrinho se couberem; se não (outro jogo ou limite de itens), o app avisa para refazê-las.
- **Valor mínimo e máximo:** o app só exige valor maior que zero. O limite por palpite (área ou
  modalidade) e o de venda são do `BilheteRestService` (`validar` e `registrar`), que devolve a
  mensagem pronta (CR-13, 2026-12-21). O valor mínimo por modalidade (A02, 2026-12-24) segue a mesma regra.
- **Envio:** cada jogo leva `valor_palpite` e `rateado` (divisão entre **colocações**, feita no
  servidor; em duque, terno e passe o intervalo é uma janela e conta como uma colocação). No
  rateio entre **extrações**, o app envia o valor digitado e a lista de extrações (`ratear_sorteios`);
  quem divide é o servidor (A05, 2026-12-24). O envio não leva total, prêmio nem comissão.
- **Confirmação:** o diálogo antes de enviar mostra a soma da tela como "Total estimado" (A13).
- **Exceção encerrada (2026-12-24, A14):** o "possível retorno" da cartela de Quininha, Seninha e
  Lotinha, calculado no app desde 2026-12-01, foi removido por decisão do dono do produto. A tela
  mostra só o multiplicador recebido ("paga 4.000x"). Se o número voltar, vem pronto do backend.

O limite de 150 itens por carrinho é técnico, não comercial, e continua no app.

## Consequências

- Restrição comercial nova nasce no backend. O app só a antecipa se o contrato a informar.
- O total do Preview pode diferir do pule por centavos. O valor a cobrar é o do pule.
- A estimativa acompanha a venda pendente ([ADR-001](ADR-001-venda-sem-offline.md)) só para
  identificá-la, com o rótulo "total estimado".
- Verificação: `__tests__/app/preview-valores.test.tsx` cobre a divergência acima, o conteúdo do
  envio e a recusa. Conta nova de prêmio ou comissão em outra tela depende de revisão.

## Alternativas consideradas

- **Validar mínimo e máximo no app** — duplicaria a regra. O limite muda por área e pode mudar com a
  tela aberta: o app recusaria venda válida ou prometeria uma que o servidor nega.
- **Não mostrar total antes do envio** — o vendedor não teria quanto cobrar nem como conferir.
- **Usar o `total_bilhete` do `validar` como total do Preview** — exigiria uma chamada a cada mudança
  no carrinho e ainda não garantiria o `registrar`, que relê limites e horários.
