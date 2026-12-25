import { useThemeStyles } from '../../theme/ThemeContext';
import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '../../theme/colors';
import { AuthService, PendingSignupData } from '../../services/auth';
import AvfitLogo from '../../components/common/AvfitLogo';
import DateOfBirthPicker from '../../components/common/DateOfBirthPicker';
import Msg91CaptchaMount from '../../components/common/Msg91CaptchaMount';
import {
  User,
  Smartphone,
  ArrowRight,
  ShieldCheck,
  Check,
  ChevronLeft,
  AlertCircle,
  Camera,
} from 'lucide-react-native';

const COUNTRY_CODES = [
  { code: '+1', name: 'US / CA', flag: '🇺🇸' },
  { code: '+91', name: 'India', flag: '🇮🇳' },
  { code: '+44', name: 'UK', flag: '🇬🇧' },
  { code: '+61', name: 'Australia', flag: '🇦🇺' },
  { code: '+49', name: 'Germany', flag: '🇩🇪' },
  { code: '+971', name: 'UAE', flag: '🇦🇪' },
];

const AVATAR_OPTIONS = ['🏃‍♂️', '🏃‍♀️', '🧘‍♂️', '🏋️‍♀️', '🚴‍♂️', '🧗'];

interface SignupScreenProps {
  navigation: any;
}

