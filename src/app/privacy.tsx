import { Text, View } from 'react-native';
import { useUI } from '@/components/bulsa-form';
import { BulsaScreen } from '@/components/bulsa-screen';
import { ScreenTop } from '@/components/screen-top';
import { PRIVACY_CONTACT, PRIVACY_DATE, PRIVACY_SECTIONS } from '@/constants/privacy';

// The full text ships with the app, so it opens offline.
export default function PrivacyScreen() {
  const ui = useUI();
  return <BulsaScreen header={<ScreenTop title="Privacy Policy" />}>
    <Text style={ui.caption}>Bulsa · {PRIVACY_DATE}</Text>
    {PRIVACY_SECTIONS.map(section => <View key={section.title} style={[ui.card, { gap: 10 }]}>
      <Text accessibilityRole="header" style={ui.heading}>{section.title}</Text>
      <Text style={ui.body}>{section.text}</Text>
    </View>)}
    <View style={[ui.card, { gap: 10 }]}>
      <Text accessibilityRole="header" style={ui.heading}>Contact</Text>
      <Text style={ui.body}>Bulsa is made by marvinmanasan. Ask a privacy question here. Do not include financial details, because this page is public:</Text>
      <Text selectable style={ui.body}>{PRIVACY_CONTACT}</Text>
    </View>
  </BulsaScreen>;
}
