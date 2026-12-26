---
created: 2026-11-26
updated: 2026-12-26
fase: Fase 4
status: concluido
branch: feat/meio-pagamento-pix
tags: [tarefa, status/concluido, venda, financeiro]
---

# Meio de pagamento na venda: Pix (InfinitePay) ou dinheiro

Ao tocar em **Confirmar e Enviar** no carrinho (`app/aposta/preview.tsx`, `handleConfirmar`),
o app abre um modal perguntando como o apostador vai pagar: **Pix** (via Checkout Integrado
da InfinitePay) ou **Dinheiro**. Os meios disponíveis são ativados/desativados no backend.
No legado o equivalente é `MeioPagamentoActivity` + `pagamentopixqrcode/` +
`verificastatusqrcode/`.

## O que a InfinitePay permite (doc: https://www.infinitepay.io/checkout-documentacao)

Lido em 2026-11-26. Conferir de novo antes de implementar.

- Meu handle: helder-macedo
- Só dois endpoints: `POST https://api.checkout.infinitepay.io/links` (cria link de checkout)
  e `POST .../payment_check` (consulta). Não há cancelar, estornar nem buscar link por `order_nsu`.
- Autenticação por `handle` (InfiniteTag sem `$`) no body, ou `X-Api-Key: inchk_...`.
  A chave só é exigida para `options`. **Chave e handle ficam só no backend.**
- `items[].price` em **centavos**; mínimo R$ 1,00 por pagamento.
- `order_nsu` é nosso identificador do pedido; repetir com o mesmo conteúdo pode devolver o
  mesmo link (útil para idempotência).
- `options` (exige API key): `payment_methods_enabled` (cartão sempre ligado, só Pix liga/desliga),
  `single_payment: true` (senão o link aceita vários pagamentos), `valid_until` (ISO 8601).
- Webhook (`webhook_url` ou `webhook.url` + `events`) **não é assinado**: todo aviso tem de
  ser confirmado com `payment_check` (`handle`, `order_nsu`, `transaction_nsu`, `slug`).
  Responder 200 em menos de 1 s; não-2xx gera reenvio.
- `payment_check` responde 200 mesmo quando não bate; olhar `success` e `paid`. `paid_amount`
  pode ser maior que `amount` (juros de parcelamento repassados) — não exigir igualdade.
- **A API não devolve o código Pix nem o QR do Pix.** O pagamento acontece na página de
  checkout da InfinitePay (não pode ser embutida em iframe/modal).
- **Não existe modo só-Pix:** o apostador pode pagar com cartão no mesmo link.
- Sem sandbox: teste é compra real de valor baixo + estorno pelo app InfinitePay.
- O nome do campo da URL na resposta de `/links` não está na doc — descobrir no primeiro teste real.

## Decisões de negócio (2026-11-26)

- **Ativo/inativo:** as configurações de meio de pagamento permitem bloquear por **banca**,
  **área** e **vendedor**. Regra adotada: o meio está disponível para o vendedor só se não
  estiver bloqueado em nenhum dos três níveis (o bloqueio mais restritivo vence).
- **Prazo para pagar:** **5 minutos** a partir da criação do link. Vai em `valid_until` e no
  job de expiração do backend.
- **Pagamento confirmado depois da hora-limite do sorteio:** o backend **cancela o bilhete**;
  o **estorno é manual** (pelo app InfinitePay), porque a API não estorna. O cancelamento
  precisa ficar visível no admin como "pago — estornar" para o operador não esquecer.
- **Somente Pix, escolhido pelo vendedor.** Quem opera o app e abre o checkout é o vendedor,
  não o apostador. O vendedor abre a página de checkout na própria maquineta, escolhe Pix e
  mostra o QR Pix gerado pela InfinitePay; o apostador só lê esse QR com o app do banco. O
  apostador nunca vê a opção de cartão.
  A InfinitePay não permite desligar o cartão no link (`payment_methods_enabled` só
  liga/desliga o Pix), então fica uma **rede de segurança** barata no backend:
  - mandar `payment_methods_enabled: ["pix"]` (se a API passar a aceitar, já vale);
  - se `payment_check` voltar com `capture_method` diferente de `"pix"` (vendedor tocou em
    cartão por engano), o backend **não ativa o bilhete**: cancela e marca "pago com cartão —
    estornar", mesmo tratamento do pagamento fora da hora-limite.

## Decisões na implementação (2026-12-26)

Valem no lugar do que o resto do plano disser de diferente. Desenho final na ADR-003 do backend
(`../zooloo/docs/design-docs/adr/ADR-003-pix-bilhete-so-depois-de-pago.md`).

