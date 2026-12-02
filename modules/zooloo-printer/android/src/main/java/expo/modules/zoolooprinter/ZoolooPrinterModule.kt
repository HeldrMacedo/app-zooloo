package expo.modules.zoolooprinter

import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class ZoolooPrinterModule : Module() {
  private val printerManager = PrinterManager()
  private val cloudPosPrinter by lazy {
    CloudPosPrinter(appContext.reactContext?.applicationContext ?: throw Exceptions.ReactContextLost())
  }

  override fun definition() = ModuleDefinition {
    Name("ZoolooPrinter")

    AsyncFunction("getPairedDevices") {
      printerManager.getPairedDevices()
    }

    AsyncFunction("connect") { macAddress: String ->
      printerManager.connect(macAddress)
    }

    AsyncFunction("disconnect") {
      printerManager.disconnect()
    }

    AsyncFunction("isConnected") {
      printerManager.isConnected()
    }

    AsyncFunction("printText") { text: String ->
      printerManager.printText(text)
    }

    // Commands in ESC/POS can be passed as an array of numbers
    AsyncFunction("printCommand") { command: List<Int> ->
      val bytes = command.map { it.toByte() }.toByteArray()
      printerManager.printCommand(bytes)
    }

    // `qr`: matriz do QR Code do pule (linhas de 0/1, ver QrRaster), impressa depois do texto.
    AsyncFunction("printLines") { lines: List<String>, qr: List<String>? ->
      printerManager.printLines(lines, qr)
    }

    // Impressora interna da maquineta CloudPOS (SDK oficial WizarPOS).
    AsyncFunction("isInternalPrinterAvailable") {
      cloudPosPrinter.isAvailable()
    }

    // Lança CodedException (ERR_IMPRESSORA_SEM_PAPEL, ...) em vez de devolver false.
    AsyncFunction("printInternal") { lines: List<String>, qr: List<String>? ->
      cloudPosPrinter.print(lines, qr)
      true
    }
  }
}
