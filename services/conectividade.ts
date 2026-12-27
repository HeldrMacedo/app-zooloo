import { useSyncExternalStore } from 'react';
import { geracaoDaSessao } from './secureStorage';

export type SituacaoConexao = 'desconhecida' | 'conectado' | 'sem-conexao' | 'indisponivel';
export type TipoErro = 'transporte' | 'servidor' | 'resposta-invalida' | 'recusa';

/** Só tipo, código e horário: a mensagem do servidor pode trazer dados da venda. */
export interface ErroConexao {
  tipo: TipoErro;
  httpStatus: number;
  em: number;
}

interface Conectividade {
  situacao: SituacaoConexao;
  /** Última vez que o servidor respondeu (qualquer código que não seja 5xx). */
  ultimaResposta: number | null;
  /** Última chamada concluída, com ou sem resposta. */
  ultimaVerificacao: number | null;
}

const INICIAL: Conectividade = { situacao: 'desconhecida', ultimaResposta: null, ultimaVerificacao: null };

let estado = INICIAL;
let ultimoErro: { erro: ErroConexao; geracao: number } | null = null;
let ultimoInicio = 0;
const ouvintes = new Set<() => void>();

const avisar = () => ouvintes.forEach((f) => f());

function assinar(ouvinte: () => void): () => void {
  ouvintes.add(ouvinte);
  return () => ouvintes.delete(ouvinte);
}

export const conectividadeAtual = (): Conectividade => estado;

/** Erro da sessão atual: o do operador anterior não aparece para o seguinte. */
export const ultimoErroDaSessao = (): ErroConexao | null =>
  ultimoErro?.geracao === geracaoDaSessao() ? ultimoErro.erro : null;

/** Quanto falta para completar `intervalo` sem nenhuma chamada (começo ou fim). */
export function esperaAteConsultar(intervalo: number): number {
  const parado = Date.now() - Math.max(ultimoInicio, estado.ultimaVerificacao ?? 0);
  return parado < 0 ? 0 : Math.max(intervalo - parado, 0); // negativo = relógio do aparelho atrasado
}

export function registrarInicio(): number {
  ultimoInicio = Date.now();
  return ultimoInicio;
}

/** Chamado pelo `apiCall` ao fim de cada chamada; `tipo` nulo = sucesso. */
export function registrarResultado(r: {
  tipo: TipoErro | null;
  httpStatus: number;
  inicio: number;
  geracao: number;
}): void {
  const agora = Date.now();
  if (r.tipo && r.geracao === geracaoDaSessao()) {
    ultimoErro = { erro: { tipo: r.tipo, httpStatus: r.httpStatus, em: agora }, geracao: r.geracao };
  }
  if (r.tipo === null || r.tipo === 'recusa') {
    estado = { situacao: 'conectado', ultimaResposta: agora, ultimaVerificacao: agora };
  } else {
    // Falha de chamada antiga não desmente uma resposta que chegou depois de ela começar.
    // (Resposta "no futuro" é relógio do aparelho atrasado, não resposta mais nova.)
    const resposta = estado.ultimaResposta ?? 0;
    const superada = r.tipo === 'transporte' && resposta > r.inicio && resposta <= agora;
    estado = {
      ...estado,
      situacao: superada ? estado.situacao : r.tipo === 'transporte' ? 'sem-conexao' : 'indisponivel',
      ultimaVerificacao: agora,
    };
  }
  avisar();
}

/** Volta ao estado inicial (testes). */
export function esquecerConectividade(): void {
  estado = INICIAL;
  ultimoErro = null;
  ultimoInicio = 0;
  avisar();
}

export const useConectividade = () => useSyncExternalStore(assinar, conectividadeAtual, conectividadeAtual);
export const useUltimoErro = () => useSyncExternalStore(assinar, ultimoErroDaSessao, ultimoErroDaSessao);
