package am.ciasoft.poslite

import android.util.Base64
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.DataInputStream
import java.net.InetSocketAddress
import java.net.Socket
import java.net.NetworkInterface
import java.net.Inet4Address
import java.util.Collections
import java.security.MessageDigest
import java.util.concurrent.Executors
import javax.crypto.Cipher
import javax.crypto.spec.SecretKeySpec

/**
 * ՀՀ ՊԵԿ HDM protocol v0.7.3 transport.
 *
 * This plugin deliberately does not print via ESC/POS. It sends fiscal
 * operations to the HDM and returns the HDM response to the POS layer.
 */
@CapacitorPlugin(name = "CiaHdm")
class CiaHdmPlugin : Plugin() {
    private val executor = Executors.newSingleThreadExecutor()
    @Volatile private var host: String = ""
    @Volatile private var port: Int = 0
    @Volatile private var hdmPassword: String = ""
    @Volatile private var sessionKey: ByteArray? = null
    @Volatile private var sequence: Long = 0L

    @PluginMethod
    fun getLocalIpAddress(call: PluginCall) = run(call) {
        val interfaces = Collections.list(NetworkInterface.getNetworkInterfaces())
        val candidates = interfaces
            .filter { it.isUp && !it.isLoopback }
            .sortedBy { iface ->
                when {
                    iface.name.startsWith("wlan", true) -> 0
                    iface.name.startsWith("eth", true) -> 1
                    else -> 2
                }
            }
            .flatMap { iface -> Collections.list(iface.inetAddresses) }
            .filterIsInstance<Inet4Address>()
            .filter { !it.isLoopbackAddress && !it.isLinkLocalAddress }
        JSObject().put("ip", candidates.firstOrNull()?.hostAddress ?: "")
    }

    @PluginMethod
    fun configure(call: PluginCall) {
        val nextHost = call.getString("host")?.trim().orEmpty()
        val nextPort = call.getInt("port") ?: 0
        val nextPassword = call.getString("hdmPassword").orEmpty()
        if (nextHost.isBlank() || nextPort !in 1..65535 || nextPassword.isBlank()) {
            call.reject("host, valid port and HDM password are required")
            return
        }
        host = nextHost
        port = nextPort
        hdmPassword = nextPassword
        sessionKey?.fill(0)
        sessionKey = null
        sequence = 0L
        call.resolve(JSObject().put("ok", true))
    }

    @PluginMethod
    fun testConnection(call: PluginCall) = run(call) {
        val started = System.currentTimeMillis()
        Socket().use { socket ->
            socket.connect(InetSocketAddress(requireHost(), requirePort()), 5000)
            socket.soTimeout = 5000
        }
        JSObject()
            .put("ok", true)
            .put("host", host)
            .put("port", port)
            .put("connectMs", System.currentTimeMillis() - started)
            .put("transport", "TCP")
    }

    @PluginMethod
    fun getOperatorsAndDepartments(call: PluginCall) = run(call) {
        val password = requirePassword()
        val key = bootstrapKey(password)
        val response = exchange(1, JSONObject().put("password", password), key)
        JSObject(response.toString())
    }

    @PluginMethod
    fun login(call: PluginCall) = run(call) {
        val password = requirePassword()
        val cashier = call.getInt("cashier") ?: throw IllegalArgumentException("cashier is required")
        val pin = call.getString("pin") ?: throw IllegalArgumentException("pin is required")
        val response = exchange(
            2,
            JSONObject().put("password", password).put("cashier", cashier).put("pin", pin),
            bootstrapKey(password)
        )
        val encoded = response.optString("key")
        if (encoded.isBlank()) throw HdmProtocolException("HDM login response did not contain session key")
        val decoded = Base64.decode(encoded, Base64.DEFAULT)
        if (decoded.size != 24) throw HdmProtocolException("HDM session key must decode to 24 bytes")
        sessionKey?.fill(0)
        sessionKey = decoded
        sequence = 0L
        JSObject(response.toString())
    }

    @PluginMethod
    fun logout(call: PluginCall) = run(call) {
        val key = requireSession()
        val response = exchange(3, JSONObject().put("seq", nextSequence()), key)
        sessionKey?.fill(0)
        sessionKey = null
        JSObject(response.toString())
    }

