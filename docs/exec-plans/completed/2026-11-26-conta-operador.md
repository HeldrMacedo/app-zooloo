---
created: 2026-11-26
updated: 2026-11-30
fase: Fase 6
status: concluido
branch: feat/conta-operador
tags: [tarefa, status/concluido, sistema]
---

# Conta do operador: troca de senha e circulares

O legado permite trocar a senha (`TrocaSenhaActivity`, `alterarsenhaoperador/`) e mostra
circulares/avisos depois do login (`CircularActivity`). O app não tem nenhum dos dois.

## Escopo

- Entra: troca de senha (senha atual + nova + confirmação), com logout das outras sessões se
  o backend fizer isso.
- Entra: circulares — avisos da banca exibidos após o login, com "li" registrado no backend.
- Entra: dados do vendedor (`VendedorRestService::me`) em uma tela de perfil simples.
- Fora: recuperação de senha sem login (fica com o admin).

## Dependências

- Backend: endpoint de troca de senha (o Adianti tem a lógica de `system_users`; expor via REST
  em `../zooloo`). Circulares: tabela e endpoint novos — confirmar se o negócio usa.
- `VendedorRestService::me` já existe.
- [[autenticacao]] — invalidação de tokens na troca de senha.

## Critérios de Aceite

- [x] Troca de senha funciona e invalida os tokens conforme [[autenticacao]].
- [x] ~~Circulares não lidas aparecem uma vez após o login~~ — adiado pelo negócio (2026-11-30).
- [x] [[backend-zooloo]] atualizado.
- [x] `npm run check` verde

## Subtarefas

1. [x] Endpoint de troca de senha no backend (`trocarSenha`, plano `../zooloo/docs/exec-plans/completed/2026-11-30-conta-operador.md`).
2. [x] Tela de troca de senha + service + testes (`app/conta/senha.tsx`, `AuthService.trocarSenha`).
3. [x] Tela de perfil com `VendedorRestService::me` (`app/conta/perfil.tsx`, `ContaService`).
4. [x] Circulares: adiadas até o negócio confirmar (tech-debt do backend).
5. [x] Docs.
6. [x] Validar no aparelho (troca + outro aparelho caindo para o login).

## Referências

- [[AGENTS]]
- [[autenticacao]]

## Log de progresso

<!-- AAAA-MM-DD: o que foi feito, o que falta, decisões tomadas -->
- 2026-11-26: plano criado a partir do levantamento de lacunas contra o app legado.
- 2026-11-30: decisões com o negócio: senha simples (4–72 caracteres, sem `validate_strong_pass`);
  troca revoga todas as sessões e devolve par novo para o aparelho atual; troca só pelo app (sem
  recuperação sem login); circulares adiadas. Backend `trocarSenha` + `me` com `BusinessException`;
  app com seção **Conta** no menu (Meu perfil, Trocar senha). 
- 2026-11-30: troca de senha validada no aparelho pelo dono do produto. Plano concluído.
