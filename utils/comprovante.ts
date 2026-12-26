import type { BilheteRegistroResponse, SorteioDetalhe } from '@/types/aposta';
import { formatarDataBR } from '@/utils/datasSorteio';
import { bilheteInstantaneo, falhaResultado } from '@/utils/jogoInstantaneo';

/**
 * Largura util do cupom na impressora interna e na tela, em colunas de fonte monoespacada.
 * A Bluetooth tem largura propria: quem imprime passa `PrinterService.colunasDoBackend()`.
 */
export const COLUNAS_CUPOM = 47;

/** Faixa aceita para a largura da Bluetooth. Abaixo de 24, um valor alto não cabe com folga. */
export const COLUNAS_MIN = 24;
export const COLUNAS_MAX = 80;

export const divisor = (colunas: number = COLUNAS_CUPOM): string => '-'.repeat(colunas);

export function divisorApostas(colunas: number = COLUNAS_CUPOM): string {
  const titulo = 'APOSTAS';
  const antes = Math.floor((colunas - titulo.length) / 2) + 1;
  return ('-'.repeat(antes) + titulo).padEnd(colunas, '-');
}

/**
 * Quebra o texto em linhas de até `colunas` caracteres, entre palavras. Palavra maior que a linha é
 * partida. Texto que já cabe volta intacto (preserva o alinhamento por espaços).
 */
export function quebrarTexto(texto: string, colunas: number): string[] {
  if (texto.length <= colunas) return [texto];
  const linhas: string[] = [];
  let atual = '';
  texto.trim().split(/\s+/).forEach((palavra) => {
    if (atual && atual.length + 1 + palavra.length <= colunas) {
      atual += ` ${palavra}`;
      return;
    }
    if (atual) linhas.push(atual);
    atual = palavra;
    while (atual.length > colunas) {
      linhas.push(atual.slice(0, colunas));
      atual = atual.slice(colunas);
    }
  });
  linhas.push(atual);
  return linhas;
}

/** Cabeçalho de cada aposta: "000002 CM 17:00 17/11/2026" (número, extração, data do sorteio). */
export function linhaSorteio(s: SorteioDetalhe): string {
  const numero = String(s.sorteio_numero || 0).padStart(6, '0');
  const extracao = (s.extracao_descricao || '').toUpperCase();
  const data = s.data_sorteio ? ` ${formatarDataBR(s.data_sorteio)}` : '';
  return `${numero} ${extracao}${data}`;
}

/**
 * Sigla do item na pule. Usa `modalidade_sigla` do backend; sem ela (backend antigo), deduz
 * pelo nome, que não traz o sufixo de colocações (DG1/5 vira DG).
 */
export function getSiglaModalidade(nome: string, sigla?: string): string {
  const codigo = (sigla || '').trim().toUpperCase();
  if (codigo) return codigo;

  const n = (nome || '').toUpperCase();
  if (n.includes('MILHAR') && n.includes('CENTENA') && n.includes('DEZENA')) return 'MCD';
  if (n.includes('MILHAR') && n.includes('CENTENA') && n.includes('INVERTIDA')) return 'MCI';
  if (n.includes('MILHAR') && n.includes('CENTENA')) return 'MC';
  if (n.includes('CENTENA') && n.includes('DEZENA')) return 'CD';
  if (n.includes('MILHAR') && n.includes('INVERTIDA')) return 'MI';
  if (n.includes('CENTENA') && n.includes('INVERTIDA')) return 'CI';
  if (n.includes('MILHAR') && n.includes('BRINDE') && n.includes('PROGRESSIVA')) return 'MBP';
  if (n.includes('MILHAR') && n.includes('BRINDE')) return 'MB';
  if (n.includes('DUQUE') && n.includes('GRUPO')) return 'DG';
  if (n.includes('TERNO') && n.includes('GRUPO')) return 'TG';
  if (n.includes('DUQUE')) return 'DD';
  if (n.includes('TERNO')) return 'TD';
  if (n.includes('PASSE')) return 'PS';
  if (n.includes('MILHAR')) return 'M';
  if (n.includes('CENTENA')) return 'C';
  if (n.includes('DEZENA')) return 'D';
  if (n.includes('GRUPO')) return 'G';
  if (n.includes('SENINHA')) return 'SEN';
  if (n.includes('QUININHA')) return 'QUI';
  if (n.includes('LOTINHA')) return 'LOT';
  return 'J';
}

const SIGLAS_CARTELA = ['QUI', 'SEN', 'LOT'];

