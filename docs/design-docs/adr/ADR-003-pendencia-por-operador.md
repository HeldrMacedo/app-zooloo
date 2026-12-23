---
id: ADR-003
data: 2026-12-22
status: aceita
tags: [adr, venda, sessao]
---

# ADR-003: Venda pendente pertence a um vendedor

## Contexto

O [ADR-001](ADR-001-venda-sem-offline.md) guardava a venda sem resposta numa chave única
(`zooloo.venda.pendente`), sem dono, e o carrinho sobrevivia ao logout. Em aparelho com mais de
um operador, um podia ver, reenviar ou descartar a venda de outro. O reenvio usa o token de quem
está logado, então gravaria a venda no vendedor errado; o descarte perderia a tentativa.

## Decisão

- **Dono:** banca, vendedor e terminal, gravados no registro (`zooloo.venda.pendente.v2:…`).
- **Banca:** host e caminho do `apiBaseUrl` (sem o protocolo). Não exige mudança no backend.
- **Vendedor:** `vendedor_id` do login. Sessão aberta antes desta versão pergunta a
  `VendedorRestService::me`; sem resposta, o app não conclui que não há pendência e não vende.
- **Terminal fora da chave:** o servidor consulta por vendedor e chave. Com o terminal na chave,
  um terminal recadastrado esconderia a pendência e o vendedor venderia de novo.
- Envio, consulta e descarte só ocorrem com o dono logado, e só apagam o registro com a mesma
  chave. `401` mantém a pendência.
- Uma pendência nunca é sobrescrita por outra tentativa (gravação e remoção em fila), e há uma
  confirmação por vez. Registro ilegível é copiado à parte antes de o lugar ser reusado e gera um aviso
  próprio (abaixo).
- **Vendedor esperado (2026-12-23):** `registrar`, `porChave` e `resolverPendencia` levam `vendedor_esperado`,
  o `vendedor_id` do dono (na consulta do registro sem dono, o da sessão). O servidor recusa com `409` se o
  usuário mudou de vendedor. O `409` nada diz sobre a venda: mantém a pendência, também no primeiro envio, e
  não leva a `resolverPendencia`. O campo é posto no envio, não no registro guardado.
- Antes de **reenviar** ou descartar, o app confirma em `VendedorRestService::me` que o usuário
  continua ligado ao mesmo vendedor; se mudou, não faz nenhum dos dois e a pendência fica. É só o aviso
  antecipado: a garantia é o `vendedor_esperado`.
- A **Home** relê a pendência do operador ao ganhar foco, e quando ela é gravada ou apagada, e mostra um atalho para o Preview. Falha na leitura
  não tira o aviso que já estava na tela.
- O login apaga a sessão anterior antes de gravar a nova, com o access token por último.
- Refresh **recusado** pelo servidor encerra a sessão no app; falha de rede, `5xx` ou `429` não
  apagam os tokens.
- **Carrinho:** memória, por identidade. Sair ou trocar de operador zera; resposta de sessão
  encerrada é ignorada. Renovar o token preserva.

## Registro anterior à atualização

A chave antiga não tem dono. Ela não é atribuída a quem entrar primeiro nem pelo terminal. Ao
abrir o carrinho, o app consulta `porChave` com o usuário logado:

- **achou:** a venda é dele (o servidor filtra por vendedor). Mostra o comprovante e apaga;
- **não achou:** inconclusivo (outro vendedor, ou nunca gravada). Fica guardada, com um aviso sem
  dados da aposta, e não bloqueia a venda;
- **sem resposta ou `409`:** nada muda e a venda fica bloqueada até a consulta responder. No `409` o usuário
  mudou de vendedor: precisa sair e entrar de novo.

O vendedor original recupera entrando no mesmo aparelho e abrindo o carrinho.

## Registro ilegível

JSON que não abre, sem chave válida no payload ou cujo dono não é o do lugar em que está não pode ser reenviado, descartado nem atribuído. O Preview avisa,
sem dados da aposta e sem bloquear a venda, a cada abertura: o do lugar normal e os guardados à parte só para o
dono; o antigo sem dono, para qualquer vendedor. O app não apaga esses registros.

## Conciliação pelo suporte

Os dois avisos (registro ilegível e registro antigo que não consta) mostram a chave da venda como código. O
suporte procura a chave no servidor, somente leitura, e registra o desfecho no atendimento:
[roteiro](../../references/suporte-venda-sem-confirmacao.md). Decisão do responsável pelo projeto em 2026-12-23;
retirar o aviso pelo aparelho exigiria um método novo no backend e ficou no `tech-debt.md`.

## Consequências

- Trocar o host ou o caminho do `apiBaseUrl` esconde as pendências anteriores: resolva-as antes.
- Voltar para um APK anterior exige desinstalar (o Android não aceita `versionCode` menor), o que
  apaga o armazenamento. Resolva as pendências antes: o app antigo não lê o formato novo.
- O registro antigo que nenhum vendedor reconhecer permanece no aparelho, com o aviso. O
  `resolverPendencia` (plano A3) não o encerra: a decisão vale por vendedor, então `descartada` para
  quem está logado não prova nada sobre o dono, que o registro não tem.
- Religar um usuário a outro `cad_vendedor` só vale no app depois de novo login.
