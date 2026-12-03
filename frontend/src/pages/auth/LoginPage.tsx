import { Alert, Anchor, Button, Divider, Group, PasswordInput, Stack, Text, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { IconAlertTriangle, IconLock, IconMail } from '@tabler/icons-react';
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import { errorMessage } from '../../lib/notify';
import AuthLayout from './AuthLayout';
import GoogleSignInButton from './GoogleSignInButton';

export default function LoginPage() {
  const { login, loginWithGoogle } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const form = useForm({
    initialValues: { email: '', password: '' },
    validate: {
      email: (v) => (/^\S+@\S+\.\S+$/.test(v.trim()) ? null : t('auth.invalidEmail')),
      password: (v) => (v ? null : t('auth.enterPassword')),
    },
  });

  async function submit(values: typeof form.values) {
    setBusy(true);
    setError(null);
    try {
      await login(values.email.trim(), values.password);
      navigate((location.state as { from?: string } | null)?.from ?? '/', { replace: true });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function signInWithGoogle(idToken: string) {
    setBusy(true);
    setError(null);
    try {
      await loginWithGoogle(idToken);
      navigate((location.state as { from?: string } | null)?.from ?? '/', { replace: true });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout title={t('auth.loginTitle')} subtitle={t('auth.loginSubtitle')}>
      <form onSubmit={form.onSubmit(submit)}>
        <Stack>
          <GoogleSignInButton onCredential={signInWithGoogle} />
          <Divider label={t('auth.or')} labelPosition="center" />
          <TextInput label={t('auth.email')} placeholder={t('auth.emailPlaceholder')} autoComplete="username" leftSection={<IconMail size={16} />}
            autoFocus {...form.getInputProps('email')} />
          <PasswordInput label={t('auth.password')} autoComplete="current-password" leftSection={<IconLock size={16} />} {...form.getInputProps('password')} />
          <Group justify="flex-end" mt={-6}>
            <Anchor component={Link} to="/forgot-password" fz="sm">{t('auth.forgotPassword')}</Anchor>
          </Group>
          {error && <Alert color="red" variant="light" icon={<IconAlertTriangle size={18} />}>{error}</Alert>}
          <Button type="submit" size="md" loading={busy} fullWidth>{t('auth.loginBtn')}</Button>
          <Text ta="center" fz="sm" c="dimmed">
            {t('auth.noAccount')} <Anchor component={Link} to="/register" fz="sm">{t('auth.registerFree')}</Anchor>
          </Text>
        </Stack>
      </form>
    </AuthLayout>
  );
}
