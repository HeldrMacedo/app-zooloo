---
created: 2026-12-22
updated: 2026-12-22
status: a-fazer
branch: codex/dt-instantaneos
tags: [divida-tecnica, p1]
---

# Falha de resultado e acabamento da revelação

## Objetivo

Distinguir falha de entrega de resultado válido e concluir a apresentação em aparelho antigo. Complementa o [plano de cartas](2026-12-08-revelacao-cartas-instantaneo.md). Executar o teste físico uma vez e registrar o resultado também na Task 11 dele.

**Arquivos e pontos de intervenção** — components/revelacao/RevelacaoInstantanea.tsx, components/revelacao/CartaResultado.tsx, components/revelacao/efeitos.ts, utils/revelacaoInstantanea.ts, assets/revelacao/LICENCAS.md.

## Passos e critérios de aceite

### 1. A29

- [ ] Distinguir numeros_sorteados ausente ou inválido de resultado válido sem prêmio. Oferecer consulta do bilhete já registrado sem refazer a venda e sem inferir ganhador.
- [ ] **Aceite** — Nos modos N, C e A testar resposta parcial, vazia e válida premiada ou não. Falha nunca anuncia derrota nem permite nova cobrança automática.

### 2. A31 · A32

- [ ] Preparar 25 imagens originais, moldura, verso e fundo conforme a seção Arte do design. Registrar licenças e mapear requires estáticos em efeitos.ts. Prever alternativa textual para glifo ausente.
- [ ] **Aceite** — Conferir todos os grupos, inclusive pavão, na CloudPOS antiga sem quadrados, cortes ou travamento.

### 3. A33 · A34

- [ ] Ouvir trava, rufar e neutro. Ajustar cortes se necessário, implementar suspense do último dígito do primeiro prêmio e som por trava. Respeitar pular e desmontar.
- [ ] **Aceite** — Testar com som ativado e desativado, repetição e saída no meio da animação. Conferir sincronismo, liberação do áudio e resultado idêntico ao recebido.

## Verificação e encerramento

- [ ] Para cada alteração, reproduzir o cenário de aceite antes da correção, automatizar a regressão quando aplicável e repetir após a mudança. Registrar decisões com responsável e data. Se uma proposta for recusada, documentar a regra mantida.
- [ ] Em Expo 54 e React Native 0.81, preservar o servidor como fonte dos valores oficiais. Usar `apiCall` e `useAuth()` onde aplicável. Atualizar a documentação afetada e rodar `npm run check`. Registrar modelo e versão para ensaios físicos.
- [ ] Anexar evidências sem dados pessoais, remover somente itens resolvidos da [dívida técnica](../tech-debt.md) e arquivar em `completed/` quando todos tiverem desfecho. Atualizar referências no índice e no roadmap.

## Log de progresso

- 2026-12-22 — Escopo e critérios definidos a partir da dívida técnica. Execução pendente.
