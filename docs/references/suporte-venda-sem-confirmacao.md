# Suporte: venda sem confirmação que o app não resolve

Roteiro para os dois avisos do Preview que mostram um **código** (decisão do responsável pelo projeto em
2026-12-23, [ADR-003](../design-docs/adr/ADR-003-pendencia-por-operador.md)). O código é a
`chave_idempotencia` da venda: não identifica o vendedor nem a aposta. O app não apaga esses registros.

| Aviso | O que é |
|---|---|
| "anterior à atualização, que não consta para o seu usuário" | Registro sem dono (versão antiga do app) |
| "registro (...) que não pode ser lido" | Registro corrompido: não dá para reenviar nem descartar |

## 1. Consultar (somente leitura)

No banco da banca, com o código que o vendedor informou:

```sql
BEGIN READ ONLY;
\set codigo 'v-...'
SELECT jb_id, vendedor_id, bilhete_numero, data_hora, total_bilhete, cancelado
  FROM mov_jb WHERE chave_idempotencia = :'codigo';
SELECT * FROM mov_jb_descarte WHERE chave_idempotencia = :'codigo';
ROLLBACK;
```

A chave é única **por vendedor**: a consulta vale para todos e pode devolver mais de uma linha.

## 2. Decidir

- **Bilhete encontrado:** a venda existe e **não** deve ser refeita. O vendedor da linha entra com o próprio
  usuário. Registro sem dono: ao abrir o carrinho no mesmo aparelho, o comprovante aparece e o aviso some.
  Registro ilegível: o bilhete está em Bilhetes e o aviso continua.
- **Só o descarte encontrado:** o servidor recusa essa chave **para o vendedor da linha**. Só vale como prova
  se ele for comprovadamente quem vendeu; ver o aviso **não** prova isso (o registro antigo aparece para todos).
  Aí a aposta pode ser refeita. Sem essa prova, o descarte de um vendedor nada diz sobre a venda de outro:
  inconclusivo.
- **Nada encontrado:** inconclusivo. A venda não estava gravada na hora da consulta, mas a ausência não prova
  que não será (a requisição pode estar a caminho). Repita mais tarde e, sem bilhete nem descarte, registre como
  **não resolvido**. O suporte não garante que refazer é seguro. O registro e o aviso ficam no aparelho.
- **Sem código** (nem a chave sobrou): compare os bilhetes do vendedor em torno do horário informado. Sem
  certeza, trate como não resolvido.

Não atribua a venda a um vendedor por palpite, terminal ou horário: só o bilhete gravado prova de quem ela é.
Não insira, altere nem apague linhas para "resolver" o aviso.

## 3. Registrar o desfecho

No atendimento da banca: data e hora, quem consultou, código, aparelho, resultado (`bilhete` com o `jb_id`,
`descarte` com o vendedor, `não resolvido` ou `sem código`) e a orientação dada. Sem palpites nem dados do apostador.
