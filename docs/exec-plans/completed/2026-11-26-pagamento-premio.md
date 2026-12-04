---
created: 2026-11-26
updated: 2026-12-04
fase: Fase 5
status: concluido
branch: feat/pagamento-premio
tags: [tarefa, status/concluido, pos-venda, financeiro]
---

# Consulta e pagamento de bilhete premiado

O legado consulta se o bilhete foi premiado e registra o pagamento no ponto de venda
(`BilhetesPremiadosActivity`, `CentralPagamentoActivity`, `MeioPagamentoActivity`,
`SolicitacaoDadosUsuarioImpostoActivity`, `DadosApostadorActivity`). Ver o fluxo em
[[app-base-legado]] §7.3.

## Escopo

- Entra: consultar bilhete (código, QR ou lista de premiados) e mostrar o prêmio **calculado
  pelo backend**.
- Entra: registrar o pagamento ao apostador e imprimir comprovante de pagamento.
- Fora: apurar ganhador ou calcular prêmio/imposto no app (regra de ouro).
- Fora: imposto e dados do apostador (decisão 2026-12-04).
- Fora: PIX e outros meios eletrônicos de pagamento — se entrar, vira plano próprio.

Design aprovado: [[pagamento-premio]].

## Dependências

- Backend: plano `../zooloo/docs/exec-plans/completed/2026-12-04-pagamento-premio.md`
  (`PremioRestService::situacao`/`pagar`, `sorteado_pago` no `BilheteRestService::detalhe`). As
  tarefas do app abaixo só começam com as Tarefas 1–4 de lá concluídas.
- [[2026-11-26-leitor-qrcode-pule]] e [[2026-11-26-bilhetes-consulta-cancelamento]].

## Critérios de Aceite

- [x] Bilhete não premiado, já pago, expirado ou de outro vendedor/área: mensagem do backend.
- [x] Pagamento registrado uma única vez mesmo com retry.
- [x] Comprovante de pagamento impresso com valores relidos do backend.
- [x] [[backend-zooloo]] atualizado.
- [x] `npm run check` verde

## Subtarefas

1. [x] Levantar com o negócio: só o vendedor que vendeu; prazo 90 dias configurável; sem imposto; só dinheiro.
2. [x] Backend: endpoints de consulta e pagamento + testes.
3. [x] `services/premioService.ts` + testes.
4. [x] Telas: detalhe do bilhete → pagamento (situação + confirmação) → comprovante.
5. [x] Comprovante de pagamento (térmica + imagem).
6. [x] Docs.

## Plano de implementação (app)

> **Para agentes:** executar tarefa a tarefa (superpowers:subagent-driven-development ou
> superpowers:executing-plans). Comandos com node 22:
> `export PATH="/c/Users/Israel/AppData/Local/nvm/v22.16.0:$PATH"`. A primeira rodada do Jest com
> cache frio pode estourar o tempo; rode de novo.

**Restrições:** nenhum cálculo de prêmio, total ou prazo no app — tudo vem de `situacao`/`pagar`.
REST só via `apiCall`. A chave do pagamento nasce ao abrir a tela e é a mesma em todo retry.

**Foco de revisão:**
- Toque duplo em "Pagar": uma chamada só (trava síncrona `useRef`). Teste A4.
- Rede caiu depois de o servidor gravar: nova tentativa usa a mesma chave e recebe o comprovante
  (`reenvio`). Teste A4 ("retry reutiliza a mesma chave").
- Erro 4xx no `pagar` (ex.: pago por outro aparelho): mostra a mensagem e recarrega a situação. Teste A4.
- Impressora ausente depois do pagamento: pagamento continua registrado, aviso e botão
  "Imprimir novamente". Teste A4.

### Tarefa A1: tipos e `PremioService`

Criar `types/premio.ts`, `services/premioService.ts`, `__tests__/services/premioService.test.ts`.

- [x] Teste que falha (`__tests__/services/premioService.test.ts`):

