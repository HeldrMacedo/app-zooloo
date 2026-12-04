---
created: 2026-11-26
updated: 2026-12-04
fase: Fase 4
status: concluido
branch: feat/recursos-venda
tags: [tarefa, status/concluido, venda]
---

# Recursos de venda: repetir aposta, surpresinha, prêmio/valor fixo, pré-validação

Atalhos de venda que o legado tem e o app não: repetir um bilhete anterior
(`RepeticaoActivity`, `MagoRepetirActivity`), palpite aleatório (`SurpresinhaActivity`),
prêmio fixo / valor fixo (`JogoPremioFixoActivity`, `JogoPremioFixoMultiploActivity`,
`JogoValorFixoActivity`) e pré-validação do carrinho antes de registrar (`prevalidacao/`).

## Escopo

- Entra: **Repetir** — a partir de um bilhete (NSU/código ou lista de últimos), recarregar os
  itens no carrinho para nova data/extração. Dados vêm do backend, não de cache local.
- Entra: **Surpresinha** — gerar palpites aleatórios no app respeitando o formato da
  modalidade (é só entrada de dados; não envolve regra de prêmio).
- Entra: **Prêmio fixo / valor fixo** — só se o backend expuser as configurações
  (`TipoJogoPremioFixo` no legado). Sem configuração no backend, fica fora.
- Entra: **Pré-validação** — chamar o backend para validar limites/hora-limite antes de
  confirmar e mostrar o erro por item.
- Fora: qualquer cálculo de prêmio/limite no app.

## Dependências

- Repetir: `BilheteRestService::detalhe` já existe; conferir se devolve dados brutos suficientes
  (modalidade, palpites, colocações, valor, rateado) para remontar o carrinho.
- Pré-validação: endpoint novo no backend (ex.: `BilheteRestService::validar`), nasce em `../zooloo`.
- Prêmio/valor fixo: confirmar com o negócio se existe no Zooloo (ver [[plano]] §14).
- Depende de [[2026-11-26-bicho-demais-modalidades]] para surpresinha das demais modalidades.

## Critérios de Aceite

- [x] Repetir recarrega o carrinho a partir de um bilhete e permite trocar data/extração.
- [x] Surpresinha gera palpites válidos para a modalidade (teste com semente fixa).
- [x] Pré-validação mostra erros por item e não registra nada.
- [x] Decisão sobre prêmio/valor fixo registrada (implementado ou descartado).
- [x] [[backend-zooloo]] atualizado com os endpoints novos.
- [x] `npm run check` verde

## Subtarefas

1. [x] Conferir o retorno de `BilheteRestService::detalhe` para remontar itens.
2. [x] Ação "Repetir" no detalhe do bilhete (ver [[2026-11-26-bilhetes-consulta-cancelamento]]) e no pule.
3. [x] Gerador de surpresinha em `utils/` com testes.
4. [x] Endpoint de pré-validação no backend + chamada no Preview.
5. [x] Levantar prêmio/valor fixo com o negócio; implementar ou descartar. **Descartado** (ver log).
6. [x] Testes + docs ([[fluxo-app]], [[backend-zooloo]]).

## Referências

- [[AGENTS]]
- [[golden-principles]]
- [[app-base-legado]]

## Log de progresso

<!-- AAAA-MM-DD: o que foi feito, o que falta, decisões tomadas -->
- 2026-11-26: plano criado a partir do levantamento de lacunas contra o app legado.
- 2026-12-04: concluído (branch `feat/recursos-venda` nos dois repos).
  - **Repetir:** `detalhe` não basta (falta `rateado`, valor digitado e `filtro_banca`). Endpoint
    novo `BilheteRestService::repetir` devolve os itens no formato de jogo do `registrar`, sem
    `sorteio_id`. Como o banco não guarda rateado nem valor digitado, o item volta `rateado: true`
    com `valor_palpite = total_sorteio / palpites_quantidade`: cobra o mesmo total e grava o mesmo
    `valor_palpites`. O mesmo item em várias extrações volta uma vez (o rateio entre extrações
    não é refeito; ver `tech-debt.md`). Modalidade inativa fica de fora com aviso. No app:
    `BilheteService.itensParaRepetir` + `utils/repeticao.ts`; botão no detalhe (abre o Preview) e
    no pule (fica no Preview).
  - **Surpresinha:** `utils/surpresinha.ts` (gerador com semente para testes) e botão na tela de
    palpites, um palpite por toque. Só JB: a cartela já tinha "Surpresa".
  - **Pré-validação:** `BilheteRestService::validar` reusa as validações por jogo do `registrar`
    (extraídas para `prepararJogo`), não grava nada e devolve `erros` por `indice` do payload e um
    `erro_geral`. O Preview chama antes de `iniciarVenda`, marca o item com erro
    (`utils/validacaoBilhete.ts`) e não vende. Falha na checagem não bloqueia a venda.
  - **Prêmio/valor fixo: descartado.** O backend zooloo não tem configuração equivalente a
    `TipoJogoPremioFixo` do legado (nenhuma tabela nem regra de prêmio/valor fixo). Pela regra do
    plano, sem configuração no backend fica fora. Se o negócio pedir, nasce como plano novo no
    backend.
