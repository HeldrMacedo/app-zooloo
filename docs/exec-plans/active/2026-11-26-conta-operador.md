---
created: 2026-11-26
updated: 2026-11-26
fase: Fase 6
status: a-fazer
branch: feat/conta-operador
tags: [tarefa, status/a-fazer, sistema]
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

- [ ] Troca de senha funciona e invalida os tokens conforme [[autenticacao]].
- [ ] Circulares não lidas aparecem uma vez após o login (se aprovado pelo negócio).
- [ ] [[backend-zooloo]] atualizado.
- [ ] `npm run check` verde

## Subtarefas

1. [ ] Endpoint de troca de senha no backend.
2. [ ] Tela de troca de senha + service + testes.
3. [ ] Tela de perfil com `VendedorRestService::me`.
4. [ ] Validar circulares com o negócio; implementar ou descartar.
5. [ ] Docs.

## Referências

- [[AGENTS]]
- [[autenticacao]]

## Log de progresso

<!-- AAAA-MM-DD: o que foi feito, o que falta, decisões tomadas -->
- 2026-11-26: plano criado a partir do levantamento de lacunas contra o app legado.
