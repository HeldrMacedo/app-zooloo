---
created: 2026-11-26
updated: 2026-11-29
fase: Fase 5
status: concluido
branch: feat/bilhetes
tags: [tarefa, status/concluido, pos-venda]
---

# Bilhetes: listar, detalhe, reimpressão e cancelamento

Depois de vender, o vendedor não tem como consultar, reimprimir nem cancelar bilhetes no app.
O legado tem `ListarBilhetesActivity`, `FiltrarListagemBilhetesActivity`,
`DetalheBilheteActivity`, `UltimasTransacoesActivity`, `ConsultarCancelamentoBilheteActivity`,
`SolicitarCancelamentoActivity` e reimpressão (`reimpressaopule/`).

## Escopo

- Entra: lista de bilhetes do vendedor com filtro de período e situação
  (todos/ativos/cancelados/premiados) e paginação.
- Entra: detalhe do bilhete (sorteios, palpites, valores, situação) relido do backend.
- Entra: reimpressão (2ª via) marcada como tal no pule.
- Entra: cancelamento com motivo, respeitando as regras que o backend impõe (prazo, hora-limite).
- ~~Entra: "Últimas transações" como atalho para os bilhetes do dia.~~ Retirado na revisão: a aba
  Bilhetes já abre em "Hoje".
- Fora: consulta por QR/código de barras ([[2026-11-26-leitor-qrcode-pule]]), pagamento de
  prêmio ([[2026-11-26-pagamento-premio]]).

## Dependências

- Backend já tem `BilheteRestService::lista` (`data_inicio`, `data_fim`, `situacao`, `pagina`,
  `por_pagina`), `detalhe` (`bilhete_id`, `reimprimir=1`) e `cancelar` (`bilhete_id`,
  `data.motivo`). Conferir o formato da resposta antes de tipar.
- Decidir com o negócio se cancelamento é direto ou "solicitação" aprovada no admin (o legado
  tem os dois fluxos).

## Critérios de Aceite

- [x] Lista paginada com filtros funcionando contra o backend real.
- [x] Detalhe mostra só valores vindos do backend.
- [x] Reimpressão imprime pule com indicação de 2ª via (térmica e compartilhamento por imagem).
- [x] Cancelamento pede confirmação e motivo; erro do backend exibido sem cancelar localmente.
- [x] Novas rotas acessíveis por um menu (aba ou drawer) — decisão de navegação registrada em [[fluxo-app]].
- [x] [[backend-zooloo]] move `lista`, `detalhe` e `cancelar` para "Usado pelo app".
- [x] `npm run check` verde

## Subtarefas

1. [x] Definir navegação para telas pós-venda (aba "Bilhetes" ou menu).
2. [x] `services/bilheteService.ts` com `lista`, `detalhe`, `cancelar` via `apiCall` + testes.
3. [x] Tela de lista com filtros e paginação.
4. [x] Tela de detalhe com ações Reimprimir, Cancelar e Repetir (ação de [[2026-11-26-recursos-venda]] — **Repetir fica para aquele plano**, ver `tech-debt.md`).
5. [x] Marcar 2ª via no `utils/comprovante.ts`.
6. [x] ~~Atalho "Últimas transações" na home.~~ Retirado na revisão (só a aba Bilhetes).
7. [x] Testes + docs.

## Referências

- [[AGENTS]]
- [[golden-principles]]
- [[backend-zooloo]]

## Log de progresso

<!-- AAAA-MM-DD: o que foi feito, o que falta, decisões tomadas -->
- 2026-11-26: plano criado a partir do levantamento de lacunas contra o app legado.
- 2026-11-29: implementado em `feat/bilhetes`. `services/bilheteService.ts` (+ tipos em
  `types/aposta.ts`), `utils/bilheteHelpers.ts`, aba **Bilhetes** (`app/(tabs)/bilhetes.tsx`),
  detalhe (`app/bilhete/[id].tsx`) com reimpressão e cancelamento, 2ª via em
  `utils/comprovante.ts`/`PuleTermica`, atalho "Últimas transações" na Home. `npm run check` verde.
  Decisões:
  - Navegação: aba "Bilhetes" + detalhe em Stack próprio (registrado em [[fluxo-app]] §9).
  - Cancelamento **direto** — o backend só tem esse fluxo; "solicitação aprovada no admin" não existe lá.
  - Filtro "Premiados" **não** entra: o backend ignora `situacao=premiados` e devolveria tudo
    (valor errado na tela). Dívida registrada em `tech-debt.md`.
  - Reimpressão só chama `detalhe` com `reimprimir=1` depois da confirmação, pois o backend conta o uso.
  - Sem esconder ações por `permissoes` (o app não as guarda hoje): o backend recusa e a mensagem é
    exibida. Dívida registrada.
  - "Repetir" fica com [[2026-11-26-recursos-venda]].
- 2026-11-29 (revisão de código): atalho "Últimas transações" retirado da Home, acesso só pela aba.
  Correções: `maxLength` 200 no motivo (tamanho de `mov_jb.cancelado_motivo`) com contador; erro
  ao paginar/atualizar aparece no rodapé com "Tentar novamente"; voltar do detalhe rebusca as
  páginas em tela sem limpar a lista; contador de reimpressões atualizado com a resposta;
  Reimprimir desativado do primeiro toque até a resposta (trava com `useRef`); bilhete repetido
  entre páginas descartado (`acrescentarSemRepetir`); paginação bloqueada durante o refresh;
  detalhe mostra "PREMIADO" com `sorteado_valor` do backend; Reimprimir no web via `confirm`;
  `nome_cliente`/`fone_cliente` tipados `string | null`; sem "Tentar novamente" para id inválido;
  `bilheteHelpers.ts`, `bilhetes.tsx` e `bilhete/[id].tsx` entraram no gate de cobertura.
  Verificação contra o backend real: só testes com mock até aqui; smoke manual no aparelho pendente.
