// @ts-nocheck
import * as FileSystem from 'expo-file-system/legacy';
import * as IntentLauncher from 'expo-intent-launcher';
import { baixarEInstalar } from '@/services/atualizacaoApk';

jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: 'file:///cache/',
  createDownloadResumable: jest.fn(),
  getContentUriAsync: jest.fn(async () => 'content://zooloo/apk'),
}));
jest.mock('expo-intent-launcher', () => ({ startActivityAsync: jest.fn(async () => ({})) }));

function download(status, progresso = []) {
  FileSystem.createDownloadResumable.mockImplementation((_url, _destino, _opts, cb) => ({
    downloadAsync: async () => {
      progresso.forEach((p) => cb(p));
      return { status, uri: 'file:///cache/zooloo-atualizacao.apk' };
    },
  }));
}

describe('baixarEInstalar', () => {
  beforeEach(() => jest.clearAllMocks());

  it('baixa, informa o progresso e abre o instalador com o APK', async () => {
    download(200, [{ totalBytesWritten: 50, totalBytesExpectedToWrite: 100 }]);
    const onProgresso = jest.fn();
    await baixarEInstalar('https://x/zooloo-7.apk', onProgresso);
    expect(FileSystem.createDownloadResumable.mock.calls[0][1]).toBe('file:///cache/zooloo-atualizacao.apk');
    expect(onProgresso).toHaveBeenCalledWith(0.5);
    expect(IntentLauncher.startActivityAsync).toHaveBeenCalledWith('android.intent.action.VIEW', {
      data: 'content://zooloo/apk',
      flags: 1,
      type: 'application/vnd.android.package-archive',
    });
  });

  it('download com erro HTTP não abre o instalador', async () => {
    download(404);
    await expect(baixarEInstalar('https://x/z.apk', jest.fn())).rejects.toThrow('HTTP 404');
    expect(IntentLauncher.startActivityAsync).not.toHaveBeenCalled();
  });

  it('sem tamanho total não informa progresso', async () => {
    download(200, [{ totalBytesWritten: 50, totalBytesExpectedToWrite: -1 }]);
    const onProgresso = jest.fn();
    await baixarEInstalar('https://x/z.apk', onProgresso);
    expect(onProgresso).not.toHaveBeenCalled();
  });
});
