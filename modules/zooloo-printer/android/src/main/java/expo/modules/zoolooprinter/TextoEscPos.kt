package expo.modules.zoolooprinter

import java.io.ByteArrayOutputStream
import java.text.Normalizer

/**
 * Texto para térmica ESC/POS com acentos do português.
 *
 * A tabela padrão dessas impressoras é a PC437, que não tem ã/õ; e muitas térmicas genéricas vêm
 * com o modo chinês ligado, que junta dois bytes acima de 0x7F num ideograma. Por isso o cabeçalho
 * desliga o modo chinês e escolhe a PC850, e o texto é codificado nela com tabela própria: o
 * Android não garante o charset IBM850.
 */
internal object TextoEscPos {
    /** FS . (sai do modo chinês) + ESC t 2 (tabela PC850, Multilingual Latin I). */
    val CABECALHO = byteArrayOf(0x1C, 0x2E, 0x1B, 0x74, 0x02)

    private val PC850: Map<Char, Int> = mapOf(
        'Ç' to 0x80, 'ü' to 0x81, 'é' to 0x82, 'â' to 0x83, 'ä' to 0x84, 'à' to 0x85,
        'ç' to 0x87, 'ê' to 0x88, 'ë' to 0x89, 'è' to 0x8A, 'ï' to 0x8B, 'î' to 0x8C,
        'ì' to 0x8D, 'Ä' to 0x8E, 'É' to 0x90, 'ô' to 0x93, 'ö' to 0x94, 'ò' to 0x95,
        'û' to 0x96, 'ù' to 0x97, 'Ö' to 0x99, 'Ü' to 0x9A, 'á' to 0xA0, 'í' to 0xA1,
        'ó' to 0xA2, 'ú' to 0xA3, 'ñ' to 0xA4, 'Ñ' to 0xA5, 'ª' to 0xA6, 'º' to 0xA7,
        'Á' to 0xB5, 'Â' to 0xB6, 'À' to 0xB7, 'ã' to 0xC6, 'Ã' to 0xC7, 'Ê' to 0xD2,
        'Ë' to 0xD3, 'È' to 0xD4, 'Í' to 0xD6, 'Î' to 0xD7, 'Ï' to 0xD8, 'Ì' to 0xDE,
        'Ó' to 0xE0, 'Ô' to 0xE2, 'Ò' to 0xE3, 'õ' to 0xE4, 'Õ' to 0xE5, 'Ú' to 0xE9,
        'Û' to 0xEA, 'Ù' to 0xEB, '§' to 0xF5, '°' to 0xF8,
    )

    /** Codifica em PC850. Caractere fora da tabela perde o acento ou vira '?'. */
    fun codificar(texto: String): ByteArray {
        val saida = ByteArrayOutputStream(texto.length)
        for (c in texto) {
            when {
                c.code < 0x80 -> saida.write(c.code)
                PC850.containsKey(c) -> saida.write(PC850.getValue(c))
                else -> saida.write(semAcento(c).code)
            }
        }
        return saida.toByteArray()
    }

    private fun semAcento(c: Char): Char {
        val base = Normalizer.normalize(c.toString(), Normalizer.Form.NFD).firstOrNull()
        return if (base != null && base.code < 0x80) base else '?'
    }
}
