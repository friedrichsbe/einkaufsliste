package dev.kiste.korb

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/**
 * Small native store shared by the widgets and KorbBridgePlugin (SharedPreferences).
 *  - payload:  what the list widget shows, written by the web app (src/domain/widget.ts, v = 1)
 *  - checks:   item ids checked in the widget, applied by the web app on its next start/resume
 *  - action:   a pending launch action (add / open list / shared text) for the web app
 */
object KorbStore {
    private const val PREFS = "korb_native"
    private const val KEY_PAYLOAD = "widget_payload"
    private const val KEY_CHECKS = "pending_checks"
    private const val KEY_ACTION = "pending_action"

    private fun prefs(context: Context) = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    fun payload(context: Context): JSONObject? = try {
        prefs(context).getString(KEY_PAYLOAD, null)?.let { JSONObject(it) }?.takeIf { it.optInt("v") == 1 }
    } catch (e: Exception) {
        null
    }

    fun storePayload(context: Context, json: String?) {
        prefs(context).edit().apply { if (json == null) remove(KEY_PAYLOAD) else putString(KEY_PAYLOAD, json) }.apply()
    }

    /** Widget tap: remember the check for the app and drop the item from the cached payload right away. */
    @Synchronized
    fun markChecked(context: Context, itemId: String) {
        val p = prefs(context)
        val checks = JSONArray(p.getString(KEY_CHECKS, "[]"))
        checks.put(JSONObject().put("id", itemId).put("at", System.currentTimeMillis()))
        val payload = payload(context)
        if (payload != null) {
            val items = payload.optJSONArray("items") ?: JSONArray()
            val kept = JSONArray()
            for (i in 0 until items.length()) {
                val item = items.getJSONObject(i)
                if (item.optString("id") != itemId) kept.put(item)
            }
            payload.put("items", kept)
            payload.put("open", kept.length())
        }
        val edit = p.edit().putString(KEY_CHECKS, checks.toString())
        if (payload != null) edit.putString(KEY_PAYLOAD, payload.toString())
        edit.apply()
    }

    @Synchronized
    fun takeChecks(context: Context): JSONArray {
        val p = prefs(context)
        val checks = JSONArray(p.getString(KEY_CHECKS, "[]"))
        p.edit().remove(KEY_CHECKS).apply()
        return checks
    }

    fun storeAction(context: Context, action: JSONObject) {
        prefs(context).edit().putString(KEY_ACTION, action.toString()).apply()
    }

    @Synchronized
    fun takeAction(context: Context): JSONObject? {
        val p = prefs(context)
        val raw = p.getString(KEY_ACTION, null) ?: return null
        p.edit().remove(KEY_ACTION).apply()
        return try {
            JSONObject(raw)
        } catch (e: Exception) {
            null
        }
    }
}
