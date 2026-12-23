---
created: 2026-12-22
updated: 2026-12-23
status: concluido
branch: codex/dt-arquitetura
tags: [divida-tecnica, p2]
---

# Responsabilidade pelos valores e decisões de navegação

## Objetivo

Documentar o limite da interface operacional. Preservar decisões já numeradas e usar o próximo número disponível.

**Arquivos e pontos de intervenção** — docs/design-docs/adr/, docs/design-docs/golden-principles.md, docs/design-docs/plano.md, .agents/skills/zooloo_regras_negocio/SKILL.md, README.md.

## Passos e critérios de aceite

### 1. A26 · A27

- [x] Escrever ADR sobre estimativa visual, validação de entrada e valores oficiais. Alinhar skill e plano. Especificar que a tela orienta formato e exibe restrições recebidas, sem calcular prêmio, comissão, limite ou acerto.
- [x] **Aceite** — Usar exemplo de divergência entre estimativa e resposta. Conferir que tela e comprovante usam resposta e que recusa do servidor é respeitada.

### 2. A28

- [x] Verificar referências ao antigo ADR do Expo Router. Se a decisão continuar relevante, registrar contexto, alternativas e impacto em rotas públicas, abas e deep links. Caso contrário documentar a retirada da referência.
- [x] **Aceite** — Rodar npm run docs:check e conferir índice de ADRs sem reutilizar ADR-001.

## Verificação e encerramento

- [x] Para cada alteração, reproduzir o cenário de aceite antes da correção, automatizar a regressão quando aplicável e repetir após a mudança. Registrar decisões com responsável e data. Se uma proposta for recusada, documentar a regra mantida.
- [x] Em Expo 54 e React Native 0.81, preservar o servidor como fonte dos valores oficiais. Usar `apiCall` e `useAuth()` onde aplicável. Atualizar a documentação afetada e rodar `npm run check`. Registrar modelo e versão para ensaios físicos.
- [x] Anexar evidências sem dados pessoais, remover somente itens resolvidos da [dívida técnica](../tech-debt.md) e arquivar em `completed/` quando todos tiverem desfecho. Atualizar referências no índice e no roadmap.

## Log de progresso

- 2026-12-22 — Escopo e critérios definidos a partir da dívida técnica. Execução pendente.
- 2026-12-23 — A26/A27: [ADR-004](../../design-docs/adr/ADR-004-estimativa-e-valor-oficial.md). Skill, `plano.md`,
  `golden-principles.md` §1, `regras-jogo.md` e `backend-zooloo.md` alinhados. O app já seguia a regra: nenhuma tela mudou.
  Regressão em `__tests__/app/preview-valores.test.tsx`.
- 2026-12-23 — A28: a decisão continua relevante. [ADR-005](../../design-docs/adr/ADR-005-navegacao-expo-router.md)
  registra o que está em uso (o arquivo antigo sempre esteve vazio). ADR-001 preservado; o índice ganhou a ADR-003, que
  faltava. Links com e sem sessão em `__tests__/app/layout-navegacao.test.tsx`.
- 2026-12-23 — Como o comportamento já existia, os testes foram provados por mutação temporária: comprovante com a
  estimativa, envio com total, recusa emitindo recibo, rotas sem proteção e troca entre os dois rateios. Todas falharam.
- 2026-12-23 — Aparelho SM-A715F, Android 13, com registros de teste (removidos depois): R$ 10,00 rateados em três
  extrações no Preview; R$ 9,99 (3 × R$ 3,33) no pule, no detalhe, no painel e no banco. Recusas na pré-validação e no
  `registrar`: motivo na tela, sem comprovante, carrinho mantido, nada gravado. Links com e sem sessão conferidos.
- 2026-12-23 — Impressão física não testada: nenhuma impressora pareada. O conteúdo enviado à impressora está coberto por
  teste automatizado; o ensaio segue em A44.
- 2026-12-23 — Revisão do Codex, rodadas 1 e 2: 8 apontamentos (4 P2, 4 P3), todos procedentes. Os dois que pedem mudança
  de tela, fora do escopo, foram para a dívida técnica: A58 e A59.
- 2026-12-23 — Rodada 3 do Codex sem apontamentos. `npm run check` verde: 78 suítes, 1124 testes.
- 2026-12-23 — A58 e A59 corrigidos a pedido. A58: `regraDaModalidade` recusa `digitos` acima de 20 (o maior do catálogo é 10).
  A59: o lançamento da coleta recebe só o `vendedor_id` e busca nome e tipo sugerido em `saldos`. Em aparelho: link com
  nome trocado mostra o dono do id, ponto fora da carteira não abre o formulário, falha de servidor permite tentar de novo,
  lançamento de teste gravado no ponto exibido (removido depois) e `digitos` absurdo mostra o aviso sem travar.
  Revisão do Codex: resposta tardia do lançamento não fecha mais a tela de outro ponto (corrigido, com teste). Descartado:
  tipo sugerido relido depois de resposta perdida, comportamento que já existia. Checks verdes: 78 suítes, 1135 testes.
