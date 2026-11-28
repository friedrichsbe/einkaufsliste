package dev.kiste.korb

import android.content.Intent
import androidx.core.content.pm.ShortcutInfoCompat
import androidx.core.content.pm.ShortcutManagerCompat
import androidx.core.graphics.drawable.IconCompat
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

/**
 * Bridge between the web app (src/native/korbBridge.ts) and the native extras:
 *   updateWidget({ payload })   → list widget data (JSON string or null)
 *   takePending()               → { checks: [{id, at}], action: {type, …} | null }: widget checks and launch action
 *   setListShortcuts({ lists }) → dynamic launcher shortcuts, one per list
 *   event "appAction"           → a new intent arrived while the app was running
 */
@CapacitorPlugin(name = "KorbBridge")
class KorbBridgePlugin : Plugin() {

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
}
