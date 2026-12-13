import { usePreventRemove } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ConfirmPopup } from '../components/confirm-popup';

// Asks "Discard changes?" before a form with typed changes is left by any route out:
// the on-screen Back, the phone's Back key, or a link. Saving calls allowLeave() first,
// so a successful save never asks.
export function useDiscardGuard(dirty: boolean, { busy = false, title = 'Discard changes?', message = 'Your changes on this screen will be lost.' } = {}) {
  const [allowed, setAllowed] = useState(false);
  const [pending, setPending] = useState<(() => void) | null>(null);
  const busyRef = useRef(busy);
  useEffect(() => { busyRef.current = busy; });
  const disablePrevention = usePreventRemove(dirty && !allowed, ({ repeat }) => {
    // While a save runs, leaving is blocked without asking.
    if (busyRef.current) return;
    setPending(() => repeat);
  });
  const popup = pending ? <ConfirmPopup title={title} message={message} confirmLabel="Discard Changes" keepLabel="Keep Editing"
    onKeep={() => setPending(null)}
    onConfirm={() => { const repeat = pending; setPending(null); setAllowed(true); disablePrevention(); repeat(); }} /> : null;
  return {
    /** Render this once in the screen. */
    discardPopup: popup,
    /** Call right before navigating away after a successful save (or any intended exit). */
    allowLeave: () => { setAllowed(true); disablePrevention(); },
  };
}
