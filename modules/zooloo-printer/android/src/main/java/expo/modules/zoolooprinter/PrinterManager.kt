package expo.modules.zoolooprinter

import android.annotation.SuppressLint
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothSocket
import java.io.IOException
import java.io.OutputStream
import java.util.UUID

class PrinterManager {
    private val bluetoothAdapter: BluetoothAdapter? = BluetoothAdapter.getDefaultAdapter()
    private var bluetoothSocket: BluetoothSocket? = null
    private var outputStream: OutputStream? = null

    // Standard SPP UUID
    private val SPP_UUID: UUID = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB")

    @SuppressLint("MissingPermission")
    fun getPairedDevices(): List<Map<String, String>> {
        val pairedDevices = bluetoothAdapter?.bondedDevices
        val deviceList = mutableListOf<Map<String, String>>()
        pairedDevices?.forEach { device ->
            deviceList.add(
                mapOf(
                    "name" to (device.name ?: "Unknown"),
                    "macAddress" to device.address
                )
            )
        }
        return deviceList
    }

    fun isConnected(): Boolean {
        return bluetoothSocket?.isConnected == true && outputStream != null
    }

    @SuppressLint("MissingPermission")
    fun connect(macAddress: String): Boolean {
        // Always release previous socket before opening a new one
        disconnect()

        try {
            if (bluetoothAdapter == null || !bluetoothAdapter.isEnabled) {
                return false
            }

            val device: BluetoothDevice = bluetoothAdapter.getRemoteDevice(macAddress)
            bluetoothSocket = device.createInsecureRfcommSocketToServiceRecord(SPP_UUID)
            bluetoothAdapter.cancelDiscovery()
            bluetoothSocket?.connect()
            outputStream = bluetoothSocket?.outputStream
            return isConnected()
        } catch (e: Exception) {
            e.printStackTrace()
            disconnect()
            return false
        }
    }

    fun disconnect(): Boolean {
        try {
            outputStream?.close()
            bluetoothSocket?.close()
            outputStream = null
            bluetoothSocket = null
            return true
        } catch (e: Exception) {
            e.printStackTrace()
            outputStream = null
            bluetoothSocket = null
            return false
        }
    }

    /** Texto em PC850, com o cabeçalho que escolhe a tabela (ver [TextoEscPos]). */
    fun printText(text: String): Boolean {
        return try {
            if (outputStream == null) return false
            outputStream?.write(TextoEscPos.CABECALHO + TextoEscPos.codificar(text))
            outputStream?.flush()
            true
        } catch (e: IOException) {
            e.printStackTrace()
            false
        }
    }

    fun printCommand(command: ByteArray): Boolean {
        return try {
            if (outputStream == null) return false
            outputStream?.write(command)
            outputStream?.flush()
            true
        } catch (e: IOException) {
            e.printStackTrace()
            false
        }
    }

    /**
     * Imprime várias linhas em um único fluxo: ESC @ + texto + QR (opcional) + feed + cut
     * best-effort. `qr`: matriz do QR (ver [QrRaster]), impressa centralizada depois do texto.
     */
    fun printLines(lines: List<String>, qr: List<String>? = null): Boolean {
        if (outputStream == null) return false
        // Matriz inválida falha antes de sair papel.
        val raster = qr?.let { QrRaster.escPos(it) }
        // ESC/POS initialize
        if (!printCommand(byteArrayOf(0x1B, 0x40))) return false

        val body = lines.joinToString(separator = "\n", postfix = "\n")
        if (!printText(body)) return false
        if (raster != null && !printCommand(raster)) return false
        if (!printText("\n\n")) return false

        // GS V 0 — partial cut (best-effort; many printers ignore unsupported cut)
        printCommand(byteArrayOf(0x1D, 0x56, 0x00))
        return true
    }
}
