package dev.kiste.korb

import android.app.Activity
import android.appwidget.AppWidgetManager
import android.content.Intent
import android.os.Bundle
import android.util.TypedValue
import android.view.Gravity
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.BaseAdapter
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ListView
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.updatePadding
import org.json.JSONArray
import org.json.JSONObject

/**
 * Settings of one widget (both kinds): long-press the widget → "Einstellungen" on Android 12+, on placing it on
 * older versions. Every change is saved and applied to the home-screen widget at once; the preview on top uses the
 * widget's own layouts over the wallpaper.
 */
class WidgetSettingsActivity : AppCompatActivity() {

    private var widgetId = AppWidgetManager.INVALID_APPWIDGET_ID
    private var isBar = false
    private lateinit var config: WidgetConfig
    private lateinit var preview: FrameLayout
    private lateinit var groups: LinearLayout

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        widgetId = intent?.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID)
            ?: AppWidgetManager.INVALID_APPWIDGET_ID
        if (widgetId == AppWidgetManager.INVALID_APPWIDGET_ID) {
            finish()
            return
        }
        // OK right away: "back" while placing keeps the widget with its defaults instead of removing it.
        setResult(Activity.RESULT_OK, Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId))

        val provider = AppWidgetManager.getInstance(this).getAppWidgetInfo(widgetId)?.provider?.className
        isBar = provider == QuickAddWidget::class.java.name
        config = WidgetPrefs.load(this, widgetId, if (isBar) WidgetPrefs.BAR_DEFAULT else WidgetPrefs.LIST_DEFAULT)

        WindowCompat.setDecorFitsSystemWindows(window, false)
        setContentView(R.layout.activity_widget_settings)
        preview = findViewById(R.id.ws_preview)
        groups = findViewById(R.id.ws_groups)
        findViewById<TextView>(R.id.ws_title).setText(if (isBar) R.string.ws_title_bar else R.string.ws_title_list)
        findViewById<View>(R.id.ws_done).setOnClickListener { finish() }

        val area = findViewById<View>(R.id.ws_preview_area)
        val card = findViewById<View>(R.id.ws_card)
        ViewCompat.setOnApplyWindowInsetsListener(findViewById(R.id.ws_scroll)) { _, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            area.updatePadding(top = dp(24) + bars.top)
            card.updatePadding(bottom = dp(20) + bars.bottom)
            insets
        }

        buildGroups()
        renderPreview()
    }

    // ---- settings ------------------------------------------------------------------------------------------

    private fun update(next: WidgetConfig) {
        config = next
        WidgetPrefs.save(this, widgetId, config)
        if (isBar) QuickAddWidget.refresh(this, intArrayOf(widgetId)) else ListWidget.refresh(this, intArrayOf(widgetId))
        renderPreview()
    }

    private fun buildGroups() {
        groups.removeAllViews()
        if (!isBar) {
            group(R.string.ws_size, segmented(
                listOf(
                    R.string.ws_size_compact to WidgetSize.COMPACT,
                    R.string.ws_size_normal to WidgetSize.NORMAL,
                    R.string.ws_size_large to WidgetSize.LARGE,
                ),
                { config.size },
            ) { update(config.copy(size = it)) })
            group(R.string.ws_categories, segmented(
                listOf(
                    R.string.ws_cat_headers to CategoryMode.HEADERS,
                    R.string.ws_cat_color to CategoryMode.COLOR,
                    R.string.ws_cat_off to CategoryMode.OFF,
                ),
                { config.categories },
            ) { update(config.copy(categories = it)) })
        }
        group(R.string.ws_actions, actionChips())

        val lists = KorbStore.lists(this)
        if (lists.size > 1 || config.listId != null) {
            val options = listOf<Pair<String, String?>>(getString(R.string.ws_list_current) to null) +
                lists.map { (id, name) -> name to id }
            group(R.string.ws_list, listOptions(options))
        }
        group(R.string.ws_background, segmented(
            listOf(R.string.ws_bg_solid to false, R.string.ws_bg_translucent to true),
            { config.translucent },
        ) { update(config.copy(translucent = it)) })
    }

    private fun group(label: Int, content: View) {
        groups.addView(TextView(this).apply {
            setText(label)
            setTextColor(ContextCompat.getColor(context, R.color.widget_muted))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            setTypeface(typeface, android.graphics.Typeface.BOLD)
            setPadding(dp(4), dp(18), 0, dp(8))
        })
        groups.addView(content)
    }

    private fun option(text: CharSequence, icon: Int? = null): TextView = TextView(this).apply {
        this.text = text
        gravity = Gravity.CENTER
        minHeight = dp(42)
        setPadding(dp(12), 0, dp(12), 0)
        maxLines = 1
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
        setTextColor(ContextCompat.getColorStateList(context, R.color.ws_option_text))
        background = ContextCompat.getDrawable(context, R.drawable.ws_option_bg)
        if (icon != null) {
            val d = ContextCompat.getDrawable(context, icon)!!.mutate()
            d.setBounds(0, 0, dp(18), dp(18))
            setCompoundDrawablesRelative(d, null, null, null)
            compoundDrawablePadding = dp(6)
        }
    }

    private fun row(views: List<View>): LinearLayout = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        views.forEachIndexed { i, v ->
            addView(v, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply {
                if (i > 0) marginStart = dp(8)
            })
        }
    }

    private fun <T> segmented(options: List<Pair<Int, T>>, current: () -> T, pick: (T) -> Unit): View {
        val views = options.map { (label, value) -> option(getString(label)) to value }
        fun sync() = views.forEach { (v, value) -> v.isSelected = value == current() }
        views.forEach { (v, value) ->
            v.setOnClickListener {
                pick(value)
                sync()
            }
        }
        sync()
        return row(views.map { it.first })
    }

    private fun actionChips(): View {
        val chips = listOf(
            Triple(AddAction.TEXT, R.string.ws_action_text, R.drawable.ic_widget_add_accent),
            Triple(AddAction.VOICE, R.string.ws_action_voice, R.drawable.ic_widget_mic),
            Triple(AddAction.SCAN, R.string.ws_action_scan, R.drawable.ic_widget_scan),
        ).map { (action, label, icon) -> option(getString(label), icon) to action }
        fun sync() = chips.forEach { (v, a) -> v.isSelected = a in config.actions }
        chips.forEach { (v, action) ->
            v.setOnClickListener {
                val next = if (action in config.actions) config.actions - action else config.actions + action
                if (isBar && next.isEmpty()) {
                    Toast.makeText(this, R.string.ws_bar_needs_one, Toast.LENGTH_SHORT).show()
                    return@setOnClickListener
                }
                update(config.copy(actions = next))
                sync()
            }
        }
        sync()
        return row(chips.map { it.first })
    }

    private fun listOptions(options: List<Pair<String, String?>>): View {
        val box = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        val views = options.map { (name, id) -> option(name) to id }
        fun sync() = views.forEach { (v, id) -> v.isSelected = id == config.listId }
        views.forEachIndexed { i, (v, id) ->
            v.gravity = Gravity.CENTER_VERTICAL or Gravity.START
            v.setPadding(dp(18), 0, dp(18), 0)
            v.setOnClickListener {
                update(config.copy(listId = id))
                sync()
            }
            box.addView(v, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(44)).apply {
                if (i > 0) topMargin = dp(8)
            })
        }
        sync()
        return box
    }

    // ---- preview -------------------------------------------------------------------------------------------

    private fun renderPreview() {
        preview.removeAllViews()
        if (isBar) renderBarPreview() else renderListPreview()
        inert(preview)
    }

    /** The preview is only a picture: no taps (the bar's real PendingIntents would open the app). */
    private fun inert(v: View) {
        // AdapterViews refuse setOnClickListener; the list rows have no handlers anyway, so just switch it off.
        if (v is android.widget.AdapterView<*>) {
            v.isEnabled = false
        } else {
            v.setOnClickListener(null)
            v.isClickable = false
            v.isLongClickable = false
        }
        if (v is ViewGroup) for (i in 0 until v.childCount) inert(v.getChildAt(i))
    }

    /** The three shapes of the input bar, built by the widget itself and applied here. */
    private fun renderBarPreview() {
        val box = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        // Applied with the application context: this activity's AppCompat inflater would swap in AppCompat views,
        // which RemoteViews refuses ("can't use method with RemoteViews").
        fun shape(s: QuickAddWidget.Shape): View =
            QuickAddWidget.build(this, widgetId, config, s).apply(applicationContext, box)
        box.addView(shape(QuickAddWidget.Shape.FULL), LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(64)))
        val small = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_HORIZONTAL
        }
        small.addView(shape(QuickAddWidget.Shape.ICON), LinearLayout.LayoutParams(dp(64), dp(64)))
        small.addView(shape(QuickAddWidget.Shape.BUTTONS), LinearLayout.LayoutParams(dp(190), dp(64)).apply {
            marginStart = dp(16)
        })
        box.addView(small, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(64)).apply {
            topMargin = dp(16)
        })
        preview.addView(box)
    }

    /** The real widget layout of the chosen size with the real list (or sample items before the first sync). */
    private fun renderListPreview() {
        val payload = KorbStore.payload(this) ?: samplePayload()
        val list = KorbStore.listFor(payload, config.listId)
        val root = LayoutInflater.from(this).inflate(config.size.layout, preview, false)
        root.setBackgroundResource(if (config.translucent) R.drawable.widget_bg_translucent else R.drawable.widget_bg)
        root.findViewById<TextView>(R.id.widget_title).text = ListWidget.headerTitle(this, list, config.size)
        root.findViewById<TextView>(R.id.widget_subtitle).text = ListWidget.headerSubtitle(this, list)
        root.findViewById<View>(R.id.widget_voice).visibility = vis(AddAction.VOICE in config.actions)
        root.findViewById<View>(R.id.widget_scan).visibility = vis(AddAction.SCAN in config.actions)
        root.findViewById<View>(R.id.widget_add).visibility = vis(AddAction.TEXT in config.actions)
        val (korb, text) = ListWidget.emptyState(payload, list)
        root.findViewById<ImageView>(R.id.widget_empty_korb).setImageResource(korb)
        root.findViewById<TextView>(R.id.widget_empty_text).setText(text)

        val rows = ListWidgetService.rows(list)
        val listView = root.findViewById<ListView>(R.id.widget_list)
        listView.emptyView = root.findViewById(R.id.widget_empty)
        listView.adapter = object : BaseAdapter() {
            override fun getCount() = rows.size
            override fun getItem(position: Int) = rows[position]
            override fun getItemId(position: Int) = position.toLong()
            override fun getView(position: Int, convertView: View?, parent: ViewGroup): View {
                val row = rows[position]
                val v = convertView ?: LayoutInflater.from(parent.context).inflate(config.size.row, parent, false)
                val header = v.findViewById<TextView>(R.id.row_header)
                if (ListWidgetService.showsHeader(row, config.categories)) {
                    header.visibility = View.VISIBLE
                    header.text = row.header!!.uppercase()
                    header.setTextColor(row.color)
                } else {
                    header.visibility = View.GONE
                }
                v.findViewById<TextView>(R.id.row_name).text = row.name
                v.findViewById<ImageView>(R.id.row_check)
                    .setColorFilter(ListWidgetService.ringColor(this@WidgetSettingsActivity, row, config.categories))
                val qty = v.findViewById<TextView>(R.id.row_qty)
                qty.visibility = vis(row.qty.isNotEmpty())
                qty.text = row.qty
                return v
            }
        }
        // About a 4x3 widget.
        preview.addView(root, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(300)))
    }

    private fun samplePayload(): JSONObject {
        fun item(id: String, name: String, qty: String, category: String, color: String) = JSONObject()
            .put("id", id).put("name", name).put("qty", qty).put("category", category).put("color", color)
        val items = JSONArray()
            .put(item("1", "Bananen", "6", "Obst & Gemüse", "#5FA641"))
            .put(item("2", "Tomaten", "500 g", "Obst & Gemüse", "#5FA641"))
            .put(item("3", "Milch", "2", "Milchprodukte", "#4A8FD4"))
            .put(item("4", "Butter", "", "Milchprodukte", "#4A8FD4"))
            .put(item("5", "Brötchen", "4", "Backwaren", "#C9963A"))
        val list = JSONObject().put("listId", "sample").put("listName", getString(R.string.ws_sample_list))
            .put("open", 5).put("total", 5).put("items", items)
        return JSONObject().put("v", 2).put("currentListId", "sample").put("lists", JSONArray().put(list))
    }

    private fun vis(shown: Boolean) = if (shown) View.VISIBLE else View.GONE

    private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()
}
