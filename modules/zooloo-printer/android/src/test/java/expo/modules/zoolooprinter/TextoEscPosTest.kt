package expo.modules.zoolooprinter

import java.nio.charset.Charset
import org.junit.Assert.assertArrayEquals
import org.junit.Test

class TextoEscPosTest {
    private val pc850 = Charset.forName("IBM850")

    @Test
    fun acentosDoPortuguesSaemNaTabelaPc850() {
        val texto = "ÁÉÍÓÚ áéíóú ÂÊÔ âêô ÃÕ ãõ Ç ç À à Ü ü º ª ° §"
        assertArrayEquals(texto.toByteArray(pc850), TextoEscPos.codificar(texto))
    }

    @Test
    fun nenhumaEntradaDaTabelaDivergeDoCharsetDoJava() {
        for (c in 0xA0.toChar()..0xFF.toChar()) {
            val obtido = TextoEscPos.codificar(c.toString())
            if (obtido[0].toInt() and 0xFF >= 0x80) {
                assertArrayEquals("caractere $c", c.toString().toByteArray(pc850), obtido)
            }
        }
    }

    @Test
    fun asciiPassaIntacto() {
        val texto = "PULE 123 R\$ 10,00 =====\n"
        assertArrayEquals(texto.toByteArray(Charsets.US_ASCII), TextoEscPos.codificar(texto))
    }

    @Test
    fun foraDaTabelaPerdeOAcentoOuViraInterrogacao() {
        assertArrayEquals("ycz?".toByteArray(Charsets.US_ASCII), TextoEscPos.codificar("ýćž€"))
    }

    @Test
    fun cabecalhoDesligaModoChinesEEscolhePc850() {
        assertArrayEquals(byteArrayOf(0x1C, 0x2E, 0x1B, 0x74, 0x02), TextoEscPos.CABECALHO)
    }
}
