import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { BackHandler, Linking, Text, TextInput, View } from 'react-native';
import { cardShadow } from '../constants/raised';
import { SHAPE } from '../constants/shape';
import { paydayResource, quickAddsResource } from '../hooks/daily-store';
import { useSharedResource } from '../hooks/shared-data';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useDiscardGuard } from '../hooks/use-discard-guard';
import { useSafeRouter } from '../hooks/use-safe-router';
import { feedback, interactionSound, previewSoundProfile, setFeedbackSettings, typingSound } from '../services/feedback';
import { BulsaScreen } from './bulsa-screen';
import { BulsaButton } from './bulsa-button';
import { BulsaSwitch } from './bulsa-switch';
import { BackButton, useUI } from './bulsa-form';
import { IconTile, ListRow, SegmentedControl, type Segment, type SymbolName } from './bulsa-ui';
import { ThemePicker } from './theme-picker';
import { APP_VERSION, feedbackUrl } from '../constants/feedback';
import { authenticate, canLock, unlock } from '../services/app-lock';
import { paydayPlanText } from '../lib/payday-text';
import { SOUND_PROFILES, SOUND_STYLES, type AppearanceChoice } from '../lib/preferences';

const sym = (ios: string, android: string): SymbolName => ({ ios, android, web: android });
const APPEARANCE: Segment<AppearanceChoice>[] = [
  { value: 'light', label: 'Light', icon: sym('sun.max', 'light_mode') },
  { value: 'dark', label: 'Dark', icon: sym('moon', 'dark_mode') },
  { value: 'system', label: 'System', icon: sym('iphone', 'smartphone') },
];
const PROFILE_LABELS = { minimal: 'Minimal', balanced: 'Balanced', immersive: 'Immersive' };
const PROFILE_DETAILS = { minimal: 'Save and error sounds', balanced: 'Save, error, and control sounds', immersive: 'All sounds, including typing' };
const PROFILES = SOUND_PROFILES.map(value => ({ value, label: PROFILE_LABELS[value] }));
const STYLE_LABELS = { refined: 'Refined', classic: 'Classic' };
const STYLE_DETAILS = { refined: 'Soft, quiet ticks and a gentle chime', classic: 'The original brighter tones' };
const STYLES = SOUND_STYLES.map(value => ({ value, label: STYLE_LABELS[value] }));
const NAME_LABEL = 'Display Name (Optional)';
const icons = {
  person: sym('person', 'person'),
  wallet: sym('wallet.pass', 'account_balance_wallet'),
  reset: sym('arrow.counterclockwise', 'restart_alt'),
  backup: sym('archivebox', 'inventory_2'),
  lock: sym('lock', 'lock'),
  sound: sym('speaker.wave.2', 'volume_up'),
  vibration: sym('iphone.radiowaves.left.and.right', 'vibration'),
  fingerprint: sym('touchid', 'fingerprint'),
  feedback: sym('bubble.left', 'chat'),
  privacy: sym('hand.raised', 'policy'),
  credits: sym('doc.text', 'description'),
  bills: { ...sym('scroll', 'receipt_long'), hue: 'gold' } as SymbolName,
  thread: { ...sym('scribble', 'gesture'), hue: 'red' } as SymbolName,
  quickAdd: { ...sym('bolt', 'bolt'), hue: 'gold' } as SymbolName,
  payday: { ...sym('calendar', 'event'), hue: 'orange' } as SymbolName,
  fabric: { ...sym('paintpalette', 'palette'), hue: 'teal' } as SymbolName,
  whatsNew: { ...sym('sparkles', 'celebration'), hue: 'plum' } as SymbolName,
};

