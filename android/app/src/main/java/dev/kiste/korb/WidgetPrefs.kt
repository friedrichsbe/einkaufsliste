package dev.kiste.korb

import android.content.Context

/** Size package of the list widget (docs/DESIGN.md §16): row height, fonts, header and buttons change together. */
enum class WidgetSize(val key: String, val layout: Int, val row: Int) {
    COMPACT("compact", R.layout.widget_list_compact, R.layout.widget_list_row_compact),
    NORMAL("normal", R.layout.widget_list, R.layout.widget_list_row),
    LARGE("large", R.layout.widget_list_large, R.layout.widget_list_row_large),
}

/** How aisles show in the list widget. */
enum class CategoryMode(val key: String) { HEADERS("headers"), COLOR("color"), OFF("off") }

/** Quick input a widget offers; the order is the order of the buttons. */
enum class AddAction(val key: String) { VOICE("voice"), SCAN("scan"), TEXT("text") }

data class WidgetConfig(
    val size: WidgetSize = WidgetSize.NORMAL,
    val categories: CategoryMode = CategoryMode.HEADERS,
    val actions: Set<AddAction> = setOf(AddAction.TEXT),
    /** null = follow the app's current list. */
    val listId: String? = null,
    val translucent: Boolean = false,
)

/**
 * Settings per widget id (WidgetSettingsActivity writes them, the widgets read them). A widget without settings
 * looks like v0.7: normal size, aisle headers, only "+" (the input bar: all three inputs).
 */
object WidgetPrefs {
    private const val PREFS = "korb_widgets"

    private fun prefs(context: Context) = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    val LIST_DEFAULT = WidgetConfig()
    val BAR_DEFAULT = WidgetConfig(actions = setOf(AddAction.TEXT, AddAction.VOICE, AddAction.SCAN))

    fun load(context: Context, widgetId: Int, default: WidgetConfig): WidgetConfig {
        val p = prefs(context)
        val k = "w$widgetId."
        if (!p.contains("${k}size")) return default
        val actions = p.getStringSet("${k}actions", null)
            ?.mapNotNull { key -> AddAction.entries.firstOrNull { it.key == key } }
            ?.toSet()
            ?: default.actions
        return WidgetConfig(
            size = WidgetSize.entries.firstOrNull { it.key == p.getString("${k}size", null) } ?: default.size,
            categories = CategoryMode.entries.firstOrNull { it.key == p.getString("${k}categories", null) }
                ?: default.categories,
            actions = actions,
            listId = p.getString("${k}list", null),
            translucent = p.getBoolean("${k}translucent", default.translucent),
        )
    }

    fun save(context: Context, widgetId: Int, c: WidgetConfig) {
        val k = "w$widgetId."
        prefs(context).edit()
            .putString("${k}size", c.size.key)
            .putString("${k}categories", c.categories.key)
            .putStringSet("${k}actions", c.actions.map { it.key }.toSet())
            .apply { if (c.listId == null) remove("${k}list") else putString("${k}list", c.listId) }
            .putBoolean("${k}translucent", c.translucent)
            .apply()
    }

    fun delete(context: Context, widgetIds: IntArray) {
        val p = prefs(context)
        val edit = p.edit()
        widgetIds.forEach { id -> p.all.keys.filter { it.startsWith("w$id.") }.forEach(edit::remove) }
        edit.apply()
    }
}
