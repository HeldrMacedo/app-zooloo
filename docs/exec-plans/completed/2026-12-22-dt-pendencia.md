---
created: 2026-12-22
updated: 2026-12-23
status: concluido
branch: codex/dt-pendencia
tags: [divida-tecnica, p0]
---

# Reenvio seguro e recuperação de vendas pendentes

## Objetivo

Evitar venda duplicada na troca de vínculo. Depende de ../zooloo/docs/exec-plans/completed/2026-12-22-dt-pendencia.md (servidor pronto em 2026-12-23) para o envio do vendedor. Manter ADR-001 e ADR-003.

**Arquivos e pontos de intervenção** — services/vendaPendente.ts, services/apostaService.ts, services/vendedorAtual.ts, app/(tabs)/index.tsx, app/aposta/preview.tsx, __tests__/services/apostaService.test.ts.

## Passos e critérios de aceite

### 1. A15

- [x] Usar o vendedor_id do dono persistido para o campo acordado no registrar inicial, reenvio, porChave e resolverPendencia. Manter a mesma chave e payload comercial. Preservar me para aviso antecipado e tratar conflito sem limpar a venda.
- [x] **Aceite** — Simular transferência após me e antes da resposta. B não vê dados de A, não reenvia em seu nome nem descarta. Ao voltar a A recuperar o bilhete único.

### 2. A17 · A18

- [x] Distinguir quarentena ilegível de registro antigo sem dono. Exibir aviso e orientação de suporte sem mostrar dados da aposta. Só associar legado mediante prova do servidor. Definir conciliação auditada para os sem reconhecimento.
- [x] **Aceite** — Corromper JSON e testar legado com e sem correspondência. Reiniciar, trocar operador e confirmar persistência do aviso adequado e ausência de descarte ou reenvio automático.

### 3. A37

- [x] Reconsultar a pendência da banca e vendedor atuais ao focar a Home. Exibir atalho ao fluxo de recuperação do Preview mesmo com carrinho vazio e ignorar leituras de sessão anterior.
- [x] **Aceite** — Testar retorno ao foco, resolução e logout durante a leitura. Aviso some apenas após resolução confirmada para aquele dono.

### 4. A40

- [x] Em maquineta de teste interromper a rede antes do envio e após commit sem resposta. Encerrar o processo e voltar ao mesmo operador.
- [x] **Aceite** — Conciliar chave, bilhete e caixa no servidor. Registrar um único efeito financeiro ou descarte conclusivo e nenhuma venda offline.

## Verificação e encerramento

- [x] Para cada alteração, reproduzir o cenário de aceite antes da correção, automatizar a regressão quando aplicável e repetir após a mudança. Registrar decisões com responsável e data. Se uma proposta for recusada, documentar a regra mantida.
- [x] Em Expo 54 e React Native 0.81, preservar o servidor como fonte dos valores oficiais. Usar `apiCall` e `useAuth()` onde aplicável. Atualizar a documentação afetada e rodar `npm run check`. Registrar modelo e versão para ensaios físicos.
- [x] Anexar evidências sem dados pessoais, remover somente itens resolvidos da [dívida técnica](../tech-debt.md) e arquivar em `completed/` quando todos tiverem desfecho. Atualizar referências no índice e no roadmap.

## Decisões e divergências

Decisões do responsável pelo projeto em 2026-12-23:

- **A18 e registro ilegível:** o aviso mostra só a chave da venda como código. O suporte consulta o banco em
  modo somente leitura pelo [roteiro](../../references/suporte-venda-sem-confirmacao.md). Sem prova no servidor, o
  registro e o aviso ficam no aparelho. Sem mudança de backend nem de contrato.
- **A40:** ensaio completo num Galaxy A71. A repetição na maquineta ficou na [dívida técnica](../tech-debt.md).

Divergências pequenas:

- O 409 do servidor é tratado como conflito de vínculo, não como recusa: a pendência fica, também no 1º envio.
- `vendedor_esperado` entra no envio e não no payload guardado, que continua igual ao da tentativa original.
- O aviso da Home cobre a pendência que o app sabe resolver. Registro antigo ou ilegível avisa no Preview.
- O aviso que não pode ser resolvido não sai do aparelho (A58).

## Evidências (2026-12-23)

Samsung SM-A715F, Android 13, build de desenvolvimento 1.0.0 (versionCode 4). Um proxy local cortou a conexão.
Os vendedores, bilhetes e sorteio de teste foram criados no banco de dev e removidos no fim.

| Cenário | Resultado |
|---|---|
| Queda depois do commit, processo encerrado (A40) | OK. Aviso na Home, Preview com carrinho vazio, Reenviar trouxe o comprovante; 1 bilhete |
| Queda antes do envio, processo encerrado (A40) | OK. "Verificar e descartar": 1 descarte, nenhum bilhete, aposta de volta ao carrinho |
| Transferência A para T depois do `me` (A15) | OK. Reenviar e descartar responderam 409; nada em T, nenhum descarte, pendência mantida |
| Entrada de B e volta a A (A15, A37) | OK. B sem aviso nem dados de A; A recuperou o único bilhete da chave e o aviso sumiu |
| Registro antigo, com B e depois com A (A18) | OK. B viu o aviso com código; A recebeu o comprovante e o registro saiu |
| JSON corrompido, com troca de operador e reinício (A17) | OK. Só A viu o aviso com código; registro intacto, sem reenvio nem descarte |
| Conferência com o painel | OK. App e painel: 2 bilhetes, R$ 210,00, comissão de R$ 21,00, sem duplicidade |

- O primeiro cenário rodou antes das correções das rodadas 2 e 3 da revisão. A recuperação depois do commit foi
  repetida no código final pelo cenário da volta a A.
- Logout durante a leitura (A37): só em teste automatizado, com a leitura presa. A janela é curta demais para
  reproduzir à mão.
- Checks: `npm run check` verde (78 suítes, 1166 testes). Backend sem mudança de código, com lint, stan, docs e
  cobertura verdes.
- Revisão do Codex (gpt-6.3-astra), 3 rodadas: 13 apontamentos, 12 corrigidos e 1 descartado (registro de zero
  bytes: o app nunca grava vazio e não haveria o que recuperar). As 2 correções da última rodada têm teste, mas não
  passaram por nova revisão.

## Log de progresso

- 2026-12-22 — Escopo e critérios definidos a partir da dívida técnica. Execução pendente.
- 2026-12-23 — A15, A17, A18 e A37 implementados com teste antes. Ensaio do A40 no aparelho, conferência no
  painel e revisão concluídos. Falta repetir na maquineta (dívida técnica).
