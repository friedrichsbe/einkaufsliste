package dev.kiste.korb

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/**
 * Small native store shared by the widgets and KorbBridgePlugin (SharedPreferences).
 *  - payload:  what the widgets show, written by the web app (src/domain/widget.ts, v = 2: all lists)
 *  - checks:   item ids checked in the widget, applied by the web app on its next start/resume
 *  - action:   a pending launch action (add / open list / shared text) for the web app
 */
object KorbStore {
    private const val PREFS = "korb_native"
    private const val KEY_PAYLOAD = "widget_payload"
    private const val KEY_CHECKS = "pending_checks"
    private const val KEY_ACTION = "pending_action"

    private fun prefs(context: Context) = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    /** The payload as v2 ({ currentListId, lists }); a v1 payload from an older app version becomes one list. */
    fun payload(context: Context): JSONObject? = try {
        prefs(context).getString(KEY_PAYLOAD, null)?.let { JSONObject(it) }?.let { p ->
            when (p.optInt("v")) {
                2 -> p
                1 -> JSONObject()
                    .put("v", 2)
                    .put("currentListId", p.optString("listId"))
                    .put("lists", JSONArray().put(p))
                else -> null
            }
        }
    } catch (e: Exception) {
        null
    }

    /** The list a widget shows: its pinned list if that still exists, else the app's current list. */
    fun listFor(context: Context, listId: String?): JSONObject? = listFor(payload(context), listId)

    fun listFor(payload: JSONObject?, listId: String?): JSONObject? {
        val lists = payload?.optJSONArray("lists") ?: return null
        var current: JSONObject? = null
        val currentId = payload.optString("currentListId")
        for (i in 0 until lists.length()) {
            val l = lists.getJSONObject(i)
            val id = l.optString("listId")
            if (listId != null && id == listId) return l
            if (id == currentId) current = l
        }
        return current ?: if (lists.length() > 0) lists.getJSONObject(0) else null
    }

    /** All lists (id, name) for the widget settings. */
    fun lists(context: Context): List<Pair<String, String>> {
        val lists = payload(context)?.optJSONArray("lists") ?: return emptyList()
        return (0 until lists.length()).map {
            val l = lists.getJSONObject(it)
            l.optString("listId") to l.optString("listName")
        }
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
        val lists = payload?.optJSONArray("lists")
        if (lists != null) {
            for (l in 0 until lists.length()) {
                val list = lists.getJSONObject(l)
                val items = list.optJSONArray("items") ?: continue
                val kept = JSONArray()
                for (i in 0 until items.length()) {
                    val item = items.getJSONObject(i)
                    if (item.optString("id") != itemId) kept.put(item)
                }
                if (kept.length() != items.length()) {
                    list.put("items", kept)
                    list.put("open", (list.optInt("open") - 1).coerceAtLeast(kept.length()))
                }
            }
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