/** Quininha/Seninha/Lotinha: a aposta é uma cartela de dezenas. */
export const ehCartelaDezenas = (sigla: string): boolean => SIGLAS_CARTELA.includes(sigla);

/** Dezenas separadas por espaço, quebradas em linhas de até `colunas` caracteres. */
export function quebrarDezenas(dezenas: string[], colunas: number = COLUNAS_CUPOM): string[] {
  return dezenas.length === 0 ? [] : quebrarTexto(dezenas.join(' '), colunas);
}

/** Linha de jogo do item: "M 1 ao 5" ou, na cartela, "QUI 13 dezenas". */
export function linhaColocacao(s: SorteioDetalhe, sigla: string): string {
  if (ehCartelaDezenas(sigla)) return `${sigla} ${s.palpites.length} dezenas`;
  return s.colocao_inicial === s.colocao_final
    ? `${sigla} ${s.colocao_inicial}`
    : `${sigla} ${s.colocao_inicial} ao ${s.colocao_final}`;
}

const reais = (valor: number) => `R$ ${valor.toFixed(2).replace('.', ',')}`;

/**
 * Segunda linha de "Pule - Sorteio": número e extração do primeiro sorteio ou, no bilhete
 * instantâneo (cada item tem o seu sorteio), o número do bilhete e "Instantâneo", como no app-base.
 */
export function cabecalhoPule(data: BilheteRegistroResponse): string {
  const primeiro = data.sorteios?.[0];
  if (bilheteInstantaneo(data)) {
    return `${String(data.bilhete_numero || data.jb_id || 0).padStart(6, '0')} Instantâneo`;
  }
  const numero = primeiro?.sorteio_numero ? String(primeiro.sorteio_numero).padStart(6, '0') : '000001';
  const extracao = primeiro ? primeiro.extracao_descricao.toUpperCase() : 'JOGO DO BICHO';
  return `${numero} ${extracao}`;
}

/** "Resultado JI:" + "1 - 8219 05" por prêmio do item instantâneo. Números e grupos vêm do backend. */
export function linhasResultadoJI(data: BilheteRegistroResponse, s: SorteioDetalhe): string[] {
  if (!s.instantanea || falhaResultado(data)) return [];
  const numeros = s.numeros_sorteados ?? [];
  return [
    'Resultado JI:',
    ...numeros.map((n) =>
      n.grupo === null ? `${n.posicao} - ${n.numero}` : `${n.posicao} - ${n.numero} ${String(n.grupo).padStart(2, '0')}`,
    ),
  ];
}

export const FALHA_RESULTADO = 'Falha ao receber o resultado. Consulte o bilhete.';

/** Frase e prêmio do bilhete instantâneo (`premio_total` calculado pelo backend), ou o aviso de falha. */
export function linhasPremioJI(data: BilheteRegistroResponse): string[] {
  if (!bilheteInstantaneo(data)) return [];
  if (falhaResultado(data)) return [FALHA_RESULTADO];
  const premio = Number(data.premio_total);
  return [premio > 0 ? 'parabéns !' : 'Não foi desta vez! Tente a sorte novamente!', `Prêmio: ${reais(premio)}`];
}

/** "BANCA X - COMPROVANTE"; sem o nome vindo do backend, só "COMPROVANTE". */
export function tituloPule(data: BilheteRegistroResponse): string {
  const banca = data.pule?.nome_banca;
  return banca ? `${banca.toUpperCase()} - COMPROVANTE` : 'COMPROVANTE';
}

/** Valor cobrado pelo item. A milhar brinde não é cobrada: mostra o prêmio que o servidor concedeu. */
export function linhaValor(s: SorteioDetalhe): string {
  const reais = (v: number) => `R$ ${v.toFixed(2).replace('.', ',')}`;
  const brinde = s.modalidade_sigla === 'MB' && s.total_sorteio === 0;
  return brinde ? `BRINDE - PRÊMIO ${reais(s.previsao_premio ?? 0)}` : reais(s.total_sorteio);
}

/** Texto da milhar brinde com os valores da banca, ou `null` quando o backend não manda o brinde. */
export function textoMilharBrinde(data: BilheteRegistroResponse): string | null {
  const brinde = data.pule?.milhar_brinde;
  if (!brinde) return null;
  const valor = (v: string) => v.replace('.', ',');
  return (
    `ATENÇÃO, TODAS AS APOSTAS A PARTIR DE ${valor(brinde.valor_minimo)} TERÃO DIREITO A MILHAR BRINDE, ` +
    `QUE SERÁ PREMIADA NO VALOR DE ${valor(brinde.valor_premio)}.`
  );
}

