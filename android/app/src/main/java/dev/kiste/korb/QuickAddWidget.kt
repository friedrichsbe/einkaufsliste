package dev.kiste.korb

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.os.Build
import android.os.Bundle
import android.util.SizeF
import android.view.View
import android.widget.RemoteViews

/**
 * Input bar (was "Korb +"): opens Korb ready to type, listen or scan. Its look follows its width:
 *   about 1x1  → accent square with the first chosen action
 *   about 2x1  → pill with the chosen actions as round buttons
 *   3x1 and up → search-bar pill "Was fehlt?" (tap = type) with mic and barcode (only when typing is chosen)
 * Android 12+ picks the layout itself from a size map; older versions get it from the widget's min width.
 */
class QuickAddWidget : AppWidgetProvider() {

    enum class Shape { ICON, BUTTONS, FULL }

    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        ids.forEach { manager.updateAppWidget(it, views(context, manager, it)) }
    }

    override fun onAppWidgetOptionsChanged(context: Context, manager: AppWidgetManager, id: Int, newOptions: Bundle) {
        manager.updateAppWidget(id, views(context, manager, id))
    }

    override fun onDeleted(context: Context, appWidgetIds: IntArray) {
        WidgetPrefs.delete(context, appWidgetIds)
    }

    companion object {
        // Cells are roughly 75–100 dp wide: 1 cell → square, 2 cells → buttons, 3+ cells → search bar.
        private const val BUTTONS_FROM_DP = 130f
        private const val FULL_FROM_DP = 220f

        fun refresh(context: Context, ids: IntArray) {
            val manager = AppWidgetManager.getInstance(context)
            ids.forEach { manager.updateAppWidget(it, views(context, manager, it)) }
        }

        fun refreshAll(context: Context) {
            val manager = AppWidgetManager.getInstance(context)
            refresh(context, manager.getAppWidgetIds(ComponentName(context, QuickAddWidget::class.java)))
        }

        private fun views(context: Context, manager: AppWidgetManager, id: Int): RemoteViews {
            val config = WidgetPrefs.load(context, id, WidgetPrefs.BAR_DEFAULT)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                return RemoteViews(
                    mapOf(
                        SizeF(40f, 40f) to build(context, id, config, Shape.ICON),
                        SizeF(BUTTONS_FROM_DP, 40f) to build(context, id, config, Shape.BUTTONS),
                        SizeF(FULL_FROM_DP, 40f) to build(context, id, config, Shape.FULL),
                    ),
                )
            }
            val width = manager.getAppWidgetOptions(id).getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0)
            val shape = when {
                width >= FULL_FROM_DP -> Shape.FULL
                width >= BUTTONS_FROM_DP -> Shape.BUTTONS
                else -> Shape.ICON
            }
            return build(context, id, config, shape)
        }

        private fun icon(action: AddAction) = when (action) {
            AddAction.TEXT -> R.drawable.ic_widget_add
            AddAction.VOICE -> R.drawable.ic_widget_mic
            AddAction.SCAN -> R.drawable.ic_widget_scan
        }

        private fun label(action: AddAction) = when (action) {
            AddAction.TEXT -> R.string.widget_add
            AddAction.VOICE -> R.string.widget_voice
            AddAction.SCAN -> R.string.widget_scan
        }

        /** One layout for one shape. Also used by the settings preview (RemoteViews.apply). */
        fun build(context: Context, widgetId: Int, config: WidgetConfig, wanted: Shape): RemoteViews {
            val actions = config.actions.ifEmpty { setOf(AddAction.TEXT) }
            val intent = { action: AddAction ->
                KorbIntents.activity(
                    context,
                    KorbIntents.requestCode(widgetId, 4 + action.ordinal),
                    KorbIntents.add(context, action, config.listId),
                )
            }
            // The search-bar look only makes sense when typing is one of the choices.
            val shape = if (wanted == Shape.FULL && AddAction.TEXT !in actions) Shape.BUTTONS else wanted
            if (shape == Shape.ICON) {
                // Typing first, then speaking, then scanning.
                val first = listOf(AddAction.TEXT, AddAction.VOICE, AddAction.SCAN).first { it in actions }
                val v = RemoteViews(context.packageName, R.layout.widget_quick_add)
                v.setImageViewResource(R.id.quick_icon, icon(first))
                v.setContentDescription(R.id.quick_root, context.getString(label(first)))
                v.setOnClickPendingIntent(R.id.quick_root, intent(first))
                return v
            }
            val v = RemoteViews(
                context.packageName,
                if (shape == Shape.FULL) R.layout.widget_bar_full else R.layout.widget_bar_buttons,
            )
            v.setInt(
                R.id.bar_root, "setBackgroundResource",
                if (config.translucent) R.drawable.widget_bar_bg_translucent else R.drawable.widget_bar_bg,
            )
            for ((viewId, action) in listOf(
                R.id.bar_voice to AddAction.VOICE,
                R.id.bar_scan to AddAction.SCAN,
                R.id.bar_add to AddAction.TEXT,
            )) {
                if (action in actions) {
                    v.setViewVisibility(viewId, View.VISIBLE)
                    v.setOnClickPendingIntent(viewId, intent(action))
                } else {
                    v.setViewVisibility(viewId, View.GONE)
                }
            }
            return v
        }
    }
}