export default function SignupScreen({ navigation }: SignupScreenProps) {
  const styles = useThemeStyles(createStyles);
  const insets = useSafeAreaInsets();
  // Profile Input States
  const [fullName, setFullName] = useState('');
  const [selectedCountry, setSelectedCountry] = useState(COUNTRY_CODES[1]); // Default India +91 or +1
  const [phoneNumber, setPhoneNumber] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [selectedAvatar, setSelectedAvatar] = useState(AVATAR_OPTIONS[0]);
  const [agreedToTerms, setAgreedToTerms] = useState(true);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showCountryPicker, setShowCountryPicker] = useState(false);

  const handleSignup = async () => {
    setErrorMessage(null);

    // Form Validations
    if (!fullName.trim()) {
      setErrorMessage('Please enter your full name.');
      return;
    }

    const cleanPhone = phoneNumber.replace(/[^0-9]/g, '');
    if (!cleanPhone || cleanPhone.length < 8) {
      setErrorMessage('Please enter a valid mobile phone number (8-10 digits).');
      return;
    }

    const birthDate = new Date(`${dateOfBirth}T00:00:00Z`);
    const age = new Date().getFullYear() - birthDate.getFullYear() - (
      new Date().getMonth() < birthDate.getMonth() ||
      (new Date().getMonth() === birthDate.getMonth() && new Date().getDate() < birthDate.getDate()) ? 1 : 0
    );
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth) || Number.isNaN(birthDate.getTime()) || birthDate.toISOString().slice(0, 10) !== dateOfBirth || age < 13 || age > 100) {
      setErrorMessage('Enter a valid birth date. You must be between 13 and 100 years old.');
      return;
    }

    if (!agreedToTerms) {
      setErrorMessage('Please agree to the Terms of Service & Privacy Policy.');
      return;
    }

    const fullPhone = `${selectedCountry.code}${cleanPhone}`;
    setIsLoading(true);

    try {
      // 1. Send SMS OTP verification code
      const response = await AuthService.sendPhoneOtp(
        {
          phone: fullPhone,
          countryCode: selectedCountry.code,
        },
        'signup'
      );

      if (response.success) {
        const pendingData: PendingSignupData = {
          fullName: fullName.trim(),
          phone: fullPhone,
          countryCode: selectedCountry.code,
          dateOfBirth,
          gender: 'prefer_not_to_say',
          avatarUrl: selectedAvatar,
          country: selectedCountry.name,
        };

        // 2. Navigate to OTP Verification with pending profile details
        navigation.navigate('OtpVerification', {
          phone: fullPhone,
          countryCode: selectedCountry.code,
          authMode: 'signup',
          pendingProfile: pendingData,
        });
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Unable to register. Please check your network and try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: Math.max(insets.top, 16), paddingBottom: 40 + insets.bottom },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Navigation Bar */}
        <View style={styles.topNav}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <ChevronLeft size={22} color={Colors.textPrimary} />
          </TouchableOpacity>
          <AvfitLogo size={34} showWordmark={true} />
          <View style={{ width: 34 }} />
        </View>

        {/* Card Form */}
        <View style={styles.card}>
          <View style={styles.signupProgress}>
            <View style={[styles.signupProgressSegment, styles.signupProgressActive]} />
            <View style={styles.signupProgressSegment} />
          </View>
          <View style={styles.signupStepLabels}><Text style={styles.signupStepActive}>PROFILE</Text><Text style={styles.signupStepMuted}>PHONE VERIFICATION</Text></View>
          <Text style={styles.signupEyebrow}>AVFIT · YOUR JOURNEY STARTS HERE</Text>
          <Text style={styles.title}>Create your account</Text>
          <Text style={styles.subtitle}>A few details now. Verify your phone in the next step.</Text>

          {errorMessage && (
            <View style={styles.errorBanner}>
              <AlertCircle size={16} color={Colors.danger} />
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          )}

          {/* Avatar Selector */}
          <View style={styles.avatarPickerSection}>
            <Text style={styles.inputLabel}>Choose Your Athlete Avatar</Text>
            <View style={styles.avatarRow}>
              {AVATAR_OPTIONS.map((item) => (
                <TouchableOpacity
                  key={item}
                  style={[
                    styles.avatarBadge,
                    selectedAvatar === item && styles.avatarBadgeActive,
                  ]}
                  onPress={() => setSelectedAvatar(item)}
                  activeOpacity={0.8}
                >
                  <Text style={{ fontSize: 24 }}>{item}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Full Name Input */}
          <Text style={styles.inputLabel}>Full Name</Text>
          <View style={styles.inputContainer}>
            <User size={18} color={Colors.textSecondary} style={styles.inputIcon} />
            <TextInput
              style={styles.textInput}
              placeholder="e.g. Vijay Kumar"
              placeholderTextColor="#9EA6A0"
              value={fullName}
              onChangeText={(val) => {
                setFullName(val);
                if (errorMessage) setErrorMessage(null);
              }}
              autoCapitalize="words"
            />
          </View>

          {/* Mobile Phone Number Input */}
          <Text style={styles.inputLabel}>Mobile Phone Number (For SMS Verification)</Text>
          <View style={styles.phoneInputRow}>
            {/* Country Selector Trigger */}
            <TouchableOpacity
              style={styles.countryPickerButton}
              onPress={() => setShowCountryPicker(!showCountryPicker)}
              activeOpacity={0.7}
            >
              <Text style={styles.countryFlag}>{selectedCountry.flag}</Text>
              <Text style={styles.countryCodeText}>{selectedCountry.code}</Text>
            </TouchableOpacity>

            <TextInput
              style={styles.phoneTextInput}
              placeholder="e.g. 98765 43210"
              placeholderTextColor="#9EA6A0"
              keyboardType="phone-pad"
              value={phoneNumber}
              onChangeText={(val) => {
                setPhoneNumber(val);
                if (errorMessage) setErrorMessage(null);
              }}
            />
          </View>

          {/* Country Picker Dropdown */}
          {showCountryPicker && (
            <View style={styles.countryDropdown}>
              {COUNTRY_CODES.map((item) => (
                <TouchableOpacity
                  key={item.code}
                  style={[
                    styles.countryItem,
                    selectedCountry.code === item.code && styles.countryItemActive,
                  ]}
                  onPress={() => {
                    setSelectedCountry(item);
                    setShowCountryPicker(false);
                  }}
                >
                  <Text style={styles.countryItemFlag}>{item.flag}</Text>
                  <Text style={styles.countryItemName}>{item.name}</Text>
                  <Text style={styles.countryItemCode}>{item.code}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          <Msg91CaptchaMount />

          {/* Date of Birth */}
          <View style={styles.dateOfBirthField}>
            <Text style={styles.inputLabel}>Birth Date</Text>
            <DateOfBirthPicker value={dateOfBirth} onChange={setDateOfBirth} />
          </View>

          {/* Terms & Consent Checkbox */}
          <TouchableOpacity
            style={styles.termsRow}
            onPress={() => setAgreedToTerms(!agreedToTerms)}
            activeOpacity={0.8}
          >
            <View style={[styles.checkbox, agreedToTerms && styles.checkboxActive]}>
              {agreedToTerms && <Check size={14} color="#FFFFFF" />}
            </View>
            <Text style={styles.termsText}>
              I agree to the <Text style={{ fontWeight: '700' }}>Terms of Service</Text>, <Text style={{ fontWeight: '700' }}>Privacy Policy</Text>, and consent to SMS OTP delivery.
            </Text>
          </TouchableOpacity>

          {/* Submit Action */}
          <TouchableOpacity
            style={[styles.submitButton, isLoading && styles.submitButtonDisabled]}
            onPress={handleSignup}
            disabled={isLoading}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Verify phone and continue"
          >
            {isLoading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Text style={styles.submitButtonText}>Verify Phone & Continue</Text>
                <ArrowRight size={18} color="#FFFFFF" />
              </>
            )}
          </TouchableOpacity>

          {/* Link to Login */}
          <View style={styles.loginLinkRow}>
            <Text style={styles.loginLinkText}>Already have an AVFIT account?</Text>
            <TouchableOpacity onPress={() => navigation.navigate('Login')} activeOpacity={0.7}>
              <Text style={styles.loginLinkAction}>Log In</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const createStyles = () => ({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    padding: 20,
    paddingTop: Platform.OS === 'ios' ? 44 : 24,
    paddingBottom: 40,
  },
  topNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#0D1824',
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    backgroundColor: '#0D1824',
    borderRadius: 26,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3,
  },
  title: {
    fontSize: 25,
    fontWeight: '900',
    color: Colors.textPrimary,
    marginBottom: 6,
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 18,
    color: Colors.textSecondary,
    marginBottom: 20,
  },
  signupProgress: { flexDirection: 'row', gap: 7, marginBottom: 8 },
  signupProgressSegment: { flex: 1, height: 4, borderRadius: 3, backgroundColor: Colors.borderSubtle },
  signupProgressActive: { backgroundColor: Colors.primary },
  signupStepLabels: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 19 },
  signupStepActive: { color: Colors.primary, fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  signupStepMuted: { color: Colors.textMuted, fontSize: 9, fontWeight: '800', letterSpacing: 0.8 },
  signupEyebrow: { color: Colors.primary, fontSize: 9, fontWeight: '900', letterSpacing: 1.1, marginBottom: 6 },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#3B1C28',
    padding: 10,
    borderRadius: 12,
    marginBottom: 16,
  },
  errorText: {
    fontSize: 12,
    color: Colors.danger,
    fontWeight: '600',
    flex: 1,
  },
  avatarPickerSection: {
    marginBottom: 16,
  },
  avatarRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
    marginTop: 4,
  },
  avatarBadge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.surfaceWarm,
    borderWidth: 1.5,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarBadgeActive: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primarySoft,
    transform: [{ scale: 1.08 }],
  },
  inputLabel: {
    fontSize: 11.5,
    fontWeight: '800',
    color: Colors.textPrimary,
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: 14,
    backgroundColor: '#0B1621',
    paddingHorizontal: 12,
    marginBottom: 14,
  },
  inputIcon: {
    marginRight: 8,
  },
  textInput: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  phoneInputRow: {
    flexDirection: 'row',
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#0B1621',
    marginBottom: 14,
  },
  countryPickerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: Colors.surfaceWarm,
    borderRightWidth: 1,
    borderRightColor: Colors.border,
  },
  countryFlag: {
    fontSize: 16,
  },
  countryCodeText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  phoneTextInput: {
    flex: 1,
    paddingHorizontal: 12,
    fontSize: 15,
    color: Colors.textPrimary,
    fontWeight: '600',
  },
  countryDropdown: {
    backgroundColor: '#0D1824',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 14,
    overflow: 'hidden',
  },
  countryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderSubtle,
  },
  countryItemActive: {
    backgroundColor: Colors.primarySoft,
  },
  countryItemFlag: {
    fontSize: 16,
    marginRight: 8,
  },
  countryItemName: {
    flex: 1,
    fontSize: 13,
    color: Colors.textPrimary,
    fontWeight: '600',
  },
  countryItemCode: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.primary,
  },
  dateOfBirthField: { marginBottom: 14 },
  termsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 20,
    marginTop: 4,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: '#0B1621',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 2,
  },
  checkboxActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  termsText: {
    flex: 1,
    fontSize: 11.5,
    lineHeight: 16,
    color: Colors.textSecondary,
  },
  submitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.primary,
    paddingVertical: 16,
    borderRadius: 16,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  submitButtonDisabled: {
    opacity: 0.7,
  },
  submitButtonText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  loginLinkRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginTop: 18,
  },
  loginLinkText: {
    fontSize: 13,
    color: Colors.textSecondary,
  },
  loginLinkAction: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.primary,
  },
});
