package dev.kiste.korb

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.os.SystemClock
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import androidx.activity.result.ActivityResult
import androidx.core.content.pm.ShortcutInfoCompat
import androidx.core.content.pm.ShortcutManagerCompat
import androidx.core.graphics.drawable.IconCompat
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PermissionState
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback
import com.google.mlkit.vision.barcode.common.Barcode
import com.google.mlkit.vision.codescanner.GmsBarcodeScannerOptions
import com.google.mlkit.vision.codescanner.GmsBarcodeScanning

/**
 * Bridge between the web app (src/native/korbBridge.ts) and the native extras:
 *   updateWidget({ payload })   → list widget data (JSON string or null)
 *   takePending()               → { checks: [{id, at}], action: {type, …} | null }: widget checks and launch action
 *   setListShortcuts({ lists }) → dynamic launcher shortcuts, one per list
 *   event "appAction"           → a new intent arrived while the app was running
 *   speechAvailable() / recognizeSpeech({ prompt }) → the system speech dialog (no microphone permission needed)
 *   listen() → in-app recogniser: { text } at the end, events "speechPartial" { text } and "speechLevel" { level 0…1 };
 *              without microphone permission it falls back to the system dialog
 *   stopListening() / cancelListening() → finish with what was heard / throw it away
 *   scanBarcode() → { code } from the Google code scanner ("" when cancelled)
 */
@CapacitorPlugin(
    name = "KorbBridge",
    permissions = [Permission(strings = [Manifest.permission.RECORD_AUDIO], alias = KorbBridgePlugin.MIC)],
)
class KorbBridgePlugin : Plugin() {

    companion object {
        const val MIC = "microphone"
    }

    // In-app speech recognition; only touched on the main thread.
    private var recognizer: SpeechRecognizer? = null
    private var listenCall: PluginCall? = null
    private var heard = ""
    private var levelAt = 0L

    override fun load() {
        // Cold start through a widget, shortcut or the share sheet.
        KorbIntents.toAction(activity?.intent)?.let { KorbStore.storeAction(context, it) }
    }

    override fun handleOnNewIntent(intent: Intent) {
        super.handleOnNewIntent(intent)
        val action = KorbIntents.toAction(intent) ?: return
        KorbStore.storeAction(context, action)
        notifyListeners("appAction", JSObject())
    }

    @PluginMethod
    fun updateWidget(call: PluginCall) {
        val payload = if (call.data.isNull("payload")) null else call.getString("payload")
        KorbStore.storePayload(context, payload)
        ListWidget.refreshAll(context)
        call.resolve()
    }

    @PluginMethod
    fun takePending(call: PluginCall) {
        val checks = KorbStore.takeChecks(context)
        val action = KorbStore.takeAction(context)
        val result = JSObject()
        result.put("checks", JSArray(checks.toString()))
        result.put("action", if (action == null) null else JSObject(action.toString()))
        call.resolve(result)
    }

    @PluginMethod
    fun setListShortcuts(call: PluginCall) {
        val lists = call.getArray("lists") ?: JSArray()
        // One slot stays for the static "Artikel hinzufügen" shortcut.
        val room = (ShortcutManagerCompat.getMaxShortcutCountPerActivity(context).coerceAtMost(4) - 1).coerceAtLeast(0)
        val shortcuts = (0 until minOf(lists.length(), room)).map { i ->
            val o = lists.getJSONObject(i)
            val id = o.getString("id")
            val name = o.optString("name", "Liste")
            ShortcutInfoCompat.Builder(context, "list-$id")
                .setShortLabel(name)
                .setLongLabel(name)
                .setIcon(IconCompat.createWithResource(context, R.drawable.ic_shortcut_list))
                .setIntent(KorbIntents.openList(context, id))
                .setRank(i + 1)
                .build()
        }
        try {
            ShortcutManagerCompat.setDynamicShortcuts(context, shortcuts)
        } catch (e: Exception) {
            // Launcher refused (rate limit, unsupported): shortcuts are a nicety.
        }
        call.resolve()
    }

    private fun speechIntent(prompt: String?) = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
        .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
        .putExtra(RecognizerIntent.EXTRA_LANGUAGE, "de-DE")
        .putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
        .apply { if (prompt != null) putExtra(RecognizerIntent.EXTRA_PROMPT, prompt) }

    @PluginMethod
    fun speechAvailable(call: PluginCall) {
        val available = SpeechRecognizer.isRecognitionAvailable(context) ||
            speechIntent(null).resolveActivity(context.packageManager) != null
        call.resolve(JSObject().put("available", available))
    }

    @PluginMethod
    fun recognizeSpeech(call: PluginCall) = launchDialog(call, call.getString("prompt"))