```ts
import { PremioService } from '../../services/premioService';
import { apiCall } from '../../services/apiClient';

jest.mock('../../services/apiClient', () => ({
  apiCall: jest.fn(),
}));

describe('PremioService', () => {
  beforeEach(() => jest.clearAllMocks());

  it('situacao consulta o bilhete', async () => {
    const resposta = { jb_id: 10, itens: [], total_a_pagar: 0, pode_pagar: false, motivo: 'Bilhete não premiado' };
    (apiCall as jest.Mock).mockResolvedValueOnce(resposta);

    const r = await PremioService.situacao(10);

    expect(apiCall).toHaveBeenCalledWith({ class: 'PremioRestService', method: 'situacao', bilhete_id: 10 });
    expect(r).toBe(resposta);
  });

  it('pagar envia a chave de idempotência', async () => {
    (apiCall as jest.Mock).mockResolvedValueOnce({ total_pago: 50 });
    await PremioService.pagar(10, 'p-abc12345');
    expect(apiCall).toHaveBeenCalledWith({
      class: 'PremioRestService',
      method: 'pagar',
      bilhete_id: 10,
      chave_idempotencia: 'p-abc12345',
    });
  });

  it('propaga o erro do backend', async () => {
    (apiCall as jest.Mock).mockRejectedValueOnce(new Error('Prêmio já pago em 04/12/2026 10:05'));
    await expect(PremioService.pagar(10, 'p-abc12345')).rejects.toThrow('Prêmio já pago em 04/12/2026 10:05');
  });
});
```

- [x] `npx jest __tests__/services/premioService.test.ts` falha (módulo inexistente).
- [x] `types/premio.ts`:

```ts
/** Contrato de `PremioRestService` (backend `PagamentoPremio`). Valores prontos do backend. */
export interface ItemPremio {
  jb_sorteio_id: number;
  /** AAAA-MM-DD */
  data_sorteio: string;
  extracao_descricao: string;
  modalidade_apresentacao: string;
  palpites: string[];
  sorteado_colocacao: string;
  sorteado_valor: number;
  pago: 'S' | 'N';
  /** AAAA-MM-DD HH:MM:SS; null em pagamentos antigos do painel */
  pago_em: string | null;
  /** AAAA-MM-DD: último dia para pagar */
  prazo_ate: string;
  expirado: boolean;
}

export interface SituacaoPremio {
  jb_id: number;
  bilhete_numero: number;
  string_autorizacao: string;
  cancelado: string;
  itens: ItemPremio[];
  total_a_pagar: number;
  pode_pagar: boolean;
  /** Mensagem do backend quando `pode_pagar` é falso. */
  motivo: string | null;
}

export type ItemPagoPremio = Omit<ItemPremio, 'pago' | 'pago_em' | 'prazo_ate' | 'expirado'>;

export interface ComprovantePagamento {
  jb_id: number;
  bilhete_numero: number;
  string_autorizacao: string;
  vendedor_nome: string;
  itens: ItemPagoPremio[];
  total_pago: number;
  /** AAAA-MM-DD HH:MM:SS */
  pago_em: string;
  /** `true` = a chave já tinha pagamento gravado (retry); nada novo foi pago. */
  reenvio: boolean;
}
```

- [x] `services/premioService.ts`:

```ts
import { apiCall } from '@/services/apiClient';
import type { ComprovantePagamento, SituacaoPremio } from '@/types/premio';

/** Pagamento de bilhete premiado via `PremioRestService`. Só o vendedor que vendeu paga. */
export class PremioService {
  static async situacao(bilheteId: number): Promise<SituacaoPremio> {
    return apiCall<SituacaoPremio>({ class: 'PremioRestService', method: 'situacao', bilhete_id: bilheteId });
  }

  /** Reenviar com a mesma `chave` devolve o comprovante já gravado (`reenvio: true`). */
  static async pagar(bilheteId: number, chave: string): Promise<ComprovantePagamento> {
    return apiCall<ComprovantePagamento>({
      class: 'PremioRestService',
      method: 'pagar',
      bilhete_id: bilheteId,
      chave_idempotencia: chave,
    });
  }
}
```

- [x] Teste passa. Commit `feat(premio): PremioService e tipos do pagamento de prêmio`.

### Tarefa A2: comprovante e regra do botão (`utils/premioHelpers.ts`)

Criar `utils/premioHelpers.ts`, `__tests__/utils/premioHelpers.test.ts`.

