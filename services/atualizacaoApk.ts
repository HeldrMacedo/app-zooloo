import * as FileSystem from 'expo-file-system/legacy';
import * as IntentLauncher from 'expo-intent-launcher';

const MIME_APK = 'application/vnd.android.package-archive';
/** Intent.FLAG_GRANT_READ_URI_PERMISSION: o instalador lê o APK pelo content:// do app. */
const FLAG_GRANT_READ_URI_PERMISSION = 1;

/**
 * Baixa o APK para o cache e abre o instalador do Android (o app não está na Play Store).
 * O Android pede ao usuário, na primeira vez, para permitir instalar apps desta origem.
 */
export async function baixarEInstalar(url: string, onProgresso: (fracao: number) => void): Promise<void> {
  const destino = `${FileSystem.cacheDirectory}zooloo-atualizacao.apk`;
  const download = FileSystem.createDownloadResumable(url, destino, {}, (p) => {
    if (p.totalBytesExpectedToWrite > 0) onProgresso(p.totalBytesWritten / p.totalBytesExpectedToWrite);
  });

  const resultado = await download.downloadAsync();
  if (!resultado || resultado.status !== 200) {
    throw new Error(`Download falhou (HTTP ${resultado?.status ?? 'sem resposta'})`);
  }

  const contentUri = await FileSystem.getContentUriAsync(resultado.uri);
  await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
    data: contentUri,
    flags: FLAG_GRANT_READ_URI_PERMISSION,
    type: MIME_APK,
  });
}
