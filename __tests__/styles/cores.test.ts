import { coresClaras, coresEscuras, type Cores } from '@/assets/styles/cores';

const luminancia = (hex: string) => {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contraste = (a: string, b: string) => {
  const [claro, escuro] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (claro + 0.05) / (escuro + 0.05);
};

type CorSimples = { [K in keyof Cores]: Cores[K] extends string ? K : never }[keyof Cores];

/** Texto, fundo e contraste mínimo. */
const PARES: [CorSimples, CorSimples, number][] = [
  ['texto', 'fundo', 4.5],
  ['texto', 'superficie', 4.5],
  ['textoApoio', 'fundo', 4.5],
  ['textoApoio', 'superficie', 4.5],
  ['link', 'fundo', 4.5],
  ['link', 'superficie', 4.5],
  ['botaoTexto', 'botao', 4.5],
  ['destaqueTexto', 'destaque', 4.5],
  ['sucesso', 'sucessoFundo', 4.5],
  ['alerta', 'alertaFundo', 4.5],
  ['erro', 'erroFundo', 4.5],
  ['erroTexto', 'erro', 4.5],
  ['abaAtivaTexto', 'abaAtiva', 4.5],
  ['bordaCampo', 'superficie', 3],
];

describe('cores', () => {
  it('os dois temas têm as mesmas chaves', () => {
    expect(Object.keys(coresEscuras).sort()).toEqual(Object.keys(coresClaras).sort());
  });

  describe.each([
    ['claro', coresClaras],
    ['escuro', coresEscuras],
  ])('tema %s', (_nome, cores) => {
    it.each(PARES)('%s sobre %s tem contraste de pelo menos %s', (texto, fundo, minimo) => {
      expect(contraste(cores[texto], cores[fundo])).toBeGreaterThanOrEqual(minimo);
    });
  });
});
