import { withInteractionSound } from '../services/feedback';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { BulsaScreen } from '@/components/bulsa-screen';
import { BackButton, useUI } from '@/components/bulsa-form';
import { BulsaSymbol } from '@/components/bulsa-symbol';
import type { SymbolName } from '@/lib/category-icons';
import { useBulsaTheme } from '@/hooks/use-bulsa-theme';
import licenses from '@/constants/licenses.json';

const CHEVRON_UP: SymbolName = { ios: 'chevron.up', android: 'keyboard_arrow_up', web: 'keyboard_arrow_up' };
const CHEVRON_DOWN: SymbolName = { ios: 'chevron.down', android: 'keyboard_arrow_down', web: 'keyboard_arrow_down' };
const LICENSE_NAMES: Record<string, string> = {
  MIT: 'MIT License', ISC: 'ISC License', 'Apache-2.0': 'Apache License 2.0', 'OFL-1.1': 'SIL Open Font License 1.1',
};

// One tappable row that shows or hides the content under it.
function ExpandRow({ title, expanded, onPress }: { title: string; expanded: boolean; onPress: () => void }) {
  const ui = useUI();
  const { colors: C } = useBulsaTheme();
  return <Pressable accessibilityRole="button" accessibilityState={{ expanded }} accessibilityLabel={`${title}, ${expanded ? 'hide' : 'show'}`} onPress={withInteractionSound(onPress)}
    style={({ pressed }) => ({ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.75 : 1 })}>
    <Text style={[ui.body, { flex: 1, minWidth: 0, fontWeight: '600' }]}>{title}</Text>
    <BulsaSymbol name={expanded ? CHEVRON_UP : CHEVRON_DOWN} size={20} tintColor={C.muted} accessible={false} />
  </Pressable>;
}

// Drawing over 200 rows at once would freeze the tap that opens the list, so they arrive in groups,
// one group per frame. The first group already fills the screen.
const ROWS_PER_FRAME = 40;
function NativeLibraries() {
  const ui = useUI();
  const { colors: C } = useBulsaTheme();
  const [count, setCount] = useState(ROWS_PER_FRAME);
  useEffect(() => {
    if (count >= licenses.native.length) return;
    const frame = requestAnimationFrame(() => setCount(count + ROWS_PER_FRAME));
    return () => cancelAnimationFrame(frame);
  }, [count]);
  return licenses.native.slice(0, count).map(item => <View key={item.name} style={{ paddingVertical: 8, borderTopWidth: 1, borderColor: C.track }}>
    <Text style={[ui.caption, { color: C.text }]}>{item.name} <Text style={ui.caption}>{item.version}</Text></Text>
    <Text style={ui.caption}>{item.license}</Text>
  </View>);
}

// Credits and open-source notices. The package list comes from the real Android bundle
// (scripts/generate-licenses.cjs), so it names exactly what ships in the app.
export default function CreditsScreen() {
  const ui = useUI();
  const { colors: C } = useBulsaTheme();
  const [open, setOpen] = useState<string | null>(null);
  const card = [ui.card, { paddingHorizontal: 16, paddingVertical: 4, gap: 0 }];
  return <BulsaScreen header={<BackButton />}>
    <Text accessibilityRole="header" style={ui.title}>Credits and Licenses</Text>

    <View style={{ gap: 12 }}>
      <Text accessibilityRole="header" style={[ui.heading, { marginTop: 8 }]}>Made for Bulsa</Text>
      <Text style={ui.body}>Bulsa’s app icon, tab icons and sounds were made for this app. The sounds are generated from code in the project, with no recordings or sound libraries.</Text>
    </View>

    <View style={{ gap: 12 }}>
      <Text accessibilityRole="header" style={[ui.heading, { marginTop: 8 }]}>Open-Source Software</Text>
      <Text style={ui.caption}>The app’s code is built with these open-source packages. Each one keeps its own license, shown below.</Text>
      <View style={card}>
        {licenses.packages.map((item, index) => <View key={`${item.name}@${item.version}`} style={{ paddingVertical: 10, gap: 2, borderTopWidth: index ? 1 : 0, borderColor: C.track }}>
          <Text style={[ui.body, { fontWeight: '600' }]}>{item.name} <Text style={ui.caption}>{item.version}</Text></Text>
          <Text style={ui.caption}>{item.license}</Text>
          {item.copyright.map(line => <Text key={line} style={ui.caption}>{line}</Text>)}
        </View>)}
      </View>
    </View>

    <View style={{ gap: 12 }}>
      <Text accessibilityRole="header" style={[ui.heading, { marginTop: 8 }]}>Android Libraries</Text>
      <Text style={ui.caption}>The Android app also contains these {licenses.native.length} libraries, as listed by its release build, with the license each one publishes.</Text>
      <View style={card}>
        <ExpandRow title={open === 'native' ? 'Hide the list' : `Show all ${licenses.native.length} libraries`} expanded={open === 'native'} onPress={() => setOpen(open === 'native' ? null : 'native')} />
        {open === 'native' && <NativeLibraries />}
      </View>
    </View>

    <View style={{ gap: 12 }}>
      <Text accessibilityRole="header" style={[ui.heading, { marginTop: 8 }]}>License Texts</Text>
      <View style={card}>
        {Object.entries(licenses.texts).map(([id, text], index) => {
          const expanded = open === id;
          return <View key={id} style={{ borderTopWidth: index ? 1 : 0, borderColor: C.track }}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded }} accessibilityLabel={`${LICENSE_NAMES[id] ?? id}, ${expanded ? 'hide' : 'show'} text`}
              onPress={withInteractionSound(() => setOpen(expanded ? null : id), 'toggle')}
              style={({ pressed }) => ({ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.75 : 1 })}>
              <Text style={[ui.body, { flex: 1, minWidth: 0, fontWeight: '600' }]}>{LICENSE_NAMES[id] ?? id}</Text>
              <BulsaSymbol name={expanded ? CHEVRON_UP : CHEVRON_DOWN} size={20} tintColor={C.muted} accessible={false} />
            </Pressable>
            {expanded && <Text selectable style={[ui.caption, { paddingBottom: 12 }]}>{text}</Text>}
          </View>;
        })}
        {Object.entries(licenses.notices).map(([name, notice]) => {
          const expanded = open === name;
          return <View key={name} style={{ borderTopWidth: 1, borderColor: C.track }}>
            <ExpandRow title={`${name} license`} expanded={expanded} onPress={() => setOpen(expanded ? null : name)} />
            {expanded && <Text selectable style={[ui.caption, { paddingBottom: 12 }]}>{notice.text}{'\n\n'}Source: {notice.source}</Text>}
          </View>;
        })}
      </View>
    </View>
  </BulsaScreen>;
}
