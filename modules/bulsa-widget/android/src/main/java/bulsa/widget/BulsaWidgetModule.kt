package bulsa.widget

import android.app.Activity
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.view.View
import android.widget.RemoteViews
import com.facebook.react.HeadlessJsTaskService
import com.facebook.react.bridge.Arguments
import com.facebook.react.jstasks.HeadlessJsTaskConfig
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONObject

// The quick adds on the home screen. JavaScript decides everything: what the widget shows is kept here as
// text, and a tap runs the same save as in Bulsa, without opening it. No balance is ever shown.
class BulsaWidgetModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("BulsaWidget")

    // { chips: [{ id, name, price, open }], colors: { page, face, text, muted, accent } }
    AsyncFunction<Unit, String>("setChips") { json: String -> keep(CHIPS, json) }
    // { text, undo: a record as text, or "" }. An empty text takes the line away.
    AsyncFunction<Unit, String>("setMessage") { json: String -> keep(MESSAGE, json) }
    // The chip that was tapped to open Bulsa, once.
    AsyncFunction<String?>("takeAsked") {
      val store = appContext.reactContext?.let { store(it) }
      val asked = store?.getString(ASKED, null)
      if (asked != null) store.edit().remove(ASKED).apply()
      asked
    }
  }

  private fun keep(key: String, value: String) {
    val context = appContext.reactContext ?: return
    val store = store(context)
    if (store.getString(key, null) == value) return
    store.edit().putString(key, value).apply()
    draw(context)
  }
}

private const val CHIPS = "chips"
private const val MESSAGE = "message"
private const val ASKED = "asked"
private fun store(context: Context) = context.getSharedPreferences("bulsa-widget", Context.MODE_PRIVATE)

class QuickAddWidget : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) = draw(context)
}

private val CHIP = intArrayOf(R.id.chip0, R.id.chip1, R.id.chip2, R.id.chip3, R.id.chip4, R.id.chip5)
private val FACE = intArrayOf(R.id.face0, R.id.face1, R.id.face2, R.id.face3, R.id.face4, R.id.face5)
private val NAME = intArrayOf(R.id.name0, R.id.name1, R.id.name2, R.id.name3, R.id.name4, R.id.name5)
private val PRICE = intArrayOf(R.id.price0, R.id.price1, R.id.price2, R.id.price3, R.id.price4, R.id.price5)

private fun draw(context: Context) {
  val manager = AppWidgetManager.getInstance(context) ?: return
  val ids = manager.getAppWidgetIds(ComponentName(context, QuickAddWidget::class.java))
  if (ids.isEmpty()) return
  val saved = JSONObject(store(context).getString(CHIPS, null) ?: "{}")
  val message = JSONObject(store(context).getString(MESSAGE, null) ?: "{}")
  val chips = saved.optJSONArray("chips")
  val count = minOf(chips?.length() ?: 0, CHIP.size)
  val colors = saved.optJSONObject("colors")
  fun color(name: String, usual: String) = Color.parseColor(colors?.optString(name, usual) ?: usual)
  val views = RemoteViews(context.packageName, R.layout.bulsa_widget)
  views.setInt(R.id.page, "setColorFilter", color("page", "#F3EADD"))
  views.setViewVisibility(R.id.row0, if (count > 0) View.VISIBLE else View.GONE)
  views.setViewVisibility(R.id.row1, if (count > 3) View.VISIBLE else View.GONE)
  views.setViewVisibility(R.id.empty, if (count > 0) View.GONE else View.VISIBLE)
  views.setTextColor(R.id.empty, color("text", "#26150E"))
  views.setOnClickPendingIntent(R.id.empty, open(context, "", 100))
  for (at in CHIP.indices) {
    // An unused place in a row stays empty, so all chips keep one width.
    views.setViewVisibility(CHIP[at], if (at < count) View.VISIBLE else View.INVISIBLE)
    if (at >= count) continue
    val chip = chips!!.getJSONObject(at)
    val name = chip.getString("name")
    val price = chip.getString("price")
    views.setInt(FACE[at], "setColorFilter", color("face", "#FFFCF7"))
    views.setTextViewText(NAME[at], name)
    views.setTextColor(NAME[at], color("text", "#26150E"))
    views.setTextViewText(PRICE[at], price)
    views.setTextColor(PRICE[at], color("muted", "#5F493E"))
    views.setContentDescription(CHIP[at], if (chip.getBoolean("open")) "Open $name in Bulsa" else "Save $name, $price")
    // With App Lock, or while Bulsa has a question about the chip, the tap opens Bulsa.
    views.setOnClickPendingIntent(CHIP[at], if (chip.getBoolean("open")) open(context, chip.getString("id"), at)
      else run(context, "add", chip.getString("id"), at))
  }
  val text = message.optString("text")
  val undo = message.optString("undo")
  views.setViewVisibility(R.id.foot, if (text.isEmpty()) View.GONE else View.VISIBLE)
  views.setTextViewText(R.id.message, text)
  views.setTextColor(R.id.message, color("text", "#26150E"))
  views.setViewVisibility(R.id.undo, if (undo.isEmpty()) View.GONE else View.VISIBLE)
  views.setTextColor(R.id.undo, color("accent", "#8A3C1B"))
  if (undo.isNotEmpty()) views.setOnClickPendingIntent(R.id.undo, run(context, "undo", undo, 50))
  manager.updateAppWidget(ids, views)
}

private const val FLAGS = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE

private fun open(context: Context, id: String, code: Int) = PendingIntent.getActivity(
  context, code, Intent(context, OpenActivity::class.java).putExtra("id", id).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), FLAGS)

/**
 * Notes which chip was tapped and opens Bulsa, which then asks. It shows nothing itself. A link would get lost
 * when Android has closed Bulsa in the background, and other apps could open it.
 */
class OpenActivity : Activity() {
  override fun onCreate(state: Bundle?) {
    super.onCreate(state)
    val id = intent.getStringExtra("id")
    if (!id.isNullOrEmpty()) store(this).edit().putString(ASKED, id).commit()
    packageManager.getLaunchIntentForPackage(packageName)?.let { startActivity(it) }
    finish()
  }
}

private fun run(context: Context, action: String, value: String, code: Int): PendingIntent {
  val intent = Intent(context, QuickAddService::class.java).setAction(action).putExtra("value", value)
  return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) PendingIntent.getForegroundService(context, code, intent, FLAGS)
    else PendingIntent.getService(context, code, intent, FLAGS)
}

/** Runs the JavaScript task BulsaWidget once for a tap. */
class QuickAddService : HeadlessJsTaskService() {
  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      // Android asks for a notification while it works. It is over before Android shows it.
      getSystemService(NotificationManager::class.java).createNotificationChannel(NotificationChannel("widget", "Saving from the widget", NotificationManager.IMPORTANCE_MIN))
      val notice = Notification.Builder(this, "widget").setSmallIcon(R.drawable.bulsa_widget_round).setContentTitle("Saving in Bulsa").build()
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) startForeground(1, notice, ServiceInfo.FOREGROUND_SERVICE_TYPE_SHORT_SERVICE)
      else startForeground(1, notice)
    }
    super.onStartCommand(intent, flags, startId)
    // The usual answer makes Android repeat a tap whose save was cut off, and the expense could be saved twice.
    return START_NOT_STICKY
  }

  override fun getTaskConfig(intent: Intent?): HeadlessJsTaskConfig? {
    val action = intent?.action ?: return null
    val data = Arguments.createMap().apply { putString("action", action); putString("value", intent.getStringExtra("value")) }
    return HeadlessJsTaskConfig("BulsaWidget", data, 20000, true)
  }
}
