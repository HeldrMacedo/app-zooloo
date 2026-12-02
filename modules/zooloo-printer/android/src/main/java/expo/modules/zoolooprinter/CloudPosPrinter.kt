package expo.modules.zoolooprinter

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Bitmap
import android.graphics.Color
import android.util.Log
import com.cloudpos.DeviceException
import com.cloudpos.POSTerminal
import com.cloudpos.printer.Format
import com.cloudpos.printer.PrinterDevice
import expo.modules.kotlin.exception.CodedException

/**
 * Impressora interna das maquinetas CloudPOS (WizarPOS Q2, Q3...), pelo SDK oficial do fabricante
 * (libs/README.md). Em aparelho que não é CloudPOS nada do SDK é tocado: as libs nativas só
 * carregam quando a impressora é usada.
 */
class CloudPosPrinter(private val context: Context) {

    /** Maquineta CloudPOS com impressora. Nunca lança: celular comum devolve false. */
    fun isAvailable(): Boolean {
        if (modeloCloudPos().isNullOrBlank()) return false
        return try {
            POSTerminal.getInstance(context).isDeviceExist(POSTerminal.DEVICE_NAME_PRINTER)
        } catch (t: Throwable) {
            Log.w(TAG, "CloudPOS SDK indisponível", t)
            false
        }
    }

    /**
     * Imprime as linhas e devolve true. Falha vira [CodedException] com código e mensagem para a
     * tela (sem papel, impressora ocupada etc.). Sincronizado: a impressora é um recurso único.
     */
    @Synchronized
    fun print(lines: List<String>, qr: List<String>? = null) {
        // Matriz inválida falha antes de sair papel.
        val qrBitmap = qr?.let { qrBitmap(it) }
        if (!isAvailable()) {
            throw CodedException(ERR_INDISPONIVEL, "Este aparelho não tem impressora interna.", null)
        }
        val printer = try {
            POSTerminal.getInstance(context).getDevice(POSTerminal.DEVICE_NAME_PRINTER) as PrinterDevice
        } catch (t: Throwable) {
            throw CodedException(ERR_IMPRESSORA, "Não foi possível acessar a impressora interna.", t)
        }

        try {
            printer.open()
        } catch (e: DeviceException) {
            throw paraCodedException(e)
        }
        try {
            if (printer.queryStatus() == PrinterDevice.STATUS_OUT_OF_PAPER) {
                throw CodedException(ERR_SEM_PAPEL, MSG_SEM_PAPEL, null)
            }
            val format = Format().apply {
                setParameter(Format.FORMAT_FONT_SIZE, FONTE)
                setParameter(Format.FORMAT_ALIGN, Format.FORMAT_ALIGN_LEFT)
            }
            printer.printText(format, lines.joinToString(separator = "\n", postfix = "\n"))
            if (qrBitmap != null) {
                val centro = Format().apply { setParameter(Format.FORMAT_ALIGN, Format.FORMAT_ALIGN_CENTER) }
                printer.printBitmap(centro, qrBitmap)
            }
            // Avanço para o pule sair inteiro da maquineta (não há guilhotina).
            printer.printText("\n\n\n")
        } catch (e: DeviceException) {
            throw paraCodedException(e)
        } finally {
            try {
                printer.close()
            } catch (e: DeviceException) {
                Log.w(TAG, "Falha ao fechar a impressora", e)
            }
        }
    }

    private fun paraCodedException(e: DeviceException): CodedException {
        Log.w(TAG, "Erro do SDK CloudPOS: ${e.code} ${e.message}", e)
        return when (e.code) {
            DeviceException.PRINTER_NO_PAPER -> CodedException(ERR_SEM_PAPEL, MSG_SEM_PAPEL, e)
            DeviceException.PRINTER_BUSY ->
                CodedException(ERR_OCUPADA, "Impressora ocupada. Aguarde e tente de novo.", e)
            DeviceException.PRINTER_OVER_TEMPERATURE,
            DeviceException.PRINTER_UNDER_TEMPERATURE,
            DeviceException.PRINTER_OVER_VOLTAGE,
            DeviceException.PRINTER_UNDER_VOLTAGE ->
                CodedException(
                    ERR_IMPRESSORA,
                    "Impressora com temperatura ou bateria fora do normal. Aguarde e tente de novo.",
                    e,
                )
            DeviceException.NO_PERMISSION ->
                CodedException(ERR_IMPRESSORA, "O app não tem permissão para usar a impressora interna.", e)
            else -> CodedException(ERR_IMPRESSORA, "Falha na impressora interna (código ${e.code}).", e)
        }
    }

    /** Bitmap preto e branco do QR, na mesma escala do raster Bluetooth. */
    private fun qrBitmap(qr: List<String>): Bitmap {
        val grade = try {
            QrRaster.pontos(qr, QrRaster.escala(qr.size))
        } catch (e: IllegalArgumentException) {
            throw CodedException(ERR_IMPRESSORA, "QR Code do comprovante inválido.", e)
        }
        val lado = grade.size
        val pixels = IntArray(lado * lado) { i ->
            if (grade[i / lado][i % lado]) Color.BLACK else Color.WHITE
        }
        return Bitmap.createBitmap(pixels, lado, lado, Bitmap.Config.ARGB_8888)
    }

    /** `ro.wp.product.model`: a mesma propriedade que o SDK usa para reconhecer o modelo. */
    @SuppressLint("PrivateApi")
    private fun modeloCloudPos(): String? =
        try {
            Class.forName("android.os.SystemProperties")
                .getMethod("get", String::class.java)
                .invoke(null, "ro.wp.product.model") as String?
        } catch (t: Throwable) {
            null
        }

    companion object {
        private const val TAG = "CloudPosPrinter"

        // Fonte pequena: o pule tem 47 colunas (COLUNAS_CUPOM). Conferir no smoke do aparelho.
        private const val FONTE = Format.FORMAT_FONT_SIZE_EXTRASMALL

        const val ERR_INDISPONIVEL = "ERR_IMPRESSORA_INDISPONIVEL"
        const val ERR_SEM_PAPEL = "ERR_IMPRESSORA_SEM_PAPEL"
        const val ERR_OCUPADA = "ERR_IMPRESSORA_OCUPADA"
        const val ERR_IMPRESSORA = "ERR_IMPRESSORA"
        private const val MSG_SEM_PAPEL = "Impressora sem papel ou com a tampa aberta."
    }
}
