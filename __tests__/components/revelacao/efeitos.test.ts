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

  it('som sem arquivo não toca e não quebra', () => {
    const { result, unmount } = renderHook(() => useSonsRevelacao());
    expect(() => result.current('giro')).not.toThrow();
    unmount();
  });

  it('sem arquivo de som não cria player', () => {
    const { result } = renderHook(() => useSonsRevelacao());
    result.current('vitoria');
    expect(createAudioPlayer).not.toHaveBeenCalled();
  });

  it('vibração leve e forte', () => {
    vibrar(false);
    expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Light);
    vibrar(true);
    expect(Haptics.notificationAsync).toHaveBeenCalledWith(Haptics.NotificationFeedbackType.Success);
  });
});
