import * as Application from 'expo-application';
import { apiCall } from './apiClient';
import { registrarResultado } from './conectividade';
import { geracaoDaSessao } from './secureStorage';

/** Configuração publicada no painel (`cfg_parametros`). Versões = versionCode do Android. */
export interface InfoVersao {
  versao_minima: number | null;
  versao_atual: number | null;
  url_apk: string | null;
}

export type SituacaoVersao = 'ok' | 'disponivel' | 'obrigatoria';

/** Mensagem da venda recusada por versão abaixo da mínima. Precisa bater com
 * `AppVersao::MENSAGEM_DESATUALIZADA` no zooloo (`app/service/jb/AppVersao.php`). */
export const MENSAGEM_VERSAO_DESATUALIZADA =
  'Versão do app desatualizada. Atualize o app para continuar vendendo.';

/** versionCode do APK instalado; null fora do Android nativo (web, testes). */
export function versionCodeInstalado(): number | null {
  const v = Number.parseInt(Application.nativeBuildVersion ?? '', 10);
  return Number.isFinite(v) ? v : null;
}

export const TIMEOUT_CONEXAO_MS = 5_000;

let consultaEmVoo: Promise<InfoVersao> | null = null;

/** Endpoint público: funciona antes do login. Uma chamada por vez: quem chega depois espera a mesma. */
export function consultarVersao(timeoutMs?: number): Promise<InfoVersao> {
  consultaEmVoo ??= apiCall<InfoVersao>(
    { class: 'AppVersaoRestService', method: 'info' },
    timeoutMs ? { skipAuth: true, timeoutMs } : { skipAuth: true },
  ).finally(() => {
    consultaEmVoo = null;
  });
  return consultaEmVoo;
}

/**
 * Teste de conexão: o resultado vai para `services/conectividade` pelo próprio `apiCall`. Nunca lança
 * e não mexe no intervalo da checagem de versão.
 */
export async function verificarConexao(): Promise<void> {
  const inicio = Date.now();
  const geracao = geracaoDaSessao();
  const entrou = consultaEmVoo !== null;
  const consulta = consultarVersao(TIMEOUT_CONEXAO_MS).then(
    () => {},
    () => {}, // o apiCall já registrou a falha
  );
  if (!entrou) return consulta;

  // Entrou numa checagem de versão, que espera mais: aqui o prazo continua sendo o do teste.
  let timer: ReturnType<typeof setTimeout> | undefined;
  const prazo = new Promise<void>((resolver) => {
    timer = setTimeout(() => {
      registrarResultado({ tipo: 'transporte', httpStatus: 0, inicio, geracao });
      resolver();
    }, TIMEOUT_CONEXAO_MS);
  });
  await Promise.race([consulta, prazo]);
  clearTimeout(timer);
}

/**
 * `obrigatoria` abaixo da mínima (o backend recusa a venda), `disponivel` abaixo da atual.
 * Versão instalada desconhecida não bloqueia: quem decide a venda é o backend.
 */
export function situacao(instalada: number | null, info: InfoVersao | null): SituacaoVersao {
  if (instalada === null || !info) return 'ok';
  if (info.versao_minima !== null && instalada < info.versao_minima) return 'obrigatoria';
  if (info.versao_atual !== null && instalada < info.versao_atual) return 'disponivel';
  return 'ok';
}
