package bulsa.sound

import android.content.Context
import android.media.AudioManager
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// Lets Bulsa follow the phone's ringer: interaction sounds play only when the ringer is on
// "Sound" (normal). In Vibrate or Silent mode they stay quiet. Reading the ringer mode needs
// no permission.
class BulsaSoundModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("BulsaSound")
    Function("isRingerNormal") {
      val audio = appContext.reactContext?.getSystemService(Context.AUDIO_SERVICE) as? AudioManager
      // Unknown (no context yet): allow, like before this check existed.
      audio == null || audio.ringerMode == AudioManager.RINGER_MODE_NORMAL
    }
  }
}
