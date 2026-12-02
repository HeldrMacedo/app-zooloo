import { registerWebModule, NativeModule } from 'expo';

import { ZoolooPrinterModuleEvents } from './ZoolooPrinter.types';
import type { BluetoothDevice } from './ZoolooPrinterModule';

class ZoolooPrinterModule extends NativeModule<ZoolooPrinterModuleEvents> {
  async getPairedDevices(): Promise<BluetoothDevice[]> {
    return [];
  }

  async connect(_macAddress: string): Promise<boolean> {
    return false;
  }

  async disconnect(): Promise<boolean> {
    return true;
  }

  async isConnected(): Promise<boolean> {
    return false;
  }

  async printText(_text: string): Promise<boolean> {
    return false;
  }

  async printCommand(_command: number[]): Promise<boolean> {
    return false;
  }

  async printLines(_lines: string[], _qr: string[] | null): Promise<boolean> {
    return false;
  }

  async isInternalPrinterAvailable(): Promise<boolean> {
    return false;
  }

  async printInternal(_lines: string[], _qr: string[] | null): Promise<boolean> {
    throw Object.assign(new Error('Este aparelho não tem impressora interna.'), {
      code: 'ERR_IMPRESSORA_INDISPONIVEL',
    });
  }
}

export default registerWebModule(ZoolooPrinterModule, 'ZoolooPrinterModule');