- A venda no Pix fica em tabela própria. O bilhete só entra em `mov_jb` depois de pago, com as regras conferidas de novo.
- Confirmação depois dos 5 minutos ainda emite se o sorteio estiver aberto; depois da hora-limite, cancela e estorna.
- Pix conta como venda e gera comissão, mas sai do valor a recolher do vendedor. O dia não fecha com Pix em aberto.
- Cancelar bilhete pago no Pix segue as regras atuais e vai para a lista de estorno. Instantâneo aceita Pix.
- O Pix nasce bloqueado na banca. App antigo, sem o campo, vende em dinheiro.

Divergências do plano:

- `order_nsu` é um identificador aleatório, não o id do bilhete (que ainda não existe) nem a chave do app.
- Não há reserva nem liberação de limites: o sistema só tem limite por aposta e por bilhete, nenhum acumulado.
- Não há job de expiração: "expirada" é calculada pela data. O agendamento opcional só reemite bilhete pago que falhou.
- O webhook consulta e emite antes de responder, em vez de enfileirar. Repetir o aviso não duplica nada.

## Consequências para o desenho

- O app abre a URL do checkout **na maquineta**, em navegador in-app (`expo-web-browser`,
  Custom Tabs no Android). Não usar WebView/iframe: a InfinitePay não permite embutir a página.
  O vendedor toca em Pix; a página exibe o QR Pix; o apostador paga com o app do banco.
  Conferir no teste real se a página de checkout fica legível na tela pequena da POS.
- Sem compartilhar o link com o apostador: quem abre o link escolhe o meio, e isso deve ser
  sempre o vendedor.
- Ao fechar o navegador (pagou, desistiu ou voltou), o app volta para "Aguardando pagamento"
  e continua consultando o status no backend; não depende de `redirect_url` voltar para o app.
- O bilhete **não pode valer antes da confirmação do pagamento**, mas os limites e a
  hora-limite precisam ser garantidos no momento da venda. Proposta: o backend registra o
  bilhete como **aguardando pagamento** (reserva limites via triggers, sem pule válido),
  cria o link com `order_nsu` = id do bilhete, e só ativa o bilhete quando `payment_check`
  confirmar `paid: true` e `capture_method: "pix"`. Sem pagamento em 5 minutos, o backend
  cancela a reserva. Registrar em ADR.
- Pagamento confirmado depois da hora-limite ou por cartão: bilhete cancelado, estorno
  manual (ver decisões acima).
- Toda a lógica de status (pendente → pago/expirado) mora no backend; o app só consulta.
- Dinheiro segue o fluxo atual (`registrar` direto), agora com `meio_pagamento = 'DINHEIRO'`.

## Escopo

- Entra (backend `../zooloo`, dono do contrato):
  - Cadastro de meios de pagamento com bloqueio por banca, área e vendedor, e tela no admin Adianti.
  - Lista no admin de bilhetes "pago — estornar" (cartão ou fora da hora-limite).
  - Endpoint para o app listar meios ativos (ou devolver no login / `VendedorRestService::me`).
  - `registrar` aceitar `meio_pagamento`; para Pix: bilhete aguardando pagamento + criação do
    link na InfinitePay + devolver URL e prazo.
  - Webhook público que só enfileira/aciona `payment_check` (nunca confia no payload).
  - Endpoint de status do pagamento para o app (polling).
  - Job de expiração das reservas não pagas.
  - Credenciais InfinitePay em configuração do servidor (fora do repo).
- Entra (app):
  - Modal de meio de pagamento ao tocar em **Confirmar e Enviar**, listando só os meios
    ativos vindos do backend. Um só meio ativo: pular o modal e informar qual será usado.
    Nenhum ativo: bloquear a venda com mensagem.
  - Tela "Aguardando pagamento": valor (relido do backend), contagem regressiva de 5 min,
    botão "Abrir Pix" (reabre o checkout no navegador in-app), botão cancelar.
  - Polling do status com backoff; ao confirmar, mostrar/imprimir o pule normal.
  - Pule indica o meio de pagamento.
- Fora: tokenização de cartão, checkout transparente (a InfinitePay não oferece), estorno
  automático, Pix em pagamento de prêmio (ver [[2026-11-26-pagamento-premio]]).

## Dependências

- Conta InfinitePay com "Habilitar checkout integrado" ligado e API key (necessária para
  `single_payment`, `valid_until` e `payment_methods_enabled`).
- URL pública HTTPS do backend para o webhook.
- [[2026-11-26-fila-offline-venda]] — idempotência do `registrar` (usar a mesma chave como `order_nsu`).
- QR Code na tela: mesma lib que [[2026-11-26-leitor-qrcode-pule]] usar para gerar QR.

