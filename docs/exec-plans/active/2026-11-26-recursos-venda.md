---
created: 2026-11-26
updated: 2026-11-26
fase: Fase 4
status: a-fazer
branch: feat/recursos-venda
tags: [tarefa, status/a-fazer, venda]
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

- [ ] Repetir recarrega o carrinho a partir de um bilhete e permite trocar data/extração.
- [ ] Surpresinha gera palpites válidos para a modalidade (teste com semente fixa).
- [ ] Pré-validação mostra erros por item e não registra nada.
- [ ] Decisão sobre prêmio/valor fixo registrada (implementado ou descartado).
- [ ] [[backend-zooloo]] atualizado com os endpoints novos.
- [ ] `npm run check` verde

## Subtarefas

1. [ ] Conferir o retorno de `BilheteRestService::detalhe` para remontar itens.
2. [ ] Ação "Repetir" no detalhe do bilhete (ver [[2026-11-26-bilhetes-consulta-cancelamento]]) e no pule.
3. [ ] Gerador de surpresinha em `utils/` com testes.
4. [ ] Endpoint de pré-validação no backend + chamada no Preview.
5. [ ] Levantar prêmio/valor fixo com o negócio; implementar ou descartar.
6. [ ] Testes + docs ([[fluxo-app]], [[backend-zooloo]]).

## Referências

- [[AGENTS]]
- [[golden-principles]]
- [[app-base-legado]]

## Log de progresso

<!-- AAAA-MM-DD: o que foi feito, o que falta, decisões tomadas -->
- 2026-11-26: plano criado a partir do levantamento de lacunas contra o app legado.
