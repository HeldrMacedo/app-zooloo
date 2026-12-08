import { renderHook } from '@testing-library/react-native';
import { createAudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { PrinterService } from '@/services/PrinterService';
import { ehModoLeve, useSonsRevelacao, vibrar } from '@/components/revelacao/efeitos';

jest.mock('@/services/PrinterService', () => ({
  PrinterService: { isInternalPrinterAvailable: jest.fn() },
}));

describe('efeitos da revelação', () => {
  it('modo leve = maquineta com impressora interna', async () => {
    (PrinterService.isInternalPrinterAvailable as jest.Mock).mockResolvedValueOnce(true);
    await expect(ehModoLeve()).resolves.toBe(true);
    (PrinterService.isInternalPrinterAvailable as jest.Mock).mockResolvedValueOnce(false);
    await expect(ehModoLeve()).resolves.toBe(false);
  });

  const player = () => ({ play: jest.fn(), seekTo: jest.fn(() => Promise.resolve()), remove: jest.fn() });

  beforeEach(() => (createAudioPlayer as jest.Mock).mockReset().mockImplementation(player));

  it('pré-carrega os 8 sons na abertura e libera ao sair', () => {
    const { unmount } = renderHook(() => useSonsRevelacao());
    expect(createAudioPlayer).toHaveBeenCalledTimes(8);
    const criados = (createAudioPlayer as jest.Mock).mock.results.map((r) => r.value);
    unmount();
    criados.forEach((p) => expect(p.remove).toHaveBeenCalledTimes(1));
  });

  it('toca do início, reaproveitando o player pré-carregado', () => {
    const { result } = renderHook(() => useSonsRevelacao());
    const criados = (createAudioPlayer as jest.Mock).mock.results.map((r) => r.value);
    result.current('giro');
    result.current('giro');
    expect(createAudioPlayer).toHaveBeenCalledTimes(8);
    const tocado = criados.filter((p) => p.play.mock.calls.length > 0);
    expect(tocado).toHaveLength(1);
    expect(tocado[0].seekTo).toHaveBeenCalledWith(0);
    expect(tocado[0].play).toHaveBeenCalledTimes(2);
  });

  it('falha ao carregar ou tocar não quebra a animação', () => {
    (createAudioPlayer as jest.Mock).mockImplementation(() => {
      throw new Error('sem áudio');
    });
    const { result, unmount } = renderHook(() => useSonsRevelacao());
    expect(() => result.current('vitoria')).not.toThrow();
    expect(() => unmount()).not.toThrow();
  });

  it('player que falha ao liberar não quebra a saída', () => {
    (createAudioPlayer as jest.Mock).mockImplementation(() => ({
      ...player(),
      remove: () => {
        throw new Error('já liberado');
      },
    }));
    const { unmount } = renderHook(() => useSonsRevelacao());
    expect(() => unmount()).not.toThrow();
  });

  it('vibração leve e forte', () => {
    vibrar(false);
    expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Light);
    vibrar(true);
    expect(Haptics.notificationAsync).toHaveBeenCalledWith(Haptics.NotificationFeedbackType.Success);
  });
});