## Critérios de Aceite

- [x] Admin bloqueia Pix/Dinheiro por banca, área ou vendedor; o modal do app reflete isso
      sem nova versão do app (bloqueio em qualquer nível esconde o meio).
- [x] Link Pix expira em 5 minutos; app mostra contagem regressiva e "pagamento expirado".
- [x] Pagamento por cartão ou após a hora-limite cancela o bilhete e aparece no admin para estorno.
- [x] Dinheiro: venda igual à de hoje, com meio registrado no bilhete.
- [x] Pix: bilhete só vira válido (e o pule só é emitido) após `payment_check` com `paid: true`.
- [x] Webhook falso (payload forjado) não ativa bilhete.
- [x] Reserva não paga expira e libera os limites; app mostra "pagamento expirado".
- [x] Repetir o `registrar` Pix (timeout/retry) não cria dois links nem dois bilhetes.
- [x] Credenciais da InfinitePay nunca aparecem no app nem no repositório.
- [ ] Teste real de ponta a ponta (compra de R$ 1,00 + estorno) registrado no log deste plano. **NÃO TESTADO**: faltam
      chave, URL HTTPS pública e autorização. Pendente em A73 (app) e B96 (backend).
- [x] ADR do fluxo "bilhete aguardando pagamento"; [[backend-zooloo]], [[fluxo-app]] e
      [[app-base-legado]] (se necessário) atualizados.
- [x] `npm run check` verde

## Subtarefas

1. [x] Validar com o negócio: bloqueio por banca/área/vendedor, prazo de 5 min, cancelar +
       estorno manual após hora-limite, somente Pix.
1.1 [ ] (Opcional) Perguntar ao suporte InfinitePay se há link só-Pix; eliminaria a rede de segurança do cartão.
2. [x] ADR: bilhete aguardando pagamento × registrar só após pagar.
3. [x] Backend: modelo de meios de pagamento + tela admin + endpoint de listagem.
4. [x] Backend: cliente InfinitePay (`/links`, `/payment_check`) com testes. O campo da URL só se confirma no teste real (B96).
5. [x] Backend: `registrar` com `meio_pagamento`, estado "aguardando pagamento", webhook,
       endpoint de status e job de expiração.
6. [x] App: `services/pagamentoService.ts` (listar meios, status) via `apiCall` + testes.
7. [x] App: modal de meio de pagamento no `preview.tsx` (tokens de cor, alvo de toque grande).
8. [x] App: tela "Aguardando pagamento" com prazo, "Abrir Pix" (`expo-web-browser`), cancelar e polling.
9. [x] App: pule com meio de pagamento (`utils/comprovante.ts`).
10. [ ] Teste real com valor mínimo + estorno; registrar resultado.
11. [x] Docs.

## Referências

- [[AGENTS]]
- [[golden-principles]]
- [[fluxo-app]]
- [[backend-zooloo]]
- https://www.infinitepay.io/checkout-documentacao

## Log de progresso

<!-- AAAA-MM-DD: o que foi feito, o que falta, decisões tomadas -->
- 2026-11-26: plano criado. Doc da InfinitePay lida: sem QR Pix pela API, sem modo só-Pix,
  webhook sem assinatura, sem sandbox.
- 2026-11-26: decisões do negócio registradas: bloqueio por banca/área/vendedor, 5 min para
  pagar, pagamento fora da hora-limite cancela com estorno manual, somente Pix (cartão pago
  é cancelado + estorno manual, pois a InfinitePay não desliga cartão no link).
- 2026-11-26: quem abre o checkout é o vendedor, na maquineta, e escolhe Pix; o apostador só
  lê o QR Pix. Removidos o QR do link e o compartilhamento do link. Checagem de cartão no
  backend mantida só como rede de segurança.
- 2026-12-26: backend e app implementados. No backend, os testes foram escritos depois do código, fora da ordem prevista.
  Três rodadas de revisão do Codex: 14 apontamentos, 11 corrigidos e 3 descartados (limpeza da pendência no reenvio, igual à
  venda em dinheiro; coluna Total do Geral Financeiro, que é o resultado da banca; webhook síncrono, em B96).
- 2026-12-26: testado no Galaxy A71 e no painel com a InfinitePay **simulada** no servidor: nenhum meio, só dinheiro, escolha,
  checkout no navegador, contagem, app encerrado e retomado, pago (pule "Pix"), pago com cartão, expirado, cancelado, caixa,
  lista de estorno e relatórios. Só com aposta instantânea: o banco de dev não tinha sorteio aberto.
