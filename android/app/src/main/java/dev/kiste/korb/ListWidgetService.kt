package dev.kiste.korb

import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.view.View
import android.widget.RemoteViews
import android.widget.RemoteViewsService

/** Rows of the list widget, read from the KorbStore payload on every data change. */
class ListWidgetService : RemoteViewsService() {
    override fun onGetViewFactory(intent: Intent): RemoteViewsFactory = Factory(applicationContext)

    private data class Row(val id: String, val name: String, val qty: String, val color: Int, val header: String?)

    private class Factory(private val context: Context) : RemoteViewsFactory {
        private var rows: List<Row> = emptyList()

        override fun onCreate() {}
        override fun onDestroy() {}

        override fun onDataSetChanged() {
            val items = KorbStore.payload(context)?.optJSONArray("items")
            val out = ArrayList<Row>()
            var lastCategory: String? = null
            if (items != null) {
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
                            // The aisle name above the first item of each aisle.
                            header = if (category != lastCategory) category else null,
                        ),
                    )
                    lastCategory = category
                }
            }
            rows = out
        }

        override fun getCount() = rows.size

        override fun getViewAt(position: Int): RemoteViews {
            val row = rows.getOrNull(position) ?: return loadingView()
            val v = RemoteViews(context.packageName, R.layout.widget_list_row)
            if (row.header.isNullOrEmpty()) {
                v.setViewVisibility(R.id.row_header, View.GONE)
            } else {
                v.setViewVisibility(R.id.row_header, View.VISIBLE)
                v.setTextViewText(R.id.row_header, row.header.uppercase())
                v.setTextColor(R.id.row_header, row.color)
            }
            v.setTextViewText(R.id.row_name, row.name)
            v.setInt(R.id.row_check, "setColorFilter", row.color)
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
        private fun loadingView() = RemoteViews(context.packageName, R.layout.widget_list_row)
        override fun getViewTypeCount() = 1
        override fun getItemId(position: Int) = rows.getOrNull(position)?.id?.hashCode()?.toLong() ?: position.toLong()
        override fun hasStableIds() = true
    }
}