    /** Google code scanner (Play services): own camera UI, no camera permission. { code } or "" when cancelled. */
    @PluginMethod
    fun scanBarcode(call: PluginCall) {
        val host = activity ?: return call.reject("Keine Activity")
        val options = GmsBarcodeScannerOptions.Builder()
            .setBarcodeFormats(Barcode.FORMAT_EAN_13, Barcode.FORMAT_EAN_8, Barcode.FORMAT_UPC_A, Barcode.FORMAT_UPC_E)
            .enableAutoZoom()
            .build()
        GmsBarcodeScanning.getClient(host, options).startScan()
            .addOnSuccessListener { call.resolve(JSObject().put("code", it.rawValue ?: "")) }
            .addOnCanceledListener { call.resolve(JSObject().put("code", "")) }
            .addOnFailureListener { call.reject("Scanner nicht verfügbar: ${it.message ?: "Google Play-Dienste?"}") }
    }

    @PluginMethod
    fun listen(call: PluginCall) {
        when {
            !SpeechRecognizer.isRecognitionAvailable(context) -> launchDialog(call)
            getPermissionState(MIC) == PermissionState.GRANTED -> startRecognizer(call)
            else -> requestPermissionForAlias(MIC, call, "onMicPermission")
        }
    }

    @PermissionCallback
    private fun onMicPermission(call: PluginCall) {
        // No microphone for the app: the Google dialog still works without it.
        if (getPermissionState(MIC) == PermissionState.GRANTED) startRecognizer(call) else launchDialog(call)
    }

    @PluginMethod
    fun stopListening(call: PluginCall) {
        bridge.executeOnMainThread { recognizer?.stopListening() }
        call.resolve()
    }

    @PluginMethod
    fun cancelListening(call: PluginCall) {
        bridge.executeOnMainThread {
            recognizer?.cancel()
            finishListening("")
        }
        call.resolve()
    }

    override fun handleOnPause() {
        super.handleOnPause()
        // App goes to the background mid-sentence: keep what was heard, release the microphone.
        bridge.executeOnMainThread { if (recognizer != null) finishListening(heard) }
    }

    private fun launchDialog(call: PluginCall, prompt: String? = "Was brauchst du?") {
        val intent = speechIntent(prompt)
        if (intent.resolveActivity(context.packageManager) == null) {
            call.reject("Keine Spracheingabe auf diesem Gerät.")
            return
        }
        startActivityForResult(call, intent, "onSpeechResult")
    }

    private fun startRecognizer(call: PluginCall) {
        bridge.executeOnMainThread {
            finishListening("") // a previous session that never ended
            val rec = SpeechRecognizer.createSpeechRecognizer(context)
            recognizer = rec
            listenCall = call
            heard = ""
            rec.setRecognitionListener(object : RecognitionListener {
                override fun onReadyForSpeech(params: Bundle?) {}
                override fun onBeginningOfSpeech() {}
                override fun onBufferReceived(buffer: ByteArray?) {}
                override fun onEndOfSpeech() {}
                override fun onEvent(eventType: Int, params: Bundle?) {}

                override fun onRmsChanged(rmsdB: Float) {
                    val now = SystemClock.uptimeMillis()
                    if (now - levelAt < 70) return
                    levelAt = now
                    // Roughly -2 dB (silence) to 10 dB (speaking up).
                    val level = ((rmsdB + 2f) / 12f).coerceIn(0f, 1f)
                    notifyListeners("speechLevel", JSObject().put("level", level.toDouble()))
                }

                override fun onPartialResults(partialResults: Bundle?) {
                    val text = partialResults?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull()
                    if (text.isNullOrBlank()) return
                    heard = text
                    notifyListeners("speechPartial", JSObject().put("text", text))
                }

                override fun onResults(results: Bundle?) {
                    val text = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull()
                    finishListening(if (text.isNullOrBlank()) heard else text)
                }

                override fun onError(error: Int) {
                    when (error) {
                        SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> failListening("Kein Zugriff aufs Mikrofon.")
                        SpeechRecognizer.ERROR_NETWORK,
                        SpeechRecognizer.ERROR_NETWORK_TIMEOUT,
                        SpeechRecognizer.ERROR_SERVER ->
                            if (heard.isNotBlank()) finishListening(heard)
                            else failListening("Spracheingabe gerade nicht erreichbar. Internet an?")
                        // No match, timeout, busy, client (after cancel): end quietly with what was heard.
                        else -> finishListening(heard)
                    }
                }
            })
            val intent = speechIntent(null)
                .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
                .putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, context.packageName)
            rec.startListening(intent)
        }
    }

    /** Main thread. Resolves the pending listen() once and releases the recogniser. */
    private fun finishListening(text: String) {
        val call = releaseRecognizer()
        call?.resolve(JSObject().put("text", text))
    }

    private fun failListening(message: String) {
        releaseRecognizer()?.reject(message)
    }

    private fun releaseRecognizer(): PluginCall? {
        val call = listenCall
        listenCall = null
        recognizer?.destroy()
        recognizer = null
        return call
    }

    @ActivityCallback
    private fun onSpeechResult(call: PluginCall?, result: ActivityResult) {
        if (call == null) return
        val text = if (result.resultCode == Activity.RESULT_OK) {
            result.data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)?.firstOrNull() ?: ""
        } else {
            ""
        }
        call.resolve(JSObject().put("text", text))
    }
}