- [x] Teste que falha:

```ts
import { COLUNAS_CUPOM } from '../../utils/comprovante';
import { gerarLinhasComprovantePremio, temPremioAPagar } from '../../utils/premioHelpers';
import type { ComprovantePagamento } from '../../types/premio';

const comprovante: ComprovantePagamento = {
  jb_id: 10,
  bilhete_numero: 42,
  string_autorizacao: 'ABC123',
  vendedor_nome: 'Maria',
  itens: [
    {
      jb_sorteio_id: 1,
      data_sorteio: '2026-12-03',
      extracao_descricao: 'PB10:40',
      modalidade_apresentacao: 'Milhar',
      palpites: ['1234', '5678'],
      sorteado_colocacao: '1',
      sorteado_valor: 4000,
    },
  ],
  total_pago: 4000,
  pago_em: '2026-12-04 10:05:33',
  reenvio: false,
};

describe('gerarLinhasComprovantePremio', () => {
  it('monta o cupom só com valores da resposta', () => {
    const linhas = gerarLinhasComprovantePremio(comprovante);
    expect(linhas[0]).toBe('ZOOLOO - PAGAMENTO DE PRÊMIO');
    expect(linhas).toContain('Bilhete: 000042');
    expect(linhas).toContain('Aut: ABC123');
    expect(linhas).toContain('Vendedor: Maria');
    expect(linhas).toContain('Pago em: 04/12/2026 10:05');
    expect(linhas).toContain('PB10:40 03/12/2026');
    expect(linhas).toContain('Milhar: 1234, 5678');
    expect(linhas.some((l) => l.startsWith('Colocação: 1') && l.endsWith('R$ 4.000,00'))).toBe(true);
    expect(linhas.some((l) => l.startsWith('TOTAL PAGO') && l.endsWith('R$ 4.000,00'))).toBe(true);
    linhas.forEach((l) => expect(l.length).toBeLessThanOrEqual(COLUNAS_CUPOM));
  });
});

describe('temPremioAPagar', () => {
  const s = (over = {}) => ({ sorteado: 'S', sorteado_pago: 'N', ...over });

  it('premiado não pago em bilhete ativo mostra o botão', () => {
    expect(temPremioAPagar({ cancelado: 'N', sorteios: [s()] as never })).toBe(true);
  });

  it('cancelado, já pago ou sem prêmio esconde o botão', () => {
    expect(temPremioAPagar({ cancelado: 'S', sorteios: [s()] as never })).toBe(false);
    expect(temPremioAPagar({ cancelado: 'N', sorteios: [s({ sorteado_pago: 'S' })] as never })).toBe(false);
    expect(temPremioAPagar({ cancelado: 'N', sorteios: [s({ sorteado: 'N' })] as never })).toBe(false);
    expect(temPremioAPagar({ cancelado: 'N', sorteios: undefined })).toBe(false);
  });
});
```

- [x] Falha (módulo inexistente).
- [x] `utils/premioHelpers.ts`:

```ts
import type { BilheteDetalheResponse } from '@/types/aposta';
import type { ComprovantePagamento } from '@/types/premio';
import { formatarDataHora, formatarMoeda } from '@/utils/bilheteHelpers';
import { COLUNAS_CUPOM, DIVISOR } from '@/utils/comprovante';
import { formatarDataBR } from '@/utils/datasSorteio';
import { linhaValor } from '@/utils/relatorioHelpers';

const corta = (l: string) => l.slice(0, COLUNAS_CUPOM);

/** Layout ESC/POS do pagamento de prêmio. Só formata o que o backend devolveu. */
export function gerarLinhasComprovantePremio(c: ComprovantePagamento): string[] {
  return [
    'ZOOLOO - PAGAMENTO DE PRÊMIO',
    DIVISOR,
    `Bilhete: ${String(c.bilhete_numero).padStart(6, '0')}`,
    corta(`Aut: ${c.string_autorizacao}`),
    corta(`Vendedor: ${c.vendedor_nome}`),
    `Pago em: ${formatarDataHora(c.pago_em)}`,
    DIVISOR,
    ...c.itens.flatMap((i) => [
      corta(`${i.extracao_descricao} ${formatarDataBR(i.data_sorteio)}`),
      corta(`${i.modalidade_apresentacao}: ${i.palpites.join(', ')}`),
      linhaValor(`Colocação: ${i.sorteado_colocacao}`, formatarMoeda(i.sorteado_valor)),
    ]),
    DIVISOR,
    linhaValor('TOTAL PAGO', formatarMoeda(c.total_pago)),
  ];
}

/**
 * Atalho de UX do detalhe do bilhete: mostra "Pagar prêmio" quando há item premiado não pago.
 * Quem decide se paga (prazo, dono) é `PremioRestService::situacao`.
 */
export function temPremioAPagar(b: Pick<BilheteDetalheResponse, 'cancelado' | 'sorteios'>): boolean {
  return b.cancelado !== 'S' && (b.sorteios ?? []).some((s) => s.sorteado === 'S' && s.sorteado_pago !== 'S');
}
```

