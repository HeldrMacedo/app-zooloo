---
created: 2026-11-26
updated: 2026-12-22
fase: Fase 6
status: em-andamento
branch: feat/observabilidade
tags: [tarefa, status/em-andamento, sistema]
---

# Observabilidade, conectividade e atualização do app

## A — Atualização por APK concluída

- [x] [Atualização por APK](../completed/2026-12-02-atualizacao-app.md) validada em
  aparelho em 03/12. Abaixo da mínima, o backend bloqueia venda nova. Consulta e caixa
  continuam disponíveis. O [ADR-002](../../design-docs/adr/ADR-002-atualizacao-por-apk.md)
  registra a escolha do APK e o descarte de OTA por `expo-updates`.
- [x] [Contrato de versão](../../references/backend-zooloo.md) documentado.
  `AppVersaoProvider` consulta `AppVersaoRestService::info` ao abrir e voltar ao primeiro
  plano, com intervalo de 30 minutos após sucesso e opção de forçar nova consulta.
  Em falha mantém o último resultado. Esse valor pode estar desatualizado.

## C + D — Conectividade e diagnóstico (próxima entrega)

- [ ] Definir a origem do sinal. Aproveitar respostas reais de `apiCall` e avaliar
  `AppVersaoRestService::info` como verificação pública sob demanda. Se for necessário
  um endpoint mais leve, defini-lo no backend antes de integrar. Preservar o intervalo
  de atualização e evitar consultas duplicadas entre home e diagnóstico.
- [ ] Proposta inicial para medir tráfego em POS: consultar apenas com a home visível
  e app ativo, após 60 s sem resposta recente, com timeout de 5 s e uma chamada por
  vez. Suspender em segundo plano. Exibir horário da última resposta e estado inicial
  desconhecido. Diferenciar falha de transporte (`ApiError.httpStatus === 0`),
  indisponibilidade do serviço (5xx) e recusa de sessão ou negócio (4xx).
- [ ] Manter o indicador informativo. Preservar o [ADR-001](../../design-docs/adr/ADR-001-venda-sem-offline.md),
  a recuperação de vendas pendentes e o fluxo de sessão. O teste de conexão nunca
  envia ou repete uma operação de venda, pagamento ou coleta.
- [ ] Em `app/(tabs)/configuracoes.tsx`, abrir diagnóstico com versão instalada,
  serial local, última verificação, último erro sanitizado e impressora selecionada.
  Reutilizar `useAppVersao`, `useAuth` e `PrinterService`. Distinguir preferência de
  conexão ativa, sem conectar ou imprimir ao abrir. Limpar erros na troca de operador.
- [ ] Testar com relógio simulado, retorno ao primeiro plano, falta de rede e recuperação,
  401, 5xx e troca de operador. Verificar que não há chamadas sobrepostas nem timers
  após sair da tela. Medir chamadas em aparelho e registrar o intervalo adotado.

## GPS — decidido: sem GPS

- [x] [ADR-006](../../design-docs/adr/ADR-006-sem-gps.md), de 2026-12-24: o app não pede permissão nem
  envia coordenadas. Reabrir exige requisito explícito e outra ADR.

## B — Relatórios de falha (após C + D)

- [ ] Escolher provedor, obter conta/DSN e configurar o build de produção. Definir
  como correlacionar o terminal com o suporte. Preferir identificador pseudônimo
  e decidir explicitamente antes de transmitir o serial bruto.
- [ ] Em build de teste com a configuração de produção, provocar uma exceção e uma
  falha de API. Conferir versão e identificação acordada no destino. Inspecionar
  também logs e eventos automáticos. Excluir tokens, cabeçalhos, corpos de requisição
  e resposta, dados de apostadores, palpites, QR e chaves de idempotência.
- [ ] Testar a sanitização e confirmar que falha no envio não afeta a operação.

## Encerramento

- [ ] Atualizar [arquitetura](../../../ARCHITECTURE.md) e documentar eventuais novos
  contratos em [backend-zooloo](../../references/backend-zooloo.md). Rodar `npm run check`.

## Referências

- [[AGENTS]]
- [[app-base-legado]]

## Log de progresso

<!-- AAAA-MM-DD: o que foi feito, o que falta, decisões tomadas -->
- 2026-11-26: plano criado a partir do levantamento de lacunas contra o app legado.
- 2026-12-02: ordem aprovada dos sub-projetos deste plano — **A** (versão mínima e atualização
  por APK, `[[2026-12-02-atualizacao-app]]`, subtarefas 2 e 3) primeiro; em seguida **C+D**
  (indicador de conectividade + tela de diagnóstico, subtarefas 4 e 5, já que a tela de
  diagnóstico mostra o resultado do ping) **com o ADR sobre GPS do vendedor** (subtarefa 6) —
  o ADR decide se o GPS entra ou não, sem implementação enquanto não houver requisito de negócio
  explícito; por último **B** (crash report com scrub de dados sensíveis, subtarefa 1, Sentry ou
  GlitchTip), que aguarda a conta/DSN do serviço escolhido.
  Sub-projeto A fecha as subtarefas 2 ("Endpoint de versão mínima + checagem no início do app") e
  3 ("Fluxo de download/instalação do APK em POS") — Tarefas 1–10 do sub-plano feitas (backend e
  app), falta só a Tarefa 11 (smoke no aparelho do usuário). ADR-002 registra a decisão.
- 2026-12-03: sub-projeto A concluído — smoke no aparelho feito pelo usuário, tudo ok
  (`[[2026-12-02-atualizacao-app]]` em `completed/`). Subtarefas 2 e 3 fechadas. Próximo: C+D.
- 2026-12-22 — Revisão do código e dos ADRs. A permanece concluído. C + D, decisão de GPS e B seguem pendentes.
- 2026-12-24 — GPS decidido pelo dono do produto: não usar (ADR-006). Seguem C + D e B.