/** Marca impressa/exibida só em reimpressões, para o pule não passar pelo original. */
export const MARCA_SEGUNDA_VIA = '*** 2ª VIA ***';

export interface OpcoesComprovante {
  /** Reimpressão: acrescenta `MARCA_SEGUNDA_VIA` logo abaixo do título. */
  segundaVia?: boolean;
  /** Largura da impressora; sem ela, `COLUNAS_CUPOM`. */
  colunas?: number;
}

/** Meio de pagamento no pule. Sem o campo (backend antigo), a venda era em dinheiro. */
export const nomePagamento = (data: BilheteRegistroResponse): string =>
  data.meio_pagamento === 'PIX' ? 'Pix' : 'Dinheiro';

export function gerarLinhasComprovante(
  data: BilheteRegistroResponse,
  opcoes: OpcoesComprovante = {},
): string[] {
  const colunas = opcoes.colunas ?? COLUNAS_CUPOM;
  const dataHora = data.data_hora || new Date().toLocaleString('pt-BR');
  const vendedor = (data.vendedor_nome || 'OPERADOR').toUpperCase();
  const ponto = (data.area_descricao || 'PRJ').toUpperCase();
  const autorizacao = data.string_autorizacao || '00000000';
  const bilheteNo = String(data.bilhete_numero || data.jb_id || 0).padStart(6, '0');
  const terminal = data.terminal_id || 'POS-MOBILE';

  const lines: string[] = [];

  lines.push(tituloPule(data));
  if (opcoes.segundaVia) lines.push(MARCA_SEGUNDA_VIA);
  lines.push(`Aut: ${autorizacao}`);
  lines.push(`Data: ${dataHora.split(' ')[0] || dataHora}`);
  lines.push('Pule - Sorteio');
  lines.push(cabecalhoPule(data));
  lines.push(`Ponto: ${ponto}`);
  lines.push(`Data: ${dataHora}`);
  lines.push(`Terminal: ${terminal}`);
  lines.push(`Operador: ${vendedor}`);
  lines.push(divisorApostas(colunas));

  if (data.sorteios && data.sorteios.length > 0) {
    data.sorteios.forEach((s) => {
      lines.push(linhaSorteio(s));
      lines.push((s.modalidade_apresentacao || 'APOSTA').toUpperCase());
      const sigla = getSiglaModalidade(s.modalidade_apresentacao, s.modalidade_sigla);
      if (ehCartelaDezenas(sigla) && Array.isArray(s.palpites)) {
        lines.push(...quebrarDezenas(s.palpites, colunas));
      } else {
        const palpitesStr = Array.isArray(s.palpites) ? s.palpites.join(', ') : String(s.palpites);
        const linhas = quebrarTexto(palpitesStr, colunas - 2);
        const ultima = linhas.pop() ?? '';
        lines.push(...linhas, ultima + '.'.repeat(Math.max(2, colunas - 2 - ultima.length)));
      }

      const coloc = linhaColocacao(s, sigla);

      lines.push(coloc);
      lines.push(linhaValor(s));
      lines.push(...linhasResultadoJI(data, s));
    });
  } else {
    lines.push('APOSTA REGISTRADA');
    lines.push(`R$ ${(data.total_bilhete || 0).toFixed(2).replace('.', ',')}`);
  }

  lines.push(divisor(colunas));
  lines.push('Total:');
  lines.push(`R$ ${(data.total_bilhete || 0).toFixed(2).replace('.', ',')}`);
  lines.push(divisor(colunas));
  const premioJI = linhasPremioJI(data);
  if (premioJI.length > 0) lines.push(...premioJI, divisor(colunas));
  const brinde = textoMilharBrinde(data);
  if (brinde) lines.push(brinde);
  lines.push('-- BILHETE VÁLIDO PARA RECLAMAÇÃO --');
  lines.push(divisor(colunas));
  if (data.pule) lines.push(`Reclamações: ${data.pule.dias_reclamacao} dia(s)`, divisor(colunas));
  lines.push(`${autorizacao}`);
  lines.push(`Bilhete: ${bilheteNo}`);
  lines.push(divisor(colunas));
  lines.push('Pagamento:');
  lines.push(nomePagamento(data));

  return lines.flatMap((l) => quebrarTexto(l, colunas));
}
