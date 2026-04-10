import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { MainStackParamList } from '@navigation/types';
import { submitKyc } from '@api/kyc';
import { verifyIdentity } from '@api/seller';
import { getUserFacingApiMessage } from '@api/userFacingError';
import { useAuth } from '@store/AuthContext';
import { useToast } from '@store/ToastContext';
import { font, lh, track } from '@theme/typography';

const PRIMARY = '#15803d';
const CARD_GREY = '#f3f4f6';
const ANDROID_NAV_EXTRA = 36;

type Props = NativeStackScreenProps<MainStackParamList, 'KycSubmit'>;

export function KycSubmitScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { refreshUser, user, tokens } = useAuth();
  const { showToast } = useToast();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [businessName, setBusinessName] = useState('');
  const [idType, setIdType] = useState<'nin' | 'voters_card'>('nin');
  const [idNumber, setIdNumber] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountName, setAccountName] = useState('');
  const [businessType, setBusinessType] = useState<'individual' | 'registered_business'>('individual');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [identityState, setIdentityState] = useState<'idle' | 'verifying' | 'ok' | 'manual' | 'failed'>('idle');
  const [identityLabel, setIdentityLabel] = useState<string | null>(null);

  const bottomPad = insets.bottom + (Platform.OS === 'android' ? ANDROID_NAV_EXTRA : 12);
  const headerTop = Math.max(insets.top, 12);
  const canContinueStep1 =
    businessName.trim().length > 0 &&
    idNumber.trim().length > 0 &&
    (idType !== 'nin' || idNumber.replace(/\D/g, '').length === 11);
  const canContinueStep2 =
    bankName.trim().length > 0 && accountNumber.trim().length > 0 && accountName.trim().length > 0;
  const canContinue = step === 1 ? canContinueStep1 : step === 2 ? canContinueStep2 : true;
  const kycStatus = user?.kyc?.status;
  const verificationLocked = kycStatus === 'pending' || kycStatus === 'approved';

  const verifyIdentityStep = async (): Promise<boolean> => {
    const value = idNumber.trim();
    if (!value || !tokens?.accessToken) return false;
    if (idType === 'nin' && value.replace(/\D/g, '').length !== 11) {
      setIdentityState('failed');
      setIdentityLabel('NIN must be 11 digits.');
      return false;
    }
    setIdentityState('verifying');
    setIdentityLabel('Verifying identity...');
    try {
      const [firstName = '', ...rest] = (user?.fullName ?? '').trim().split(' ');
      const lastName = rest.join(' ');
      const verifyIdType = idType === 'voters_card' ? 'national_id' : idType;
      const res = await verifyIdentity(
        {
          idType: verifyIdType,
          idNumber: value,
          firstName,
          lastName,
        },
        tokens.accessToken,
      );
      if (res.verified) {
        setIdentityState('ok');
        setIdentityLabel(res.data?.fullName || 'Identity verified');
        return true;
      } else {
        // Allow step progression when verification must be completed by admin manually.
        setIdentityState('manual');
        setIdentityLabel(res.message || 'Identity will be reviewed manually by admin.');
        return true;
      }
    } catch (e) {
      const message = getUserFacingApiMessage(e, 'Identity verification failed');
      const normalized = message.toLowerCase();
      const looksLikeAuthCopy =
        normalized.includes('email') ||
        normalized.includes('password') ||
        normalized.includes('sign in') ||
        normalized.includes('login');
      setIdentityState('manual');
      setIdentityLabel(
        looksLikeAuthCopy
          ? 'Identity check is temporarily unavailable. Your submission will be reviewed manually by admin.'
          : message || 'Identity verification pending manual admin review.',
      );
      return true;
    }
  };

  const goNextStep = async () => {
    setError(null);
    if (step === 1) {
      if (!businessName.trim() || !idNumber.trim()) {
        setError('Business name and ID details are required.');
        return;
      }
      const verified = await verifyIdentityStep();
      if (!verified) return;
      setStep(2);
      return;
    }
    if (step === 2) {
      if (!bankName.trim() || !accountNumber.trim() || !accountName.trim()) {
        setError('Fill in all payout fields.');
        return;
      }
      setStep(3);
    }
  };

  const onSubmit = async () => {
    setError(null);
    if (!businessName.trim() || !idNumber.trim() || !bankName.trim() || !accountNumber.trim() || !accountName.trim()) {
      setError('Fill in all required fields.');
      return;
    }
    setPending(true);
    try {
      await submitKyc(
        {
        businessName: businessName.trim(),
        idType: idType.trim(),
        idNumber: idNumber.trim(),
        bankName: bankName.trim(),
        accountNumber: accountNumber.trim(),
        accountName: accountName.trim(),
        businessType,
        },
        tokens?.accessToken,
      );
      await refreshUser();
      showToast('KYC submitted successfully', 'success');
      navigation.goBack();
    } catch (e: unknown) {
      const message = getUserFacingApiMessage(e, 'Could not submit verification. Try again.');
      const normalized = message.toLowerCase();
      const looksLikeAuthCopy =
        normalized.includes('email') ||
        normalized.includes('password') ||
        normalized.includes('sign in') ||
        normalized.includes('login');
      setError(
        looksLikeAuthCopy
          ? 'We could not validate this submission right now. Please try again in a moment.'
          : message,
      );
    } finally {
      setPending(false);
    }
  };

  if (verificationLocked) {
    return (
      <View style={styles.root}>
        <StatusBar style="dark" />
        <View style={[styles.fixedHeader, { paddingTop: headerTop }]}>
          <Pressable style={styles.backRow} onPress={() => navigation.goBack()} hitSlop={12}>
            <Ionicons name="chevron-back" size={22} color={PRIMARY} />
            <Text style={styles.backText}>Back</Text>
          </Pressable>
        </View>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={[styles.scroll, { paddingBottom: bottomPad }]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.lockCard}>
              <Ionicons
                name={kycStatus === 'approved' ? 'checkmark-circle' : 'time-outline'}
                size={22}
                color={kycStatus === 'approved' ? '#15803d' : '#a16207'}
              />
              <Text style={styles.lockTitle}>
                {kycStatus === 'approved' ? 'Seller verification completed' : 'Verification under review'}
              </Text>
              <Text style={styles.lockSub}>
                {kycStatus === 'approved'
                  ? 'Your verification is already approved. You cannot submit it again.'
                  : 'Your documents are already submitted and currently under review. You cannot submit again right now.'}
              </Text>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <View style={[styles.fixedHeader, { paddingTop: headerTop }]}>
        <Pressable style={styles.backRow} onPress={() => navigation.goBack()} hitSlop={12}>
          <Ionicons name="chevron-back" size={22} color={PRIMARY} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>
      </View>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingBottom: bottomPad }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.card}>
            <View style={styles.titleRow}>
              <Ionicons name="shield-checkmark" size={20} color={PRIMARY} />
              <Text style={styles.headline}>Seller verification</Text>
            </View>
            <Text style={styles.subtitle}>Complete each step to unlock shop setup and product creation.</Text>
            <View style={styles.stepsRow}>
              <View style={[styles.stepPill, step >= 1 && styles.stepPillActive]}>
                <Text style={[styles.stepPillText, step >= 1 && styles.stepPillTextActive]}>1. Identity</Text>
              </View>
              <View style={[styles.stepPill, step >= 2 && styles.stepPillActive]}>
                <Text style={[styles.stepPillText, step >= 2 && styles.stepPillTextActive]}>2. Payout</Text>
              </View>
              <View style={[styles.stepPill, step >= 3 && styles.stepPillActive]}>
                <Text style={[styles.stepPillText, step >= 3 && styles.stepPillTextActive]}>3. Review</Text>
              </View>
            </View>

            {error ? <Text style={styles.errorBanner}>{error}</Text> : null}

            {step === 1 ? (
              <>
                <Text style={styles.label}>Business name</Text>
                <View style={styles.inputRow}>
                  <Ionicons name="business-outline" size={16} color="#166534" />
                  <TextInput style={styles.inputInline} value={businessName} onChangeText={setBusinessName} />
                </View>

                <Text style={styles.label}>Business type</Text>
                <View style={styles.choiceRow}>
                  <Pressable
                    style={[styles.choicePill, businessType === 'individual' && styles.choicePillActive]}
                    onPress={() => setBusinessType('individual')}
                  >
                    <Text style={[styles.choiceText, businessType === 'individual' && styles.choiceTextActive]}>Individual</Text>
                  </Pressable>
                  <Pressable
                    style={[styles.choicePill, businessType === 'registered_business' && styles.choicePillActive]}
                    onPress={() => setBusinessType('registered_business')}
                  >
                    <Text style={[styles.choiceText, businessType === 'registered_business' && styles.choiceTextActive]}>
                      Registered business
                    </Text>
                  </Pressable>
                </View>

                <Text style={styles.label}>ID type</Text>
                <View style={styles.choiceRow}>
                  <Pressable style={[styles.choicePill, idType === 'nin' && styles.choicePillActive]} onPress={() => setIdType('nin')}>
                    <Text style={[styles.choiceText, idType === 'nin' && styles.choiceTextActive]}>NIN</Text>
                  </Pressable>
                  <Pressable
                    style={[styles.choicePill, idType === 'voters_card' && styles.choicePillActive]}
                    onPress={() => setIdType('voters_card')}
                  >
                    <Text style={[styles.choiceText, idType === 'voters_card' && styles.choiceTextActive]}>Voter&apos;s card</Text>
                  </Pressable>
                </View>

                <Text style={styles.label}>ID number</Text>
                <View style={styles.inputRow}>
                  <Ionicons name="card-outline" size={16} color="#166534" />
                  <TextInput style={styles.inputInline} value={idNumber} onChangeText={setIdNumber} />
                </View>
                {identityLabel ? (
                  <Text
                    style={[
                      styles.verifyText,
                      identityState === 'ok'
                        ? styles.verifyOk
                        : identityState === 'manual'
                          ? styles.verifyManual
                          : identityState === 'failed'
                            ? styles.verifyBad
                            : null,
                    ]}
                  >
                    {identityLabel}
                  </Text>
                ) : null}
              </>
            ) : null}

            {step === 2 ? (
              <>
                <Text style={styles.label}>Bank name</Text>
                <View style={styles.inputRow}>
                  <Ionicons name="cash-outline" size={16} color="#166534" />
                  <TextInput style={styles.inputInline} value={bankName} onChangeText={setBankName} />
                </View>

                <Text style={styles.label}>Account number</Text>
                <View style={styles.inputRow}>
                  <Ionicons name="wallet-outline" size={16} color="#166534" />
                  <TextInput
                    style={styles.inputInline}
                    keyboardType="number-pad"
                    value={accountNumber}
                    onChangeText={setAccountNumber}
                  />
                </View>

                <Text style={styles.label}>Account name (as on bank)</Text>
                <View style={styles.inputRow}>
                  <Ionicons name="person-circle-outline" size={16} color="#166534" />
                  <TextInput style={styles.inputInline} value={accountName} onChangeText={setAccountName} />
                </View>
              </>
            ) : null}

            {step === 3 ? (
              <View style={styles.reviewBox}>
                <Text style={styles.reviewLine}>Business: {businessName || '-'}</Text>
                <Text style={styles.reviewLine}>Business type: {businessType.replace('_', ' ')}</Text>
                <Text style={styles.reviewLine}>ID type: {idType === 'nin' ? 'NIN' : "Voter's card"}</Text>
                <Text style={styles.reviewLine}>ID number: {idNumber || '-'}</Text>
                <Text style={styles.reviewLine}>Bank: {bankName || '-'}</Text>
                <Text style={styles.reviewLine}>Account no: {accountNumber || '-'}</Text>
                <Text style={styles.reviewLine}>Account name: {accountName || '-'}</Text>
              </View>
            ) : null}

            <View style={styles.actionsRow}>
              {step > 1 ? (
                <Pressable style={[styles.secondaryBtn, pending && styles.ctaDisabled]} onPress={() => setStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3) : s))} disabled={pending}>
                  <Text style={styles.secondaryText}>Back</Text>
                </Pressable>
              ) : null}
              {step < 3 ? (
                <Pressable
                  style={({ pressed }) => [
                    styles.cta,
                    styles.ctaFlexible,
                    pressed && styles.pressed,
                    (!canContinue || pending) && styles.ctaDisabled,
                  ]}
                  onPress={() => void goNextStep()}
                  disabled={!canContinue || pending}
                >
                  <Text style={styles.ctaText}>Continue</Text>
                </Pressable>
              ) : (
                <Pressable
                  style={({ pressed }) => [styles.cta, styles.ctaWide, pressed && styles.pressed, pending && styles.ctaDisabled]}
                  onPress={onSubmit}
                  disabled={pending}
                >
                  <Text style={styles.ctaText}>{pending ? 'Submitting…' : 'Submit for review'}</Text>
                </Pressable>
              )}
            </View>
            {step < 3 && !canContinue ? (
              <View style={styles.disabledHintRow}>
                <Ionicons name="lock-closed-outline" size={14} color="#6b7280" />
                <Text style={styles.disabledHintText}>Complete required fields to continue.</Text>
              </View>
            ) : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#ffffff' },
  flex: { flex: 1 },
  scroll: { paddingHorizontal: 20, paddingTop: 76 },
  fixedHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 20,
    backgroundColor: '#ffffff',
    paddingHorizontal: 20,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#e5e7eb',
  },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' },
  backText: { fontFamily: font.emphasis, fontSize: 16, letterSpacing: track.ui, color: PRIMARY },
  card: {
    backgroundColor: CARD_GREY,
    borderRadius: 24,
    paddingHorizontal: 22,
    paddingVertical: 28,
    marginTop: 10,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  headline: {
    fontFamily: font.display,
    fontSize: 24,
    lineHeight: lh(24, 1.25),
    letterSpacing: track.display,
    color: '#111827',
    marginBottom: 0,
  },
  subtitle: {
    fontFamily: font.body,
    fontSize: 14,
    lineHeight: lh(14),
    letterSpacing: track.body,
    color: '#4b5563',
    marginBottom: 16,
  },
  errorBanner: { fontFamily: font.body, color: '#b91c1c', marginBottom: 12 },
  label: {
    fontFamily: font.emphasis,
    fontSize: 14,
    letterSpacing: track.label,
    color: PRIMARY,
    marginBottom: 8,
  },
  input: {
    fontFamily: font.body,
    fontSize: 16,
    color: '#111827',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: '#ffffff',
    marginBottom: 14,
    borderWidth: 1,
    borderColor: 'rgba(21,128,61,0.25)',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 14,
    backgroundColor: '#ffffff',
    marginBottom: 14,
    borderWidth: 1,
    borderColor: 'rgba(21,128,61,0.25)',
    paddingHorizontal: 12,
  },
  inputInline: {
    flex: 1,
    fontFamily: font.body,
    fontSize: 16,
    color: '#111827',
    paddingVertical: 12,
  },
  cta: {
    backgroundColor: '#111827',
    borderRadius: 999,
    paddingVertical: 18,
    paddingHorizontal: 28,
    alignItems: 'center',
    marginTop: 8,
    minHeight: 56,
    justifyContent: 'center',
  },
  ctaDisabled: { opacity: 0.55 },
  ctaText: { fontFamily: font.emphasis, letterSpacing: track.ui, color: '#ffffff', fontSize: 17 },
  pressed: { opacity: 0.92 },
  stepsRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 14,
    flexWrap: 'wrap',
  },
  stepPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#d1d5db',
    backgroundColor: '#ffffff',
  },
  stepPillActive: {
    borderColor: '#86efac',
    backgroundColor: '#dcfce7',
  },
  stepPillText: {
    fontFamily: font.body,
    fontSize: 11,
    color: '#4b5563',
  },
  stepPillTextActive: {
    fontFamily: font.emphasis,
    color: '#14532d',
  },
  choiceRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
    flexWrap: 'wrap',
  },
  choicePill: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    backgroundColor: '#ffffff',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  choicePillActive: {
    borderColor: '#86efac',
    backgroundColor: '#dcfce7',
  },
  choiceText: {
    fontFamily: font.body,
    fontSize: 12,
    color: '#374151',
  },
  choiceTextActive: {
    fontFamily: font.emphasis,
    color: '#14532d',
  },
  reviewBox: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#d1d5db',
    backgroundColor: '#ffffff',
    padding: 12,
    gap: 6,
    marginBottom: 12,
  },
  reviewLine: {
    fontFamily: font.body,
    fontSize: 12,
    color: '#374151',
  },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 8,
    alignItems: 'center',
    width: '100%',
  },
  secondaryBtn: {
    minWidth: 100,
    minHeight: 46,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#d1d5db',
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    flexGrow: 1,
    flexShrink: 1,
  },
  ctaFlexible: {
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 130,
  },
  ctaWide: {
    width: '100%',
  },
  secondaryText: {
    fontFamily: font.emphasis,
    fontSize: 14,
    color: '#374151',
  },
  verifyText: {
    marginTop: -8,
    marginBottom: 10,
    fontFamily: font.body,
    fontSize: 12,
    color: '#6b7280',
  },
  verifyOk: { color: '#15803d' },
  verifyManual: { color: '#a16207' },
  verifyBad: { color: '#b91c1c' },
  disabledHintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
  },
  disabledHintText: {
    fontFamily: font.body,
    fontSize: 12,
    color: '#6b7280',
  },
  lockCard: {
    marginTop: 10,
    backgroundColor: CARD_GREY,
    borderRadius: 24,
    paddingHorizontal: 22,
    paddingVertical: 24,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    gap: 8,
  },
  lockTitle: {
    fontFamily: font.emphasis,
    fontSize: 18,
    color: '#111827',
    letterSpacing: track.ui,
  },
  lockSub: {
    fontFamily: font.body,
    fontSize: 13,
    lineHeight: lh(13, 1.4),
    color: '#4b5563',
    letterSpacing: track.body,
  },
});
