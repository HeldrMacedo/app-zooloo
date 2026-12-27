# Decisões de arquitetura (ADRs)

Uma decisão por arquivo: `ADR-NNN-assunto.md`, a partir de `templates/nova-decisao-arquitetural.md`.
ADR aceita não é editada — se a decisão mudar, crie outra e marque a antiga como substituída.

| ADR | Decisão |
|---|---|
| [ADR-001](ADR-001-venda-sem-offline.md) | Venda só com resposta do servidor; reenvio idempotente |
| [ADR-002](ADR-002-atualizacao-por-apk.md) | Atualização por APK próprio, com versão mínima validada no backend |
| [ADR-003](ADR-003-pendencia-por-operador.md) | Venda pendente pertence a um vendedor |
| [ADR-004](ADR-004-estimativa-e-valor-oficial.md) | A tela estima e orienta; o servidor decide |
| [ADR-005](ADR-005-navegacao-expo-router.md) | Navegação pelo Expo Router, com a sessão decidindo a rota |
| [ADR-006](ADR-006-sem-gps.md) | O app não usa GPS |
| [ADR-007](ADR-007-relatorio-de-falhas-sentry.md) | Relatório de falhas no Sentry, com lista de campos permitidos |

Candidatas em `docs/exec-plans/tech-debt.md`.