/** One on or off setting. quietOff: turning it off makes no sound. */
function SwitchRow({ icon, title, text, value, disabled, quietOff = false, last = false, onChange }: { icon: SymbolName; title: string; text: string; value: boolean; disabled: boolean; quietOff?: boolean; last?: boolean; onChange: (value: boolean) => void }) {
  const ui = useUI(), { colors: C } = useBulsaTheme();
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 12 }}>
    {/* The line starts under the text, as in ListRow. */}
    {!last && <View style={{ position: 'absolute', left: 52, right: 0, bottom: 0, height: 1, backgroundColor: C.track }} />}
    <IconTile icon={icon} />
    <View style={{ flex: 1, minWidth: 0 }}>
      <Text style={{ color: C.text, fontSize: 16, lineHeight: 24, fontWeight: '600' }}>{title}</Text>
      <Text style={ui.caption}>{text}</Text>
    </View>
    <BulsaSwitch accessibilityLabel={title} accessibilityHint={text}
      value={value} disabled={disabled} onValueChange={next => { if (!quietOff || next) interactionSound('toggle'); onChange(next); }} />
  </View>;
}

export function SettingsForm() {
  const router = useSafeRouter();
  const ui = useUI();
  const { colors: C, dark, preferences, saving: writing, error, save } = useBulsaTheme();
  const { data: quickAdds } = useSharedResource(quickAddsResource);
  const { data: payday, loaded: paydayRead } = useSharedResource(paydayResource);
  const [name, setName] = useState(preferences.displayName);
  const [appearance, setAppearance] = useState<AppearanceChoice>(preferences.appearance);
  const [sounds, setSounds] = useState(preferences.sounds);
  const [soundProfile, setSoundProfile] = useState(preferences.soundProfile);
  const [soundStyle, setSoundStyle] = useState(preferences.soundStyle);
  const [haptics, setHaptics] = useState(preferences.haptics);
  const [message, setMessage] = useState('');
  const [appLock, setAppLock] = useState(preferences.appLock);
  const [bills, setBills] = useState(preferences.overviewBills !== false);
  const [thread, setThread] = useState(preferences.overviewThread !== false);
  const [notice, setNotice] = useState('');
  const [themeStyle, setThemeStyle] = useState(preferences.themeStyle);
  // The phone's check runs before the save starts. The ref also stops a second tap that lands
  // before the button is redrawn, so the fingerprint is asked for once.
  const [submitting, setSubmitting] = useState(false);
  const pending = useRef(false);
  const saving = writing || submitting;
  // Unsaved changes ask "Discard changes?" on any exit. After a successful save the
  // saved preferences match the draft (the name is saved trimmed), so it is no longer dirty.
  const dirty = name.trim() !== preferences.displayName || themeStyle !== preferences.themeStyle || appearance !== preferences.appearance
    || soundProfile !== preferences.soundProfile || soundStyle !== preferences.soundStyle || sounds !== preferences.sounds || haptics !== preferences.haptics || appLock !== preferences.appLock
    || bills !== (preferences.overviewBills !== false) || thread !== (preferences.overviewThread !== false);
  const { discardPopup } = useDiscardGuard(dirty, { busy: saving });
  useFocusEffect(useCallback(() => { const sub = BackHandler.addEventListener('hardwareBackPress', () => saving); return () => sub.remove(); }, [saving]));
  async function submit() {
    if (pending.current) return;
    pending.current = true; setSubmitting(true);
    await saveSettings();
    pending.current = false; setSubmitting(false);
  }
  async function saveSettings() {
    setMessage(''); setNotice('');
    // Turning the lock on or off needs the phone's own check, so nobody else can change it.
    if (appLock !== preferences.appLock) {
      if (appLock && !await canLock()) { setNotice('Set a fingerprint, PIN or pattern in your phone’s settings first. Then turn on App Lock.'); return; }
      if (!await (appLock ? authenticate('Turn on App Lock') : unlock('Turn off App Lock'))) { setNotice('App Lock was not changed. Settings were not saved.'); return; }
    }
    // Apply the just-saved choice first, so turning Sounds off never plays one last sound.
    if (await save({ displayName: name.trim(), themeStyle, appearance, sounds, haptics, soundProfile, soundStyle, appLock, overviewBills: bills, overviewThread: thread })) { setMessage('Settings saved.'); setFeedbackSettings({ sounds, haptics, soundProfile, soundStyle }); feedback('success'); }
  }
  async function sendFeedback() {
    setNotice('');
    try { await Linking.openURL(feedbackUrl()); } catch { setNotice('Could not open a browser on this phone.'); }
  }
  const card = { backgroundColor: C.surface, borderRadius: SHAPE.card, boxShadow: cardShadow(C) };
  const section = { gap: 12, paddingTop: 8 };
  // The drawing of this screen keeps its headings where the font puts them.
  const heading = [ui.heading, { top: 0 }];
  const footer = <>
    {!!error && <Text accessibilityLiveRegion="polite" style={ui.error}>{error}</Text>}
    {!!notice && <Text accessibilityLiveRegion="polite" style={ui.error}>{notice}</Text>}
    {!!message && <Text accessibilityLiveRegion="polite" style={ui.body}>{message}</Text>}
    <View style={{ paddingBottom: 8 }}><BulsaButton title={saving ? 'Saving…' : 'Save Settings'} disabled={saving} onPress={() => void submit()} /></View>
  </>;
  return <BulsaScreen header={<BackButton disabled={saving} />} footer={footer}>
    <Text accessibilityRole="header" style={ui.title}>Settings</Text>

    <View style={[card, { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 }]}>
      <IconTile icon={icons.person} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={ui.caption}>{NAME_LABEL}</Text>
        <TextInput hitSlop={{ top: 16, bottom: 16 }} accessibilityLabel={NAME_LABEL} value={name} onChangeText={value => { typingSound(name, value); setName(value); setMessage(''); }} maxLength={60} editable={!saving} autoCapitalize="words"
          placeholderTextColor={C.muted} style={{ minWidth: 0, minHeight: 44, borderBottomWidth: 1, borderBottomColor: C.outline, paddingVertical: 2, paddingHorizontal: 0, color: C.text, fontSize: 16, fontWeight: '600' }} />
      </View>
    </View>

    <View style={section}>
      <Text accessibilityRole="header" style={heading}>Theme</Text>
      {/* While Bulsa is set to Light or Dark, the phone's own choice is not known, so System previews what shows now. */}
      <ThemePicker value={themeStyle} dark={appearance === 'system' ? dark : appearance === 'dark'} disabled={saving} onChange={look => { setThemeStyle(look); setMessage(''); }} />
      <SegmentedControl small label="Appearance" options={APPEARANCE} value={appearance} disabled={saving} onChange={choice => { setAppearance(choice); setMessage(''); }} />
      <Text style={ui.caption}>Text size follows your phone. Your choice applies when you save.</Text>
      <View style={[card, { paddingHorizontal: 16, paddingVertical: 4 }]}>
        <ListRow icon={icons.fabric} title="Pocket fabric and patches" subtitle="Change how your pocket looks" disabled={saving} onPress={() => router.push('/patches')} last />
      </View>
    </View>

    <View style={section}>
      <Text accessibilityRole="header" style={heading}>Show on Overview</Text>
      <View style={[card, { paddingHorizontal: 16, paddingVertical: 4 }]}>
        <SwitchRow icon={icons.bills} title="Bill reminder" text="When a bill is late or due in 3 days" value={bills} disabled={saving} onChange={value => { setBills(value); setMessage(''); }} />
        <SwitchRow icon={icons.thread} title="Your thread" text="Your last 7 days" value={thread} disabled={saving} onChange={value => { setThread(value); setMessage(''); }} last />
      </View>
      <Text style={ui.caption}>Turned off, bills stay in Budgets and your thread stays in Activity, Summary.</Text>
    </View>

    <View style={section}>
      <Text accessibilityRole="header" style={heading}>Shortcuts</Text>
      <View style={[card, { paddingHorizontal: 16, paddingVertical: 4 }]}>
        <ListRow icon={icons.quickAdd} title="Quick add" subtitle={quickAdds ? quickAdds.map(chip => chip.name).join(', ') || 'Add your first one' : undefined} disabled={saving} onPress={() => router.push('/quick-adds')} />
        <ListRow icon={icons.payday} title="Payday" subtitle={payday ? paydayPlanText(payday) : paydayRead ? 'Set your payday' : undefined} disabled={saving} onPress={() => router.push('/payday-setup')} last />
      </View>
    </View>

    <View style={section}>
      <Text accessibilityRole="header" style={heading}>Sound and Vibration</Text>
      <SegmentedControl small label="Sound profile" options={PROFILES} value={soundProfile} disabled={saving} onChange={choice => { setSoundProfile(choice); setMessage(''); }} />
      <Text style={ui.caption}>{PROFILE_DETAILS[soundProfile]}</Text>
      <SegmentedControl small label="Sound style" options={STYLES} value={soundStyle} disabled={saving} onChange={choice => { setSoundStyle(choice); setMessage(''); }} />
      <Text style={ui.caption}>{STYLE_DETAILS[soundStyle]}</Text>
      <BulsaButton title="Preview Sound" secondary sound={false} disabled={saving || !sounds} onPress={() => previewSoundProfile(soundProfile, sounds, soundStyle)} />
      <View style={[card, { paddingHorizontal: 16, paddingVertical: 4 }]}>
        <SwitchRow icon={icons.sound} title="Sounds" text="Play sounds for your selected profile" value={sounds} disabled={saving} quietOff onChange={value => { setSounds(value); setMessage(''); }} />
        <SwitchRow icon={icons.vibration} title="Vibration" text="A light tap for choices, saves and errors" value={haptics} disabled={saving} onChange={value => { setHaptics(value); setMessage(''); }} last />
      </View>
      <Text style={ui.caption}>Sounds mix with your music and follow your phone’s volume. Your choice applies when you save.</Text>
    </View>

    <View style={section}>
      <Text accessibilityRole="header" style={heading}>Security</Text>
      <View style={[card, { paddingHorizontal: 16 }]}>
        <SwitchRow icon={icons.fingerprint} title="App Lock" text="Ask for your fingerprint, face or phone PIN to open Bulsa" value={appLock} disabled={saving} onChange={value => { setAppLock(value); setMessage(''); setNotice(''); }} last />
      </View>
    </View>

    <View style={section}>
      <Text accessibilityRole="header" style={heading}>Your Records</Text>
      <View style={[card, { paddingHorizontal: 16, paddingVertical: 4 }]}>
        <ListRow icon={icons.wallet} title="Manage Wallets" disabled={saving} onPress={() => router.goToTab('/wallets')} />
        <ListRow icon={icons.reset} tone="warning" title="Reset Selected Data" disabled={saving} onPress={() => router.push('/reset-data')} />
        <ListRow icon={icons.backup} title="Backup and Restore" disabled={saving} onPress={() => router.push('/backup')} last />
      </View>
    </View>

    <View style={[card, { paddingHorizontal: 16, paddingVertical: 4 }]}>
      <ListRow icon={icons.feedback} title="Send Feedback" subtitle="Opens a public GitHub page in your browser" disabled={saving} onPress={() => void sendFeedback()} />
      <ListRow icon={icons.whatsNew} title="What’s New" disabled={saving} onPress={() => router.push('/whats-new')} />
      <ListRow icon={icons.credits} title="Credits and Licenses" disabled={saving} onPress={() => router.push('/credits')} />
      <ListRow icon={icons.privacy} title="Privacy Policy" disabled={saving} onPress={() => router.push('/privacy')} last />
    </View>

    <View style={[card, { padding: 16, gap: 12 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <IconTile icon={icons.lock} />
        <Text accessibilityRole="header" style={{ flex: 1, minWidth: 0, color: C.text, fontSize: 16, lineHeight: 24, fontWeight: '600' }}>Privacy and Storage</Text>
      </View>
      <Text style={ui.caption}>Your records and preferences are stored on this device. Bulsa does not connect to your bank or sync records between devices.</Text>
      <Text style={ui.caption}>Removing the app or clearing its data can delete your records. Bulsa does not provide cloud recovery. Keep a separate copy of important records.</Text>
    </View>
    <Text style={[ui.caption, { textAlign: 'center' }]}>Bulsa {APP_VERSION}</Text>
    {discardPopup}
  </BulsaScreen>;
}
