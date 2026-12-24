import { Text, View } from 'react-native';
import { BackButton, useUI } from '@/components/bulsa-form';
import { BulsaScreen } from '@/components/bulsa-screen';
import { PRIVACY_CONTACT, PRIVACY_DATE, PRIVACY_SECTIONS } from '@/constants/privacy';

// Google Play needs the policy inside the app too. The full text ships with it, so it opens offline.
export default function PrivacyScreen() {
  const ui = useUI();
  return <BulsaScreen header={<BackButton />}>
    <View style={{ gap: 4 }}>
      <Text accessibilityRole="header" style={ui.title}>Privacy Policy</Text>
      <Text style={ui.caption}>Bulsa · {PRIVACY_DATE}</Text>
    </View>
    {PRIVACY_SECTIONS.map(section => <View key={section.title} style={{ gap: 6 }}>
      <Text accessibilityRole="header" style={ui.heading}>{section.title}</Text>
      <Text style={ui.body}>{section.text}</Text>
    </View>)}
    <View style={{ gap: 6 }}>
      <Text accessibilityRole="header" style={ui.heading}>Contact</Text>
      <Text style={ui.body}>Bulsa is made by marvinmanasan. Ask a privacy question here. Do not include financial details, because this page is public:</Text>
      <Text selectable style={ui.body}>{PRIVACY_CONTACT}</Text>
    </View>
  </BulsaScreen>;
}
