package dev.kiste.korb

import android.appwidget.AppWidgetManager
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.view.View
import android.widget.RemoteViews
import android.widget.RemoteViewsService
import androidx.core.content.ContextCompat
import org.json.JSONObject

/** Rows of one list widget, read from the KorbStore payload and the widget's settings on every data change. */
class ListWidgetService : RemoteViewsService() {
    override fun onGetViewFactory(intent: Intent): RemoteViewsFactory = Factory(
        applicationContext,
        intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID),
    )

    data class Row(val id: String, val name: String, val qty: String, val color: Int, val header: String?)

    companion object {
        /** Rows of a payload list: the aisle name sits on the first item of each aisle. Also used by the preview. */
        fun rows(list: JSONObject?): List<Row> {
            val items = list?.optJSONArray("items") ?: return emptyList()
            val out = ArrayList<Row>()
            var lastCategory: String? = null
            for (i in 0 until items.length()) {
                val o = items.getJSONObject(i)
                val category = o.optString("category")
                val color = try {
                    Color.parseColor(o.optString("color", "#9AA0A0"))
                } catch (e: Exception) {
                    Color.GRAY
                }
                out.add(
                    Row(
                        id = o.optString("id"),
                        name = o.optString("name"),
                        qty = o.optString("qty"),
                        color = color,
                        header = if (category != lastCategory) category else null,
                    ),
                )
                lastCategory = category
            }
            return out
        }

        /** Check circle colour and aisle header per category mode. */
        fun ringColor(context: Context, row: Row, mode: CategoryMode): Int =
            if (mode == CategoryMode.OFF) ContextCompat.getColor(context, R.color.widget_muted) else row.color

        fun showsHeader(row: Row, mode: CategoryMode) = mode == CategoryMode.HEADERS && !row.header.isNullOrEmpty()
    }

    private class Factory(private val context: Context, private val widgetId: Int) : RemoteViewsFactory {
        private var rows: List<Row> = emptyList()
        private var config = WidgetPrefs.LIST_DEFAULT

        override fun onCreate() {}
        override fun onDestroy() {}

        override fun onDataSetChanged() {
            config = WidgetPrefs.load(context, widgetId, WidgetPrefs.LIST_DEFAULT)
            rows = rows(KorbStore.listFor(context, config.listId))
        }

        override fun getCount() = rows.size

        override fun getViewAt(position: Int): RemoteViews {
            val row = rows.getOrNull(position) ?: return loadingView()
            val v = RemoteViews(context.packageName, config.size.row)
            if (showsHeader(row, config.categories)) {
                v.setViewVisibility(R.id.row_header, View.VISIBLE)
                v.setTextViewText(R.id.row_header, row.header!!.uppercase())
                v.setTextColor(R.id.row_header, row.color)
            } else {
                v.setViewVisibility(R.id.row_header, View.GONE)
            }
            v.setTextViewText(R.id.row_name, row.name)
            v.setInt(R.id.row_check, "setColorFilter", ringColor(context, row, config.categories))
            if (row.qty.isEmpty()) {
                v.setViewVisibility(R.id.row_qty, View.GONE)
            } else {
                v.setViewVisibility(R.id.row_qty, View.VISIBLE)
                v.setTextViewText(R.id.row_qty, row.qty)
            }
            v.setOnClickFillInIntent(R.id.row_item, Intent().putExtra(ListWidget.EXTRA_ITEM_ID, row.id))
            return v
        }

        override fun getLoadingView(): RemoteViews = loadingView()
        private fun loadingView() = RemoteViews(context.packageName, config.size.row)

        // One type per size: a size change must not reuse a row of the old size.
        override fun getViewTypeCount() = WidgetSize.entries.size
        override fun getItemId(position: Int) = rows.getOrNull(position)?.id?.hashCode()?.toLong() ?: position.toLong()
        override fun hasStableIds() = true
    }
}
