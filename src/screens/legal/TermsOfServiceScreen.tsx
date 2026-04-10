import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '@navigation/types';
import { font, lh, track } from '@theme/typography';
import { DigitText } from '@components/DigitText';

type Props = NativeStackScreenProps<AuthStackParamList, 'TermsOfService'>;

const P = ({ children }: { children: React.ReactNode }) => (
  <Text style={styles.p}>{children}</Text>
);

export function TermsOfServiceScreen({}: Props) {
  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={styles.h1}>Terms of Service</Text>
        <DigitText style={styles.meta}>Last updated: April 2, 2026</DigitText>

        <Text style={styles.h2}>1. Agreement</Text>
        <P>
          By using Taja, you agree to these Terms and our Privacy Policy. If you do not agree, do not use the
          service.
        </P>

        <Text style={styles.h2}>2. The marketplace</Text>
        <P>
          Taja provides a platform connecting buyers and sellers. We are not the seller of items listed by
          third parties unless stated otherwise. Orders are between you and the relevant seller, subject to
          their policies and applicable law.
        </P>

        <Text style={styles.h2}>3. Accounts</Text>
        <P>
          You must provide accurate information and keep your credentials secure. You are responsible for
          activity under your account.
        </P>

        <Text style={styles.h2}>4. Prohibited use</Text>
        <P>
          You may not use Taja for unlawful activity, fraud, harassment, infringement, or to circumvent
          safety or payment rules. We may suspend or terminate accounts that violate these Terms.
        </P>

        <Text style={styles.h2}>5. Payments & fees</Text>
        <P>
          Payments may be processed by third parties. Fees, taxes, and settlement timing depend on the payment
          method and seller terms shown at checkout.
        </P>

        <Text style={styles.h2}>6. Disclaimers</Text>
        <P>
          The service is provided “as available”. To the fullest extent permitted by law, we disclaim
          warranties not expressly stated here and limit liability for indirect or consequential damages as
          allowed by law.
        </P>

        <Text style={styles.h2}>7. Changes</Text>
        <P>
          We may update these Terms. Continued use after changes constitutes acceptance of the revised Terms.
        </P>

        <Text style={styles.h2}>8. Contact</Text>
        <P>For questions, contact us through the support options provided in the app or on tajaapp.shop.</P>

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
