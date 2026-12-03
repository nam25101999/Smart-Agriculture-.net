import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../auth/AuthContext';
import { Button, ErrorText, LangSwitch, T } from '../components/ui';
import { useI18n } from '../i18n';
import { useTheme } from '../theme';
import { requestPasswordOtp, resetPasswordWithOtp } from '../api/client';
import GoogleSignInButton from '../components/GoogleSignInButton';

export default function LoginScreen() {
  const theme = useTheme();
  const { t } = useI18n();
  const { login, loginWithGoogle, register, server: savedServer } = useAuth();
  const [mode, setMode] = useState<'login' | 'register' | 'forgot' | 'reset'>('login');
  const [server, setServer] = useState(savedServer || 'http://192.168.1.10:5153');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  async function signInWithGoogle(idToken: string) {
    setBusy(true);
    setError(null);
    try {
      await loginWithGoogle(server, idToken);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      if (mode === 'login') {
        await login(server, email.trim(), password);
      } else if (mode === 'register') {
        await register(server, fullName.trim(), email.trim(), password, phone.trim() || undefined);
      } else if (mode === 'forgot') {
        await requestPasswordOtp(server, email.trim());
        setStatus(t('auth.otpSent'));
        setMode('reset');
      } else {
        if (!/^\d{6}$/.test(otp)) throw new Error(t('auth.otpCode'));
        if (newPassword !== confirmPassword) throw new Error(t('auth.confirmPassword'));
        await resetPasswordWithOtp(server, email.trim(), otp, newPassword);
        setStatus(t('auth.passwordChanged'));
        setMode('login');
        setPassword('');
        setOtp('');
        setNewPassword('');
        setConfirmPassword('');
      }
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  const input = [styles.input, { borderColor: theme.line, color: theme.text, backgroundColor: theme.card }];
  const invalid = busy || !email.trim() ||
    ((mode === 'login' || mode === 'register') && !password) ||
    (mode === 'register' && !fullName.trim()) ||
    (mode === 'reset' && (!/^\d{6}$/.test(otp) || !newPassword || !confirmPassword));
  const submitTitle = mode === 'login' ? t('auth.login') : mode === 'register' ? t('auth.register') : mode === 'forgot' ? t('auth.sendOtp') : t('auth.resetPassword');

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.primarySoft }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled">
          <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.line }]}>
            <View style={{ alignItems: 'flex-end' }}><LangSwitch /></View>
            <View style={{ alignItems: 'center', gap: 4, marginBottom: 8 }}>
              <T style={{ fontSize: 40 }}>🌱</T>
              <T style={{ fontSize: 24, fontWeight: '700' }}>Smart Farm</T>
              <T muted small>{t('common.tagline')}</T>
            </View>

            <T small bold>{t('auth.serverUrl')}</T>
            <TextInput style={input} value={server} onChangeText={setServer} autoCapitalize="none" autoCorrect={false}
              keyboardType="url" placeholder="https://nongtrai.vn" placeholderTextColor={theme.muted} />

            {mode === 'login' && <GoogleSignInButton onCredential={signInWithGoogle} onError={setError} disabled={busy} />}

            {mode === 'register' && (
              <>
                <T small bold>{t('auth.fullName')}</T>
                <TextInput style={input} value={fullName} onChangeText={setFullName} autoComplete="name" />
                <T small bold>{t('auth.phone')}</T>
                <TextInput style={input} value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" />
              </>
            )}

            <T small bold>{t('auth.email')}</T>
            <TextInput style={input} value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false}
              keyboardType="email-address" textContentType="username" autoComplete="email" />

            {(mode === 'login' || mode === 'register') && <>
              <T small bold>{t('auth.password')}</T>
              <TextInput style={input} value={password} onChangeText={setPassword} secureTextEntry
                textContentType="password" autoComplete="password" onSubmitEditing={submit} />
            </>}

            {mode === 'reset' && <>
              <T small bold>{t('auth.otpCode')}</T>
              <TextInput style={input} value={otp} onChangeText={(value) => setOtp(value.replace(/\D/g, '').slice(0, 6))}
                keyboardType="number-pad" maxLength={6} autoComplete="one-time-code" />
              <T small bold>{t('auth.newPassword')}</T>
              <TextInput style={input} value={newPassword} onChangeText={setNewPassword} secureTextEntry autoComplete="new-password" />
              <T small bold>{t('auth.confirmPassword')}</T>
              <TextInput style={input} value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry autoComplete="new-password" />
            </>}

            {mode === 'register' && <T muted small>{t('auth.registerHint')}</T>}
            {!!status && <T small style={{ color: theme.primary }}>{status}</T>}
            {error != null && <ErrorText error={error} />}

            <Button
              title={busy ? (mode === 'login' ? t('auth.loggingIn') : mode === 'register' ? t('auth.registering') : submitTitle) : submitTitle}
              variant="primary"
              onPress={submit}
              disabled={invalid}
            />
            <Button
              variant="ghost"
              title={mode === 'login' ? t('auth.forgotPassword') : mode === 'register' ? t('auth.hasAccount') : t('auth.backToLogin')}
              onPress={() => { setError(null); setStatus(''); setMode(mode === 'login' ? 'forgot' : 'login'); }}
            />
            {(mode === 'login' || mode === 'register') && <Button
              variant="ghost"
              title={mode === 'login' ? t('auth.noAccount') : t('auth.hasAccount')}
              onPress={() => { setError(null); setStatus(''); setMode(mode === 'login' ? 'register' : 'login'); }}
            />}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  wrap: { flexGrow: 1, justifyContent: 'center', padding: 20 },
  card: { borderRadius: 18, padding: 22, gap: 8, borderWidth: StyleSheet.hairlineWidth },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 11, fontSize: 16, marginBottom: 4 },
});
