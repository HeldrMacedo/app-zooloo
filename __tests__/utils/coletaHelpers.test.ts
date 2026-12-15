import {
  avisoTipoContrario,
  filtrarPontos,
  gerarChave,
  gerarLinhasRecibo,
  parseValor,
  rotuloTipo,
  rotuloSaldo,
} from '../../utils/coletaHelpers';
import { COLUNAS_CUPOM } from '../../utils/comprovante';
import type { ReciboColeta, SaldoPonto } from '../../types/coleta';

const recibo: ReciboColeta = {
  lancamento_id: 12,
  vendedor_id: 3,
  vendedor_nome: 'Maria da Banca',
  tipo: 'coleta',
  valor: 1234.5,
  observacao: 'troco do dia',
  data_hora: '2026-11-29 18:05:33',
  coletor_id: 1,
  coletor_nome: 'João Coletor',
  saldo_atual: 80,
  repetido: false,
};

const ponto = (id: number, saldo: number): SaldoPonto => ({
  vendedor_id: id,
  nome: `P${id}`,
  saldo_dia: 0,
  acertado_dia: 0,
  saldo_atual: saldo,
  tipo_sugerido: saldo > 0 ? 'coleta' : saldo < 0 ? 'pagamento' : null,
  ultima_venda: null,
});

describe('parseValor', () => {
  it.each([
    ['10', 10],
    ['10,5', 10.5],
    ['10,50', 10.5],
    ['1.234,56', 1234.56],
    ['  7,00 ', 7],
    ['0,01', 0.01],
  ])('"%s" -> %d', (entrada, esperado) => {
    expect(parseValor(entrada)).toBe(esperado);
  });

  it.each(['', '  ', 'abc', '0', '0,00', '0.500', '0.100', '00.500', '-5', '1,234', '1,2,3', '10,5x'])('"%s" é inválido', (entrada) => {
    expect(parseValor(entrada)).toBeNull();
  });
});

describe('gerarChave', () => {
  it('gera chaves distintas, estáveis em formato e dentro do limite de 64 do backend', () => {
    const chaves = new Set(Array.from({ length: 200 }, () => gerarChave()));
    expect(chaves.size).toBe(200);
    chaves.forEach((c) => expect(c).toMatch(/^[a-z0-9-]{8,64}$/));
  });
});

describe('rótulos', () => {
  it('rotuloTipo', () => {
    expect(rotuloTipo('coleta')).toBe('Coleta');
    expect(rotuloTipo('pagamento')).toBe('Pagamento');
  });

  it('rotuloSaldo indica a quem o saldo favorece, sem recalcular', () => {
    expect(rotuloSaldo(50)).toBe('Deve R$ 50,00');
    expect(rotuloSaldo(-8.5)).toBe('A receber R$ 8,50');
    expect(rotuloSaldo(0)).toBe('Quitado');
  });
});

describe('filtrarPontos', () => {
  const pontos = [ponto(1, 10), ponto(2, -5), ponto(3, 0)];

  it('T = todos, D = devem ao coletor, H = a receber', () => {
    expect(filtrarPontos(pontos, 'T').map((p) => p.vendedor_id)).toEqual([1, 2, 3]);
    expect(filtrarPontos(pontos, 'D').map((p) => p.vendedor_id)).toEqual([1]);
    expect(filtrarPontos(pontos, 'H').map((p) => p.vendedor_id)).toEqual([2]);
  });
});

describe('gerarLinhasRecibo', () => {
  it('imprime só o que o backend devolveu, cabendo na largura do cupom', () => {
    const linhas = gerarLinhasRecibo(recibo);
    const texto = linhas.join('\n');

    expect(texto).toContain('ZOOLOO - RECIBO DE COLETA');
    expect(texto).toContain('Ponto: MARIA DA BANCA');
    expect(texto).toContain('Coletor: JOÃO COLETOR');
    expect(texto).toContain('29/11/2026 18:05');
    expect(texto).toContain('R$ 1.234,50');
    expect(texto).toContain('Obs: troco do dia');
    expect(texto).toContain('Saldo do ponto');
    expect(texto).toContain('R$ 80,00');
    linhas.forEach((l) => expect(l.length).toBeLessThanOrEqual(COLUNAS_CUPOM));
  });

  it('pagamento tem título próprio; sem observação e sem saldo omite as linhas', () => {
    const texto = gerarLinhasRecibo({ ...recibo, tipo: 'pagamento', observacao: null, saldo_atual: null }).join('\n');
    expect(texto).toContain('RECIBO DE PAGAMENTO');
    expect(texto).not.toContain('Obs:');
    expect(texto).not.toContain('Saldo do ponto');
  });

  it('segunda via leva a marca de 2ª via', () => {
    expect(gerarLinhasRecibo(recibo, { segundaVia: true }).join('\n')).toContain('2ª VIA');
    expect(gerarLinhasRecibo(recibo).join('\n')).not.toContain('2ª VIA');
  });
});

describe('gerarLinhasRecibo por largura', () => {
  it.each([24, 32, 48, 80])('cabe em %i colunas e quebra nome e observação longos sem cortar', (colunas) => {
    const linhas = gerarLinhasRecibo(
      {
        ...recibo,
        tipo: 'pagamento',
        valor: 9999999.99,
        saldo_atual: -9999999.99,
        vendedor_nome: 'Maria Aparecida dos Santos Oliveira de Albuquerque Filha',
        observacao: 'troco do dia entregue ao gerente da loja na presença do conferente de plantão',
      },
      { segundaVia: true, colunas },
    );
    const texto = linhas.join(' ');
    expect(linhas.filter((l) => l.length > colunas)).toEqual([]);
    expect(linhas).toContain('-'.repeat(colunas));
    expect(texto).toContain('Ponto: MARIA APARECIDA DOS SANTOS OLIVEIRA DE ALBUQUERQUE FILHA');
    expect(texto).toContain('Obs: troco do dia entregue ao gerente da loja na presença do conferente de plantão');
  });
});

describe('avisoTipoContrario', () => {
  it('avisa só quando o tipo escolhido contraria o sugerido', () => {
    expect(avisoTipoContrario('coleta', 'coleta')).toBeNull();
    expect(avisoTipoContrario(null, 'pagamento')).toBeNull();
    expect(avisoTipoContrario('coleta', 'pagamento')).toBe(
      'O saldo indica que deveria ser feita uma Coleta. Confirma o lançamento de um Pagamento?',
    );
    expect(avisoTipoContrario('pagamento', 'coleta')).toBe(
      'O saldo indica que deveria ser feito um Pagamento. Confirma o lançamento de uma Coleta?',
    );
  });
});
