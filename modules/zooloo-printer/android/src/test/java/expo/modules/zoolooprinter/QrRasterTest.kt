package expo.modules.zoolooprinter

import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class QrRasterTest {
    private val xadrez = listOf("10", "01")

    @Test
    fun escalaLimitadaPelaLarguraDoPapel() {
        assertEquals(6, QrRaster.escala(29))
        assertEquals(3, QrRaster.escala(100))
        assertEquals(1, QrRaster.escala(1000))
    }

    @Test
    fun pontosAmpliamCadaModulo() {
        val grade = QrRaster.pontos(xadrez, 2)
        assertEquals(4, grade.size)
        assertTrue(grade[0][0] && grade[1][1] && grade[0][1] && grade[1][0])
        assertFalse(grade[0][2] || grade[1][3])
        assertTrue(grade[2][2] && grade[3][3])
        assertFalse(grade[2][0] || grade[3][1])
    }

    @Test
    fun escPosCentralizaEMandaORasterGsV0() {
        // 2 módulos x 6 pontos = 12 pontos: 2 bytes por linha, 12 linhas.
        val bytes = QrRaster.escPos(xadrez)
        val cabecalho = byteArrayOf(0x1B, 0x61, 0x01, 0x1D, 0x76, 0x30, 0x00, 2, 0, 12, 0)
        assertArrayEquals(cabecalho, bytes.copyOfRange(0, cabecalho.size))

        val dados = bytes.copyOfRange(cabecalho.size, cabecalho.size + 2 * 12)
        // Linhas 0..5: pontos 0..5 pretos (11111100 00000000).
        assertEquals(0xFC.toByte(), dados[0])
        assertEquals(0x00.toByte(), dados[1])
        // Linhas 6..11: pontos 6..11 pretos (00000011 11110000).
        assertEquals(0x03.toByte(), dados[12])
        assertEquals(0xF0.toByte(), dados[13])

        val fim = bytes.copyOfRange(cabecalho.size + 24, bytes.size)
        assertArrayEquals(byteArrayOf('\n'.code.toByte(), 0x1B, 0x61, 0x00), fim)
    }

    @Test(expected = IllegalArgumentException::class)
    fun recusaMatrizQueNaoEQuadrada() {
        QrRaster.validar(listOf("101", "010"))
    }

    @Test(expected = IllegalArgumentException::class)
    fun recusaCaractereForaDeZeroEUm() {
        QrRaster.validar(listOf("1x", "01"))
    }
}
