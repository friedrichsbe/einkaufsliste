package dev.kiste.korb

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import org.json.JSONObject

/** Intents that start or resume the app with something to do (widgets, shortcuts, share sheet). */
object KorbIntents {
    const val ACTION_ADD = "dev.kiste.korb.ADD"
    const val ACTION_VOICE = "dev.kiste.korb.VOICE"
    const val ACTION_SCAN = "dev.kiste.korb.SCAN"
    const val ACTION_OPEN_LIST = "dev.kiste.korb.OPEN_LIST"
    const val EXTRA_LIST_ID = "listId"

    private fun start(context: Context, action: String, listId: String?): Intent =
        Intent(context, MainActivity::class.java)
            .setAction(action)
            .apply { if (listId != null) putExtra(EXTRA_LIST_ID, listId) }
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)

    /** Add to [listId] (null: the current list) by typing, speaking or scanning. */
    fun add(context: Context, mode: AddAction = AddAction.TEXT, listId: String? = null): Intent = start(
        context,
        when (mode) {
            AddAction.TEXT -> ACTION_ADD
            AddAction.VOICE -> ACTION_VOICE
            AddAction.SCAN -> ACTION_SCAN
        },
        listId,
    )

    fun openList(context: Context, listId: String?): Intent = start(context, ACTION_OPEN_LIST, listId)

    /**
     * Intents differing only in extras are the same PendingIntent: each widget and button gets its own request
     * code, or a pinned list id would overwrite another widget's.
     */
    fun requestCode(widgetId: Int, slot: Int) = widgetId * 8 + slot

    fun activity(context: Context, requestCode: Int, intent: Intent): PendingIntent = PendingIntent.getActivity(
        context, requestCode, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )

    /** What the web app should do for this intent, or null for a plain launch. */
    fun toAction(intent: Intent?): JSONObject? {
        if (intent == null) return null
        val listId = intent.getStringExtra(EXTRA_LIST_ID)
        fun add(mode: String) = JSONObject().put("type", "add").put("mode", mode).put("listId", listId)
        return when (intent.action) {
            ACTION_ADD -> add("text")
            ACTION_VOICE -> add("voice")
            ACTION_SCAN -> add("scan")
            ACTION_OPEN_LIST -> JSONObject().put("type", "list").put("listId", listId)
            Intent.ACTION_SEND -> {
                val text = intent.getStringExtra(Intent.EXTRA_TEXT)
                if (text.isNullOrBlank()) null else JSONObject().put("type", "share").put("text", text)
            }
            else -> null
        }
    }
}
