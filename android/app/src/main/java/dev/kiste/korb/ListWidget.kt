package dev.kiste.korb

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Typeface
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.text.SpannableStringBuilder
import android.text.Spanned
import android.text.style.ForegroundColorSpan
import android.text.style.StyleSpan
import android.view.View
import android.widget.RemoteViews
import androidx.core.content.ContextCompat
import org.json.JSONObject

/**
 * Home-screen widget "Einkaufsliste": the open items of a list, tap the circle to check one off.
 * Look per widget from WidgetPrefs (size, aisles, quick input buttons, pinned list, background); data from the
 * KorbStore payload written by the web app. A check is applied to the cached payload at once (the row disappears)
 * and handed to the web app on its next start/resume (KorbBridgePlugin.takePending).
 */
class ListWidget : AppWidgetProvider() {

    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        ids.forEach { manager.updateAppWidget(it, views(context, it)) }
        manager.notifyAppWidgetViewDataChanged(ids, R.id.widget_list)
    }

    override fun onDeleted(context: Context, appWidgetIds: IntArray) {
        WidgetPrefs.delete(context, appWidgetIds)
    }

    override fun onReceive(context: Context, intent: Intent) {
        super.onReceive(context, intent)
        if (intent.action == ACTION_CHECK) {
            val itemId = intent.getStringExtra(EXTRA_ITEM_ID) ?: return
            KorbStore.markChecked(context, itemId)
            // Keep the receiver alive until the delayed header refresh in refreshAll has run.
            val pending = goAsync()
            refreshAll(context)
            Handler(Looper.getMainLooper()).postDelayed({ pending.finish() }, HEADER_DELAY + 50)
        }
    }

    companion object {
        const val ACTION_CHECK = "dev.kiste.korb.WIDGET_CHECK"
        const val EXTRA_ITEM_ID = "itemId"
        private const val HEADER_DELAY = 350L

        private fun ids(context: Context): IntArray =
            AppWidgetManager.getInstance(context).getAppWidgetIds(ComponentName(context, ListWidget::class.java))

        fun refreshAll(context: Context) {
            val ids = ids(context)
            if (ids.isEmpty()) return
            refresh(context, ids)
            // Launchers can drop a header update that arrives while they are busy (a tap on a row) or in the
            // background (Android 16 defers widget updates): send the header texts once more a moment later.
            Handler(Looper.getMainLooper()).postDelayed({ refreshHeaders(context) }, HEADER_DELAY)
        }

        fun refresh(context: Context, ids: IntArray) {
            val manager = AppWidgetManager.getInstance(context)
            ids.forEach { manager.updateAppWidget(it, views(context, it)) }
            manager.notifyAppWidgetViewDataChanged(ids, R.id.widget_list)
        }

        private fun refreshHeaders(context: Context) {
            val manager = AppWidgetManager.getInstance(context)
            val payload = KorbStore.payload(context)
            ids(context).forEach { id ->
                val config = WidgetPrefs.load(context, id, WidgetPrefs.LIST_DEFAULT)
                // A partial update only merges into the same layout: build it from this widget's size.
                val v = RemoteViews(context.packageName, config.size.layout)
                applyHeader(context, v, payload, config)
                manager.partiallyUpdateAppWidget(id, v)
            }
        }

        /** Header texts and the empty state (Korb + text). Also used by the settings preview. */
        fun headerTitle(context: Context, list: JSONObject?, size: WidgetSize): CharSequence {
            val name = list?.optString("listName")?.takeIf { it.isNotEmpty() } ?: context.getString(R.string.app_name)
            val open = list?.optInt("open") ?: 0
            if (size != WidgetSize.COMPACT || open == 0) return name
            // Compact: one line "Wocheneinkauf · 6" with the count in the muted colour.
            val s = SpannableStringBuilder(name)
            s.setSpan(StyleSpan(Typeface.BOLD), 0, name.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
            val start = s.length
            s.append("  ·  $open")
            s.setSpan(
                ForegroundColorSpan(ContextCompat.getColor(context, R.color.widget_muted)),
                start, s.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE,
            )
            return s
        }

        fun headerSubtitle(context: Context, list: JSONObject?): String {
            val open = list?.optInt("open") ?: 0
            return if (open == 0) "" else context.resources.getQuantityString(R.plurals.widget_open, open, open)
        }

        /** The Korb picture and text when nothing is open: sleeping (empty), beaming (all done), waiting (no data). */
        fun emptyState(payload: JSONObject?, list: JSONObject?): Pair<Int, Int> = when {
            payload == null || list == null -> R.drawable.widget_korb_waiting to R.string.widget_list_no_data
            list.optInt("total") > 0 -> R.drawable.widget_korb_happy to R.string.widget_list_all_done
            else -> R.drawable.widget_korb_sleepy to R.string.widget_list_empty
        }

        private fun applyHeader(context: Context, v: RemoteViews, payload: JSONObject?, config: WidgetConfig) {
            val list = KorbStore.listFor(payload, config.listId)
            v.setTextViewText(R.id.widget_title, headerTitle(context, list, config.size))
            v.setTextViewText(R.id.widget_subtitle, headerSubtitle(context, list))
            val (korb, text) = emptyState(payload, list)
            v.setImageViewResource(R.id.widget_empty_korb, korb)
            v.setTextViewText(R.id.widget_empty_text, context.getString(text))
        }

        private fun views(context: Context, widgetId: Int): RemoteViews {
            val config = WidgetPrefs.load(context, widgetId, WidgetPrefs.LIST_DEFAULT)
            val payload = KorbStore.payload(context)
            val v = RemoteViews(context.packageName, config.size.layout)
            val shownListId = KorbStore.listFor(payload, config.listId)?.optString("listId")?.takeIf { it.isNotEmpty() }

            applyHeader(context, v, payload, config)
            v.setInt(
                R.id.widget_root, "setBackgroundResource",
                if (config.translucent) R.drawable.widget_bg_translucent else R.drawable.widget_bg,
            )

            val open = KorbIntents.activity(
                context, KorbIntents.requestCode(widgetId, 0), KorbIntents.openList(context, shownListId),
            )
            v.setOnClickPendingIntent(R.id.widget_header, open)
            v.setOnClickPendingIntent(R.id.widget_empty, open)

            // Quick input buttons; a pinned widget adds to its own list.
            val buttons = listOf(
                Triple(R.id.widget_voice, AddAction.VOICE, 1),
                Triple(R.id.widget_scan, AddAction.SCAN, 2),
                Triple(R.id.widget_add, AddAction.TEXT, 3),
            )
            for ((id, action, slot) in buttons) {
                if (action in config.actions) {
                    v.setViewVisibility(id, View.VISIBLE)
                    val intent = KorbIntents.add(context, action, config.listId)
                    v.setOnClickPendingIntent(
                        id, KorbIntents.activity(context, KorbIntents.requestCode(widgetId, slot), intent),
                    )
                } else {
                    v.setViewVisibility(id, View.GONE)
                }
            }

            // Rows come from ListWidgetService; a tap fills in the item id on this template.
            val adapter = Intent(context, ListWidgetService::class.java).apply {
                putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId)
                data = Uri.parse(toUri(Intent.URI_INTENT_SCHEME))
            }
            @Suppress("DEPRECATION")
            v.setRemoteAdapter(R.id.widget_list, adapter)
            v.setEmptyView(R.id.widget_list, R.id.widget_empty)
            val check = Intent(context, ListWidget::class.java).setAction(ACTION_CHECK)
            v.setPendingIntentTemplate(
                R.id.widget_list,
                PendingIntent.getBroadcast(
                    context, 12, check, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_MUTABLE,
                ),
            )
            return v
        }
    }
}
