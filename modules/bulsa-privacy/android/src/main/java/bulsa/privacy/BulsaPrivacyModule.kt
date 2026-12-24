package bulsa.privacy

import android.view.WindowManager
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// Blanks Bulsa in the recent-apps preview while App Lock is on. The same Android flag also blocks
// screenshots. React Native copies the flag to its popups, which are separate windows.
class BulsaPrivacyModule : Module() {
  private var hidden = false

  override fun definition() = ModuleDefinition {
    Name("BulsaPrivacy")

    AsyncFunction<Unit, Boolean>("setHidden") { value: Boolean ->
      hidden = value
      updateWindow()
    }.runOnQueue(Queues.MAIN)

    // Android can rebuild the activity, for example after a text size change. The new one starts without the flag.
    OnActivityEntersForeground { updateWindow() }
  }

  private fun updateWindow() {
    val window = appContext.currentActivity?.window ?: return
    if (hidden) window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
    else window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
  }
}
