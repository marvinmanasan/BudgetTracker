package bulsa.privacy

import android.os.Build
import android.view.View
import android.view.Window
import android.view.WindowInsetsController
import android.view.WindowManager
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// Blanks Bulsa in the recent-apps preview while App Lock is on. The same Android flag also blocks
// screenshots. React Native copies the flag to its popups, which are separate windows.
// It also colors Android's Back, Home and Recents buttons, which would stay white on the light look.
class BulsaPrivacyModule : Module() {
  @Volatile private var hidden = false
  @Volatile private var darkButtons: Boolean? = null

  override fun definition() = ModuleDefinition {
    Name("BulsaPrivacy")

    AsyncFunction<Unit, Boolean>("setHidden") { value: Boolean ->
      hidden = value
      updateWindow()
    }.runOnQueue(Queues.MAIN)

    AsyncFunction<Unit, Boolean>("setDarkButtons") { value: Boolean ->
      darkButtons = value
      updateWindow()
    }.runOnQueue(Queues.MAIN)

    // Android can rebuild the activity, for example after a text size change. The new one starts without both.
    OnActivityEntersForeground { updateWindow() }
  }

  // While Bulsa starts, Expo sends the foreground event from the JavaScript thread, and Android stops
  // an app that changes its window from there. So the change always moves to the main thread.
  private fun updateWindow() {
    val activity = appContext.currentActivity ?: return
    activity.runOnUiThread {
      if (hidden) activity.window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
      else activity.window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
      darkButtons?.let { colorButtons(activity.window, it) }
    }
  }

  @Suppress("DEPRECATION")
  private fun colorButtons(window: Window, dark: Boolean) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      val light = WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS
      window.insetsController?.setSystemBarsAppearance(if (dark) light else 0, light)
    } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val light = View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
      val now = window.decorView.systemUiVisibility
      window.decorView.systemUiVisibility = if (dark) now or light else now and light.inv()
    }
  }
}
