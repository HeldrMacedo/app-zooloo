---
created: 2026-11-26
updated: 2026-11-26
fase: Fase 2
status: a-fazer
branch: feat/cadastro-terminal
tags: [tarefa, status/a-fazer, sistema]
---

# Cadastro do terminal pelo app

O roadmap tem "Criar a tela de cadastro de terminal" em "A Fazer". Hoje `app/terminal.tsx`
só mostra e copia o serial do aparelho; o cadastro é feito à mão no admin. O backend já tem
`TerminalRestService::registrar`. No legado, a configuração do terminal (localidade, serial)
fica no login (`salvarconfiguracaoterminal/`).

## Escopo

- Entra: solicitar o cadastro do terminal pelo app enviando serial e dados do aparelho.
- Entra: mostrar o estado (pendente, ativo, bloqueado) conforme o backend.
- Fora: aprovar terminal no app — aprovação é do admin.

## Dependências

- Conferir parâmetros e regras de `TerminalRestService::registrar` (quem pode registrar,
  se exige login, se cria pendente de aprovação).
- [[autenticacao]] — como o terminal entra no login.

## Critérios de Aceite

- [ ] Vendedor consegue solicitar cadastro do aparelho sem digitar o serial.
- [ ] Estado do terminal visível; erro do backend exibido.
- [ ] [[autenticacao]] e [[backend-zooloo]] atualizados.
- [ ] `npm run check` verde

## Subtarefas

1. [ ] Conferir contrato de `TerminalRestService::registrar`.
2. [ ] `services/terminalService.ts` + testes.
3. [ ] Ação de cadastro em `app/terminal.tsx`.
4. [ ] Docs.

## Referências

- [[AGENTS]]
- [[autenticacao]]

## Log de progresso

<!-- AAAA-MM-DD: o que foi feito, o que falta, decisões tomadas -->
- 2026-11-26: plano criado a partir do item do roadmap.
