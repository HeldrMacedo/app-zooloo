---
id: ADR-006
data: 2026-12-24
status: aceita
tags: [adr, privacidade, localizacao]
---

# ADR-006: O app não usa GPS

Responsável: dono do produto (A11, plano `2026-12-22-dt-produto-operacao`).

## Contexto

O legado exigia GPS no login e rastreava o operador em segundo plano, a cada N minutos. No zooloo não
há requisito que dependa disso. São duas informações diferentes:

- **Coordenada do ponto:** dado fixo de cadastro do local de venda. Não precisa do aparelho.
- **Rastreamento do aparelho:** posição de uma pessoa ao longo do dia. É dado pessoal.

## Decisão

O app não coleta nenhuma das duas.

| Aspecto | Regra |
|---|---|
| Finalidade | nenhuma aprovada; sem finalidade não se coleta |
| Precisão e retenção | não se aplicam: nada é lido, enviado nem guardado |
| Permissão | o app não declara nem pede localização, então não há recusa a tratar |
| Bateria | sem serviço em segundo plano, sem custo |

A permissão `BLUETOOTH_SCAN`, usada pela impressora, é declarada com `neverForLocation`.

## Consequências

- Login, venda e coleta não dependem de localização.
- A banca não vê no mapa onde estão o ponto e o coletor.
- Reabrir exige requisito explícito e outra ADR com finalidade, precisão, frequência, acesso, retenção,
  comportamento na recusa e impacto na bateria.

## Alternativas consideradas

- **Só a coordenada do ponto, cadastrada no painel** — não envolve o aparelho; sem uso definido hoje.
- **Rastrear o coletor** — dado pessoal e gasto de bateria sem finalidade aprovada.
