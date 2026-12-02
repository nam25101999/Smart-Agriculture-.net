import { Alert, Anchor, Button, PasswordInput, Stack, Text, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { IconAlertTriangle, IconLock, IconMail, IconPhone, IconUser } from '@tabler/icons-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { publicPost } from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import { errorMessage } from '../../lib/notify';
import AuthLayout from './AuthLayout';
import { passwordRule } from './ResetPasswordPage';

export default function RegisterPage() {
  const { login } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const form = useForm({
    initialValues: { fullName: '', email: '', phoneNumber: '', password: '', confirm: '' },
    validate: {
      fullName: (v) => (v.trim() ? null : t('auth.enterFullName')),
      email: (v) => (/^\S+@\S+\.\S+$/.test(v.trim()) ? null : t('auth.invalidEmail')),
      phoneNumber: (v) => (!v.trim() || /^[0-9+\s().-]{8,20}$/.test(v.trim()) ? null : t('auth.invalidPhone')),
      password: passwordRule,
      confirm: (v, values) => (v === values.password ? null : t('auth.passwordMismatch')),
    },
  });

  async function submit(v: typeof form.values) {
    setBusy(true);
    setError(null);
    try {
      const email = v.email.trim();
      await publicPost('/api/auth/register', {
        fullName: v.fullName.trim(), email, password: v.password, phoneNumber: v.phoneNumber.trim() || null,
      });
      await login(email, v.password);
      navigate('/farms', { replace: true });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout title={t('auth.registerTitle')} subtitle={t('auth.registerSubtitle')}>
      <form onSubmit={form.onSubmit(submit)}>
        <Stack>
          <TextInput label={t('auth.fullName')} placeholder={t('auth.fullNamePlaceholder')} autoComplete="name" leftSection={<IconUser size={16} />}
            autoFocus {...form.getInputProps('fullName')} />
          <TextInput label={t('auth.email')} placeholder={t('auth.emailPlaceholder')} autoComplete="email" leftSection={<IconMail size={16} />}
            {...form.getInputProps('email')} />
          <TextInput label={t('auth.phone')} description={t('auth.optional')} autoComplete="tel" leftSection={<IconPhone size={16} />}
            {...form.getInputProps('phoneNumber')} />
          <PasswordInput label={t('auth.password')} description={t('auth.passwordHint')} autoComplete="new-password"
            leftSection={<IconLock size={16} />} {...form.getInputProps('password')} />
          <PasswordInput label={t('auth.confirmPassword')} autoComplete="new-password" leftSection={<IconLock size={16} />}
            {...form.getInputProps('confirm')} />
          {error && <Alert color="red" variant="light" icon={<IconAlertTriangle size={18} />}>{error}</Alert>}
          <Button type="submit" size="md" loading={busy} fullWidth>{t('auth.registerBtn')}</Button>
          <Text ta="center" fz="sm" c="dimmed">
            {t('auth.hasAccount')} <Anchor component={Link} to="/login" fz="sm">{t('auth.loginBtn')}</Anchor>
          </Text>
        </Stack>
      </form>
    </AuthLayout>
  );
}
