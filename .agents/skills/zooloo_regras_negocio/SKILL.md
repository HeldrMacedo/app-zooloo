---
name: zooloo-regras-negocio
description: Regras comerciais e de modelagem para apostas e modalidades de jogos do app Zooloo. Use ao criar ou editar fluxos de aposta (Bicho, Lotinha, Quininha, Seninha).
---

# Regras de Negócio e Jogos do Zooloo

Esta skill orienta o agente em como desenvolver telas e integrações para o fluxo de apostas das modalidades: **Jogo do Bicho, Lotinha, Quininha e Seninha**.

## Contexto de Negócio

Qualquer fluxo de aposta deve seguir a risca os seguintes limites e modelagens mapeados do banco PostgreSQL:
- **Catálogo de Jogos (`int_jogo`):** 
  - Jogo do Bicho (`filtro_banca = 1`)
  - Quininha (`filtro_banca = 2`)
  - Seninha (`filtro_banca = 3`)
  - Lotinha (`filtro_banca = 4`)
- Os jogos ligados para a banca vêm de `ModalidadeRestService::jogos`, que já aplica as flags `ativo_*` de `cfg_parametros`.

## 🛠️ Validação de Palpites no App

O app orienta o formato e exibe as restrições que o servidor informou. Quem valida é o servidor, e a recusa dele é final. Limite completo em `docs/design-docs/adr/ADR-004-estimativa-e-valor-oficial.md`.

Ao criar a tela de entrada de palpites:
1. **Tamanho Máximo do Palpite (`tamanho_max`):** O app confere o comprimento dos dígitos com base no catálogo `int_jogo` do backend (Ex: Milhar = 4 dígitos, Centena = 3 dígitos, Grupo = 2 dígitos entre 01-25).
2. **Formato Posicional de Palpites:** No REST, `palpites` é uma lista de strings (`string[]`), uma por palpite. Quem monta a string posicional gravada no banco é o backend. O formato de cada palpite está em `docs/references/backend-zooloo.md` (`BilheteRestService::registrar`).
3. **Colocações:** Garanta que as colocações escolhidas (1º ao 5º, ou apenas 1º) estejam dentro do que o servidor informa: `premiacao_maxima` da extração no Jogo do Bicho, `qtd_premios` no jogo instantâneo. Na cartela de dezenas a colocação é fixa no backend.
4. **Valor Mínimo e Máximo:** O app só exige valor maior que zero. **Não** confira mínimo, máximo nem limite de venda na tela: o limite por palpite e o de venda são do `BilheteRestService` (`validar` e `registrar`), que devolve a mensagem, e o app a mostra como veio.

## 🔒 Comunicação Transacional com o Banco

1. **Envelope de Aposta:**
   Para criar uma aposta (Fluxo A de Bicho/Lotinha/Qui/Sen), envie as informações de cabeçalho para criar o bilhete em `mov_jb` (vendedor, terminal, área, cliente, etc.) e o array de sorteios em `mov_jb_sorteio` contendo os palpites e valores.
2. **Idempotência:**
   Toda venda leva `chave_idempotencia`, uma por tentativa, e o reenvio usa a mesma chave. Use `ApostaService.iniciarVenda` / `enviarVenda`; não gere chave na tela (`docs/design-docs/adr/ADR-001-venda-sem-offline.md`).
3. **Leitura de Retorno:**
   O comprovante, na tela e impresso, usa só a resposta do servidor (`total_bilhete`, `total_sorteio`, `premio_total`). O total do Preview é estimativa: se divergir, vale a resposta. **Nunca calcule prêmio, comissão, limite ou acerto localmente.**

## 🖨️ Formato do Comprovante (Largura Térmica)

Ao desenvolver a tela ou componente de comprovante de aposta:
- O layout deve ser desenhado nativamente com restrição de largura (tipicamente 32 ou 48 colunas).
- Estruture o componente de forma limpa usando texto monoespaçado para que o mesmo layout seja adaptável para a impressão física por Bluetooth ESC/POS ou SDK de maquinetas na Fase 3.