- [x] Passa. Commit `feat(premio): comprovante de pagamento de prêmio`.

### Tarefa A3: botão "Pagar prêmio" e marca "PAGO" no detalhe

Modificar `types/aposta.ts` (`SorteioDetalhe`), `app/bilhete/[id].tsx`, `__tests__/app/bilhete-detalhe.test.tsx`.

- [x] Testes que falham (em `bilhete-detalhe.test.tsx`, usando o `detalhe(over)` do arquivo):

```tsx
  it('premiado não pago mostra "Pagar prêmio" e abre a tela de pagamento', async () => {
    BilheteService.detalhe.mockResolvedValue(
      detalhe({ sorteios: [{ ...detalhe().sorteios[0], sorteado: 'S', sorteado_valor: 50, sorteado_pago: 'N' }] }),
    );
    const { findByText } = render(<BilheteDetalheScreen />);
    fireEvent.press(await findByText('Pagar prêmio'));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/bilhete/pagar/[id]', params: { id: '10' } });
  });

  it('prêmio já pago mostra PAGO e não oferece pagamento', async () => {
    BilheteService.detalhe.mockResolvedValue(
      detalhe({ sorteios: [{ ...detalhe().sorteios[0], sorteado: 'S', sorteado_valor: 50, sorteado_pago: 'S' }] }),
    );
    const { findByText, queryByText } = render(<BilheteDetalheScreen />);
    expect(await findByText(/PAGO:/)).toBeTruthy();
    expect(queryByText('Pagar prêmio')).toBeNull();
  });
```

- [x] Falham.
- [x] Em `SorteioDetalhe`, depois de `sorteado_valor?: number;`:
  `sorteado_pago?: string; // 'S' quando o prêmio do item já foi pago`.
- [x] Em `[id].tsx`: importar `temPremioAPagar` de `@/utils/premioHelpers`; no item premiado trocar o
  texto por `{s.sorteado_pago === 'S' ? 'PAGO' : 'PREMIADO'}: {formatarMoeda(s.sorteado_valor ?? 0)}`;
  antes do bloco do "Repetir aposta" (mesmo estilo de botão):

```tsx
        {temPremioAPagar(bilhete) ? (
          <View style={styles.acoes}>
            <TouchableOpacity
              style={[styles.botao, styles.botaoPrimario]}
              onPress={() => router.push({ pathname: '/bilhete/pagar/[id]', params: { id: String(bilheteId) } })}
              activeOpacity={0.85}
              testID="botao-pagar-premio"
            >
              <Ionicons name="cash-outline" size={20} color={colors.white} />
              <Text style={styles.botaoTexto}>Pagar prêmio</Text>
            </TouchableOpacity>
          </View>
        ) : null}
```

  Ao voltar da tela de pagamento o detalhe precisa mostrar "PAGO": trocar o `useEffect(() => { carregar(); }, [carregar])`
  por `useFocusEffect(useCallback(() => { carregar(); }, [carregar]))` de `expo-router`, e no mock de
  `expo-router` do teste acrescentar `useFocusEffect: (fn) => require('react').useEffect(fn, [fn])`.
- [x] Passam (e o resto do arquivo). Commit `feat(bilhete): atalho para pagar prêmio no detalhe`.

### Tarefa A4: tela `app/bilhete/pagar/[id].tsx`

