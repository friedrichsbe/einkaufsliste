package dev.kiste.korb

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.widget.RemoteViews

/** 1×1 widget: a big "+" that opens Korb with the add field focused and the keyboard up. */
class QuickAddWidget : AppWidgetProvider() {
    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        val v = RemoteViews(context.packageName, R.layout.widget_quick_add)
        v.setOnClickPendingIntent(R.id.quick_root, KorbIntents.activity(context, 20, KorbIntents.add(context)))
        ids.forEach { manager.updateAppWidget(it, v) }
    }
}
