package dev.kiste.korb

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.widget.RemoteViews

/**
 * Home-screen widget "Einkaufsliste": the open items of the current list, tap the circle to check one off.
 * Data: KorbStore payload written by the web app. A check is applied to the cached payload at once (the row
 * disappears) and handed to the web app on its next start/resume (KorbBridgePlugin.takePending).
 */
class ListWidget : AppWidgetProvider() {

    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        ids.forEach { manager.updateAppWidget(it, views(context, it)) }
        manager.notifyAppWidgetViewDataChanged(ids, R.id.widget_list)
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

        fun refreshAll(context: Context) {
            val manager = AppWidgetManager.getInstance(context)
            val ids = manager.getAppWidgetIds(ComponentName(context, ListWidget::class.java))
            if (ids.isEmpty()) return
            ids.forEach { manager.updateAppWidget(it, views(context, it)) }
            manager.notifyAppWidgetViewDataChanged(ids, R.id.widget_list)
            // Launchers can drop a header update that arrives while they are busy (a tap on a row) or in the
            // background (Android 16 defers widget updates): send the header texts once more a moment later.
            Handler(Looper.getMainLooper()).postDelayed({ refreshHeader(context) }, HEADER_DELAY)
        }

        private fun refreshHeader(context: Context) {
            val manager = AppWidgetManager.getInstance(context)
            val ids = manager.getAppWidgetIds(ComponentName(context, ListWidget::class.java))
            if (ids.isEmpty()) return
            val v = RemoteViews(context.packageName, R.layout.widget_list)
            applyHeader(context, v, KorbStore.payload(context))
            manager.partiallyUpdateAppWidget(ids, v)
        }

        private fun applyHeader(context: Context, v: RemoteViews, payload: org.json.JSONObject?) {
            if (payload == null) {
                v.setTextViewText(R.id.widget_title, context.getString(R.string.app_name))
                v.setTextViewText(R.id.widget_subtitle, "")
                v.setTextViewText(R.id.widget_empty, context.getString(R.string.widget_list_no_data))
                return
            }
            val open = payload.optInt("open")
            val total = payload.optInt("total")
            v.setTextViewText(R.id.widget_title, payload.optString("listName", context.getString(R.string.app_name)))
            v.setTextViewText(
                R.id.widget_subtitle,
                if (open == 0) "" else context.resources.getQuantityString(R.plurals.widget_open, open, open),
            )
            v.setTextViewText(
                R.id.widget_empty,
                context.getString(if (total > 0) R.string.widget_list_all_done else R.string.widget_list_empty),
            )
        }

        private fun views(context: Context, widgetId: Int): RemoteViews {
            val payload = KorbStore.payload(context)
            val v = RemoteViews(context.packageName, R.layout.widget_list)
            val listId = payload?.optString("listId")?.takeIf { it.isNotEmpty() }

            applyHeader(context, v, payload)

            v.setOnClickPendingIntent(R.id.widget_header, KorbIntents.activity(context, 10, KorbIntents.openList(context, listId)))
            v.setOnClickPendingIntent(R.id.widget_empty, KorbIntents.activity(context, 10, KorbIntents.openList(context, listId)))
            v.setOnClickPendingIntent(R.id.widget_add, KorbIntents.activity(context, 11, KorbIntents.add(context)))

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