Criar a tela e `__tests__/app/bilhete-pagar.test.tsx`; registrar
`<Stack.Screen name="pagar/[id]" options={{ title: 'Pagar prêmio', headerBackTitle: 'Voltar' }} />`
em `app/bilhete/_layout.tsx`.

Comportamento:
1. Carrega `PremioService.situacao(id)`; erro mostra mensagem e "Tentar novamente".
2. Lista itens (extração + data, modalidade, palpites, colocação, valor) com marca `PAGO`,
   `EXPIRADO (prazo dd/mm/aaaa)` ou `A PAGAR`; mostra `total_a_pagar`.
3. `pode_pagar` falso: mostra `motivo`, sem botão de pagar.
4. "Confirmar pagamento" abre `Alert` ("Pagar R$ X ao apostador?", Cancelar / Pagar). "Pagar" chama
   `PremioService.pagar(id, chaveRef.current)` com trava `useRef` (toque duplo = uma chamada).
   `chaveRef = useRef(gerarChave('p'))` (de `@/utils/coletaHelpers`): criada uma vez por tela.
5. Erro: `podeTerSidoGravado(e)` verdadeiro mantém a chave e avisa "Toque em Confirmar de novo:
   o pagamento não será duplicado."; 4xx mostra a mensagem e recarrega a situação.
6. Sucesso: troca a tela pelo comprovante (cada linha de `gerarLinhasComprovantePremio` num `<Text>`
   monoespaçado dentro da `View` com `ref` para `captureRef` e `collapsable={false}`), imprime
   automaticamente; falha de impressão só avisa. Botões "Imprimir novamente", "Compartilhar" (igual a
   `app/relatorios/resultados.tsx`) e "Concluir" (`router.back()`). `reenvio: true` mostra a nota
   "Pagamento já estava registrado."

- [x] Testes que falham (`__tests__/app/bilhete-pagar.test.tsx`):

