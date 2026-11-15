# Venda antecipada: calendário no Preview

status: concluido

Plano e log de progresso ficam no backend (dono do contrato):
`../zooloo/docs/exec-plans/completed/2026-11-15-sorteios-futuros-calendario.md`.
Design: `../zooloo/docs/design-docs/2026-11-15-sorteios-futuros-calendario.md`.

Parte do app: `SorteioRestService::datas` em `services/apostaService.ts`, `utils/datasSorteio.ts`,
`components/aposta/SeletorDataSorteio.tsx` (react-native-calendars), Preview com calendário,
pule com extração e data por sorteio (`utils/comprovante.ts`) e gate de 90% nesses arquivos.

Pendências da revisão resolvidas antes do merge: relógio do aparelho adiantado
(`referenciaHoje`) e recarga de datas/extrações após erro ao registrar o bilhete.
