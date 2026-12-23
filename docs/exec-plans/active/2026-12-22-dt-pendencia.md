---
created: 2026-12-22
updated: 2026-12-22
status: a-fazer
branch: codex/dt-pendencia
tags: [divida-tecnica, p0]
---

# Reenvio seguro e recuperação de vendas pendentes

## Objetivo

Evitar venda duplicada na troca de vínculo. Depende de ../zooloo/docs/exec-plans/completed/2026-12-22-dt-pendencia.md (servidor pronto em 2026-12-23) para o envio do vendedor. Manter ADR-001 e ADR-003.

**Arquivos e pontos de intervenção** — services/vendaPendente.ts, services/apostaService.ts, services/vendedorAtual.ts, app/(tabs)/index.tsx, app/aposta/preview.tsx, __tests__/services/apostaService.test.ts.

## Passos e critérios de aceite

### 1. A15

- [ ] Usar o vendedor_id do dono persistido para o campo acordado no registrar inicial, reenvio, porChave e resolverPendencia. Manter a mesma chave e payload comercial. Preservar me para aviso antecipado e tratar conflito sem limpar a venda.
- [ ] **Aceite** — Simular transferência após me e antes da resposta. B não vê dados de A, não reenvia em seu nome nem descarta. Ao voltar a A recuperar o bilhete único.

### 2. A17 · A18

- [ ] Distinguir quarentena ilegível de registro antigo sem dono. Exibir aviso e orientação de suporte sem mostrar dados da aposta. Só associar legado mediante prova do servidor. Definir conciliação auditada para os sem reconhecimento.
- [ ] **Aceite** — Corromper JSON e testar legado com e sem correspondência. Reiniciar, trocar operador e confirmar persistência do aviso adequado e ausência de descarte ou reenvio automático.

### 3. A37

- [ ] Reconsultar a pendência da banca e vendedor atuais ao focar a Home. Exibir atalho ao fluxo de recuperação do Preview mesmo com carrinho vazio e ignorar leituras de sessão anterior.
- [ ] **Aceite** — Testar retorno ao foco, resolução e logout durante a leitura. Aviso some apenas após resolução confirmada para aquele dono.

### 4. A40

- [ ] Em maquineta de teste interromper a rede antes do envio e após commit sem resposta. Encerrar o processo e voltar ao mesmo operador.
- [ ] **Aceite** — Conciliar chave, bilhete e caixa no servidor. Registrar um único efeito financeiro ou descarte conclusivo e nenhuma venda offline.

## Verificação e encerramento

- [ ] Para cada alteração, reproduzir o cenário de aceite antes da correção, automatizar a regressão quando aplicável e repetir após a mudança. Registrar decisões com responsável e data. Se uma proposta for recusada, documentar a regra mantida.
- [ ] Em Expo 54 e React Native 0.81, preservar o servidor como fonte dos valores oficiais. Usar `apiCall` e `useAuth()` onde aplicável. Atualizar a documentação afetada e rodar `npm run check`. Registrar modelo e versão para ensaios físicos.
- [ ] Anexar evidências sem dados pessoais, remover somente itens resolvidos da [dívida técnica](../tech-debt.md) e arquivar em `completed/` quando todos tiverem desfecho. Atualizar referências no índice e no roadmap.

## Log de progresso

- 2026-12-22 — Escopo e critérios definidos a partir da dívida técnica. Execução pendente.
