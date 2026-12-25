import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { ComponentRef, RefObject } from 'react';
import { Platform, type View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

// Makes a picture of one view and opens the phone's share sheet with it. The picture is taken from
// what is drawn, so it can never hold more than the screen shows. Its file lives in Bulsa's private
// cache, and only for as long as the receiving app needs to read it.

// Android closes its share sheet before the chosen app has read the picture, and does not say
// whether anything was chosen. So the file goes away a minute after the sheet closed.
const READ_MS = 60000;
const NOT_AVAILABLE = 'Sharing pictures is not available here. You can take a screenshot instead.';
const FAILED = 'Could not share the picture. Nothing left your phone. Try again.';

const folder = () => new Directory(Paths.cache, 'shared-pictures');
let sharing = false;
let timer: ReturnType<typeof setTimeout> | undefined;

/** Deletes every picture that was shared, also one left behind when Bulsa was closed early. */
export function clearSharedPictures() {
  if (sharing || Platform.OS === 'web') return;
  clearTimeout(timer);
  timer = undefined;
  try { const pictures = folder(); if (pictures.exists) pictures.delete(); } catch { /* The next start tries again. */ }
}

/** False when a picture is already being shared. Throws a message for the screen when it fails. */
export async function sharePicture(view: RefObject<ComponentRef<typeof View> | null>, name: string): Promise<boolean> {
  if (sharing) return false;
  sharing = true;
  let done = false;
  try {
    if (Platform.OS === 'web' || !await Sharing.isAvailableAsync()) throw new Error(NOT_AVAILABLE);
    // The pictures module is missing from an app that was built before it was added.
    let picture: string;
    try { picture = await captureRef(view, { format: 'png', result: 'base64' }); }
    catch (cause) { throw new Error(String(cause).includes('RNViewShot is undefined') ? NOT_AVAILABLE : FAILED); }
    try {
      const pictures = folder();
      if (pictures.exists) pictures.delete();
      pictures.create();
      const file = new File(pictures, `${name}.png`);
      file.create();
      await file.write(picture, { encoding: 'base64' });
      await Sharing.shareAsync(file.uri, { mimeType: 'image/png', dialogTitle: 'Share Picture', UTI: 'public.png' });
    } catch { throw new Error(FAILED); }
    done = true;
    return true;
  } finally {
    sharing = false;
    if (done) { clearTimeout(timer); timer = setTimeout(clearSharedPictures, READ_MS); }
    else clearSharedPictures();
  }
}
