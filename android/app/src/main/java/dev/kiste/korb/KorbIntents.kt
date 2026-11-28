package dev.kiste.korb

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import org.json.JSONObject

/** Intents that start or resume the app with something to do (widgets, shortcuts, share sheet). */
object KorbIntents {
    const val ACTION_ADD = "dev.kiste.korb.ADD"
    const val ACTION_OPEN_LIST = "dev.kiste.korb.OPEN_LIST"
    const val EXTRA_LIST_ID = "listId"

    fun add(context: Context): Intent = Intent(context, MainActivity::class.java)
        .setAction(ACTION_ADD)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)

    fun openList(context: Context, listId: String?): Intent = Intent(context, MainActivity::class.java)
        .setAction(ACTION_OPEN_LIST)
        .apply { if (listId != null) putExtra(EXTRA_LIST_ID, listId) }
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)

    fun activity(context: Context, requestCode: Int, intent: Intent): PendingIntent = PendingIntent.getActivity(
        context, requestCode, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )

    /** What the web app should do for this intent, or null for a plain launch. */
    fun toAction(intent: Intent?): JSONObject? {
        if (intent == null) return null
        return when (intent.action) {
            ACTION_ADD -> JSONObject().put("type", "add")
            ACTION_OPEN_LIST -> JSONObject().put("type", "list").put("listId", intent.getStringExtra(EXTRA_LIST_ID))
            Intent.ACTION_SEND -> {
                val text = intent.getStringExtra(Intent.EXTRA_TEXT)
                if (text.isNullOrBlank()) null else JSONObject().put("type", "share").put("text", text)
            }
            else -> null
        }
    }
}
