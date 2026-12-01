import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../auth/AuthContext';
import { Button, ErrorText, T } from '../components/ui';
import { useTheme } from '../theme';

export default function LoginScreen() {
  const t = useTheme();
  const { login, server: savedServer } = useAuth();
  const [server, setServer] = useState(savedServer || 'http://192.168.1.10:5153');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      await login(server, email.trim(), password);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  const input = [styles.input, { borderColor: t.line, color: t.text, backgroundColor: t.card }];
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.primarySoft }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.wrap}>
        <View style={[styles.card, { backgroundColor: t.card, borderColor: t.line }]}>
          <View style={{ alignItems: 'center', gap: 4, marginBottom: 8 }}>
            <T style={{ fontSize: 40 }}>🌱</T>
            <T style={{ fontSize: 24, fontWeight: '700' }}>Smart Farm</T>
            <T muted small>Nông nghiệp thông minh</T>
          </View>

          <T small bold>Địa chỉ máy chủ</T>
          <TextInput style={input} value={server} onChangeText={setServer} autoCapitalize="none" autoCorrect={false}
            keyboardType="url" placeholder="https://nongtrai.vn" placeholderTextColor={t.muted} />

          <T small bold>Email</T>
          <TextInput style={input} value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false}
            keyboardType="email-address" textContentType="username" autoComplete="email" />

          <T small bold>Mật khẩu</T>
          <TextInput style={input} value={password} onChangeText={setPassword} secureTextEntry
            textContentType="password" autoComplete="password" onSubmitEditing={submit} />

          {error != null && <ErrorText error={error} />}
          <Button title={busy ? 'Đang đăng nhập…' : 'Đăng nhập'} variant="primary" onPress={submit} disabled={busy || !email || !password} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, justifyContent: 'center', padding: 20 },
  card: { borderRadius: 18, padding: 22, gap: 8, borderWidth: StyleSheet.hairlineWidth },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 11, fontSize: 16, marginBottom: 4 },
});
