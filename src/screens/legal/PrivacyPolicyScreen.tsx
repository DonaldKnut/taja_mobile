import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '@navigation/types';
import { font, lh, track } from '@theme/typography';
import { DigitText } from '@components/DigitText';

type Props = NativeStackScreenProps<AuthStackParamList, 'PrivacyPolicy'>;

const P = ({ children }: { children: React.ReactNode }) => (
  <Text style={styles.p}>{children}</Text>
);

export function PrivacyPolicyScreen({}: Props) {
  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={styles.h1}>Privacy Policy</Text>
        <DigitText style={styles.meta}>Last updated: April 2, 2026</DigitText>

        <Text style={styles.h2}>1. Who we are</Text>
        <P>
          Taja (“we”, “us”) operates the Taja mobile app and related services. This policy explains how we
          collect, use, and protect your personal information when you use Taja.
        </P>

        <Text style={styles.h2}>2. Information we collect</Text>
        <P>
          We may collect account details (such as name, email, and phone), order and payment-related data
          processed by our partners, device and log information, and content you submit (e.g. messages to
          sellers).
        </P>

        <Text style={styles.h2}>3. How we use information</Text>
        <P>
          We use this information to provide and improve the marketplace, process orders, communicate with you,
          secure our services, and comply with legal obligations.
        </P>

        <Text style={styles.h2}>4. Sharing</Text>
        <P>
          We may share information with sellers you transact with, payment and logistics providers as needed
          to fulfil orders, and service providers who assist our operations. We do not sell your personal data.
        </P>

        <Text style={styles.h2}>5. Security & retention</Text>
        <P>
          We implement appropriate technical and organisational measures. We retain data only as long as
          needed for the purposes above or as required by law.
        </P>

        <Text style={styles.h2}>6. Your rights</Text>
        <P>
          Depending on your region, you may have rights to access, correct, delete, or export your data, or to
          object to certain processing. Contact us using the details in the app or on our website.
        </P>

        <Text style={styles.h2}>7. Changes</Text>
        <P>
          We may update this policy from time to time. We will post the revised version in the app and adjust
          the “Last updated” date above.
        </P>

        <View style={styles.spacer} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  scroll: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 32,
  },
  h1: {
    fontFamily: font.display,
    fontSize: 24,
    lineHeight: lh(24, 1.25),
    letterSpacing: track.title,
    color: '#111827',
    marginBottom: 8,
  },
  meta: {
    fontFamily: font.body,
    fontSize: 13,
    lineHeight: lh(13),
    letterSpacing: track.body,
    color: '#6b7280',
    marginBottom: 24,
  },
  h2: {
    fontFamily: font.emphasis,
    fontSize: 16,
    letterSpacing: track.label,
    color: '#15803d',
    marginTop: 16,
    marginBottom: 8,
  },
  p: {
    fontFamily: font.body,
    fontSize: 15,
    lineHeight: lh(15),
    letterSpacing: track.body,
    color: '#374151',
    marginBottom: 8,
  },
  spacer: {
    height: 24,
  },
});