    @PluginMethod
    fun issueReceipt(call: PluginCall) = run(call) {
        val key = requireSession()
        val receipt = call.getObject("receipt") ?: throw IllegalArgumentException("receipt is required")
        val payload = JSONObject(receipt.toString())
        payload.put("seq", nextSequence())
        validateReceipt(payload)
        val response = exchange(4, payload, key)
        JSObject(response.toString())
    }

    @PluginMethod
    fun getReceiptInfo(call: PluginCall) = run(call) {
        val key = requireSession()
        val seq = call.getLong("receiptSequence") ?: throw IllegalArgumentException("receiptSequence is required")
        val response = exchange(10, JSONObject().put("seq", nextSequence()).put("rseq", seq), key)
        JSObject(response.toString())
    }

    @PluginMethod
    fun printLastReceiptCopy(call: PluginCall) = run(call) {
        val response = exchange(5, JSONObject().put("seq", nextSequence()), requireSession())
        JSObject(response.toString())
    }

    @PluginMethod
    fun getRefundableReceipt(call: PluginCall) = run(call) {
        val receiptId = call.getString("receiptId") ?: throw IllegalArgumentException("receiptId is required")
        val crn = call.getString("crn") ?: throw IllegalArgumentException("crn is required")
        val payload = JSONObject().put("seq", nextSequence()).put("receiptId", receiptId).put("crn", crn)
        JSObject(exchange(6, payload, requireSession()).toString())
    }

    @PluginMethod
    fun issueRefund(call: PluginCall) = run(call) {
        val refund = call.getObject("refund") ?: throw IllegalArgumentException("refund is required")
        val payload = JSONObject(refund.toString()).put("seq", nextSequence())
        require(payload.has("crn") && payload.has("returnTicketId")) {
            "refund.crn and refund.returnTicketId are required"
        }
        JSObject(exchange(7, payload, requireSession()).toString())
    }

    @PluginMethod
    fun getDeviceDateTime(call: PluginCall) = run(call) {
        JSObject(exchange(12, JSONObject().put("seq", nextSequence()), requireSession()).toString())
    }

    @PluginMethod
    fun getPaymentSystems(call: PluginCall) = run(call) {
        JSObject(exchange(15, JSONObject().put("seq", nextSequence()), requireSession()).toString())
    }

    @PluginMethod
    fun validateEmark(call: PluginCall) = run(call) {
        val code = call.getString("code") ?: throw IllegalArgumentException("code is required")
        JSObject(exchange(16, JSONObject().put("seq", nextSequence()).put("eMark", code), requireSession()).toString())
    }

    private fun validateReceipt(json: JSONObject) {
        val mode = json.optInt("mode", 0)
        require(mode in 1..3) { "receipt.mode must be 1, 2 or 3" }
        require(json.has("paidAmount") && json.has("paidAmountCard")) { "payment amounts are required" }
        if (mode == 1) require(json.optInt("dep", 0) > 0) { "dep is required in simple receipt mode" }
        if (mode == 2) {
            val items = json.optJSONArray("items") ?: throw IllegalArgumentException("items are required in goods mode")
            require(items.length() > 0) { "at least one item is required" }
            for (i in 0 until items.length()) {
                val item = items.getJSONObject(i)
                listOf("productCode", "productName", "unit", "adgCode").forEach { field ->
                    require(item.optString(field).isNotBlank()) { "items[$i].$field is required" }
                }
                require(item.optString("productCode").length <= 50) { "productCode exceeds 50 characters" }
                require(item.optString("productName").length <= 50) { "productName exceeds 50 characters" }
                require(item.optString("unit").length <= 50) { "unit exceeds 50 characters" }
                require(item.optDouble("qty", -1.0) > 0.0) { "items[$i].qty must be positive" }
                require(item.optDouble("price", -1.0) >= 0.0) { "items[$i].price is invalid" }
            }
        }
    }

