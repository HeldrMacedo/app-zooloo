package expo.modules.zoolooprinter

import java.io.ByteArrayOutputStream

/**
 * QR Code do pule em pontos de impressora. A matriz vem pronta do JS (`utils/qrCode.ts`): uma
 * string por linha, `1` = módulo escuro, já com a margem branca. Daqui sai o raster ESC/POS
 * (`GS v 0`, que as térmicas genéricas entendem; o comando nativo de QR `GS ( k` muitas não têm) e
 * a grade de pontos que a CloudPOS transforma em bitmap.
 */
internal object QrRaster {
    /** Largura útil da térmica de 58 mm em pontos. */
    const val LARGURA_PONTOS = 384

    /** Pontos por módulo: 6 deixa o QR da versão 1 com ~22 mm, fácil de ler pela câmera. */
    private const val PONTOS_POR_MODULO = 6

    /** ESC a 1 / ESC a 0: centraliza e volta a alinhar à esquerda. */
    private val CENTRALIZAR = byteArrayOf(0x1B, 0x61, 0x01)
    private val ESQUERDA = byteArrayOf(0x1B, 0x61, 0x00)

    /** Confere a matriz: quadrada, só `0` e `1`. Lança [IllegalArgumentException]. */
    fun validar(linhas: List<String>) {
        require(linhas.isNotEmpty()) { "QR vazio" }
        val n = linhas.size
        require(linhas.all { it.length == n && it.all { c -> c == '0' || c == '1' } }) {
            "QR fora do formato"
        }
    }

    /** Pontos por módulo para o QR caber na largura do papel. */
    fun escala(modulos: Int, larguraPontos: Int = LARGURA_PONTOS): Int =
        minOf(PONTOS_POR_MODULO, larguraPontos / modulos).coerceAtLeast(1)

    /** Grade de pontos ampliada: `[linha][coluna]`, true = preto. */
    fun pontos(linhas: List<String>, escala: Int): Array<BooleanArray> {
        validar(linhas)
        val lado = linhas.size * escala
        return Array(lado) { y ->
            val linha = linhas[y / escala]
            BooleanArray(lado) { x -> linha[x / escala] == '1' }
        }
    }

    /** Comando ESC/POS que imprime o QR centralizado e pula uma linha. */
    fun escPos(linhas: List<String>, larguraPontos: Int = LARGURA_PONTOS): ByteArray {
        val grade = pontos(linhas, escala(linhas.size, larguraPontos))
        val lado = grade.size
        val bytesPorLinha = (lado + 7) / 8

        val saida = ByteArrayOutputStream()
        saida.write(CENTRALIZAR)
        // GS v 0 m xL xH yL yH: raster normal, largura em bytes e altura em pontos.
        saida.write(
            byteArrayOf(
                0x1D, 0x76, 0x30, 0x00,
                (bytesPorLinha and 0xFF).toByte(), (bytesPorLinha shr 8).toByte(),
                (lado and 0xFF).toByte(), (lado shr 8).toByte(),
            ),
        )
        for (linha in grade) {
            for (b in 0 until bytesPorLinha) {
                var byte = 0
                for (bit in 0 until 8) {
                    val x = b * 8 + bit
                    if (x < lado && linha[x]) byte = byte or (0x80 shr bit)
                }
                saida.write(byte)
            }
        }
        saida.write('\n'.code)
        saida.write(ESQUERDA)
        return saida.toByteArray()
    }
}
