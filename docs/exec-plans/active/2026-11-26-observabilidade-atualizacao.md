---
created: 2026-11-26
updated: 2026-12-03
fase: Fase 6
status: em-andamento
branch: feat/observabilidade
tags: [tarefa, status/em-andamento, sistema]
---

# Observabilidade, conectividade e atualização do app

O legado tem crash report (Sentry), tela de log de erros (`LogErroActivity`), teste de ping
periódico (`TestePing/`), atualização do APK pelo próprio app (`AppDownloadActivity`) e envio
de localização GPS (`LocationService`, `EnviarLocalizacao/`). O app não tem nada disso.

## Escopo

- Entra: crash report e erros de API em produção (Sentry ou equivalente), sem dados do apostador
  nem tokens no payload.
- Entra: indicador de conectividade com o backend (ping leve) na home.
- Entra: atualização do app — verificar versão mínima no backend e orientar/baixar o APK
  (maquinetas POS não têm Play Store). Avaliar `expo-updates` para JS.
- Entra: tela de diagnóstico (versão, serial, último erro, impressora) para o suporte.
- Decisão separada: **GPS do vendedor**. Tem custo de privacidade e bateria; só implementar
  com requisito de negócio explícito e ADR.

## Dependências

- Backend: endpoint de versão mínima/URL do APK e, se aprovado, de localização.
- Conta/DSN do serviço de crash report.

## Critérios de Aceite

- [ ] Erro não tratado em produção chega ao crash report com versão e serial do terminal.
- [x] Versão abaixo da mínima bloqueia a venda e mostra como atualizar.
- [ ] Indicador de conectividade não gera tráfego excessivo (intervalo definido).
- [ ] Decisão sobre GPS registrada em ADR.
- [ ] `npm run check` verde

## Subtarefas

1. [ ] Escolher e configurar crash report (Expo config plugin), com scrub de dados sensíveis.
2. [x] Endpoint de versão mínima + checagem no início do app.
3. [x] Fluxo de download/instalação do APK em POS (permissão `REQUEST_INSTALL_PACKAGES`).
4. [ ] Indicador de conectividade.
5. [ ] Tela de diagnóstico em Ajustes.
6. [ ] ADR sobre GPS.
7. [ ] Docs (ARCHITECTURE, [[backend-zooloo]]).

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