    private fun exchange(action: Int, json: JSONObject, key: ByteArray): JSONObject {
        val plain = json.toString().toByteArray(Charsets.UTF_8)
        val encrypted = crypt(Cipher.ENCRYPT_MODE, plain, key)
        require(encrypted.size <= MAX_PAYLOAD) { "HDM request exceeds 50 KB" }
        Socket().use { socket ->
            socket.connect(InetSocketAddress(requireHost(), requirePort()), 5000)
            socket.soTimeout = 50000
            val out = socket.getOutputStream()
            out.write(requestHeader(action, encrypted.size))
            out.write(encrypted)
            out.flush()

            val input = DataInputStream(socket.getInputStream())
            val responseHeader = ByteArray(RESPONSE_HEADER_SIZE)
            input.readFully(responseHeader)
            val responseLength = responsePayloadLength(responseHeader)
            if (responseLength < 0 || responseLength > MAX_PAYLOAD) {
                throw HdmProtocolException("Invalid HDM response length: $responseLength")
            }
            val responseBytes = ByteArray(responseLength)
            input.readFully(responseBytes)
            val clear = if (responseLength == 0) ByteArray(0) else crypt(Cipher.DECRYPT_MODE, responseBytes, key)
            val body = if (clear.isEmpty()) JSONObject() else JSONObject(clear.toString(Charsets.UTF_8))
            val responseCode = responseCode(responseHeader)
            if (responseCode != 0) {
                throw HdmDeviceException(responseCode, body.toString())
            }
            return body
        }
    }

    /**
     * Request header per v0.7.3: D5 80 D4 B4 D5 84, version 00 05,
     * action byte, reserved byte, encrypted payload length (uint16 BE).
     */
    private fun requestHeader(action: Int, payloadLength: Int): ByteArray {
        require(action in 1..16)
        require(payloadLength <= 0xFFFF)
        return byteArrayOf(
            0xD5.toByte(), 0x80.toByte(), 0xD4.toByte(), 0xB4.toByte(), 0xD5.toByte(), 0x84.toByte(),
            0x00, 0x05, action.toByte(), 0x00,
            ((payloadLength ushr 8) and 0xFF).toByte(),
            (payloadLength and 0xFF).toByte()
        )
    }

    /*
     * The response header is parsed separately because the response layout
     * differs from the request header in v0.7.3. Keep offsets centralized.
     */
    private fun responsePayloadLength(header: ByteArray): Int {
        if (header.size != RESPONSE_HEADER_SIZE) throw HdmProtocolException("Invalid HDM response header")
        if (header[0] != 0x00.toByte() || header[1] != 0x05.toByte()) {
            throw HdmProtocolException("Unsupported HDM response protocol version")
        }
        return ((header[5].toInt() and 0xFF) shl 8) or (header[6].toInt() and 0xFF)
    }

    private fun responseCode(header: ByteArray): Int = header[4].toInt() and 0xFF

    private fun bootstrapKey(password: String): ByteArray =
        MessageDigest.getInstance("SHA-256").digest(password.toByteArray(Charsets.UTF_8)).copyOfRange(0, 24)

    private fun crypt(mode: Int, data: ByteArray, key: ByteArray): ByteArray {
        require(key.size == 24) { "3DES key must be 24 bytes" }
        val cipher = Cipher.getInstance("DESede/ECB/PKCS5Padding")
        cipher.init(mode, SecretKeySpec(key, "DESede"))
        return cipher.doFinal(data)
    }

    private fun nextSequence(): Long {
        sequence += 1
        return sequence
    }

    private fun requireHost(): String = host.takeIf { it.isNotBlank() }
        ?: throw IllegalStateException("Configure HDM host and port first")
    private fun requirePort(): Int = port.takeIf { it in 1..65535 }
        ?: throw IllegalStateException("Configure HDM host and port first")
    private fun requirePassword(): String = hdmPassword.takeIf { it.isNotBlank() }
        ?: throw IllegalStateException("Configure HDM password first")
    private fun requireSession(): ByteArray = sessionKey
        ?: throw IllegalStateException("HDM cashier session is not active")

    private fun run(call: PluginCall, block: () -> JSObject) {
        executor.execute {
            try {
                call.resolve(block())
            } catch (e: HdmDeviceException) {
                call.reject("HDM error ${e.code}: ${e.message}", e)
            } catch (e: Exception) {
                call.reject(e.message ?: "HDM operation failed", e)
            }
        }
    }

    private class HdmProtocolException(message: String) : Exception(message)
    private class HdmDeviceException(val code: Int, message: String) : Exception(message)

    companion object {
        private const val MAX_PAYLOAD = 50 * 1024
        // v0.7.3 response header has fixed fields before the encrypted payload.
        private const val RESPONSE_HEADER_SIZE = 8
    }
}
