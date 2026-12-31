package bulsa.notices

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.Calendar
import org.json.JSONArray
import org.json.JSONObject

// Bill reminders of the phone itself. JavaScript gives the whole list each time a bill changes, and the
// list is kept here, because Android drops alarms on a restart. A notice has no amounts.
class BulsaNoticesModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("BulsaNotices")

    // [{ "id": 0, "date": "2027-01-03", "title": "...", "text": "..." }]
    AsyncFunction<Unit, String>("setNotices") { list: String ->
      appContext.reactContext?.let { Notices.replace(it, JSONArray(list)) }
    }

    // False when the person turned Bulsa's notifications off in Android.
    AsyncFunction<Boolean>("areAllowed") {
      appContext.reactContext?.getSystemService(NotificationManager::class.java)?.areNotificationsEnabled() ?: false
    }
  }
}

object Notices {
  private const val STORE = "bulsa-notices"
  private const val LIST = "list"
  private const val CHANNEL = "bills"
  private const val HOUR = 9

  fun saved(context: Context): JSONArray =
    JSONArray(context.getSharedPreferences(STORE, Context.MODE_PRIVATE).getString(LIST, "[]"))

  fun replace(context: Context, next: JSONArray) {
    items(saved(context)).forEach { alarms(context).cancel(alarm(context, it)) }
    context.getSharedPreferences(STORE, Context.MODE_PRIVATE).edit().putString(LIST, next.toString()).apply()
    schedule(context, next)
  }

  /** At about 9 in the morning of its day. Android may wait a little, so no exact-alarm permission is needed. */
  fun schedule(context: Context, list: JSONArray) {
    val now = System.currentTimeMillis()
    items(list).forEach {
      val (year, month, day) = it.getString("date").split("-").map(String::toInt)
      val at = Calendar.getInstance().apply { clear(); set(year, month - 1, day, HOUR, 0) }.timeInMillis
      if (at > now) alarms(context).setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, alarm(context, it))
    }
  }

  fun show(context: Context, intent: Intent) {
    val manager = context.getSystemService(NotificationManager::class.java)
    val id = intent.getIntExtra("id", 0)
    @Suppress("DEPRECATION")
    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      manager.createNotificationChannel(NotificationChannel(CHANNEL, "Bill reminders", NotificationManager.IMPORTANCE_DEFAULT))
      android.app.Notification.Builder(context, CHANNEL)
    } else android.app.Notification.Builder(context)
    val open = Intent(Intent.ACTION_VIEW, Uri.parse("budgettracker://bills")).setPackage(context.packageName)
    manager.notify(id, builder
      .setSmallIcon(R.drawable.bulsa_notice)
      .setContentTitle(intent.getStringExtra("title"))
      .setContentText(intent.getStringExtra("text"))
      // A locked phone says only that Bulsa has a notification.
      .setVisibility(android.app.Notification.VISIBILITY_PRIVATE)
      .setAutoCancel(true)
      .setContentIntent(PendingIntent.getActivity(context, id, open, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE))
      .build())
  }

  private fun items(list: JSONArray): List<JSONObject> = (0 until list.length()).map { list.getJSONObject(it) }
  private fun alarms(context: Context) = context.getSystemService(AlarmManager::class.java)
  private fun alarm(context: Context, item: JSONObject): PendingIntent = PendingIntent.getBroadcast(
    context, item.getInt("id"),
    Intent(context, NoticeReceiver::class.java).putExtra("id", item.getInt("id")).putExtra("title", item.getString("title")).putExtra("text", item.getString("text")),
    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
  )
}

class NoticeReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) = Notices.show(context, intent)
}

class RestartReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) = Notices.schedule(context, Notices.saved(context))
}
