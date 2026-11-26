---
created: 2026-11-26
updated: 2026-11-26
fase: Fase 5
status: a-fazer
branch: feat/impressora-cloudpos
tags: [tarefa, status/a-fazer, impressao, bloqueado]
---

# Impressora interna da maquineta POS (CloudPOS)

O roadmap tem "Impressão térmica (CloudPOS interno maquininha)" em "A Fazer" sem plano.
O [[2026-08-04-printer-hardening]] entrega a interface e um stub de POS, mas a integração
real está bloqueada pelo SDK do fabricante. O legado usa a permissão `CLOUDPOS_PRINTER`.

## Escopo

- Entra: implementação real do caminho POS no `modules/zooloo-printer` usando o SDK oficial
  (AAR/SO) do fabricante da maquineta-alvo.
- Entra: escolha automática POS × Bluetooth por aparelho, com opção manual em Ajustes.
- Entra: impressão do pule, 2ª via, QR e relatórios pelo mesmo `PrinterService`.
- Fora: suporte a vários fabricantes ao mesmo tempo, até haver demanda.

## Dependências

- **Bloqueado:** SDK oficial do fabricante e modelo exato da maquineta-alvo.
- Conclusão da Task 9 do [[2026-08-04-printer-hardening]].
- Referência de uso no legado: `../app-base` (classes que usam `CLOUDPOS_PRINTER`).

## Critérios de Aceite

- [ ] Pule impresso na impressora interna de pelo menos uma maquineta-alvo.
- [ ] Sem papel / tampa aberta / erro do SDK chegam à UI como erro tratado.
- [ ] Bluetooth continua funcionando em celular comum.
- [ ] ARCHITECTURE.md (seção de impressão) atualizado.
- [ ] `npm run check` verde

## Subtarefas

1. [ ] Obter SDK e modelo da maquineta; registrar a fonte neste plano.
2. [ ] Localizar no `../app-base` como o legado chama a impressora interna.
3. [ ] Empacotar o SDK no Expo Module (config plugin se precisar).
4. [ ] Implementar o adaptador POS atrás da interface existente.
5. [ ] Detecção do aparelho + seleção em Ajustes.
6. [ ] Smoke em device com checklist reproduzível.

## Referências

- [[AGENTS]]
- [[2026-08-04-printer-hardening]]
- [[app-base-legado]]

## Log de progresso

<!-- AAAA-MM-DD: o que foi feito, o que falta, decisões tomadas -->
- 2026-11-26: plano criado; bloqueado pelo SDK do fabricante.
