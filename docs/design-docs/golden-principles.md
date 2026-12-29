# Princípios de ouro

Invariantes que todo código do app respeita. Cada item diz **como é verificado**. Item marcado
"manual" ainda não tem checagem automática — é candidato a virar regra de lint ou teste
(ver `docs/exec-plans/tech-debt.md`).

## 1. O app não calcula dinheiro oficial

Prêmio, comissão, limite de aposta e validação de ganhador são calculados no backend
(triggers PostgreSQL do banco `applications`; `teste` nos testes automatizados do backend;
`jb` é só referência legada). O app envia dados brutos e relê os valores calculados.
Limite completo e exemplo de divergência: [ADR-004](adr/ADR-004-estimativa-e-valor-oficial.md).

- **Permitido:** total *estimado* do carrinho para UX (soma de valores apostados digitados
  pelo vendedor), formatação de moeda, máscaras de entrada. Fica em `utils/apostaHelpers.ts`
  e nunca vai para o comprovante como valor oficial.
- **Permitido:** orientar o formato da entrada e antecipar restrição que o servidor informou
  (`premiacao_maxima`, `qtd_premios`, `qtd_max_palpites`, cotação 0). A recusa do servidor é final.
- **Sem exceção (2026-12-24):** o "possível retorno" da cartela de Quininha/Seninha/Lotinha saiu
  da tela (A14). Ela mostra só o multiplicador recebido do backend ("paga 4.000x").
- **Proibido:** multiplicar por cotação, aplicar comissão, decidir se uma aposta passa do
  limite de valor, decidir ganhador. O comprovante usa só valores da resposta do backend.
- **Verificação:** `__tests__/app/preview-valores.test.tsx` (divergência, envio e recusa na venda);
  nas demais telas, manual (revisão).

## 2. Toda chamada REST passa pelo `apiCall`

`fetch` só existe em `services/apiClient.ts`. Login/refresh usam `{ skipAuth: true }`.

- **Verificação:** `npm run lint` (`eslint.config.js`); os testes podem simular `fetch`.

## 3. Sessão só via `useAuth()`

Nenhuma tela lê token direto do storage nem chama `AuthService` (exceto boot muito cedo).

- **Verificação:** manual.

## 4. Cor e fonte só pelos tokens

Cores vêm de `assets/styles/cores.ts`, que tem a paleta clara e a escura. Estilo com cor é criado com `criarEstilos`
(`@/hooks/use-tema`), para acompanhar o tema; cor solta no JSX vem de `useTema()`. Cor literal (hexadecimal, `rgb()`, `hsl()`) é
proibida em `app/` e `components/`; `'transparent'` é permitido.

O peso do texto vem da família da fonte (`tipografia.ts`, `fontFamily.ts`), nunca de `fontWeight`. Exceção: os cupons
`components/PuleTermica.tsx` e `components/relatorio/CupomResultados.tsx`, que usam a fonte monoespaçada do sistema. Os cupons também não mudam
com o tema: papel branco, texto escuro.

- **Verificação:** `npm run lint` (cor literal e `fontWeight`). Cor por nome (`'red'`) e estilo com cor fora de `criarEstilos` não são
  detectados: revisão.

## 5. Imports pelo alias `@/`

Nada de `../../`, nem em `require`, `import()` ou `jest.mock`.

- **Verificação:** `npm run lint`.

## 6. `palpites` não é reinterpretado no cliente

A string posicional é montada conforme `docs/product-specs/regras-jogo.md`. O app não a
parseia para tirar conclusões de negócio.

- **Verificação:** testes de `utils/apostaHelpers.ts` cobrem a montagem.

## 7. Contrato REST tem dono: o backend

Classe/método novo ou renomeado nasce em `../zooloo` e é registrado em
`docs/references/backend-zooloo.md` no mesmo ciclo.

- **Verificação:** `npm run rest:check` confere classe e método de cada `apiCall` contra
  `docs/generated/rest-catalogo.json`. Payload e resposta: revisão.

## 8. Documentação é código

Links da base de conhecimento resolvem; `AGENTS.md` fica curto (mapa).

- **Verificação:** `npm run docs:check`.
