import { NativeModule, requireNativeModule } from 'expo';

export type BluetoothDevice = {
  name: string;
  macAddress: string;
};

declare class ZoolooPrinterModule extends NativeModule {
  getPairedDevices(): Promise<BluetoothDevice[]>;
  connect(macAddress: string): Promise<boolean>;
  disconnect(): Promise<boolean>;
  isConnected(): Promise<boolean>;
  printText(text: string): Promise<boolean>;
  printCommand(command: number[]): Promise<boolean>;
  /** `qr`: matriz do QR Code (`matrizQr` em utils/qrCode.ts), impressa depois do texto. */
  printLines(lines: string[], qr: string[] | null): Promise<boolean>;
  /** Impressora interna da maquineta CloudPOS (WizarPOS). */
  isInternalPrinterAvailable(): Promise<boolean>;
  /**
   * Imprime na interna. Falha rejeita com `code` (`ERR_IMPRESSORA_SEM_PAPEL`,
   * `ERR_IMPRESSORA_OCUPADA`, `ERR_IMPRESSORA_INDISPONIVEL`, `ERR_IMPRESSORA`) e mensagem.
   */
  printInternal(lines: string[], qr: string[] | null): Promise<boolean>;
}

// This call loads the native module object from the JSI.
export default requireNativeModule<ZoolooPrinterModule>('ZoolooPrinter');