```tsx
// @ts-nocheck
import React from 'react';
import { Alert } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import PagarPremioScreen from '../../app/bilhete/pagar/[id]';
import { PremioService } from '@/services/premioService';
import { PrinterService } from '@/services/PrinterService';
import { ApiError } from '@/services/apiClient';

jest.mock('@/services/premioService', () => ({
  PremioService: { situacao: jest.fn(), pagar: jest.fn() },
}));
jest.mock('@/services/PrinterService', () => ({
  PrinterService: { imprimir: jest.fn() },
}));
jest.mock('@/services/apiClient', () => {
  class ApiError extends Error {
    constructor(httpStatus, message) {
      super(message);
      this.httpStatus = httpStatus;
    }
  }
  return {
    ApiError,
    podeTerSidoGravado: (e) => !(e instanceof ApiError && e.httpStatus >= 400 && e.httpStatus < 500),
  };
});
jest.mock('react-native-view-shot', () => ({ captureRef: jest.fn() }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(), shareAsync: jest.fn() }));
jest.mock('expo-router', () => ({
  router: { back: jest.fn() },
  useLocalSearchParams: jest.fn(() => ({ id: '10' })),
}));
jest.mock('@expo/vector-icons', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return { Ionicons: (props) => React.createElement(Text, null, props.name) };
});

const item = (over = {}) => ({
  jb_sorteio_id: 1,
  data_sorteio: '2026-12-03',
  extracao_descricao: 'PB10:40',
  modalidade_apresentacao: 'Milhar',
  palpites: ['1234'],
  sorteado_colocacao: '1',
  sorteado_valor: 4000,
  pago: 'N',
  pago_em: null,
  prazo_ate: '2027-03-03',
  expirado: false,
  ...over,
});

const situacao = (over = {}) => ({
  jb_id: 10,
  bilhete_numero: 42,
  string_autorizacao: 'ABC123',
  cancelado: 'N',
  itens: [item()],
  total_a_pagar: 4000,
  pode_pagar: true,
  motivo: null,
  ...over,
});

const comprovante = (over = {}) => ({
  jb_id: 10,
  bilhete_numero: 42,
  string_autorizacao: 'ABC123',
  vendedor_nome: 'Maria',
  itens: [item()],
  total_pago: 4000,
  pago_em: '2026-12-04 10:05:33',
  reenvio: false,
  ...over,
});

/** Aperta "Pagar" no Alert de confirmação. */
const confirmarNoAlert = () => {
  const botoes = Alert.alert.mock.calls.at(-1)[2];
  return act(async () => botoes.find((b) => b.text === 'Pagar').onPress());
};

describe('tela de pagamento de prêmio', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    PremioService.situacao.mockResolvedValue(situacao());
    PremioService.pagar.mockResolvedValue(comprovante());
    PrinterService.imprimir.mockResolvedValue({ ok: true });
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  it('mostra itens e total vindos do backend', async () => {
    const { findByText, getAllByText } = render(<PagarPremioScreen />);
    expect(await findByText('Confirmar pagamento')).toBeTruthy();
    expect(getAllByText(/R\$ 4\.000,00/).length).toBeGreaterThan(0);
    expect(PremioService.situacao).toHaveBeenCalledWith(10);
  });

  it('bloqueado mostra o motivo e não oferece pagamento', async () => {
    PremioService.situacao.mockResolvedValue(
      situacao({ pode_pagar: false, motivo: 'Prazo de pagamento expirado em 03/03/2027', total_a_pagar: 0 }),
    );
    const { findByText, queryByText } = render(<PagarPremioScreen />);
    expect(await findByText('Prazo de pagamento expirado em 03/03/2027')).toBeTruthy();
    expect(queryByText('Confirmar pagamento')).toBeNull();
  });

  it('paga, imprime e mostra o comprovante', async () => {
    const { findByText } = render(<PagarPremioScreen />);
    fireEvent.press(await findByText('Confirmar pagamento'));
    await confirmarNoAlert();

    expect(PremioService.pagar).toHaveBeenCalledWith(10, expect.stringMatching(/^p-[A-Za-z0-9-]{6,62}$/));
    expect(await findByText('ZOOLOO - PAGAMENTO DE PRÊMIO')).toBeTruthy();
    expect(PrinterService.imprimir).toHaveBeenCalledWith(expect.arrayContaining(['ZOOLOO - PAGAMENTO DE PRÊMIO']));
  });

  it('retry após erro de rede reutiliza a mesma chave', async () => {
    PremioService.pagar.mockRejectedValueOnce(new Error('Sem conexão'));
    const { findByText } = render(<PagarPremioScreen />);
    fireEvent.press(await findByText('Confirmar pagamento'));
    await confirmarNoAlert();
    fireEvent.press(await findByText('Confirmar pagamento'));
    await confirmarNoAlert();

    const [primeira, segunda] = PremioService.pagar.mock.calls.map((c) => c[1]);
    expect(segunda).toBe(primeira);
  });

  it('recusa do backend (4xx) mostra a mensagem e recarrega a situação', async () => {
    PremioService.pagar.mockRejectedValueOnce(new ApiError(422, 'Prêmio já pago em 04/12/2026 10:05'));
    const { findByText } = render(<PagarPremioScreen />);
    fireEvent.press(await findByText('Confirmar pagamento'));
    await confirmarNoAlert();

    await waitFor(() => expect(PremioService.situacao).toHaveBeenCalledTimes(2));
    expect(Alert.alert).toHaveBeenCalledWith('Pagamento', 'Prêmio já pago em 04/12/2026 10:05');
  });

  it('toque duplo no Pagar faz uma chamada só', async () => {
    let resolver;
    PremioService.pagar.mockReturnValue(new Promise((r) => (resolver = r)));
    const { findByText } = render(<PagarPremioScreen />);
    fireEvent.press(await findByText('Confirmar pagamento'));
    const pagar = Alert.alert.mock.calls.at(-1)[2].find((b) => b.text === 'Pagar');
    await act(async () => {
      pagar.onPress();
      pagar.onPress();
      resolver(comprovante());
    });
    expect(PremioService.pagar).toHaveBeenCalledTimes(1);
  });

  it('impressora ausente só avisa: o pagamento fica registrado', async () => {
    PrinterService.imprimir.mockResolvedValue({ ok: false, mensagem: 'Nenhuma impressora disponível.' });
    const { findByText } = render(<PagarPremioScreen />);
    fireEvent.press(await findByText('Confirmar pagamento'));
    await confirmarNoAlert();

    expect(await findByText('Imprimir novamente')).toBeTruthy();
    expect(Alert.alert).toHaveBeenCalledWith('Impressão', 'Nenhuma impressora disponível.');
  });
});
```

