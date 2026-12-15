import { COLUNAS_CUPOM, MARCA_SEGUNDA_VIA } from '../../utils/comprovante';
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
    expect(linhas).not.toContain(MARCA_SEGUNDA_VIA);
  });

  it('reimpressão leva a marca de 2ª via logo abaixo do título', () => {
    const linhas = gerarLinhasComprovantePremio(comprovante, { segundaVia: true });
    expect(linhas.slice(0, 2)).toEqual(['ZOOLOO - PAGAMENTO DE PRÊMIO', MARCA_SEGUNDA_VIA]);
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
