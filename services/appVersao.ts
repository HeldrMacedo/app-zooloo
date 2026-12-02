import * as Application from 'expo-application';
import { apiCall } from './apiClient';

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

/** Endpoint público: funciona antes do login. */
export function consultarVersao(): Promise<InfoVersao> {
  return apiCall<InfoVersao>({ class: 'AppVersaoRestService', method: 'info' }, { skipAuth: true });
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