- [x] Falham (módulo inexistente).
- [x] Implementar `app/bilhete/pagar/[id].tsx` seguindo `app/relatorios/resultados.tsx` (estrutura,
  `comTrava`, `captureRef`/`Sharing`, `mono`, `StyleSheet` com `colors`), o parse de `id` de
  `app/bilhete/[id].tsx` e o tratamento de erro de `app/coleta/lancamento.tsx`. Núcleo do pagamento:

```tsx
  const chaveRef = useRef(gerarChave('p'));
  const pagandoRef = useRef(false);

  const imprimir = async (c: ComprovantePagamento) => {
    const r = await PrinterService.imprimir(gerarLinhasComprovantePremio(c));
    if (!r.ok) Alert.alert('Impressão', r.mensagem);
  };

  const pagar = async () => {
    if (pagandoRef.current) return;
    pagandoRef.current = true;
    setPagando(true);
    try {
      const c = await PremioService.pagar(bilheteId, chaveRef.current);
      setComprovante(c);
      await imprimir(c);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Não foi possível pagar.';
      if (podeTerSidoGravado(e)) {
        // Mantém a chave: repetir não paga duas vezes; o backend devolve o comprovante gravado.
        Alert.alert('Pagamento', `${msg}\n\nToque em Confirmar de novo: o pagamento não será duplicado.`);
      } else {
        Alert.alert('Pagamento', msg);
        carregar();
      }
    } finally {
      pagandoRef.current = false;
      setPagando(false);
    }
  };

  const confirmar = () => {
    if (!situacao) return;
    Alert.alert('Pagar prêmio', `Pagar ${formatarMoeda(situacao.total_a_pagar)} ao apostador?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Pagar', onPress: pagar },
    ]);
  };
```

- [x] Passam. `npm run typecheck` (se a rota nova não for reconhecida, regerar
  `.expo/types/router.d.ts` com `CI=1 timeout 60 npx expo start --offline`).
  Commit `feat(premio): tela de pagamento de prêmio com comprovante`.

### Tarefa A5: docs e `npm run check`

- [x] `docs/references/backend-zooloo.md`: `PremioRestService` (`situacao`, `pagar`, erros 422) e
  `sorteado_pago` no detalhe, no mesmo formato da seção do backend em `api-contract.md`.
- [x] Spec [[pagamento-premio]] com status `implementado`; critérios de aceite marcados; log.
- [x] `npm run check` verde; plano para `completed/` junto com o do backend.

## Referências

- [[AGENTS]]
- [[golden-principles]]
- [[arquitetura-dados]]

## Log de progresso

<!-- AAAA-MM-DD: o que foi feito, o que falta, decisões tomadas -->
- 2026-11-26: plano criado a partir do levantamento de lacunas contra o app legado.
- 2026-12-04: decisões de negócio e design aprovados ([[pagamento-premio]]): só o vendedor dono paga, prazo `cfg_parametros.dias_prazo_premio` (90), sem imposto/dados do apostador, paga todos os itens premiados de uma vez, idempotente por chave.
- 2026-12-04: Tarefas A1–A5 concluídas (app): `981de19` PremioService e tipos, `c47813f` comprovante
  (`utils/premioHelpers.ts`), `be7eebb` atalho "Pagar prêmio" no detalhe do bilhete, `6c8f6af` tela
  de pagamento com comprovante impresso, e esta tarefa (docs + `npm run check`). Plano movido para
  `completed/`.
- 2026-12-04: decisão do negócio: prazo padrão de 6 dias; prêmio vencido é perdido sem cancelar o
  bilhete; prêmio pago conta no caixa/coleta do dia do pagamento; dia fechado bloqueia o pagamento
  (`Dia fechado. Pagamentos só a partir do próximo dia.`, também como `motivo` da `situacao`). Sem
  mudança de código no app: a tela já mostra o `motivo` e trata o 422.
