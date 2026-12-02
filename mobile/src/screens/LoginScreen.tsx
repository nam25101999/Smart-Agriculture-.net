import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../auth/AuthContext';
import { Button, ErrorText, LangSwitch, T } from '../components/ui';
import { useI18n } from '../i18n';
import { useTheme } from '../theme';

export default function LoginScreen() {
  const theme = useTheme();
  const { t } = useI18n();
  const { login, register, server: savedServer } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [server, setServer] = useState(savedServer || 'http://192.168.1.10:5153');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      if (mode === 'login') {
        await login(server, email.trim(), password);
      } else {
        await register(server, fullName.trim(), email.trim(), password, phone.trim() || undefined);
      }
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  const input = [styles.input, { borderColor: theme.line, color: theme.text, backgroundColor: theme.card }];
  const invalid = busy || !email.trim() || !password || (mode === 'register' && !fullName.trim());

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

            <T small bold>{t('auth.password')}</T>
            <TextInput style={input} value={password} onChangeText={setPassword} secureTextEntry
              textContentType="password" autoComplete="password" onSubmitEditing={submit} />

            {mode === 'register' && <T muted small>{t('auth.registerHint')}</T>}
            {error != null && <ErrorText error={error} />}

            <Button
              title={busy ? (mode === 'login' ? t('auth.loggingIn') : t('auth.registering')) : (mode === 'login' ? t('auth.login') : t('auth.register'))}
              variant="primary"
              onPress={submit}
              disabled={invalid}
            />
            <Button
              variant="ghost"
              title={mode === 'login' ? t('auth.noAccount') : t('auth.hasAccount')}
              onPress={() => { setError(null); setMode(mode === 'login' ? 'register' : 'login'); }}
            />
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
