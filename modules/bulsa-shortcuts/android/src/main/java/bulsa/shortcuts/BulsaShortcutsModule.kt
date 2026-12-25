package bulsa.shortcuts

import android.content.Context
import android.content.Intent
import android.content.pm.ShortcutInfo
import android.content.pm.ShortcutManager
import android.graphics.drawable.Icon
import android.net.Uri
import android.os.Build
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// Add Expense and Add Income in the menu that opens when the Bulsa icon is held. They are set while
// Bulsa runs, and not in the app's manifest: Android closes an open app before a shortcut from the
// manifest, and a half typed form would be lost. The menu holds no names or amounts of records.
class BulsaShortcutsModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("BulsaShortcuts")

    AsyncFunction<Unit>("install") {
      // Android 8 is the first with icons of this kind.
      val context = appContext.reactContext
      if (context != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        context.getSystemService(ShortcutManager::class.java)?.setDynamicShortcuts(listOf(
          shortcut(context, "expense", "Add Expense", R.mipmap.bulsa_shortcut_expense, 0),
          shortcut(context, "income", "Add Income", R.mipmap.bulsa_shortcut_income, 1)
        ))
      }
    }
  }

  private fun shortcut(context: Context, type: String, label: String, icon: Int, rank: Int): ShortcutInfo =
    ShortcutInfo.Builder(context, "add-$type")
      .setShortLabel(label)
      .setIcon(Icon.createWithResource(context, icon))
      .setRank(rank)
      .setIntent(Intent(Intent.ACTION_VIEW, Uri.parse("budgettracker://entry?type=$type")).setPackage(context.packageName))
      .build()
}
